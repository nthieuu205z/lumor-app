package com.prj1.ccm.demo;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/** Nạp các hộp cát chưa có trong DB lúc khởi động (chạy sau DemoGuard và KhoiTaoProd). */
@Component
@ConditionalOnProperty(name = "lumor.demo.bat", havingValue = "true")
@Order(Ordered.LOWEST_PRECEDENCE)
public class NapHopCatKhiKhoiDong implements ApplicationRunner {
    private final HopCatService hopCatService;
    private final boolean napLucKhoiDong;

    public NapHopCatKhiKhoiDong(
            HopCatService hopCatService,
            @Value("${lumor.demo.nap-luc-khoi-dong:true}") boolean napLucKhoiDong
    ) {
        this.hopCatService = hopCatService;
        this.napLucKhoiDong = napLucKhoiDong;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!napLucKhoiDong) {
            return;
        }
        hopCatService.napThieuKhiKhoiDong();
    }
}
