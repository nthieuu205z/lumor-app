-- payOS trả gộp nhiều tháng: một yêu cầu gắn nhiều hoá đơn của CÙNG một hợp đồng.
-- Cột YEU_CAU_THANH_TOAN_PAYOS.hoa_don_id giữ nguyên = hoá đơn cũ nhất của yêu cầu (tương thích yêu cầu 1 hoá đơn cũ).
-- so_tien_phan_bo: phần tiền server tính cho hoá đơn lúc tạo QR; da_phan_bo: phần tiền về đã chia cho hoá đơn đó.
CREATE TABLE YEU_CAU_PAYOS_HOA_DON (
    yeu_cau_id BIGINT NOT NULL REFERENCES YEU_CAU_THANH_TOAN_PAYOS(id),
    hoa_don_id BIGINT NOT NULL REFERENCES HOA_DON(id),
    to_chuc_id BIGINT NOT NULL REFERENCES TO_CHUC(id),
    so_tien_phan_bo NUMERIC(15,2) NOT NULL CHECK (so_tien_phan_bo > 0),
    da_phan_bo NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (da_phan_bo >= 0),
    PRIMARY KEY (yeu_cau_id, hoa_don_id)
);
CREATE INDEX ix_yc_payos_hd_hoa_don ON YEU_CAU_PAYOS_HOA_DON (hoa_don_id);

-- Dữ liệu V69 đã có: mỗi yêu cầu cũ thành đúng một dòng nối, phần đã nhận lấy từ nhật ký giao dịch đã ghi.
INSERT INTO YEU_CAU_PAYOS_HOA_DON (yeu_cau_id, hoa_don_id, to_chuc_id, so_tien_phan_bo, da_phan_bo)
SELECT y.id, y.hoa_don_id, y.to_chuc_id, y.so_tien,
       LEAST(y.so_tien, COALESCE((SELECT SUM(g.so_tien) FROM PAYOS_GIAO_DICH g WHERE g.yeu_cau_id = y.id AND g.ket_qua = 'DA_GHI'), 0))
FROM YEU_CAU_THANH_TOAN_PAYOS y;

-- xoa_to_chuc (V71) + xoá bảng nối trước khi xoá yêu cầu.
CREATE OR REPLACE FUNCTION xoa_to_chuc(p_to_chuc_id BIGINT) RETURNS VOID
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public, pg_temp
AS $$
DECLARE
    v_ma             VARCHAR(50);
    v_toa_ids        BIGINT[];
    v_phong_ids      BIGINT[];
    v_nguoi_thue_ids BIGINT[];
    v_hop_dong_ids   BIGINT[];
    v_hoa_don_ids    BIGINT[];
    v_yeu_cau_ids    BIGINT[];
    v_chi_so_ids     BIGINT[];
    v_tbc_ids        BIGINT[];
    v_nguoi_dung_ids BIGINT[];
    v_tai_khoan_ids  BIGINT[];
    v_login_keys     TEXT[];
