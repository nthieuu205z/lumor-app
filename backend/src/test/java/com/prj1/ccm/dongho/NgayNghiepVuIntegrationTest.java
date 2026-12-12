package com.prj1.ccm.dongho;

import com.prj1.ccm.auth.JwtTokenService;
import com.prj1.ccm.auth.NguoiDungRepository;
import com.prj1.ccm.support.HaiToChucFixture;
import com.prj1.ccm.support.TestPostgres;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@Testcontainers
@SpringBootTest(properties = {"lumor.demo.bat=true", "app.nhac-tien.enabled=false"})
@AutoConfigureMockMvc
class NgayNghiepVuIntegrationTest {
    @Container
    static final TestPostgres POSTGRES = new TestPostgres("postgres:17-alpine");

    @DynamicPropertySource
    static void ds(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        r.add("spring.datasource.username", POSTGRES::getUsername);
        r.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired ObjectMapper json;
    @Autowired JwtTokenService tokens;
    @Autowired NguoiDungRepository thanhVienRepo;
    @Autowired DongHoNghiepVu dongHo;
    @Autowired DongHoToChucRepository dongHoRepo;

    private HaiToChucFixture fx;

    @AfterEach
    void don() {
        DongHoNghiepVu.xoaToChuc();
        if (fx != null) {
            dongHo.khoiPhuc(fx.a.id());
            dongHo.khoiPhuc(fx.b.id());
        }
    }

    private void chuanBiHaiToChucVaTuaA() {
        fx = new HaiToChucFixture(jdbc, tokens, thanhVienRepo);
        LocalDate ngayA = LocalDate.now(DongHoNghiepVu.gioThat(dongHo)).plusDays(13);
        int lech = dongHo.tuaToi(fx.a.id(), ngayA);
        dongHoRepo.luu(fx.a.id(), lech);
    }

    private LocalDate ngayThat() {
        return LocalDate.now(DongHoNghiepVu.gioThat(dongHo));
    }

    @Test
    void thuTien_bienLaiVaThoiDiemTheoNgayNghiepVu() throws Exception {
        chuanBiHaiToChucVaTuaA();
        LocalDate ngayA = dongHo.homNay(fx.a.id());
        String ymdA = ngayA.format(DateTimeFormatter.BASIC_ISO_DATE);
        String qlA = fx.token(fx.a.thanhVien().get("QL"));

        mvc.perform(post("/api/toa-nha/" + fx.a.toaNhaId() + "/ky-thanh-toan/" + fx.a.kyId() + "/hoa-don/" + fx.a.hoaDonId() + "/thanh-toan")
                        .header("Authorization", "Bearer " + qlA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "soTien", "500000",
                                "hinhThuc", "TIEN_MAT",
                                "ngayThu", ngayA.toString()
                        ))))
                .andExpect(status().isCreated());

