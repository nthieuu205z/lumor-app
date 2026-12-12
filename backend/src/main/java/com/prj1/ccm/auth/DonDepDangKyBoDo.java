package com.prj1.ccm.auth;

import com.prj1.ccm.dongho.DongHoNghiepVu;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;

/** Hằng ngày xoá tài khoản đăng ký mà không bao giờ xác thực email (spec §3). */
@Component
public class DonDepDangKyBoDo {
    private static final Logger LOG = LoggerFactory.getLogger(DonDepDangKyBoDo.class);
    private final TaiKhoanRepository repo;
    private final Clock clock;

    public DonDepDangKyBoDo(TaiKhoanRepository repo, Clock clock) {
        this.repo = repo;
        this.clock = DongHoNghiepVu.gioThat(clock);
    }

    @Scheduled(cron = "0 15 3 * * *", zone = "Asia/Ho_Chi_Minh")
    public int don() {
        int so = repo.donChoXacThucQuaHan(clock.instant().minus(Duration.ofDays(7)));
        if (so > 0) LOG.info("Đã dọn {} tài khoản chưa xác thực email quá 7 ngày", so);
        return so;
    }
}
