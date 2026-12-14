package com.prj1.ccm.billing;

import com.prj1.ccm.billing.calc.DongChiTiet;
import com.prj1.ccm.billing.calc.LoaiKhoan;
import com.prj1.ccm.billing.calc.TienTe;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ThongTinDongHoaDonTest {
    @Test
    void moTaTienPhongTheoTyLeNgayOTrongBanTinhMoi() {
        var dong = new DongChiTiet("Tiền phòng (12/30 ngày)", null, null, new BigDecimal("12"),
                new TienTe(new BigDecimal("3200000")), new TienTe(new BigDecimal("1280000")), LoaiKhoan.TIEN_PHONG);

        assertThat(ThongTinDongHoaDon.tu(dong).dienGiai()).isEqualTo("3.200.000 ₫/tháng × 12/30 ngày");
    }

    @Test
    void hienThiTienPhongCuCoDauVaDungTyLeMaKhongDoiSoDaLuu() {
        var dong = dongDaLuu("TIEN_PHONG", "Tien phong (30/30 ngay)", "30.00", "3200000.00", "3200000.00",
                "Tien phong (30/30 ngay): 30.00 x 3200000.00 = 3200000.00");

        var hienThi = ThongTinDongHoaDon.tu(dong, null);

        assertThat(hienThi.tenKhoan()).isEqualTo("Tiền phòng (30/30 ngày)");
        assertThat(hienThi.dienGiai()).isEqualTo("3.200.000 ₫/tháng × 30/30 ngày");
        assertThat(hienThi.thanhTien()).isEqualTo("3200000.00");
        assertThat(hienThi.soLuong()).isEqualTo("30.00");
        assertThat(hienThi.donGia()).isEqualTo("3200000.00");
        assertThat(dong.tenKhoan()).isEqualTo("Tien phong (30/30 ngay)");
    }

    @Test
    void hoaDonCuoiDungSoNgayThucTeDaLuuThayViSoNgayTheoHopDong() {
        var dong = dongDaLuu("TIEN_PHONG", "Tien phong (30/30 ngay)", "12.00", "3200000.00", "1280000.00", null);

        var hienThi = ThongTinDongHoaDon.tu(dong, null);

        assertThat(hienThi.tenKhoan()).isEqualTo("Tiền phòng (12/30 ngày)");
        assertThat(hienThi.dienGiai()).isEqualTo("3.200.000 ₫/tháng × 12/30 ngày");
        assertThat(hienThi.thanhTien()).isEqualTo("1280000.00");
    }

    @Test
    void chiVietCoDauChoNhanHeThongCu() {
        var lamTron = ThongTinDongHoaDon.tu(dongDaLuu("LAM_TRON", "Lam tron", null, null, "-400.00", "Lam tron = -400.00"), null);
        var dien = ThongTinDongHoaDon.tu(dongDaLuu("DICH_VU", "Tien dien", null, null, "0.00", null), null);
        var tuyChinh = ThongTinDongHoaDon.tu(dongDaLuu("KHOAN_PHAT_SINH", "Lam tron", null, null, "500.00", "Lam tron = theo thoa thuan"), null);

        assertThat(lamTron.tenKhoan()).isEqualTo("Làm tròn");
        assertThat(lamTron.dienGiai()).isEqualTo("Làm tròn = -400.00");
        assertThat(dien.tenKhoan()).isEqualTo("Tiền điện");
        assertThat(dien.dienGiai()).isEqualTo("Tiền điện = 0.00");
        assertThat(tuyChinh.tenKhoan()).isEqualTo("Lam tron");
        assertThat(tuyChinh.dienGiai()).isEqualTo("Lam tron = theo thoa thuan");
    }

    private static DongHoaDonDuLieu dongDaLuu(String loai, String ten, String soLuong, String donGia, String thanhTien, String dienGiai) {
        return new DongHoaDonDuLieu(1L, null, ten, null, null,
                soLuong == null ? null : new BigDecimal(soLuong), donGia == null ? null : new BigDecimal(donGia),
                new BigDecimal(thanhTien), loai, dienGiai, null, null, List.of());
    }
}
