package com.prj1.ccm.config;

import com.prj1.ccm.auth.AuthErrorWriter;
import com.prj1.ccm.auth.JwtTokenService;
import com.prj1.ccm.dongho.DongHoNghiepVu;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.util.AntPathMatcher;
import org.springframework.web.filter.OncePerRequestFilter;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.InetAddress;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Giới hạn tần suất theo nhóm route (spec §3): token bucket, khoá theo IP / email trong body / tài khoản của token.
 * Lô khác thêm nhóm bằng {@link #dangKyNhom}.
 * shortcut: bộ nhớ trong tiến trình, chỉ đúng với 1 instance backend; chuyển sang Redis/bảng DB khi chạy >= 2 instance.
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {
    public enum Khoa { IP, EMAIL, TAI_KHOAN, TO_CHUC }

    /** toiDa lần trong cuaSo (xô đầy lúc đầu, hồi dần đều); cachNhau > 0: hai lần liên tiếp phải cách ít nhất chừng đó. */
    public record Luat(Khoa khoa, int toiDa, Duration cuaSo, Duration cachNhau) {
        public static Luat moi(Khoa khoa, int toiDa, Duration cuaSo) {
            return new Luat(khoa, toiDa, cuaSo, Duration.ZERO);
        }
    }

    private record Nhom(String ten, String method, String mau, List<Luat> luat, boolean captcha) {
    }

    private static final class Xo {
        double con;
        long hoiLuc;
        long choPhepLuc = Long.MIN_VALUE / 2;
    }

    private static final int GIOI_HAN_BODY = 16 * 1024;
    private static final int TOI_DA_XO = 50_000;

    private final AntPathMatcher khop = new AntPathMatcher();
    private final List<Nhom> cacNhom = new CopyOnWriteArrayList<>();
    private final Map<String, Xo> cacXo = new ConcurrentHashMap<>();
    private final ObjectMapper json;
    private final JwtTokenService jwt;
    private final AuthErrorWriter loi;
    private final TurnstileVerifier turnstile;
    private final Clock clock;
    private final boolean bat;

    public RateLimitFilter(ObjectMapper json, JwtTokenService jwt, AuthErrorWriter loi, TurnstileVerifier turnstile, Clock clock,
                           @Value("${app.rate-limit.enabled:true}") boolean bat) {
        this.json = json;
        this.jwt = jwt;
        this.loi = loi;
        this.turnstile = turnstile;
        this.clock = DongHoNghiepVu.gioThat(clock);
        this.bat = bat;
        Duration phut = Duration.ofMinutes(1), gio = Duration.ofHours(1);
        dangKyNhom("login", "POST", "/api/auth/login", Luat.moi(Khoa.IP, 20, phut));
        dangKyNhom("dang-ky", "POST", "/api/auth/dang-ky", true, Luat.moi(Khoa.IP, 5, gio), Luat.moi(Khoa.EMAIL, 3, gio));
        dangKyNhom("quen-mat-khau", "POST", "/api/auth/quen-mat-khau", Luat.moi(Khoa.IP, 5, gio),
                new Luat(Khoa.EMAIL, 3, gio, Duration.ofSeconds(60)));
        dangKyNhom("xac-thuc-xem", "POST", "/api/auth/xac-thuc-email/xem", Luat.moi(Khoa.IP, 30, phut));
        dangKyNhom("to-chuc", "POST", "/api/to-chuc", Luat.moi(Khoa.TAI_KHOAN, 3, gio));
        dangKyNhom("dat-lich-hen", "POST", "/api/public/dat-lich-hen", true, Luat.moi(Khoa.IP, 10, gio)); // spec §9; S5 chưa có filter nên để S3 đăng ký
        dangKyNhom("tham-gia", "POST", "/api/tham-gia/**", Luat.moi(Khoa.IP, 30, gio));
        dangKyNhom("thanh-vien-moi", "POST", "/api/thanh-vien/moi", Luat.moi(Khoa.TO_CHUC, 30, gio));
        dangKyNhom("payos-webhook", "POST", "/api/payos/webhook/**", Luat.moi(Khoa.IP, 120, phut));
        dangKyNhom("payos-kiem-tra", "POST", "/api/payos/cau-hinh/kiem-tra", Luat.moi(Khoa.TO_CHUC, 10, gio));
        dangKyNhom("payos-tao-qr-khach", "POST", "/api/cong/hoa-don/*/payos", Luat.moi(Khoa.TAI_KHOAN, 20, gio));
        dangKyNhom("payos-tao-qr-gop-khach", "POST", "/api/cong/payos/gop", Luat.moi(Khoa.TAI_KHOAN, 20, gio));
        dangKyNhom("payos-tao-qr-nhan-vien", "POST", "/api/toa-nha/*/ky-thanh-toan/*/hoa-don/*/payos", Luat.moi(Khoa.TAI_KHOAN, 20, gio));
        dangKyNhom("payos-tao-qr-gop-nhan-vien", "POST", "/api/toa-nha/*/payos/gop", Luat.moi(Khoa.TAI_KHOAN, 20, gio));
    }

    public void dangKyNhom(String ten, String method, String mauDuongDan, Luat... luat) {
        dangKyNhom(ten, method, mauDuongDan, false, luat);
    }

    public void dangKyNhom(String ten, String method, String mauDuongDan, boolean captcha, Luat... luat) {
        cacNhom.add(new Nhom(ten, method, mauDuongDan, List.of(luat), captcha));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        Nhom nhom = bat ? timNhom(request) : null;
        if (nhom == null) {
            chain.doFilter(request, response);
            return;
        }
        boolean canBody = nhom.captcha() || nhom.luat().stream().anyMatch(l -> l.khoa() == Khoa.EMAIL);
        HttpServletRequest req = canBody ? new BodyDem(request) : request;
        JsonNode body = canBody ? ((BodyDem) req).json(json) : null;
        String ip = diaChiIp(request);

        long doi = kiemTraVaTru(nhom, ip, body, request);
        if (doi > 0) {
            response.setHeader("Retry-After", String.valueOf(Math.max(1, (doi + 999) / 1000)));
            loi.write(response, 429, "Bạn thao tác quá nhanh, vui lòng thử lại sau");
            return;
        }
        if (nhom.captcha() && turnstile.bat() && !turnstile.hopLe(body == null ? null : body.path("captcha").asText(null), ip)) {
            loi.write(response, 400, "Không xác minh được bạn là người thật, vui lòng thử lại");
            return;
        }
        chain.doFilter(req, response);
    }

    private Nhom timNhom(HttpServletRequest request) {
        String duong = request.getRequestURI().substring(request.getContextPath().length());
        return cacNhom.stream().filter(n -> n.method().equals(request.getMethod()) && khop.match(n.mau(), duong)).findFirst().orElse(null);
    }

    /** Trả 0 nếu cho qua (và đã trừ lượt ở mọi luật); trả số ms phải chờ nếu có luật từ chối (không trừ lượt nào). */
    private synchronized long kiemTraVaTru(Nhom nhom, String ip, JsonNode body, HttpServletRequest request) {
        long now = clock.millis();
        if (cacXo.size() > TOI_DA_XO) cacXo.values().removeIf(x -> now - x.hoiLuc > Duration.ofHours(2).toMillis());
        long doi = 0;
        List<Xo> canTru = new java.util.ArrayList<>();
        for (Luat l : nhom.luat()) {
            Optional<String> gt = giaTriKhoa(l.khoa(), ip, body, request);
            if (gt.isEmpty()) continue;
            Xo xo = cacXo.computeIfAbsent(nhom.ten() + "|" + l.khoa() + "|" + gt.get(), k -> {
                Xo moi = new Xo();
                moi.con = l.toiDa();
                moi.hoiLuc = now;
                return moi;
            });
            double toc = (double) l.toiDa() / l.cuaSo().toMillis();
            xo.con = Math.min(l.toiDa(), xo.con + (now - xo.hoiLuc) * toc);
            xo.hoiLuc = now;
            if (xo.con < 1) doi = Math.max(doi, (long) Math.ceil((1 - xo.con) / toc));
            long cach = l.cachNhau().toMillis() - (now - xo.choPhepLuc);
            if (!l.cachNhau().isZero() && cach > 0) doi = Math.max(doi, cach);
            canTru.add(xo);
        }
        if (doi > 0) return doi;
        for (int i = 0, j = 0; i < nhom.luat().size(); i++) {
            // canTru chỉ chứa luật có khoá, theo đúng thứ tự
            if (giaTriKhoa(nhom.luat().get(i).khoa(), ip, body, request).isPresent()) {
                Xo xo = canTru.get(j++);
                xo.con -= 1;
                xo.choPhepLuc = now;
            }
        }
        return 0;
    }

    private Optional<String> giaTriKhoa(Khoa khoa, String ip, JsonNode body, HttpServletRequest request) {
        return switch (khoa) {
            case IP -> Optional.of(ip);
            case EMAIL -> body == null || !body.path("email").isString() ? Optional.empty()
                    : Optional.of(body.path("email").asString().trim().toLowerCase(Locale.ROOT)).filter(e -> !e.isEmpty() && e.length() <= 255);
            case TAI_KHOAN -> Optional.ofNullable(request.getHeader("Authorization")).filter(h -> h.startsWith("Bearer "))
                    .flatMap(h -> jwt.parse(h.substring(7).trim())).map(c -> String.valueOf(c.taiKhoanId()));
            case TO_CHUC -> Optional.ofNullable(request.getHeader("Authorization")).filter(h -> h.startsWith("Bearer "))
                    .flatMap(h -> jwt.parse(h.substring(7).trim())).map(JwtTokenService.TokenClaims::toChucId).map(String::valueOf);
        };
    }

    /** X-Forwarded-For chỉ được tin khi request tới từ proxy nội bộ (Caddy/nginx); lấy địa chỉ công cộng bên phải nhất. */
    public static String diaChiIp(HttpServletRequest request) {
        String remote = request.getRemoteAddr();
        String xff = request.getHeader("X-Forwarded-For");
        if (xff == null || xff.isBlank() || !noiBo(remote)) return remote;
        String[] ds = xff.split(",");
        for (int i = ds.length - 1; i >= 0; i--) {
            String ip = ds[i].trim();
            if (!ip.isEmpty() && ip.length() <= 45 && !noiBo(ip)) return ip;
        }
        return ds[0].trim().length() <= 45 ? ds[0].trim() : remote;
    }

    private static boolean noiBo(String ip) {
        if (ip == null || !ip.matches("[0-9a-fA-F:.]+")) return false; // không phân giải tên miền
        try {
            InetAddress a = InetAddress.getByName(ip);
            return a.isLoopbackAddress() || a.isSiteLocalAddress() || a.isLinkLocalAddress() || (a.getAddress().length == 16 && (a.getAddress()[0] & 0xfe) == 0xfc);
        } catch (java.net.UnknownHostException e) {
            return false;
        }
    }

    /** Đọc trước tối đa 16 KB thân request để lấy email/captcha rồi cho handler đọc lại. */
    private static final class BodyDem extends HttpServletRequestWrapper {
        private final byte[] bytes;

        BodyDem(HttpServletRequest request) throws IOException {
            super(request);
            this.bytes = request.getContentLengthLong() > GIOI_HAN_BODY ? new byte[0] : request.getInputStream().readNBytes(GIOI_HAN_BODY + 1);
        }

        JsonNode json(ObjectMapper om) {
            try {
                return bytes.length == 0 || bytes.length > GIOI_HAN_BODY ? null : om.readTree(bytes);
            } catch (RuntimeException e) {
                return null;
            }
        }

        @Override
        public ServletInputStream getInputStream() {
            ByteArrayInputStream in = new ByteArrayInputStream(bytes);
            return new ServletInputStream() {
                @Override public boolean isFinished() { return in.available() == 0; }
                @Override public boolean isReady() { return true; }
                @Override public void setReadListener(ReadListener l) { throw new UnsupportedOperationException(); }
                @Override public int read() { return in.read(); }
                @Override public int read(byte[] b, int o, int n) { return in.read(b, o, n); }
            };
        }

        @Override
        public BufferedReader getReader() {
            return new BufferedReader(new InputStreamReader(getInputStream(), StandardCharsets.UTF_8));
        }
    }
}
