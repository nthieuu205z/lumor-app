package com.prj1.ccm.billing;

import com.prj1.ccm.toanha.KyThanhToan;
import com.prj1.ccm.toanha.TrangThaiKy;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class TinhHoaDonRepositoryHanThanhToanTest {

    @SuppressWarnings("unchecked")
    private TinhHoaDonRepository repoWithHanNgay(Integer hanNgay) {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        when(jdbc.query(anyString(), any(RowMapper.class), any(Object[].class)))
                .thenReturn(hanNgay == null ? List.of() : List.of(hanNgay));
        return new TinhHoaDonRepository(jdbc, Clock.systemUTC());
    }

    @Test
    void closingDay25AndContractDueDay5AdvancesToNextMonthDay5() {
        var repo = repoWithHanNgay(5);
        var ky = new KyThanhToan(1L, 3L, 2026, 11, LocalDate.of(2026, 10, 26), LocalDate.of(2026, 11, 25), TrangThaiKy.DA_CHOT);
        assertThat(repo.tinhHanThanhToan(10L, ky, 7)).isEqualTo(LocalDate.of(2026, 12, 5));
    }

    @Test
    void closingDay25AndContractDueDay28StaysInSameMonthAfterClosingDay() {
        var repo = repoWithHanNgay(28);
        var ky = new KyThanhToan(1L, 3L, 2026, 11, LocalDate.of(2026, 10, 26), LocalDate.of(2026, 11, 25), TrangThaiKy.DA_CHOT);
        assertThat(repo.tinhHanThanhToan(10L, ky, 7)).isEqualTo(LocalDate.of(2026, 11, 28));
    }

    @Test
    void closingDay31AndContractDueDay5AdvancesToNextMonthDay5() {
        var repo = repoWithHanNgay(5);
        var ky = new KyThanhToan(1L, 3L, 2026, 10, LocalDate.of(2026, 10, 1), LocalDate.of(2026, 10, 31), TrangThaiKy.DA_CHOT);
        assertThat(repo.tinhHanThanhToan(10L, ky, 7)).isEqualTo(LocalDate.of(2026, 11, 5));
    }

    @Test
    void decemberClosingDay25AndDueDay5CrossesYearBoundary() {
        var repo = repoWithHanNgay(5);
        var ky = new KyThanhToan(1L, 3L, 2026, 12, LocalDate.of(2026, 11, 26), LocalDate.of(2026, 12, 25), TrangThaiKy.DA_CHOT);
        assertThat(repo.tinhHanThanhToan(10L, ky, 7)).isEqualTo(LocalDate.of(2027, 1, 5));
    }
}
