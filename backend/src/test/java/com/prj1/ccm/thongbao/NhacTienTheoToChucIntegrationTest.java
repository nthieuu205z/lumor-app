package com.prj1.ccm.thongbao;

import com.prj1.ccm.auth.JwtTokenService;
import com.prj1.ccm.auth.NguoiDungRepository;
import com.prj1.ccm.dongho.DongHoNghiepVu;
import com.prj1.ccm.dongho.DongHoToChucRepository;
import com.prj1.ccm.support.HaiToChucFixture;
import com.prj1.ccm.support.TestPostgres;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;

@Testcontainers
@SpringBootTest(properties = {"lumor.demo.bat=true", "app.nhac-tien.enabled=false"})
class NhacTienTheoToChucIntegrationTest {
    @Container
    static final TestPostgres POSTGRES = new TestPostgres("postgres:17-alpine");

    @DynamicPropertySource
    static void ds(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        r.add("spring.datasource.username", POSTGRES::getUsername);
        r.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Autowired JdbcTemplate jdbc;
    @Autowired JwtTokenService tokens;
    @Autowired NguoiDungRepository thanhVienRepo;
    @Autowired DongHoNghiepVu dongHo;
    @Autowired DongHoToChucRepository dongHoRepo;
    @Autowired NhacTienService nhacTienService;
    @Autowired NhacTienRepository nhacTienRepo;
    @Autowired ThongBaoRepository thongBaoRepo;
    @Autowired PlatformTransactionManager txManager;

    private HaiToChucFixture fx;

    @BeforeEach
    void chuanBi() {
        jdbc.update("DELETE FROM NHAT_KY_NHAC_TIEN");
        jdbc.update("DELETE FROM NHAC_TIEN_MOC");
        jdbc.update("UPDATE HOA_DON SET trang_thai = 'DA_HUY' WHERE trang_thai <> 'DA_HUY'");
        fx = new HaiToChucFixture(jdbc, tokens, thanhVienRepo);
    }

    @AfterEach
    void don() {
        DongHoNghiepVu.xoaToChuc();
        if (fx != null) {
            dongHo.khoiPhuc(fx.a.id());
            dongHo.khoiPhuc(fx.b.id());
        }
    }

    private LocalDate ngayThat() {
        return LocalDate.now(DongHoNghiepVu.gioThat(dongHo));
    }

    private void datHanVaHopDong(HaiToChucFixture.ToChuc tc, LocalDate hanThanhToan, LocalDate tuNgay, LocalDate denNgay) {
        jdbc.update("UPDATE HOP_DONG SET ngay_bat_dau = ?, ngay_ket_thuc = ? WHERE id = ?",
                java.sql.Date.valueOf(tuNgay), java.sql.Date.valueOf(denNgay), tc.hopDongId());
        jdbc.update("UPDATE HOA_DON SET han_thanh_toan = ?, ngay_phat_hanh = ? WHERE id = ?",
                java.sql.Date.valueOf(hanThanhToan), java.sql.Date.valueOf(tuNgay), tc.hoaDonId());
    }

    private void tua(Long toChucId, LocalDate ngayDich) {
        int lech = dongHo.tuaToi(toChucId, ngayDich);
        dongHoRepo.luu(toChucId, lech);
    }

    private int soMoc(Long hoaDonId) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM NHAC_TIEN_MOC WHERE hoa_don_id = ?", Integer.class, hoaDonId);
    }

    @Test
    void tuaToChucA_chiSinhNhacChoA() {
        LocalDate homNay = ngayThat();
        LocalDate hanD = homNay.plusDays(10);
        datHanVaHopDong(fx.a, hanD, homNay.minusMonths(1), homNay.plusYears(1));
        datHanVaHopDong(fx.b, hanD, homNay.minusMonths(1), homNay.plusYears(1));

        tua(fx.a.id(), hanD.plusDays(5));
        nhacTienService.xuLy();

        assertThat(soMoc(fx.a.hoaDonId())).isGreaterThan(0);
        assertThat(soMoc(fx.b.hoaDonId())).isZero();
    }

    @Test
    void tuaQuaThangSinhNhacDungHoaDon() {
        LocalDate homNay = ngayThat();
        int nam12 = homNay.getMonthValue() == 12 && homNay.getDayOfMonth() > 12
                ? homNay.getYear() + 1
                : homNay.getYear();
        LocalDate moc1212 = LocalDate.of(nam12, 12, 12);
        LocalDate hanCuoiThang12 = LocalDate.of(nam12, 12, 31);
        LocalDate ngay10Thang1 = LocalDate.of(nam12 + 1, 1, 10);

        datHanVaHopDong(fx.a, hanCuoiThang12, LocalDate.of(nam12, 12, 1), ngay10Thang1.plusYears(1));
        datHanVaHopDong(fx.b, ngay10Thang1.plusMonths(6), homNay.minusMonths(1), ngay10Thang1.plusYears(1));

        if (moc1212.isAfter(homNay)) {
            tua(fx.a.id(), moc1212);
        }
        nhacTienService.xuLy();
        assertThat(soMoc(fx.a.hoaDonId())).isZero();

        tua(fx.a.id(), ngay10Thang1);
        nhacTienService.xuLy();
        assertThat(soMoc(fx.a.hoaDonId())).isGreaterThan(0);
    }

    @Test
    void xuLyToChuc_chiChamToChucDo() {
        LocalDate homNay = ngayThat();
        LocalDate hanQuaHan = homNay.minusDays(5);
        datHanVaHopDong(fx.a, hanQuaHan, homNay.minusMonths(2), homNay.plusYears(1));
        datHanVaHopDong(fx.b, hanQuaHan, homNay.minusMonths(2), homNay.plusYears(1));

        nhacTienService.xuLyToChuc(fx.a.id());

        assertThat(soMoc(fx.a.hoaDonId())).isGreaterThan(0);
        assertThat(soMoc(fx.b.hoaDonId())).isZero();
    }

    @Test
    void tatDemo_hanhViNhuCu() {
        LocalDate homNay = ngayThat();
        LocalDate hanQuaHan = homNay.minusDays(5);
        datHanVaHopDong(fx.a, hanQuaHan, homNay.minusMonths(2), homNay.plusYears(1));
        datHanVaHopDong(fx.b, hanQuaHan, homNay.minusMonths(2), homNay.plusYears(1));

        var dichVuTatDemo = new NhacTienService(
                nhacTienRepo,
                thongBaoRepo,
                new DongHoNghiepVu(DongHoNghiepVu.gioThat(dongHo), false),
                txManager
        );

        NhacTienService.KetQuaXuLy ketQuaTuDong = dichVuTatDemo.xuLy();

        jdbc.update("DELETE FROM NHAT_KY_NHAC_TIEN");
        jdbc.update("DELETE FROM NHAC_TIEN_MOC");

        NhacTienService.KetQuaXuLy ketQuaTruyenNgay = dichVuTatDemo.xuLy(homNay);

        assertThat(ketQuaTuDong.soThanhCong()).isGreaterThan(0);
        assertThat(ketQuaTuDong).isEqualTo(ketQuaTruyenNgay);
    }
}
