package com.prj1.ccm.dongho;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;

class TuaDongThoiTest {
    @Test
    void haiLuongTuaCungLuc_ketQuaCuoiLaNgayXaHon() throws Exception {
        Clock gioThat = Clock.fixed(Instant.parse("2026-12-12T03:00:00Z"), ZoneId.of("Asia/Ho_Chi_Minh"));
        LocalDate a = LocalDate.of(2026, 12, 15);
        LocalDate b = LocalDate.of(2026, 12, 20);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            for (int i = 0; i < 20000; i++) {
                DongHoNghiepVu dongHo = new DongHoNghiepVu(gioThat, true);
                CyclicBarrier vach = new CyclicBarrier(2);
                Future<?> fa = pool.submit(() -> tua(dongHo, vach, a));
                Future<?> fb = pool.submit(() -> tua(dongHo, vach, b));
                fa.get();
                fb.get();
                assertThat(dongHo.soNgayLech(1L)).as("vòng " + i).isEqualTo(8);
            }
        } finally {
            pool.shutdownNow();
        }
    }

    private static void tua(DongHoNghiepVu dongHo, CyclicBarrier vach, LocalDate ngay) {
        try {
            vach.await();
            dongHo.tuaToi(1L, ngay);
        } catch (IllegalArgumentException daCoNgayXaHon) {
            // hợp lệ: luồng kia thắng trước
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
    }
}