BEGIN
    SELECT ma INTO v_ma FROM TO_CHUC WHERE id = p_to_chuc_id;
    IF v_ma IS NULL THEN
        RAISE EXCEPTION 'To chuc % khong ton tai', p_to_chuc_id;
    END IF;
    IF v_ma <> 'mau-lumor' AND v_ma !~ '^hop-cat-[1-9]$' THEN
        RAISE EXCEPTION 'Tu choi xoa to chuc % (%)', p_to_chuc_id, v_ma;
    END IF;

    v_toa_ids := ARRAY(SELECT id FROM TOA_NHA WHERE to_chuc_id = p_to_chuc_id);
    v_phong_ids := ARRAY(SELECT id FROM PHONG WHERE toa_nha_id = ANY(v_toa_ids));
    v_nguoi_thue_ids := ARRAY(SELECT id FROM NGUOI_THUE WHERE to_chuc_id = p_to_chuc_id);
    v_hop_dong_ids := ARRAY(SELECT id FROM HOP_DONG WHERE phong_id = ANY(v_phong_ids));
    v_hoa_don_ids := ARRAY(SELECT id FROM HOA_DON WHERE to_chuc_id = p_to_chuc_id);
    v_yeu_cau_ids := ARRAY(SELECT id FROM YEU_CAU_SUA_CHUA WHERE phong_id = ANY(v_phong_ids));
    v_chi_so_ids := ARRAY(SELECT id FROM CHI_SO_DICH_VU WHERE phong_id = ANY(v_phong_ids));
    v_tbc_ids := ARRAY(SELECT id FROM THONG_BAO_CHUNG WHERE toa_nha_id = ANY(v_toa_ids));
    v_nguoi_dung_ids := ARRAY(SELECT id FROM NGUOI_DUNG WHERE to_chuc_id = p_to_chuc_id);
    v_tai_khoan_ids := ARRAY(
        SELECT tk.id
        FROM TAI_KHOAN tk
        WHERE EXISTS (
            SELECT 1 FROM NGUOI_DUNG nd
            WHERE nd.tai_khoan_id = tk.id AND nd.to_chuc_id = p_to_chuc_id
        )
        AND NOT EXISTS (
            SELECT 1 FROM NGUOI_DUNG nd
            WHERE nd.tai_khoan_id = tk.id AND nd.to_chuc_id IS DISTINCT FROM p_to_chuc_id
        )
    );
    v_login_keys := ARRAY(
        SELECT DISTINCT k FROM (
            SELECT so_dien_thoai AS k FROM TAI_KHOAN WHERE id = ANY(v_tai_khoan_ids) AND so_dien_thoai IS NOT NULL
            UNION ALL
            SELECT 'e:' || lower(email) AS k FROM TAI_KHOAN WHERE id = ANY(v_tai_khoan_ids) AND email IS NOT NULL
        ) s
    );

    -- Ảnh đính kèm không có FK cứng
    DELETE FROM ANH_DINH_KEM
    WHERE (doi_tuong_loai = 'PHONG' AND doi_tuong_id = ANY(v_phong_ids))
       OR (doi_tuong_loai = 'NGUOI_THUE' AND doi_tuong_id = ANY(v_nguoi_thue_ids))
       OR (doi_tuong_loai = 'CHI_SO_DICH_VU' AND doi_tuong_id = ANY(v_chi_so_ids))
       OR (doi_tuong_loai = 'YEU_CAU_SUA_CHUA' AND doi_tuong_id = ANY(v_yeu_cau_ids))
       OR (doi_tuong_loai = 'THONG_BAO_CHUNG' AND doi_tuong_id = ANY(v_tbc_ids));

    -- Nhắc tiền, chuyển khoản, thanh toán, hoá đơn
    -- payOS (V69): giao dịch tham chiếu yêu cầu + thanh toán, yêu cầu tham chiếu hoá đơn
    DELETE FROM PAYOS_GIAO_DICH WHERE to_chuc_id = p_to_chuc_id;
    DELETE FROM YEU_CAU_PAYOS_HOA_DON WHERE to_chuc_id = p_to_chuc_id;
    DELETE FROM YEU_CAU_THANH_TOAN_PAYOS WHERE to_chuc_id = p_to_chuc_id;
    DELETE FROM NHAT_KY_NHAC_TIEN WHERE hoa_don_id = ANY(v_hoa_don_ids);
    DELETE FROM NHAC_TIEN_MOC WHERE hoa_don_id = ANY(v_hoa_don_ids);
    DELETE FROM BAO_DA_CHUYEN WHERE hoa_don_id = ANY(v_hoa_don_ids);
    UPDATE THANH_TOAN SET dieu_chinh_cho_id = NULL WHERE hoa_don_id = ANY(v_hoa_don_ids);
    DELETE FROM THANH_TOAN WHERE hoa_don_id = ANY(v_hoa_don_ids);
    DELETE FROM SO_DU_KHA_DUNG WHERE hop_dong_id = ANY(v_hop_dong_ids) OR nguon_hoa_don_id = ANY(v_hoa_don_ids) OR hoa_don_su_dung_id = ANY(v_hoa_don_ids);
    DELETE FROM KHOAN_PHAT_SINH WHERE hop_dong_id = ANY(v_hop_dong_ids) OR hoa_don_id = ANY(v_hoa_don_ids);
    DELETE FROM CHI_TIET_HOA_DON_BAC_THANG
    WHERE chi_tiet_hoa_don_id IN (SELECT id FROM CHI_TIET_HOA_DON WHERE hoa_don_id = ANY(v_hoa_don_ids));
    DELETE FROM CHI_TIET_HOA_DON WHERE hoa_don_id = ANY(v_hoa_don_ids);
    UPDATE HOA_DON SET thay_the_hoa_don_id = NULL WHERE to_chuc_id = p_to_chuc_id;
    DELETE FROM HOA_DON WHERE to_chuc_id = p_to_chuc_id;

    -- Sửa chữa, báo giá, thợ, thông báo
    DELETE FROM THANH_TOAN_THO WHERE yeu_cau_id = ANY(v_yeu_cau_ids);
    DELETE FROM DONG_BAO_GIA_SUA_CHUA
    WHERE bao_gia_id IN (SELECT id FROM BAO_GIA_SUA_CHUA WHERE yeu_cau_id = ANY(v_yeu_cau_ids));
    DELETE FROM BAO_GIA_SUA_CHUA WHERE yeu_cau_id = ANY(v_yeu_cau_ids);
    DELETE FROM THONG_BAO WHERE nguoi_nhan_id = ANY(v_nguoi_dung_ids);
    DELETE FROM THONG_BAO_CHUNG WHERE toa_nha_id = ANY(v_toa_ids);
    DELETE FROM YEU_CAU_SUA_CHUA WHERE id = ANY(v_yeu_cau_ids);

    -- Hồ sơ, phụ lục, bàn giao, tài sản, cọc, hợp đồng
    DELETE FROM HOP_DONG_HO_SO WHERE hop_dong_id = ANY(v_hop_dong_ids);
    DELETE FROM HOP_DONG_PHU_LUC WHERE hop_dong_id = ANY(v_hop_dong_ids);
    DELETE FROM CHI_TIET_BIEN_BAN_TAI_SAN
    WHERE bien_ban_id IN (SELECT id FROM BIEN_BAN_BAN_GIAO_TAI_SAN WHERE hop_dong_id = ANY(v_hop_dong_ids));
    DELETE FROM BIEN_BAN_BAN_GIAO_TAI_SAN WHERE hop_dong_id = ANY(v_hop_dong_ids);
    DELETE FROM TAI_SAN_PHONG WHERE phong_id = ANY(v_phong_ids);
    DELETE FROM GIAO_DICH_COC WHERE hop_dong_id = ANY(v_hop_dong_ids);
    DELETE FROM NGUOI_O_CUNG WHERE hop_dong_id = ANY(v_hop_dong_ids) OR nguoi_thue_id = ANY(v_nguoi_thue_ids);
    DELETE FROM HOP_DONG_DICH_VU WHERE hop_dong_id = ANY(v_hop_dong_ids);
    DELETE FROM HOP_DONG WHERE id = ANY(v_hop_dong_ids);

    -- Chỉ số, nhân khẩu, dùng chung, cảnh báo
    DELETE FROM XAC_NHAN_CANH_BAO_CHI_SO WHERE chi_so_dich_vu_id = ANY(v_chi_so_ids);
    DELETE FROM CHI_SO_DICH_VU WHERE id = ANY(v_chi_so_ids);
    DELETE FROM NHAN_KHAU_KY WHERE phong_id = ANY(v_phong_ids);
    DELETE FROM CANH_BAO_TIEU_THU_LICH_SU WHERE toa_nha_id = ANY(v_toa_ids);
    DELETE FROM CANH_BAO_TIEU_THU WHERE toa_nha_id = ANY(v_toa_ids);
    DELETE FROM CHI_SO_DUNG_CHUNG WHERE diem_do_id IN (SELECT id FROM DIEM_DO_DUNG_CHUNG WHERE toa_nha_id = ANY(v_toa_ids));
    UPDATE DIEM_DO_DUNG_CHUNG SET cong_to_cha_id = NULL WHERE toa_nha_id = ANY(v_toa_ids);
    DELETE FROM DIEM_DO_DUNG_CHUNG WHERE toa_nha_id = ANY(v_toa_ids);
    DELETE FROM KY_THANH_TOAN WHERE toa_nha_id = ANY(v_toa_ids);

    -- Dịch vụ, giá, lịch hẹn, PCCC, mẫu hợp đồng, bên A, phòng, toà
    DELETE FROM BANG_GIA_PHONG WHERE phong_id = ANY(v_phong_ids);
    DELETE FROM BANG_GIA_BAC_THANG WHERE dich_vu_id IN (SELECT id FROM DICH_VU WHERE toa_nha_id = ANY(v_toa_ids));
    DELETE FROM BANG_GIA WHERE dich_vu_id IN (SELECT id FROM DICH_VU WHERE toa_nha_id = ANY(v_toa_ids));
    DELETE FROM LICH_HEN_XEM_PHONG WHERE toa_nha_id = ANY(v_toa_ids);
    DELETE FROM PCCC_KIEM_TRA WHERE toa_nha_id = ANY(v_toa_ids);
    DELETE FROM PCCC_HO_SO WHERE toa_nha_id = ANY(v_toa_ids);
    DELETE FROM PCCC_THIET_BI WHERE toa_nha_id = ANY(v_toa_ids);
    DELETE FROM MAU_HOP_DONG WHERE toa_nha_id = ANY(v_toa_ids);
    DELETE FROM CAU_HINH_BEN_A_TOA_NHA WHERE toa_nha_id = ANY(v_toa_ids);
    DELETE FROM GHI_CHU_LIEN_HE WHERE nguoi_thue_id = ANY(v_nguoi_thue_ids);

    -- Nhật ký (trigger V53 cho phép vì SECURITY DEFINER owner = superuser)
    DELETE FROM NHAT_KY_THAO_TAC WHERE to_chuc_id = p_to_chuc_id;

    -- Thành viên, phân quyền, mã tham gia, người thuê, dịch vụ, phòng, toà
    DELETE FROM PHAN_QUYEN_TOA WHERE to_chuc_id = p_to_chuc_id;
    DELETE FROM MA_THAM_GIA WHERE to_chuc_id = p_to_chuc_id;
    DELETE FROM DICH_VU WHERE toa_nha_id = ANY(v_toa_ids);
    DELETE FROM PHONG WHERE toa_nha_id = ANY(v_toa_ids);
    DELETE FROM TOA_NHA WHERE to_chuc_id = p_to_chuc_id;

    -- Dữ liệu xác thực gắn thành viên / tài khoản chỉ thuộc tổ chức này
    DELETE FROM KICH_HOAT_TAI_KHOAN WHERE nguoi_dung_id = ANY(v_nguoi_dung_ids);
    DELETE FROM DAT_LAI_MAT_KHAU WHERE nguoi_dung_id = ANY(v_nguoi_dung_ids);
    UPDATE MA_DUNG_MOT_LAN SET tao_boi_id = NULL WHERE tao_boi_id = ANY(v_nguoi_dung_ids);
    DELETE FROM MA_DUNG_MOT_LAN WHERE tai_khoan_id = ANY(v_tai_khoan_ids);
    DELETE FROM LAN_DANG_NHAP_SAI WHERE nguoi_dung_id = ANY(v_tai_khoan_ids);
    DELETE FROM THEO_DOI_DANG_NHAP WHERE so_dien_thoai_key = ANY(v_login_keys);

    UPDATE NGUOI_DUNG SET moi_boi_id = NULL WHERE moi_boi_id = ANY(v_nguoi_dung_ids) OR to_chuc_id = p_to_chuc_id;
    DELETE FROM CAU_HINH_PAYOS WHERE to_chuc_id = p_to_chuc_id;
    DELETE FROM NGUOI_DUNG WHERE to_chuc_id = p_to_chuc_id;
    DELETE FROM NGUOI_THUE WHERE to_chuc_id = p_to_chuc_id;
    DELETE FROM TAI_KHOAN WHERE id = ANY(v_tai_khoan_ids);

    DELETE FROM DONG_HO_TO_CHUC WHERE to_chuc_id = p_to_chuc_id;
    DELETE FROM TO_CHUC WHERE id = p_to_chuc_id;
END;
$$;
