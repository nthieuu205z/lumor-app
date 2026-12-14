package com.prj1.ccm.support;

import com.prj1.ccm.auth.JwtTokenService;
import com.prj1.ccm.auth.NguoiDungRepository;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Hai tổ chức A, B có dữ liệu thật + 8 danh tính thử cho mỗi tổ chức (spec §5.4).
 * Mọi chuỗi của tổ chức X mang dấu {@code ORG_X_MARKER}. Tài khoản hai nơi M1..M4 có thành viên ở cả A và B;
 * dữ liệu của X được gắn cho thành viên X của M1..M4 (quyền toà, thợ xử lý, người nhận thông báo, hồ sơ người thuê).
 */
public final class HaiToChucFixture {
    private static final AtomicLong SO = new AtomicLong(100_000);

    /** Một tổ chức. {@code thanhVien}: CHU, QL, THO, NT (chỉ thuộc tổ chức này), M1..M4 (thành viên của tài khoản hai nơi). */
    public record ToChuc(String nhan, long id, long toaNhaId, long phongId, long phong2Id, long dichVuId, long kyId,
                         long nguoiThueId, long hopDongId, long hoaDonId, long yeuCauId, long thongBaoChungId,
                         String maThongBao, long thongBaoId, Map<String, Long> thanhVien, Map<String, Long> phu) {
        public String marker() {
            return "ORG_" + nhan + "_MARKER";
        }

        /** Id các thực thể phụ (taiSanId, anhNguoiThueId, anhPhongId, anhYeuCauId, thanhToanId, baoGiaId, canhBaoId, lichHenId, nguoiOCungId,
         *  pcccThietBiId, pcccHoSoId, bangGiaPhongId, diemDoId, maThamGiaId). */
        public long phu(String ten) {
            return phu.get(ten);
        }
    }

    public final ToChuc a;
    public final ToChuc b;

    private final JdbcTemplate jdbc;
    private final JwtTokenService tokens;
    private final NguoiDungRepository thanhVienRepo;

    public HaiToChucFixture(JdbcTemplate jdbc, JwtTokenService tokens, NguoiDungRepository thanhVienRepo) {
        this.jdbc = jdbc;
        this.tokens = tokens;
        this.thanhVienRepo = thanhVienRepo;
        long m1 = TaiKhoanThu.taoTaiKhoan(jdbc, "M1", sdt(), "x");
        long m2 = TaiKhoanThu.taoTaiKhoan(jdbc, "M2", sdt(), "x");
        long m3 = TaiKhoanThu.taoTaiKhoan(jdbc, "M3", sdt(), "x");
        long m4 = TaiKhoanThu.taoTaiKhoan(jdbc, "M4", sdt(), "x");
        long[] hai = {m1, m2, m3, m4};
        // M4: NGUOI_THUE ở A + CHU ở B; M1 QL/QL, M2 THO/THO, M3 NT/NT
        this.a = dung("A", hai, new String[]{"QUAN_LY", "THO", "NGUOI_THUE", "NGUOI_THUE"});
        this.b = dung("B", hai, new String[]{"QUAN_LY", "THO", "NGUOI_THUE", "CHU"});
    }

    /** Token của thành viên (tổ chức đang chọn = tổ chức của thành viên đó). */
    public String token(long thanhVienId) {
        return tokens.createToken(thanhVienRepo.findThanhVienChoXacThuc(thanhVienId).orElseThrow());
    }

    /** 8 danh tính của một tổ chức, theo tên. */
    public Map<String, String> danhTinh(ToChuc t) {
        Map<String, String> r = new LinkedHashMap<>();
        t.thanhVien().forEach((ten, id) -> r.put(ten + "_" + t.nhan(), token(id)));
        return r;
    }

