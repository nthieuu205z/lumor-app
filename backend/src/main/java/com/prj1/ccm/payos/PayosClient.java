package com.prj1.ccm.payos;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;

/** Gọi API payOS bằng khoá giải mã tại chỗ. Không log header/thân; lỗi chỉ mang mã HTTP. */
@Component
public class PayosClient {
    /** Khoá đã giải mã, sống ngắn trong một lần gọi; toString không lộ giá trị. */
    public record Khoa(String clientId, String apiKey, String checksumKey) {
        @Override
        public String toString() {
            return "Khoa[***]";
        }
    }

    public record LinkMoi(String paymentLinkId, String checkoutUrl, String qrCode, String accountName, String accountNumber) {
    }

    /** {@code httpStatus}: 401 = sai client id/api key; 400 = payOS từ chối dữ liệu; 0 = không tới được payOS. */
    public static class PayosLoi extends RuntimeException {
        private final int httpStatus;

        PayosLoi(int httpStatus, String message) {
            super(message);
            this.httpStatus = httpStatus;
        }

        public int httpStatus() {
            return httpStatus;
        }
    }

    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private final ObjectMapper json;
    private final String goc;

    public PayosClient(ObjectMapper json, @Value("${app.payos.base-url:https://api-merchant.payos.vn}") String goc) {
        this.json = json;
        this.goc = goc.endsWith("/") ? goc.substring(0, goc.length() - 1) : goc;
    }

    public LinkMoi taoLink(Khoa k, long orderCode, long amount, String description, String returnUrl, String cancelUrl, long expiredAt) {
        Map<String, Object> thanh = new LinkedHashMap<>();
        thanh.put("orderCode", orderCode);
        thanh.put("amount", amount);
        thanh.put("description", description);
        thanh.put("cancelUrl", cancelUrl);
        thanh.put("returnUrl", returnUrl);
        thanh.put("expiredAt", expiredAt);
        thanh.put("signature", PayosChuKy.taoLink(k.checksumKey(), amount, cancelUrl, description, orderCode, returnUrl));
        JsonNode d = goi(k, "POST", "/v2/payment-requests", thanh).path("data");
        if (d.path("qrCode").asString("").isBlank() || d.path("paymentLinkId").asString("").isBlank()) {
            throw new PayosLoi(200, "payOS không trả mã QR");
        }
        return new LinkMoi(d.path("paymentLinkId").asString(), d.path("checkoutUrl").asString(""), d.path("qrCode").asString(),
                d.path("accountName").asString(null), d.path("accountNumber").asString(null));
    }

    /** {@code data} của GET /v2/payment-requests/{orderCode}: status, amountPaid, transactions. */
    public JsonNode hoiTrangThai(Khoa k, long orderCode) {
        return goi(k, "GET", "/v2/payment-requests/" + orderCode, null).path("data");
    }

    public void huy(Khoa k, long orderCode) {
        goi(k, "POST", "/v2/payment-requests/" + orderCode + "/cancel", Map.of("cancellationReason", "Hoá đơn đã thay đổi"));
    }

    /** payOS gửi một webhook mẫu có chữ ký tới URL rồi mới trả lời; {@code data} có thể mang tên/số tài khoản nhận. */
    public JsonNode xacNhanWebhook(Khoa k, String webhookUrl) {
        return goi(k, "POST", "/confirm-webhook", Map.of("webhookUrl", webhookUrl)).path("data");
    }

    private JsonNode goi(Khoa k, String method, String duong, Object thanBody) {
        HttpRequest.Builder rb = HttpRequest.newBuilder(URI.create(goc + duong)).timeout(Duration.ofSeconds(15))
                .header("x-client-id", k.clientId()).header("x-api-key", k.apiKey()).header("Content-Type", "application/json");
        rb.method(method, thanBody == null ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(json.writeValueAsString(thanBody), StandardCharsets.UTF_8));
        HttpResponse<String> res;
        try {
            res = http.send(rb.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        } catch (IOException e) {
            throw new PayosLoi(0, "Không kết nối được payOS");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new PayosLoi(0, "Không kết nối được payOS");
        }
        if (res.statusCode() / 100 != 2) throw new PayosLoi(res.statusCode(), "payOS trả HTTP " + res.statusCode());
        JsonNode traVe;
        try {
            traVe = json.readTree(res.body());
        } catch (RuntimeException e) {
            throw new PayosLoi(0, "payOS trả dữ liệu không đọc được");
        }
        if (!"00".equals(traVe.path("code").asString(""))) throw new PayosLoi(400, "payOS trả mã " + traVe.path("code").asString(""));
        return traVe;
    }
}
