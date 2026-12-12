package com.prj1.ccm.payos;

import com.prj1.ccm.config.RateLimitFilter;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** Công khai (không đăng nhập); độ tin cậy đến từ chữ ký HMAC bằng checksum key của đúng tổ chức sở hữu mã webhook. */
@RestController
public class PayosWebhookController {
    private final PayosXuLyService xuLy;

    PayosWebhookController(PayosXuLyService xuLy) {
        this.xuLy = xuLy;
    }

    @PostMapping("/api/payos/webhook/{maWebhook}")
    public ResponseEntity<Void> nhan(@PathVariable String maWebhook, @RequestBody(required = false) String than, HttpServletRequest request) {
        return ResponseEntity.status(xuLy.nhanWebhook(maWebhook, than, RateLimitFilter.diaChiIp(request))).build();
    }
}
