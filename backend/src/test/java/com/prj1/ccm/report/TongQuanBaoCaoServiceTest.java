package com.prj1.ccm.report;

import com.prj1.ccm.nguoidung.NguoiDung;
import com.prj1.ccm.nguoidung.TrangThaiNguoiDung;
import com.prj1.ccm.nguoidung.VaiTro;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class TongQuanBaoCaoServiceTest {
    private final Clock clock = Clock.fixed(Instant.parse("2026-12-12T03:00:00Z"), ZoneId.of("Asia/Ho_Chi_Minh"));

    static class FakeRepository extends TongQuanBaoCaoRepository {
        FakeRepository() { super(null); }

        @Override
        public List<TongHopBaoCaoTheoThang> findTongHopTheoThang(Long nguoiDungId, Long toaNhaId, LocalDate tuNgay, LocalDate denNgay) {
            return List.of(new TongHopBaoCaoTheoThang(LocalDate.of(2025, 8, 1), new BigDecimal("1000000.00"), new BigDecimal("900000.00"), new BigDecimal("100000.00")));
        }

        @Override
        public HienTrangBaoCao layHienTrang(Long nguoiDungId, Long toaNhaId, LocalDate ngayTinh, Instant hienTai) {
            return new HienTrangBaoCao(10, 8, 2, 1);
        }

        @Override
        public LocalDate findNgayBatDauDuLieuSomNhat(Long nguoiDungId, Long toaNhaId) {
            return LocalDate.of(2025, 8, 15);
        }
    }

    @Test
    void layTongQuanWithTatCaStartsFromEarliestMonthAndPopulatesAllMonths() {
        var service = new TongQuanBaoCaoService(new FakeRepository(), null, clock);
        NguoiDung chu = new NguoiDung(1L, "Owner", "0999000011", "hash", VaiTro.CHU, TrangThaiNguoiDung.HOAT_DONG, 1, null);

        var report = service.layTongQuan(null, null, null, true, chu);
        assertThat(report.tuNgay()).isEqualTo("2025-08-01");
        assertThat(report.denNgay()).isEqualTo("2026-12-12");
        assertThat(report.theoThang()).hasSize(17);
        assertThat(report.theoThang().get(0).thang()).isEqualTo("2025-08");
        assertThat(report.theoThang().get(16).thang()).isEqualTo("2026-12");
    }

    @Test
    void khoangNgayQuaMuoiNamBiTuChoiConTatCaThiCatVe10Nam() {
        NguoiDung chu = new NguoiDung(1L, "Owner", "0999000011", "hash", VaiTro.CHU, TrangThaiNguoiDung.HOAT_DONG, 1, null);
        var service = new TongQuanBaoCaoService(new FakeRepository(), null, clock);
        assertThatThrownBy(() -> service.layTongQuan(null, "0001-01-01", "2026-12-12", false, chu))
                .isInstanceOf(org.springframework.web.server.ResponseStatusException.class);

        var rongCu = new TongQuanBaoCaoService(new FakeRepository() {
            @Override
            public LocalDate findNgayBatDauDuLieuSomNhat(Long nguoiDungId, Long toaNhaId) {
                return LocalDate.of(1990, 1, 1);
            }
        }, null, clock);
        assertThat(rongCu.layTongQuan(null, null, null, true, chu).tuNgay()).isEqualTo("2016-12-01");
    }
}
