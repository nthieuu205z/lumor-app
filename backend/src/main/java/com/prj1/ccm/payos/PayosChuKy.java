package com.prj1.ccm.payos;

import tools.jackson.databind.JsonNode;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

/** HMAC-SHA256 hex theo tài liệu payOS: chữ ký tạo link và chữ ký webhook. */
final class PayosChuKy {
    private PayosChuKy() {
    }

    static String taoLink(String checksumKey, long amount, String cancelUrl, String description, long orderCode, String returnUrl) {
        return hmac(checksumKey, "amount=" + amount + "&cancelUrl=" + cancelUrl + "&description=" + description
                + "&orderCode=" + orderCode + "&returnUrl=" + returnUrl);
    }

    /** Mọi khoá của {@code data} xếp alphabet, {@code k=v&...}, null -> rỗng. */
    static String webhook(String checksumKey, JsonNode data) {
        Map<String, String> sapXep = new TreeMap<>();
        data.properties().forEach(e -> sapXep.put(e.getKey(), e.getValue().isNull() ? "" : e.getValue().asString()));
        return hmac(checksumKey, sapXep.entrySet().stream().map(e -> e.getKey() + "=" + e.getValue()).collect(Collectors.joining("&")));
    }

    static boolean webhookHopLe(String checksumKey, JsonNode data, String chuKy) {
        if (data == null || !data.isObject() || chuKy == null) return false;
        return MessageDigest.isEqual(webhook(checksumKey, data).getBytes(StandardCharsets.UTF_8),
                chuKy.toLowerCase(java.util.Locale.ROOT).getBytes(StandardCharsets.UTF_8));
    }

    private static String hmac(String khoa, String thongDiep) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(khoa.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(thongDiep.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Không ký được dữ liệu payOS", e);
        }
    }
}
