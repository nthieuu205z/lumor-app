package com.prj1.ccm.payos;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.Scheduled;

/** Mỗi 5 phút, theo giờ thật của máy (không theo đồng hồ nghiệp vụ). {@code @EnableScheduling} đã có ở NhacTienScheduler. */
@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(prefix = "app.payos", name = "doi-soat-bat", havingValue = "true", matchIfMissing = true)
public class PayosDoiSoatScheduler {
    private final PayosDoiSoatService service;

    PayosDoiSoatScheduler(PayosDoiSoatService service) {
        this.service = service;
    }

    @Scheduled(fixedDelayString = "${app.payos.doi-soat-ms:300000}", initialDelayString = "${app.payos.doi-soat-ms:300000}")
    public void chay() {
        service.doiSoatDenHan();
    }
}
