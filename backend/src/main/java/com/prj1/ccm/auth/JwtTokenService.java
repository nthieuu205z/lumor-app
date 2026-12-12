package com.prj1.ccm.auth;

import com.prj1.ccm.dongho.DongHoNghiepVu;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

@Service
public class JwtTokenService {
    private static final Base64.Encoder BASE64_URL_ENCODER = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder BASE64_URL_DECODER = Base64.getUrlDecoder();

    private final ObjectMapper objectMapper;
    private final Clock clock;
    private final byte[] signingKey;
    private final long tokenTtlSeconds;

    public JwtTokenService(
            ObjectMapper objectMapper,
            Clock clock,
            @Value("${app.auth.jwt-secret}") String jwtSecret,
            @Value("${app.auth.token-ttl-seconds:1800}") long tokenTtlSeconds
    ) {
        this.objectMapper = objectMapper;
        this.clock = DongHoNghiepVu.gioThat(clock);
        this.signingKey = jwtSecret.getBytes(StandardCharsets.UTF_8);
        this.tokenTtlSeconds = tokenTtlSeconds;
    }

    /** Token mang tài khoản (tk, tkv) và thành viên đang chọn (nd, ndv, to_chuc_id, vai) — spec §2. */
    public String createToken(NguoiDungDangNhap nguoiDung) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("sub", String.valueOf(nguoiDung.taiKhoanId()));
        payload.put("tk", nguoiDung.taiKhoanId());
        payload.put("tkv", nguoiDung.phienBanTaiKhoan());
        payload.put("nd", nguoiDung.id());
        payload.put("ndv", nguoiDung.phienBanToken());
        payload.put("to_chuc_id", nguoiDung.toChucId());
        payload.put("vai", nguoiDung.vaiTro().name());
        return sign(payload);
    }

    /** Token chưa chọn tổ chức: không có nd/ndv/to_chuc_id/vai. */
    public String createTokenTaiKhoan(Long taiKhoanId, int phienBanTaiKhoan) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("sub", String.valueOf(taiKhoanId));
        payload.put("tk", taiKhoanId);
        payload.put("tkv", phienBanTaiKhoan);
        return sign(payload);
    }

    private String sign(Map<String, Object> payload) {
        Instant now = clock.instant();
        payload.put("iat", now.getEpochSecond());
        payload.put("exp", now.plusSeconds(tokenTtlSeconds).getEpochSecond());
        try {
            String encodedHeader = encode(objectMapper.writeValueAsBytes(Map.of("alg", "HS256", "typ", "JWT")));
            String encodedPayload = encode(objectMapper.writeValueAsBytes(payload));
            String signature = encode(sign((encodedHeader + "." + encodedPayload).getBytes(StandardCharsets.UTF_8)));
            return encodedHeader + "." + encodedPayload + "." + signature;
        } catch (Exception exception) {
            throw new IllegalStateException("Cannot create JWT token", exception);
        }
    }

    public Optional<TokenClaims> parse(String token) {
        try {
            String[] parts = token.split("\\.");
            if (parts.length != 3) {
                return Optional.empty();
            }

            byte[] expectedSignature = sign((parts[0] + "." + parts[1]).getBytes(StandardCharsets.UTF_8));
            byte[] actualSignature = BASE64_URL_DECODER.decode(parts[2]);
            if (!MessageDigest.isEqual(expectedSignature, actualSignature)) {
                return Optional.empty();
            }

            JsonNode header = objectMapper.readTree(BASE64_URL_DECODER.decode(parts[0]));
            if (!"HS256".equals(header.path("alg").asText())) {
                return Optional.empty();
            }

            JsonNode payload = objectMapper.readTree(BASE64_URL_DECODER.decode(parts[1]));
            long exp = payload.path("exp").asLong(0);
            if (clock.instant().getEpochSecond() >= exp) {
                return Optional.empty();
            }

            // Token cũ (trước V65) không có "tk" -> không hợp lệ, người dùng đăng nhập lại một lần.
            if (!payload.hasNonNull("tk") || payload.path("tkv").asInt(-1) < 0) {
                return Optional.empty();
            }
            Long nguoiDungId = payload.hasNonNull("nd") ? payload.path("nd").asLong() : null;
            return Optional.of(new TokenClaims(
                    payload.path("tk").asLong(),
                    payload.path("tkv").asInt(),
                    nguoiDungId,
                    nguoiDungId == null ? null : payload.path("ndv").asInt(-1),
                    payload.hasNonNull("to_chuc_id") ? payload.path("to_chuc_id").asLong() : null,
                    payload.path("vai").asText(null)));
        } catch (Exception exception) {
            return Optional.empty();
        }
    }

    public long tokenTtlSeconds() {
        return tokenTtlSeconds;
    }

    private String encode(byte[] value) {
        return BASE64_URL_ENCODER.encodeToString(value);
    }

    private byte[] sign(byte[] content) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(signingKey, "HmacSHA256"));
            return mac.doFinal(content);
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("Cannot sign JWT token", exception);
        }
    }

    public record TokenClaims(Long taiKhoanId, int phienBanTaiKhoan, Long nguoiDungId, Integer phienBanToken,
                              Long toChucId, String vaiTro) {
    }
}