        Map<String, Object> row = jdbc.queryForMap(
                "SELECT ma_bien_lai, ((thoi_diem_tao AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS ngay_tao FROM THANH_TOAN WHERE hoa_don_id = ? ORDER BY id DESC LIMIT 1",
                fx.a.hoaDonId());
        assertThat((String) row.get("ma_bien_lai")).startsWith("TT-" + ymdA + "-");
        assertThat(((java.sql.Date) row.get("ngay_tao")).toLocalDate()).isEqualTo(ngayA);
    }

    @Test
    void thuCoc_yeuCauSuaChua_taiSan_chiSoDungChung_baoDaChuyen() throws Exception {
        chuanBiHaiToChucVaTuaA();
        LocalDate ngayA = dongHo.homNay(fx.a.id());
        String ymdA = ngayA.format(DateTimeFormatter.BASIC_ISO_DATE);
        String ymA = ngayA.format(DateTimeFormatter.ofPattern("yyyyMM"));
        String qlA = fx.token(fx.a.thanhVien().get("QL"));
        String chuA = fx.token(fx.a.thanhVien().get("CHU"));
        String ntA = fx.token(fx.a.thanhVien().get("NT"));

        // 1. Thu cọc -> ma_bien_lai chứa YYYYMMDD của ngày A
        mvc.perform(post("/api/hop-dong/" + fx.a.hopDongId() + "/giao-dich-coc")
                        .header("Authorization", "Bearer " + qlA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "soTien", "100000",
                                "ngay", ngayA.toString(),
                                "lyDo", "Coc bo sung"
                        ))))
                .andExpect(status().isCreated());
        String maCoc = jdbc.queryForObject(
                "SELECT ma_bien_lai FROM GIAO_DICH_COC WHERE hop_dong_id = ? ORDER BY id DESC LIMIT 1",
                String.class, fx.a.hopDongId());
        assertThat(maCoc).startsWith("COC-" + ymdA + "-");

        // 2. Yêu cầu sửa chữa -> ma_yeu_cau chứa YYYYMM của ngày A
        mvc.perform(post("/api/yeu-cau-sua-chua")
                        .header("Authorization", "Bearer " + qlA)
                        .param("phongId", String.valueOf(fx.a.phongId()))
                        .param("hangMuc", "Dien")
                        .param("moTa", "Hong cong tac")
                        .param("mucDo", "THUONG"))
                .andExpect(status().isCreated());
        String maSc = jdbc.queryForObject(
                "SELECT ma_yeu_cau FROM YEU_CAU_SUA_CHUA WHERE phong_id = ? ORDER BY id DESC LIMIT 1",
                String.class, fx.a.phongId());
        assertThat(maSc).startsWith("SC-" + ymA + "-");

        // 3. Tài sản phòng -> ngay_lap = ngày A
        mvc.perform(post("/api/phong/" + fx.a.phongId() + "/tai-san")
                        .header("Authorization", "Bearer " + qlA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "tenTaiSan", "Ban lam viec",
                                "loaiTaiSan", "NOI_THAT",
                                "soLuong", 1
                        ))))
                .andExpect(status().isCreated());
        LocalDate ngayLapTs = jdbc.queryForObject(
                "SELECT ngay_lap FROM TAI_SAN_PHONG WHERE phong_id = ? ORDER BY id DESC LIMIT 1",
                LocalDate.class, fx.a.phongId());
        assertThat(ngayLapTs).isEqualTo(ngayA);

        // 4. Chỉ số dùng chung (insert + upsert update) -> thoi_diem_ghi theo ngày A
        mvc.perform(post("/api/cong-to-dung-chung/ghi-chi-so")
                        .header("Authorization", "Bearer " + qlA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "diemDoId", fx.a.phu("diemDoId"),
                                "kyId", fx.a.kyId(),
                                "chiSoDau", 0,
                                "chiSoCuoi", 120,
                                "coThayCongTo", false
                        ))))
                .andExpect(status().isOk());
        mvc.perform(post("/api/cong-to-dung-chung/ghi-chi-so")
                        .header("Authorization", "Bearer " + qlA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "diemDoId", fx.a.phu("diemDoId"),
                                "kyId", fx.a.kyId(),
                                "chiSoDau", 0,
                                "chiSoCuoi", 125,
                                "coThayCongTo", false
                        ))))
                .andExpect(status().isOk());
        LocalDate ngayGhiChung = jdbc.queryForObject(
                "SELECT (thoi_diem_ghi AT TIME ZONE 'Asia/Ho_Chi_Minh')::date FROM CHI_SO_DUNG_CHUNG WHERE diem_do_id = ? AND ky_id = ?",
                LocalDate.class, fx.a.phu("diemDoId"), fx.a.kyId());
        assertThat(ngayGhiChung).isEqualTo(ngayA);

        // 5. Báo đã chuyển -> bao_luc theo ngày A
        mvc.perform(post("/api/cong/hoa-don/" + fx.a.hoaDonId() + "/bao-da-chuyen")
                        .header("Authorization", "Bearer " + ntA))
                .andExpect(status().isOk());
        LocalDate ngayBao = jdbc.queryForObject(
                "SELECT (bao_luc AT TIME ZONE 'Asia/Ho_Chi_Minh')::date FROM BAO_DA_CHUYEN WHERE hoa_don_id = ?",
                LocalDate.class, fx.a.hoaDonId());
        assertThat(ngayBao).isEqualTo(ngayA);

        // 6. Tạo toà nhà mới -> pccc_ngay_kiem_tra_tiep = ngày A
        String maToaMoi = "TM-" + UUID.randomUUID().toString().substring(0, 6);
        mvc.perform(post("/api/toa-nha")
                        .header("Authorization", "Bearer " + chuA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "maToa", maToaMoi,
                                "ten", "Toa moi A",
                                "diaChi", "HN",
                                "soTang", 3,
                                "ngayChotSo", 25,
                                "soNgayHanTt", 7,
                                "maNganHang", "970422",
                                "tkNganHang", "000000000101",
                                "nguongThatThoat", "100000",
                                "batBuocAnhCongTo", false
                        ))))
                .andExpect(status().isCreated());
        LocalDate pcccMoi = jdbc.queryForObject(
                "SELECT pccc_ngay_kiem_tra_tiep FROM TOA_NHA WHERE ma_toa = ?",
                LocalDate.class, maToaMoi);
        assertThat(pcccMoi).isEqualTo(ngayA);
    }

    @Test
    void toChucB_vanNgayThat() throws Exception {
        chuanBiHaiToChucVaTuaA();
        LocalDate ngayB = ngayThat();
        String ymdB = ngayB.format(DateTimeFormatter.BASIC_ISO_DATE);
        String qlB = fx.token(fx.b.thanhVien().get("QL"));
        String ntB = fx.token(fx.b.thanhVien().get("NT"));

        mvc.perform(post("/api/toa-nha/" + fx.b.toaNhaId() + "/ky-thanh-toan/" + fx.b.kyId() + "/hoa-don/" + fx.b.hoaDonId() + "/thanh-toan")
                        .header("Authorization", "Bearer " + qlB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "soTien", "500000",
                                "hinhThuc", "TIEN_MAT",
                                "ngayThu", ngayB.toString()
                        ))))
                .andExpect(status().isCreated());
        Map<String, Object> ttB = jdbc.queryForMap(
                "SELECT ma_bien_lai, ((thoi_diem_tao AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS ngay_tao FROM THANH_TOAN WHERE hoa_don_id = ? ORDER BY id DESC LIMIT 1",
                fx.b.hoaDonId());
        assertThat((String) ttB.get("ma_bien_lai")).startsWith("TT-" + ymdB + "-");
        assertThat(((java.sql.Date) ttB.get("ngay_tao")).toLocalDate()).isEqualTo(ngayB);

        mvc.perform(post("/api/phong/" + fx.b.phongId() + "/tai-san")
                        .header("Authorization", "Bearer " + qlB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "tenTaiSan", "Ghe B",
                                "loaiTaiSan", "NOI_THAT",
                                "soLuong", 1
                        ))))
                .andExpect(status().isCreated());
        LocalDate tsB = jdbc.queryForObject(
                "SELECT ngay_lap FROM TAI_SAN_PHONG WHERE phong_id = ? ORDER BY id DESC LIMIT 1",
                LocalDate.class, fx.b.phongId());
        assertThat(tsB).isEqualTo(ngayB);

        mvc.perform(post("/api/cong/hoa-don/" + fx.b.hoaDonId() + "/bao-da-chuyen")
                        .header("Authorization", "Bearer " + ntB))
                .andExpect(status().isOk());
        LocalDate baoB = jdbc.queryForObject(
                "SELECT (bao_luc AT TIME ZONE 'Asia/Ho_Chi_Minh')::date FROM BAO_DA_CHUYEN WHERE hoa_don_id = ?",
                LocalDate.class, fx.b.hoaDonId());
        assertThat(baoB).isEqualTo(ngayB);
    }

    @Test
    void taoHoaDonThang_theoKyCuaNgayNghiepVu() throws Exception {
        chuanBiHaiToChucVaTuaA();
        LocalDate ngayA = dongHo.homNay(fx.a.id());
        String qlA = fx.token(fx.a.thanhVien().get("QL"));

        long toa2 = jdbc.queryForObject(
                "INSERT INTO TOA_NHA(to_chuc_id, ma_toa, ten, dia_chi, so_tang, ngay_chot_so, so_ngay_han_tt, tk_ngan_hang, nguong_that_thoat, ma_ngan_hang) "
                        + "VALUES (?, ?, 'Toa ky A', 'HN', 2, 28, 7, '9704000000000001', 100000, '970422') RETURNING id",
                Long.class, fx.a.id(), "T2-" + UUID.randomUUID().toString().substring(0, 5));
        jdbc.update("INSERT INTO PHAN_QUYEN_TOA(nguoi_dung_id, toa_nha_id) VALUES (?, ?)", fx.a.thanhVien().get("QL"), toa2);
        long phong2 = jdbc.queryForObject(
                "INSERT INTO PHONG(toa_nha_id, so_phong, tang, dien_tich, suc_chua, gia_thue_mac_dinh, loai_phong, trang_thai) "
                        + "VALUES (?, '201', 2, 20, 2, 3200000, 'Studio', 'DANG_THUE') RETURNING id", Long.class, toa2);
        jdbc.update(
                "INSERT INTO HOP_DONG(phong_id, nguoi_thue_id, ngay_bat_dau, ngay_ket_thuc, gia_thue, tien_coc, so_ngay_bao_truoc, trang_thai) "
                        + "VALUES (?, ?, ?, ?, 3200000, 3200000, 30, 'HIEU_LUC')",
                phong2, fx.a.nguoiThueId(), ngayA.withDayOfMonth(1), ngayA.plusMonths(12));
        long kyMoi = jdbc.queryForObject(
                "INSERT INTO KY_THANH_TOAN(toa_nha_id, nam, thang, ngay_bat_dau, ngay_ket_thuc, trang_thai) "
                        + "VALUES (?, ?, ?, ?, ?, 'DANG_MO') RETURNING id",
                Long.class, toa2, ngayA.getYear(), ngayA.getMonthValue(),
                ngayA.withDayOfMonth(1), ngayA.withDayOfMonth(ngayA.lengthOfMonth()));

        mvc.perform(post("/api/toa-nha/" + toa2 + "/ky-thanh-toan/" + kyMoi + "/hoa-don/tao-hang-loat")
                        .header("Authorization", "Bearer " + qlA))
                .andExpect(status().isOk());

        LocalDate ngayPhatHanh = jdbc.queryForObject(
                "SELECT ngay_phat_hanh FROM HOA_DON WHERE ky_id = ? ORDER BY id DESC LIMIT 1",
                LocalDate.class, kyMoi);
        assertThat(ngayPhatHanh).isEqualTo(ngayA);
    }
}