    private ToChuc dung(String nhan, long[] hai, String[] vaiHaiNoi) {
        String mk = "ORG_" + nhan + "_MARKER";
        long toChuc = jdbc.queryForObject("INSERT INTO TO_CHUC(ma, ten, trang_thai) VALUES (?, ?, 'HOAT_DONG') RETURNING id",
                Long.class, "to-" + UUID.randomUUID().toString().substring(0, 8), "To chuc " + mk);
        long toa = jdbc.queryForObject(
                "INSERT INTO TOA_NHA(to_chuc_id, ma_toa, ten, dia_chi, so_tang, ngay_chot_so, so_ngay_han_tt, tk_ngan_hang, nguong_that_thoat, ma_ngan_hang) "
                        + "VALUES (?, ?, ?, 'HN', 3, 25, 7, '9704000000000001', 100000, '970422') RETURNING id",
                Long.class, toChuc, "T" + nhan, "Toa " + mk);
        long phong = phong(toa, nhan + "101");
        long phong2 = phong(toa, nhan + "102");
        long dichVu = jdbc.queryForObject(
                "INSERT INTO DICH_VU (toa_nha_id, ten, cach_tinh, che_do_gia, don_vi, la_dien, dang_su_dung) "
                        + "VALUES (?, ?, 'CO_DINH', 'CO_DINH', 'thang', FALSE, TRUE) RETURNING id", Long.class, toa, "Dich vu " + mk);
        long ky = jdbc.queryForObject(
                "INSERT INTO KY_THANH_TOAN(toa_nha_id, nam, thang, ngay_bat_dau, ngay_ket_thuc, trang_thai) "
                        + "VALUES (?, 2040, 1, DATE '2040-01-01', DATE '2040-01-31', 'DANG_MO') RETURNING id", Long.class, toa);

        Map<String, Long> tv = new LinkedHashMap<>();
        tv.put("CHU", TaiKhoanThu.tao(jdbc, "CHU", toChuc));
        tv.put("QL", TaiKhoanThu.tao(jdbc, "QUAN_LY", toChuc));
        tv.put("THO", TaiKhoanThu.tao(jdbc, "THO", toChuc));
        long ntRieng = nguoiThue(toChuc, mk + " rieng");
        long ntM3 = nguoiThue(toChuc, mk + " M3");
        long ntM4 = nguoiThue(toChuc, mk + " M4");
        tv.put("NT", TaiKhoanThu.tao(jdbc, "NGUOI_THUE", toChuc, "x", ntRieng));
        for (int i = 0; i < 4; i++) {
            Long nt = null;
            if (i == 2) nt = ntM3;
            if (i == 3 && "NGUOI_THUE".equals(vaiHaiNoi[3])) nt = ntM4;
            tv.put("M" + (i + 1), TaiKhoanThu.them(jdbc, hai[i], vaiHaiNoi[i], toChuc, nt));
        }
        // quyền toà: nhân viên có quyền toà của tổ chức mình (QL, M1); QL thứ hai không có (dùng cho lượt 403)
        jdbc.update("INSERT INTO PHAN_QUYEN_TOA(nguoi_dung_id, toa_nha_id) VALUES (?, ?)", tv.get("QL"), toa);
        jdbc.update("INSERT INTO PHAN_QUYEN_TOA(nguoi_dung_id, toa_nha_id) VALUES (?, ?)", tv.get("M1"), toa);

        long hopDong = hopDong(phong, ntRieng);
        hopDong(phong2, ntM3);
        long hoaDon = jdbc.queryForObject(
                "INSERT INTO HOA_DON(to_chuc_id, ma_hoa_don, ky_id, hop_dong_id, ngay_phat_hanh, han_thanh_toan, tong_tien, trang_thai) "
                        + "VALUES (?, ?, ?, ?, DATE '2040-01-05', DATE '2040-01-12', 3000000, 'DA_PHAT_HANH') RETURNING id",
                Long.class, toChuc, "HD-" + mk, ky, hopDong);
        long yeuCau = jdbc.queryForObject(
                "INSERT INTO YEU_CAU_SUA_CHUA(phong_id, nguoi_tao_id, nguoi_xu_ly_id, hang_muc, mo_ta, muc_do, trang_thai) "
                        + "VALUES (?, ?, ?, 'Dien', ?, 'THUONG', 'DANG_XU_LY') RETURNING id",
                Long.class, phong, tv.get("QL"), tv.get("M2"), "Su co " + mk);
        String ma = UUID.randomUUID().toString();
        long thongBao = jdbc.queryForObject("INSERT INTO THONG_BAO(ma_tham_chieu, nguoi_nhan_id, doi_tuong_loai, doi_tuong_id, tieu_de, noi_dung) "
                + "VALUES (?::uuid, ?, 'YEU_CAU_SUA_CHUA', ?, ?, ?) RETURNING id", Long.class, ma, tv.get("M1"), yeuCau, "Thong bao " + mk, "Noi dung " + mk);
        long chung = jdbc.queryForObject(
                "INSERT INTO THONG_BAO_CHUNG(ma_tham_chieu, nguoi_gui_id, toa_nha_id, pham_vi, tieu_de, noi_dung, het_han_luc, khoa_chong_lap, "
                        + "dau_vao_hash, so_nguoi_nhan, so_phong_nhan, so_phong_khong_co_tai_khoan) "
                        + "VALUES (?::uuid, ?, ?, 'TOA_NHA', ?, ?, now() + interval '30 days', ?, repeat('a', 64), 1, 1, 0) RETURNING id",
                Long.class, UUID.randomUUID().toString(), tv.get("QL"), toa, "Chung " + mk, "Noi dung " + mk, "k-" + mk);
        jdbc.update("INSERT INTO GHI_CHU_LIEN_HE(nguoi_thue_id, nguoi_tao_id, kenh, noi_dung) VALUES (?, ?, 'GOI', ?)",
                ntRieng, tv.get("QL"), "Ghi chu " + mk);
        Map<String, Long> phu = new LinkedHashMap<>();
        phu.put("taiSanId", jdbc.queryForObject("INSERT INTO TAI_SAN_PHONG(phong_id, ten_tai_san, ghi_chu) VALUES (?, ?, ?) RETURNING id", Long.class,
                phong, "Tai san " + mk, "Ghi chu " + mk));
        phu.put("anhNguoiThueId", anh("NGUOI_THUE", ntRieng, mk));
        phu.put("anhPhongId", anh("PHONG", phong, mk));
        phu.put("anhYeuCauId", anh("YEU_CAU_SUA_CHUA", yeuCau, mk));
        phu.put("thanhToanId", jdbc.queryForObject("INSERT INTO THANH_TOAN(hoa_don_id, so_tien, loai, hinh_thuc, ngay_thu, nguoi_thu_id) "
                + "VALUES (?, 1000000, 'THU', 'TIEN_MAT', DATE '2040-01-06', ?) RETURNING id", Long.class, hoaDon, tv.get("QL")));
        phu.put("baoGiaId", jdbc.queryForObject("INSERT INTO BAO_GIA_SUA_CHUA(ma_bao_gia, yeu_cau_id, trang_thai, tong_tien, mo_ta, nguoi_tao_id) "
                + "VALUES (?, ?, 'CHO_DUYET', 500000, ?, ?) RETURNING id", Long.class, "BG-" + UUID.randomUUID().toString().substring(0, 12), yeuCau, "Bao gia " + mk, tv.get("M2")));
        phu.put("canhBaoId", jdbc.queryForObject("INSERT INTO CANH_BAO_TIEU_THU(toa_nha_id, phong_id, ky_id, loai_dich_vu, loai_canh_bao, ly_do) "
                + "VALUES (?, ?, ?, 'DIEN', 'TIEU_THU_TANG_CAO', ?) RETURNING id", Long.class, toa, phong, ky, "Canh bao " + mk));
        phu.put("lichHenId", jdbc.queryForObject("INSERT INTO LICH_HEN_XEM_PHONG(ho_ten, so_dien_thoai, phong_id, toa_nha_id, thoi_gian_hen, ghi_chu) "
                + "VALUES (?, '0911000000', ?, ?, TIMESTAMP '2040-02-01 09:00', ?) RETURNING id", Long.class, "Khach hen " + mk, phong, toa, "Ghi chu hen " + mk));
        long ntO = nguoiThue(toChuc, mk + " o cung");
        phu.put("nguoiOCungId", jdbc.queryForObject("INSERT INTO NGUOI_O_CUNG(hop_dong_id, nguoi_thue_id, quan_he, tu_ngay, trang_thai) "
                + "VALUES (?, ?, ?, DATE '2040-01-02', 'CHO_DUYET') RETURNING id", Long.class, hopDong, ntO, "Ban be " + mk));
        phu.put("pcccThietBiId", jdbc.queryForObject("INSERT INTO PCCC_THIET_BI(toa_nha_id, ten, vi_tri, han_kiem_dinh) VALUES (?, ?, ?, DATE '2041-01-01') RETURNING id",
                Long.class, toa, "Binh chua chay " + mk, "Tang 1 " + mk));
        phu.put("pcccHoSoId", jdbc.queryForObject("INSERT INTO PCCC_HO_SO(toa_nha_id, phan_loai, ten, ten_tep, loai_noi_dung, du_lieu, nguoi_tao_id) "
                + "VALUES (?, 'BAO_HIEM', ?, 'bao-hiem.pdf', 'application/pdf', ?, ?) RETURNING id", Long.class, toa, "Ho so " + mk, "%PDF-1.4 ".getBytes(), tv.get("CHU")));
        phu.put("bangGiaPhongId", jdbc.queryForObject("INSERT INTO BANG_GIA_PHONG(phong_id, dich_vu_id, don_gia, ngay_hieu_luc, nguoi_tao_id) "
                + "VALUES (?, ?, 1000, DATE '2040-01-01', ?) RETURNING id", Long.class, phong, dichVu, tv.get("QL")));
        phu.put("diemDoId", jdbc.queryForObject("INSERT INTO DIEM_DO_DUNG_CHUNG(toa_nha_id, ma_cong_to, ten_cong_to, loai_dich_vu, don_vi, loai_diem_do, khu_vuc) "
                + "VALUES (?, ?, ?, 'DIEN', 'kWh', 'TONG', 'TONG_TOA_NHA') RETURNING id", Long.class, toa, "CT-" + nhan, "Cong to " + mk));
        phu.put("maThamGiaId", jdbc.queryForObject("INSERT INTO MA_THAM_GIA(to_chuc_id, ma_hash, ma_cuoi, vai_tro, can_duyet, so_lan_toi_da, het_han, ghi_chu, tao_boi_id) "
                + "VALUES (?, ?, 'ABCD', 'THO', FALSE, 1, now() + interval '7 days', ?, ?) RETURNING id", Long.class, toChuc,
                UUID.randomUUID().toString().replace("-", "") + UUID.randomUUID().toString().replace("-", ""), "Ma " + mk, tv.get("CHU")));
        return new ToChuc(nhan, toChuc, toa, phong, phong2, dichVu, ky, ntRieng, hopDong, hoaDon, yeuCau, chung, ma, thongBao, tv, phu);
    }

