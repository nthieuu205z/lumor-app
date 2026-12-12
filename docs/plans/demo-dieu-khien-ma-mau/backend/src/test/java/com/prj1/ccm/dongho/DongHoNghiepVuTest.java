package com.prj1.ccm.dongho;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class DongHoNghiepVuTest {
    private static final ZoneId HCM = ZoneId.of("Asia/Ho_Chi_Minh");
    /** 12/12/2026 10:00 giờ Việt Nam. */
    private static final Instant BAY_GIO = Instant.parse("2026-12-12T03:00:00Z");
    private static final Clock GIO_THAT = Clock.fixed(BAY_GIO, HCM);
    private static final LocalDate HOM_NAY = LocalDate.of(2026, 12, 12);
    private static final Long HIEU = 11L;
    private static final Long DUC = 12L;

    @AfterEach
    void donLuong() {
        DongHoNghiepVu.xoaToChuc();
    }

    @Test
    void tatDemo_khongTuaKhongNapDuoc_vaLuonBangGioThat() {
        DongHoNghiepVu dongHo = new DongHoNghiepVu(GIO_THAT, false);

        assertThatThrownBy(() -> dongHo.tuaToi(HIEU, LocalDate.of(2026, 12, 25))).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> dongHo.nap(HIEU, 13)).isInstanceOf(IllegalStateException.class);
        DongHoNghiepVu.datToChuc(HIEU);
        assertThat(dongHo.instant()).isEqualTo(BAY_GIO);
        assertThat(LocalDate.now(dongHo)).isEqualTo(HOM_NAY);
    }

    @Test
    void tuaToi_chiDoiNgayCuaDungToChucDo() {
        DongHoNghiepVu dongHo = new DongHoNghiepVu(GIO_THAT, true);

        assertThat(dongHo.tuaToi(HIEU, LocalDate.of(2026, 12, 25))).isEqualTo(13);

        assertThat(DongHoNghiepVu.trongToChuc(HIEU, () -> LocalDate.now(dongHo))).isEqualTo(LocalDate.of(2026, 12, 25));
        assertThat(DongHoNghiepVu.trongToChuc(DUC, () -> LocalDate.now(dongHo))).isEqualTo(HOM_NAY);
        assertThat(LocalDate.now(dongHo)).as("không có tổ chức (public, QTHT) = giờ thật").isEqualTo(HOM_NAY);
        assertThat(DongHoNghiepVu.trongToChuc(HIEU, dongHo::instant)).as("giữ nguyên giờ trong ngày")
                .isEqualTo(BAY_GIO.plus(Duration.ofDays(13)));
        assertThat(dongHo.homNay(HIEU)).isEqualTo(LocalDate.of(2026, 12, 25));
        assertThat(dongHo.homNay(DUC)).isEqualTo(HOM_NAY);
    }

    @Test
    void chiTuaToi_ngayCuHoacBangNgayHienTaiBiTuChoi() {
        DongHoNghiepVu dongHo = new DongHoNghiepVu(GIO_THAT, true);

        assertThatThrownBy(() -> dongHo.tuaToi(HIEU, LocalDate.of(2026, 12, 11))).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> dongHo.tuaToi(HIEU, HOM_NAY)).isInstanceOf(IllegalArgumentException.class);
        dongHo.tuaToi(HIEU, LocalDate.of(2026, 12, 25));
        assertThatThrownBy(() -> dongHo.tuaToi(HIEU, LocalDate.of(2026, 12, 20))).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> dongHo.tuaToi(HIEU, LocalDate.of(2026, 12, 25))).isInstanceOf(IllegalArgumentException.class);
        assertThat(dongHo.homNay(HIEU)).isEqualTo(LocalDate.of(2026, 12, 25));
        assertThat(dongHo.tuaToi(HIEU, LocalDate.of(2027, 1, 10))).isEqualTo(29);
    }

    @Test
    void tuaQuaTran_biChan_khongTranSo() {
        DongHoNghiepVu dongHo = new DongHoNghiepVu(GIO_THAT, true);

        assertThat(dongHo.tuaToi(HIEU, HOM_NAY.plusDays(DongHoNghiepVu.SO_NGAY_LECH_TOI_DA))).isEqualTo(3650);
        assertThatThrownBy(() -> dongHo.tuaToi(DUC, HOM_NAY.plusDays(DongHoNghiepVu.SO_NGAY_LECH_TOI_DA + 1)))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> dongHo.tuaToi(DUC, LocalDate.MAX)).isInstanceOf(IllegalArgumentException.class);
        assertThat(dongHo.homNay(DUC)).isEqualTo(HOM_NAY);
    }

    @Test
    void withZone_vanGiuDoLech() {
        DongHoNghiepVu dongHo = new DongHoNghiepVu(GIO_THAT, true);
        dongHo.tuaToi(HIEU, LocalDate.of(2026, 12, 25));

        Clock utc = dongHo.withZone(ZoneOffset.UTC);

        assertThat(utc.getZone()).isEqualTo(ZoneOffset.UTC);
        assertThat(DongHoNghiepVu.trongToChuc(HIEU, utc::instant)).isEqualTo(BAY_GIO.plus(Duration.ofDays(13)));
        dongHo.khoiPhuc(HIEU);
        assertThat(DongHoNghiepVu.trongToChuc(HIEU, utc::instant)).as("khôi phục thấy cả ở bản withZone").isEqualTo(BAY_GIO);
    }

    @Test
    void khoiPhuc_veNgayThat_vaTuaLaiDuoc() {
        DongHoNghiepVu dongHo = new DongHoNghiepVu(GIO_THAT, true);
        dongHo.tuaToi(HIEU, LocalDate.of(2026, 12, 25));

        dongHo.khoiPhuc(HIEU);

        assertThat(dongHo.homNay(HIEU)).isEqualTo(HOM_NAY);
        assertThat(dongHo.tuaToi(HIEU, LocalDate.of(2026, 12, 15))).isEqualTo(3);
    }

    @Test
    void nap_doLechHopLe_amHoacQuaTranBiTuChoi() {
        DongHoNghiepVu dongHo = new DongHoNghiepVu(GIO_THAT, true);

        dongHo.nap(HIEU, 13);

        assertThat(dongHo.homNay(HIEU)).isEqualTo(LocalDate.of(2026, 12, 25));
        assertThatThrownBy(() -> dongHo.nap(DUC, -1)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> dongHo.nap(DUC, 3651)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void gioThat_boDoLech_choAuth_vaGiuNguyenClockKhac() {
        DongHoNghiepVu dongHo = new DongHoNghiepVu(GIO_THAT, true);
        dongHo.tuaToi(HIEU, LocalDate.of(2026, 12, 31));
        Clock choAuth = DongHoNghiepVu.gioThat(dongHo);

        assertThat(DongHoNghiepVu.trongToChuc(HIEU, choAuth::instant)).as("auth của hộp cát đã tua vẫn giờ thật").isEqualTo(BAY_GIO);
        assertThat(DongHoNghiepVu.gioThat(GIO_THAT)).as("Clock.fixed của test @Primary").isSameAs(GIO_THAT);
        assertThat(DongHoNghiepVu.gioThat(dongHo.withZone(ZoneOffset.UTC)).getZone()).isEqualTo(ZoneOffset.UTC);
    }

    @Test
    void trongToChuc_traLaiToChucCuCuaLuong_keCaKhiLoi() {
        DongHoNghiepVu dongHo = new DongHoNghiepVu(GIO_THAT, true);
        dongHo.tuaToi(HIEU, LocalDate.of(2026, 12, 25));
        dongHo.tuaToi(DUC, LocalDate.of(2026, 12, 20));
        DongHoNghiepVu.datToChuc(DUC);

        assertThatThrownBy(() -> DongHoNghiepVu.trongToChuc(HIEU, () -> { throw new IllegalStateException("lỗi giữa việc"); }))
                .hasMessage("lỗi giữa việc");
        assertThat(LocalDate.now(dongHo)).as("về lại tổ chức Đức").isEqualTo(LocalDate.of(2026, 12, 20));
        assertThat(DongHoNghiepVu.trongToChuc(DUC, () -> {
            assertThat(DongHoNghiepVu.trongToChuc(HIEU, () -> LocalDate.now(dongHo))).isEqualTo(LocalDate.of(2026, 12, 25));
            return LocalDate.now(dongHo);
        })).as("lồng nhau: xong việc trong thì về tổ chức ngoài").isEqualTo(LocalDate.of(2026, 12, 20));

        DongHoNghiepVu.xoaToChuc();
        DongHoNghiepVu.trongToChuc(HIEU, () -> null);
        assertThat(LocalDate.now(dongHo)).as("luồng không có tổ chức thì sau việc vẫn không có").isEqualTo(HOM_NAY);
    }
}
