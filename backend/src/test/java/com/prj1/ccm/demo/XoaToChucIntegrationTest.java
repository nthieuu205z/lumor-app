package com.prj1.ccm.demo;

import com.prj1.ccm.support.TaiKhoanThu;
import com.prj1.ccm.support.TestPostgres;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@Testcontainers
@SpringBootTest(properties = {"lumor.demo.bat=true", "app.nhac-tien.enabled=false"})
class XoaToChucIntegrationTest {
    @Container
    static final TestPostgres POSTGRES = new TestPostgres("postgres:17-alpine");

    @DynamicPropertySource
    static void ds(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        r.add("spring.datasource.username", POSTGRES::getUsername);
        r.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Autowired JdbcTemplate jdbc;
    @Autowired XoaToChucRepository repo;

    private Map<String, String> bamMoiBang() {
        List<String> bang = jdbc.queryForList(
                "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'flyway_schema_history' ORDER BY tablename",
                String.class
        );
        Map<String, String> kq = new LinkedHashMap<>();
        for (String t : bang) {
            String bam = jdbc.queryForObject(
                    "SELECT md5(coalesce(string_agg(x::text, ',' ORDER BY x::text), '')) FROM \"" + t + "\" x",
                    String.class
            );
            kq.put(t, bam);
        }
        return kq;
    }

    private long napDuLieuToChuc(String ma, String tienTo, long taiKhoanChungId) {
        long toChuc = jdbc.queryForObject(
                "INSERT INTO TO_CHUC(ma, ten, trang_thai) VALUES (?, ?, 'HOAT_DONG') RETURNING id",
                Long.class, ma, "Ten " + ma
        );
        long toa = jdbc.queryForObject(
                "INSERT INTO TOA_NHA(to_chuc_id, ma_toa, ten, dia_chi, so_tang, ngay_chot_so, so_ngay_han_tt, tk_ngan_hang, nguong_that_thoat, ma_ngan_hang) "
                        + "VALUES (?, ?, ?, 'HN', 3, 25, 7, '9704000000000001', 100000, '970422') RETURNING id",
                Long.class, toChuc, "T-" + ma, "Toa " + ma
        );
        long chu = TaiKhoanThu.tao(jdbc, "CHU", toChuc);
        long ql = TaiKhoanThu.tao(jdbc, "QUAN_LY", toChuc);
        long tho = TaiKhoanThu.tao(jdbc, "THO", toChuc);
        TaiKhoanThu.them(jdbc, taiKhoanChungId, "QUAN_LY", toChuc, null);
        jdbc.update("INSERT INTO PHAN_QUYEN_TOA(nguoi_dung_id, toa_nha_id) VALUES (?, ?)", ql, toa);

        String emailRieng = ma + "@example.com";
        long tkRieng = jdbc.queryForObject(
                "INSERT INTO TAI_KHOAN(ho_ten, email, so_dien_thoai, mat_khau_hash, trang_thai) VALUES (?, ?, ?, 'x', 'HOAT_DONG') RETURNING id",
                Long.class, "Rieng " + ma, emailRieng, tienTo + "000099"
        );
        long ql2 = jdbc.queryForObject(
                "INSERT INTO NGUOI_DUNG(tai_khoan_id, to_chuc_id, ho_ten, so_dien_thoai, vai_tro, trang_thai) VALUES (?, ?, ?, ?, 'QUAN_LY', 'HOAT_DONG') RETURNING id",
                Long.class, tkRieng, toChuc, "Rieng " + ma, tienTo + "000099"
        );

        long phong = jdbc.queryForObject(
                "INSERT INTO PHONG(toa_nha_id, so_phong, tang, dien_tich, suc_chua, gia_thue_mac_dinh, loai_phong, trang_thai) "
                        + "VALUES (?, '101', 1, 20, 2, 3000000, 'Studio', 'DANG_THUE') RETURNING id",
                Long.class, toa
        );
        long dv = jdbc.queryForObject(
                "INSERT INTO DICH_VU(toa_nha_id, ten, cach_tinh, che_do_gia, don_vi, la_dien, dang_su_dung) "
                        + "VALUES (?, 'Dien', 'THEO_CHI_SO', 'BAC_THANG', 'kWh', TRUE, TRUE) RETURNING id",
                Long.class, toa
        );
        jdbc.update("INSERT INTO BANG_GIA(dich_vu_id, don_gia, ngay_hieu_luc) VALUES (?, 3500, DATE '2026-01-01')", dv);
        jdbc.update("INSERT INTO BANG_GIA_BAC_THANG(dich_vu_id, bac, tu_so_luong, den_so_luong, ty_le, don_gia, ngay_hieu_luc) VALUES (?, 1, 0, 100, 100, 3500, DATE '2026-01-01')", dv);
        jdbc.update("INSERT INTO BANG_GIA_PHONG(phong_id, dich_vu_id, don_gia, ngay_hieu_luc, nguoi_tao_id) VALUES (?, ?, 3600, DATE '2026-01-01', ?)", phong, dv, ql);

        long ky = jdbc.queryForObject(
                "INSERT INTO KY_THANH_TOAN(toa_nha_id, nam, thang, ngay_bat_dau, ngay_ket_thuc, trang_thai) "
                        + "VALUES (?, 2026, 12, DATE '2026-12-01', DATE '2026-12-31', 'DANG_MO') RETURNING id",
                Long.class, toa
        );
        long nguoiThue = jdbc.queryForObject(
                "INSERT INTO NGUOI_THUE(to_chuc_id, ho_ten, ngay_sinh, so_dien_thoai, so_giay_to, que_quan) "
                        + "VALUES (?, ?, DATE '1999-01-01', ?, ?, 'HN') RETURNING id",
                Long.class, toChuc, "NT " + ma, tienTo + "100001", "CCCD-" + ma
        );
        long ntUser = TaiKhoanThu.tao(jdbc, "NGUOI_THUE", toChuc, "x", nguoiThue);
        long ntCo = jdbc.queryForObject(
                "INSERT INTO NGUOI_THUE(to_chuc_id, ho_ten, ngay_sinh, so_dien_thoai, so_giay_to, que_quan) "
                        + "VALUES (?, ?, DATE '1999-02-02', ?, ?, 'HN') RETURNING id",
                Long.class, toChuc, "OC " + ma, tienTo + "100002", "CCCD-OC-" + ma
        );
        long hd = jdbc.queryForObject(
                "INSERT INTO HOP_DONG(phong_id, nguoi_thue_id, ngay_bat_dau, ngay_ket_thuc, gia_thue, tien_coc, so_ngay_bao_truoc, trang_thai) "
                        + "VALUES (?, ?, DATE '2026-01-01', DATE '2027-01-01', 3000000, 3000000, 30, 'HIEU_LUC') RETURNING id",
                Long.class, phong, nguoiThue
        );
        jdbc.update("""
                INSERT INTO HOP_DONG(phong_id, nguoi_thue_id, ngay_bat_dau, ngay_ket_thuc, gia_thue, tien_coc,
                                     so_ngay_bao_truoc, trang_thai, hop_dong_nguon_id, tien_coc_chuyen_sang)
                VALUES (?, ?, DATE '2027-01-02', DATE '2028-01-01', 3000000, 3000000, 30, 'DA_COC', ?, 3000000)
                """, phong, nguoiThue, hd);
        jdbc.update("INSERT INTO HOP_DONG_DICH_VU(hop_dong_id, dich_vu_id, don_gia_ap_dung) VALUES (?, ?, 3500)", hd, dv);
        jdbc.update("INSERT INTO NGUOI_O_CUNG(hop_dong_id, nguoi_thue_id, quan_he, tu_ngay, trang_thai) VALUES (?, ?, 'Ban', DATE '2026-01-02', 'DA_DUYET')", hd, ntCo);
        jdbc.update("INSERT INTO NHAN_KHAU_KY(ky_id, phong_id, so_nguoi, thoi_diem_chot) VALUES (?, ?, 2, now())", ky, phong);

        long chiSo = jdbc.queryForObject(
                "INSERT INTO CHI_SO_DICH_VU(ky_id, phong_id, dich_vu_id, chi_so_dau, chi_so_cuoi, nguoi_ghi_id) VALUES (?, ?, ?, 0, 50, ?) RETURNING id",
                Long.class, ky, phong, dv, ql
        );
        jdbc.update("INSERT INTO XAC_NHAN_CANH_BAO_CHI_SO(chi_so_dich_vu_id, nguoi_xac_nhan_id, muc_tieu_thu_ky_nay, trung_binh_ba_ky_truoc, gap_trung_binh) VALUES (?, ?, 50, 20, 2.5)", chiSo, ql);

        long hoaDon = jdbc.queryForObject(
                "INSERT INTO HOA_DON(to_chuc_id, ma_hoa_don, ky_id, hop_dong_id, ngay_phat_hanh, han_thanh_toan, tong_tien, trang_thai) "
                        + "VALUES (?, ?, ?, ?, DATE '2026-12-01', DATE '2026-12-10', 3175000, 'DA_PHAT_HANH') RETURNING id",
                Long.class, toChuc, "HD-" + ma, ky, hd
        );
        long cthd = jdbc.queryForObject(
                "INSERT INTO CHI_TIET_HOA_DON(hoa_don_id, dich_vu_id, ten_khoan, loai_khoan, so_luong, don_gia, thanh_tien) VALUES (?, ?, 'Dien', 'DICH_VU', 50, 3500, 175000) RETURNING id",
                Long.class, hoaDon, dv
        );
        jdbc.update("INSERT INTO CHI_TIET_HOA_DON_BAC_THANG(chi_tiet_hoa_don_id, bac, tu_so_luong, den_so_luong, so_luong, don_gia, thanh_tien) VALUES (?, 1, 0, 100, 50, 3500, 175000)", cthd);
        jdbc.update("INSERT INTO KHOAN_PHAT_SINH(hop_dong_id, nguon_loai, nguon_id, ten_khoan, so_tien, loai, trang_thai, hoa_don_id) VALUES (?, 'THU_CONG', 1, 'Phu phi', 50000, 'PHAT_SINH', 'DA_TINH', ?)", hd, hoaDon);
        jdbc.update("INSERT INTO SO_DU_KHA_DUNG(hop_dong_id, so_tien, nguon_hoa_don_id, ngay_phat_sinh) VALUES (?, 10000, ?, DATE '2026-12-05')", hd, hoaDon);
        jdbc.update("INSERT INTO THANH_TOAN(hoa_don_id, so_tien, loai, hinh_thuc, ngay_thu, nguoi_thu_id) VALUES (?, 1000000, 'THU', 'TIEN_MAT', DATE '2026-12-05', ?)", hoaDon, ql);
        jdbc.update("INSERT INTO GIAO_DICH_COC(hop_dong_id, loai, so_tien, ngay, nguoi_thu_id) VALUES (?, 'THU_COC', 3000000, DATE '2026-01-01', ?)", hd, ql);
        jdbc.update("INSERT INTO BAO_DA_CHUYEN(hoa_don_id, nguoi_thue_id) VALUES (?, ?)", hoaDon, nguoiThue);
        jdbc.update("INSERT INTO NHAC_TIEN_MOC(hoa_don_id, nguoi_nhan_id, moc_ngay, trang_thai) VALUES (?, ?, -3, 'DA_GUI')", hoaDon, ntUser);
        jdbc.update("INSERT INTO NHAT_KY_NHAC_TIEN(hoa_don_id, nguoi_nhan_id, moc_ngay, ngay_nghiep_vu, trang_thai) VALUES (?, ?, -3, DATE '2026-12-07', 'THANH_CONG')", hoaDon, ntUser);

        long taiSan = jdbc.queryForObject("INSERT INTO TAI_SAN_PHONG(phong_id, ten_tai_san) VALUES (?, 'Giuong') RETURNING id", Long.class, phong);
        long bienBan = jdbc.queryForObject("INSERT INTO BIEN_BAN_BAN_GIAO_TAI_SAN(hop_dong_id, phong_id, loai_bien_ban, ngay_thuc_hien, nguoi_lap_id) VALUES (?, ?, 'NHAN_PHONG', DATE '2026-01-01', ?) RETURNING id", Long.class, hd, phong, ql);
        jdbc.update("INSERT INTO CHI_TIET_BIEN_BAN_TAI_SAN(bien_ban_id, tai_san_id, ten_tai_san, tinh_trang_luc_giao) VALUES (?, ?, 'Giuong', 'Tot')", bienBan, taiSan);

        jdbc.update("INSERT INTO CAU_HINH_BEN_A_TOA_NHA(toa_nha_id, ten_chu_the, ma_so_dinh_danh, dia_chi_lien_he, so_dien_thoai, ho_ten_nguoi_ky, so_tai_khoan, ten_ngan_hang, chu_tai_khoan) VALUES (?, 'Chu A', ?, 'HN', '0900000000', 'Chu A', '123', 'MB', 'CHU A')", toa, "MST-" + ma);
        long mauHd = jdbc.queryForObject("INSERT INTO MAU_HOP_DONG(toa_nha_id, ten_mau, phien_ban, trang_thai, noi_dung_dieu_khoan, nguoi_tao_id) VALUES (?, 'Mau', 1, 'PUBLISHED', 'Dieu khoan', ?) RETURNING id", Long.class, toa, ql);
        jdbc.update("INSERT INTO HOP_DONG_HO_SO(hop_dong_id, mau_hop_dong_id, tieu_de, mau_phien_ban, bien_ban_ban_giao_id, dieu_khoan_tuy_bien, chot_boi_nguoi_dung_id, ghi_nhan_ky_boi_id) VALUES (?, ?, 'Ho so HD', 1, ?, 'Dieu khoan', ?, ?)", hd, mauHd, bienBan, ql, ql);
        jdbc.update("INSERT INTO HOP_DONG_PHU_LUC(hop_dong_id, so_phu_luc, tieu_de, ngay_hieu_luc, noi_dung_thay_doi, nguoi_tao_id) VALUES (?, 1, 'Phu luc 1', DATE '2026-06-01', 'Gia han', ?)", hd, ql);

        long yeuCau = jdbc.queryForObject("INSERT INTO YEU_CAU_SUA_CHUA(phong_id, hop_dong_id, nguoi_tao_id, nguoi_xu_ly_id, hang_muc, mo_ta, muc_do, trang_thai) VALUES (?, ?, ?, ?, 'Dien', 'Hong den', 'THUONG', 'DANG_XU_LY') RETURNING id", Long.class, phong, hd, ql, tho);
        long baoGia = jdbc.queryForObject("INSERT INTO BAO_GIA_SUA_CHUA(ma_bao_gia, yeu_cau_id, trang_thai, tong_tien, mo_ta, nguoi_tao_id) VALUES (?, ?, 'CHO_DUYET', 200000, 'Sua den', ?) RETURNING id", Long.class, "BG-" + ma, yeuCau, tho);
        jdbc.update("INSERT INTO DONG_BAO_GIA_SUA_CHUA(bao_gia_id, ten_hang_muc, so_luong, don_vi, don_gia, thanh_tien) VALUES (?, 'Bong den', 2, 'cai', 100000, 200000)", baoGia);
        jdbc.update("INSERT INTO THANH_TOAN_THO(ma_thanh_toan, yeu_cau_id, bao_gia_id, so_tien, phuong_thuc, nguoi_xac_nhan_id) VALUES (?, ?, ?, 200000, 'TIEN_MAT', ?)", "TTTHO-" + ma, yeuCau, baoGia, ql);

        jdbc.update("INSERT INTO THONG_BAO(ma_tham_chieu, nguoi_nhan_id, doi_tuong_loai, doi_tuong_id, tieu_de, noi_dung) VALUES (?::uuid, ?, 'YEU_CAU_SUA_CHUA', ?, 'Tieu de', 'Noi dung')", UUID.randomUUID().toString(), ql, yeuCau);
        long tbc = jdbc.queryForObject("INSERT INTO THONG_BAO_CHUNG(ma_tham_chieu, nguoi_gui_id, toa_nha_id, pham_vi, tieu_de, noi_dung, het_han_luc, khoa_chong_lap, dau_vao_hash, so_nguoi_nhan, so_phong_nhan, so_phong_khong_co_tai_khoan) VALUES (?::uuid, ?, ?, 'TOA_NHA', 'TBC', 'ND', now() + interval '1 day', ?, ?, 1, 1, 0) RETURNING id", Long.class, UUID.randomUUID().toString(), ql, toa, "k-" + ma, "h".repeat(64));
        jdbc.update("INSERT INTO GHI_CHU_LIEN_HE(nguoi_thue_id, nguoi_tao_id, kenh, noi_dung) VALUES (?, ?, 'GOI', 'Da goi')", nguoiThue, ql);

        jdbc.update("INSERT INTO PCCC_THIET_BI(toa_nha_id, ten, vi_tri, han_kiem_dinh) VALUES (?, 'Binh', 'T1', DATE '2027-01-01')", toa);
        jdbc.update("INSERT INTO PCCC_HO_SO(toa_nha_id, phan_loai, ten, ten_tep, loai_noi_dung, du_lieu, nguoi_tao_id) VALUES (?, 'BAO_HIEM', 'BH', 'bh.pdf', 'application/pdf', ?, ?)", toa, "%PDF".getBytes(), chu);
        jdbc.update("INSERT INTO PCCC_KIEM_TRA(toa_nha_id, ngay_kiem_tra, hang_muc, dat, nguoi_tao_id) VALUES (?, DATE '2026-12-01', '[]', TRUE, ?)", toa, ql);

        long diemDo = jdbc.queryForObject("INSERT INTO DIEM_DO_DUNG_CHUNG(toa_nha_id, ma_cong_to, ten_cong_to, loai_dich_vu, don_vi, loai_diem_do, khu_vuc) VALUES (?, ?, 'CT Tong', 'DIEN', 'kWh', 'TONG', 'TONG_TOA_NHA') RETURNING id", Long.class, toa, "CT-" + ma);
        jdbc.update("INSERT INTO CHI_SO_DUNG_CHUNG(diem_do_id, ky_id, chi_so_dau, chi_so_cuoi, muc_tieu_thu, nguoi_ghi_id) VALUES (?, ?, 0, 100, 100, ?)", diemDo, ky, ql);
        jdbc.update("INSERT INTO CANH_BAO_TIEU_THU(toa_nha_id, diem_do_id, ky_id, loai_dich_vu, loai_canh_bao, ly_do, nguoi_xac_nhan_id) VALUES (?, ?, ?, 'DIEN', 'TIEU_THU_TANG_CAO', 'Tang cao', ?)", toa, diemDo, ky, ql);
        jdbc.update("INSERT INTO CANH_BAO_TIEU_THU_LICH_SU(id, toa_nha_id, ky_id, loai_dich_vu, loai_canh_bao, ly_do) VALUES (?, ?, ?, 'DIEN', 'TIEU_THU_TANG_CAO', 'Lich su')", 9000L + toChuc, toa, ky);

        jdbc.update("INSERT INTO LICH_HEN_XEM_PHONG(ho_ten, so_dien_thoai, phong_id, toa_nha_id, thoi_gian_hen) VALUES ('Khach', '0911000000', ?, ?, now())", phong, toa);
        jdbc.update("INSERT INTO ANH_DINH_KEM(doi_tuong_loai, doi_tuong_id, khoa_luu_tru, loai_noi_dung, kich_thuoc) VALUES ('PHONG', ?, ?, 'image/png', 10)", phong, "k-p-" + ma);
        jdbc.update("INSERT INTO ANH_DINH_KEM(doi_tuong_loai, doi_tuong_id, khoa_luu_tru, loai_noi_dung, kich_thuoc) VALUES ('NGUOI_THUE', ?, ?, 'image/png', 10)", nguoiThue, "k-nt-" + ma);
        jdbc.update("INSERT INTO ANH_DINH_KEM(doi_tuong_loai, doi_tuong_id, khoa_luu_tru, loai_noi_dung, kich_thuoc) VALUES ('CHI_SO_DICH_VU', ?, ?, 'image/png', 10)", chiSo, "k-cs-" + ma);
        jdbc.update("INSERT INTO ANH_DINH_KEM(doi_tuong_loai, doi_tuong_id, khoa_luu_tru, loai_noi_dung, kich_thuoc) VALUES ('YEU_CAU_SUA_CHUA', ?, ?, 'image/png', 10)", yeuCau, "k-yc-" + ma);
        jdbc.update("INSERT INTO ANH_DINH_KEM(doi_tuong_loai, doi_tuong_id, khoa_luu_tru, loai_noi_dung, kich_thuoc) VALUES ('THONG_BAO_CHUNG', ?, ?, 'image/png', 10)", tbc, "k-tbc-" + ma);

        jdbc.update("INSERT INTO KICH_HOAT_TAI_KHOAN(nguoi_dung_id, ma_bi_mat_hash, het_han) VALUES (?, ?, now() + interval '1 day')", ql2, ("kh" + ma + "x".repeat(64)).substring(0, 64));
        jdbc.update("INSERT INTO DAT_LAI_MAT_KHAU(nguoi_dung_id, ma_bi_mat_hash, het_han, gui_luc, cua_so_gui_luc) VALUES (?, ?, now() + interval '1 hour', now(), now())", ql2, ("dl" + ma + "x".repeat(64)).substring(0, 64));
        jdbc.update("INSERT INTO MA_DUNG_MOT_LAN(tai_khoan_id, muc_dich, ma_hash, het_han, tao_boi_id) VALUES (?, 'XAC_THUC_EMAIL', ?, now() + interval '1 day', ?)", tkRieng, ("otp" + ma + "x".repeat(64)).substring(0, 64), ql);
        jdbc.update("INSERT INTO LAN_DANG_NHAP_SAI(nguoi_dung_id, thoi_diem, so_dien_thoai_key) VALUES (?, now(), ?)", tkRieng, tienTo + "000099");
        jdbc.update("INSERT INTO THEO_DOI_DANG_NHAP(so_dien_thoai_key, so_lan_sai) VALUES (?, 1)", tienTo + "000099");
        jdbc.update("INSERT INTO THEO_DOI_DANG_NHAP(so_dien_thoai_key, so_lan_sai) VALUES (?, 1)", "e:" + emailRieng);

        jdbc.update("INSERT INTO MA_THAM_GIA(to_chuc_id, ma_hash, ma_cuoi, vai_tro, tao_boi_id, can_duyet, so_lan_toi_da, het_han, email_rang_buoc) VALUES (?, ?, 'ABCD', 'THO', ?, FALSE, 1, now() + interval '1 day', ?)",
                toChuc, ("mtg" + ma + "x".repeat(64)).substring(0, 64), ql, "tho-" + ma + "@example.com");
        // payOS (V69): cấu hình + yêu cầu + giao dịch webhook trỏ tới hoá đơn/thanh toán của tổ chức
        jdbc.update("INSERT INTO CAU_HINH_PAYOS(to_chuc_id, client_id_mh, api_key_mh, checksum_key_mh, client_id_bam, cuoi4_client, cuoi4_api, cuoi4_checksum, ma_webhook, cap_nhat_boi) VALUES (?, decode('01','hex'), decode('02','hex'), decode('03','hex'), ?, 'cccc', 'aaaa', 'kkkk', ?, ?)",
                toChuc, ("b" + ma + "0".repeat(64)).substring(0, 64), ("w" + ma + "0".repeat(43)).substring(0, 43), ql);
        long yeuCauPayos = jdbc.queryForObject("INSERT INTO YEU_CAU_THANH_TOAN_PAYOS(order_code, to_chuc_id, hoa_don_id, so_tien, payment_link_id, chuoi_emv, checkout_url, het_han_luc, nguoi_tao_id) VALUES (nextval('seq_payos_order_code'), ?, ?, 1000, 'pl', 'emv', 'https://x', now() + interval '1 hour', ?) RETURNING id", Long.class, toChuc, hoaDon, ql);
        long thanhToanId = jdbc.queryForObject("SELECT id FROM THANH_TOAN WHERE hoa_don_id = ? LIMIT 1", Long.class, hoaDon);

        // payOS cọc (V73): yêu cầu gắn hợp đồng + giao dịch webhook của nó
        long yeuCauCoc = jdbc.queryForObject("INSERT INTO YEU_CAU_THANH_TOAN_PAYOS(order_code, to_chuc_id, hop_dong_id, so_tien, payment_link_id, chuoi_emv, checkout_url, het_han_luc, nguoi_tao_id) VALUES (nextval('seq_payos_order_code'), ?, ?, 1000, 'pl', 'emv', 'https://x', now() + interval '1 hour', ?) RETURNING id", Long.class, toChuc, hd, ql);
        jdbc.update("INSERT INTO PAYOS_GIAO_DICH(to_chuc_id, ma_giao_dich, yeu_cau_id, nguon, ket_qua, du_lieu) VALUES (?, ?, ?, 'WEBHOOK', 'DA_GHI', '{}'::jsonb)", toChuc, "gdc-" + ma, yeuCauCoc);

        long giaoDichPayos = jdbc.queryForObject("INSERT INTO PAYOS_GIAO_DICH(to_chuc_id, ma_giao_dich, yeu_cau_id, nguon, ket_qua, thanh_toan_id, du_lieu) VALUES (?, ?, ?, 'WEBHOOK', 'DA_GHI', ?, '{}'::jsonb) RETURNING id", Long.class, toChuc, "gd-" + ma, yeuCauPayos, thanhToanId);
        jdbc.update("INSERT INTO YEU_CAU_PAYOS_CHI_TIET(yeu_cau_id, giao_dich_id, hoa_don_id, to_chuc_id, so_tien_yeu_cau, so_tien_da_ghi, thanh_toan_id, trang_thai) VALUES (?, ?, ?, ?, 1000, 1000, ?, 'DA_GHI')",
                yeuCauPayos, giaoDichPayos, hoaDon, toChuc, thanhToanId);

        jdbc.update("INSERT INTO DONG_HO_TO_CHUC(to_chuc_id, so_ngay_lech) VALUES (?, 5)", toChuc);
        jdbc.update("INSERT INTO NHAT_KY_THAO_TAC(to_chuc_id, nguoi_dung_id, toa_nha_id, phong_id, dich_vu_id, hanh_dong, doi_tuong) VALUES (?, ?, ?, ?, ?, 'TEST', 'PHONG')",
                toChuc, ql, toa, phong, dv);
        return toChuc;
    }

    @Test
    void xoaA_khongDungB_vaSachA() {
        long tkChung = TaiKhoanThu.taoTaiKhoan(jdbc, "Dung chung", "0980000001", "x");
        napDuLieuToChuc("hop-cat-2", "0982", tkChung);
        Map<String, String> truoc = bamMoiBang();

        long idA = napDuLieuToChuc("hop-cat-1", "0981", tkChung);
        assertThat(bamMoiBang()).isNotEqualTo(truoc);

        repo.xoa(idA);

        assertThat(bamMoiBang()).isEqualTo(truoc);
    }

    @Test
    void tuChoiToChucThat() {
        long idThat = jdbc.queryForObject(
                "INSERT INTO TO_CHUC(ma, ten, trang_thai) VALUES ('cong-ty-that', 'Cong ty that', 'HOAT_DONG') RETURNING id",
                Long.class
        );
        assertThatThrownBy(() -> repo.xoa(idThat)).isInstanceOf(DataAccessException.class);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM TO_CHUC WHERE id = ?", Long.class, idThat)).isEqualTo(1L);
    }

    @Test
    void appKhongCoQuyenGoi() throws SQLException {
        long idA = jdbc.queryForObject(
                "INSERT INTO TO_CHUC(ma, ten, trang_thai) VALUES ('hop-cat-9', 'Hop 9', 'HOAT_DONG') RETURNING id",
                Long.class
        );
        jdbc.execute("""
                DO $$
                BEGIN
                    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_khong_quyen_xoa') THEN
                        CREATE ROLE app_khong_quyen_xoa LOGIN NOSUPERUSER PASSWORD 'thu_khong_quyen';
                    END IF;
                    GRANT USAGE ON SCHEMA public TO app_khong_quyen_xoa;
                END $$;
                """);
        try (var conn = DriverManager.getConnection(POSTGRES.getJdbcUrl(), "app_khong_quyen_xoa", "thu_khong_quyen");
             var st = conn.prepareStatement("SELECT xoa_to_chuc(?)")) {
            st.setLong(1, idA);
            assertThatThrownBy(st::execute)
                    .isInstanceOf(SQLException.class)
                    .hasMessageContaining("permission denied");
        }
    }
}