    private long anh(String loai, long doiTuongId, String mk) {
        return jdbc.queryForObject("INSERT INTO ANH_DINH_KEM(doi_tuong_loai, doi_tuong_id, khoa_luu_tru, ghi_chu, loai_noi_dung, kich_thuoc) "
                + "VALUES (?, ?, ?, ?, 'image/png', 10) RETURNING id", Long.class, loai, doiTuongId, "fixture/" + UUID.randomUUID(), "Anh " + mk);
    }

    private String sdt() {
        return "0966" + SO.incrementAndGet();
    }

    private long phong(long toa, String so) {
        return jdbc.queryForObject(
                "INSERT INTO PHONG(toa_nha_id, so_phong, tang, dien_tich, suc_chua, gia_thue_mac_dinh, loai_phong, trang_thai) "
                        + "VALUES (?, ?, 1, 20, 4, 3000000, 'Studio', 'TRONG') RETURNING id", Long.class, toa, so);
    }

    private long nguoiThue(long toChuc, String hoTen) {
        return jdbc.queryForObject(
                "INSERT INTO NGUOI_THUE(to_chuc_id, ho_ten, ngay_sinh, so_dien_thoai, so_giay_to, que_quan) "
                        + "VALUES (?, ?, DATE '1999-01-01', '0908000000', ?, 'Thanh Hoa') RETURNING id",
                Long.class, toChuc, hoTen, "GT" + UUID.randomUUID().toString().replace("-", "").substring(0, 12));
    }

    private long hopDong(long phong, long nguoiThue) {
        return jdbc.queryForObject(
                "INSERT INTO HOP_DONG(phong_id, nguoi_thue_id, ngay_bat_dau, ngay_ket_thuc, gia_thue, tien_coc, so_ngay_bao_truoc, trang_thai) "
                        + "VALUES (?, ?, DATE '2040-01-01', DATE '2041-01-01', 3000000, 3000000, 30, 'HIEU_LUC') RETURNING id",
                Long.class, phong, nguoiThue);
    }
}
