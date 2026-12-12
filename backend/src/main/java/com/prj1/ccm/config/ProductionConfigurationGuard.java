package com.prj1.ccm.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import com.prj1.ccm.payos.PayosMaHoaKhoa;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Prevents production from starting with public development keys or a superuser application login. */
@Component
public class ProductionConfigurationGuard implements ApplicationRunner {
    private static final Logger LOG = LoggerFactory.getLogger(ProductionConfigurationGuard.class);
    /** SĐT 5 tài khoản mẫu của migration V2 (mật khẩu công khai trong repo). */
    static final String SDT_MAU_V2 = "'0900000001','0900000002','0900000003','0900000004','0900000006'";
    private final Environment env;
    private final JdbcTemplate jdbc;
    public ProductionConfigurationGuard(Environment env, JdbcTemplate jdbc) { this.env = env; this.jdbc = jdbc; }
    @Override
    public void run(ApplicationArguments args) {
        if (!env.acceptsProfiles(Profiles.of("prod", "production"))) return;
        kiemTraKhoa(env.getProperty("app.auth.jwt-secret"), "JWT_SECRET");
        kiemTraKhoa(env.getProperty("app.anh.link-secret", env.getProperty("ANH_LINK_SECRET")), "ANH_LINK_SECRET");
        String provider = env.getProperty("app.email.provider", "log");
        if ("log".equalsIgnoreCase(provider)) {
            // Tạm thời, chỉ khi người vận hành bật cờ rõ ràng: thư (link xác thực/đặt lại mật khẩu) chỉ ghi ra log, KHÔNG gửi đi.
            if (!env.getProperty("app.email.cho-phep-log", Boolean.class, false)) {
                throw new IllegalStateException("Production không được chạy với ARDO_EMAIL_PROVIDER=log (tạm thời: đặt ARDO_CHO_PHEP_EMAIL_LOG=true).");
            }
            LOG.warn("!!! ARDO_EMAIL_PROVIDER=log trong production: KHÔNG có thư nào được gửi; link xác thực/đặt lại mật khẩu chỉ nằm trong log. Đặt khoá Resend/Brevo rồi bỏ ARDO_CHO_PHEP_EMAIL_LOG.");
        } else {
            String apiKey = env.getProperty("app.email.api-key");
            if (apiKey == null || apiKey.isBlank()) throw new IllegalStateException("Production phải có ARDO_EMAIL_API_KEY.");
        }
        if (!env.getProperty("app.lien-ket.public-url", "").startsWith("https://")) throw new IllegalStateException("ARDO_PUBLIC_URL phải là https:// trong production.");
        // payOS tắt khi không có khoá chủ (bản demo); có khoá thì phải đúng định dạng, và không được mất khoá khi DB đã có cấu hình.
        String khoaChuPayos = env.getProperty("app.payos.master-key");
        if (khoaChuPayos != null && !khoaChuPayos.isBlank()) {
            new PayosMaHoaKhoa(khoaChuPayos);
        } else {
            Long daCau = jdbc.queryForObject("SELECT count(*) FROM CAU_HINH_PAYOS", Long.class);
            if (daCau != null && daCau > 0) throw new IllegalStateException("DB đã có cấu hình payOS nhưng thiếu ARDO_PAYOS_MASTER_KEY: đặt lại đúng khoá chủ đã dùng khi lưu (mất khoá chủ thì Chủ phải dán lại khoá payOS).");
        }
        Long mau = jdbc.queryForObject("SELECT count(*) FROM TAI_KHOAN WHERE trang_thai = 'HOAT_DONG' AND so_dien_thoai IN (" + SDT_MAU_V2 + ")", Long.class);
        if (mau != null && mau > 0) throw new IllegalStateException("Production còn " + mau + " tài khoản mẫu V2 đang hoạt động (mật khẩu công khai trong repo); chạy trên DB trống để tự dọn hoặc khoá chúng.");
        Boolean superuser = jdbc.queryForObject("SELECT rolsuper FROM pg_roles WHERE rolname=CURRENT_USER", Boolean.class);
        if (Boolean.TRUE.equals(superuser)) throw new IllegalStateException("Production phải dùng tài khoản database ứng dụng không có quyền superuser.");
    }
    private void kiemTraKhoa(String value, String name) {
        if (value == null || value.length() < 32 || value.startsWith("dev-only") || value.contains("change-me")) {
            throw new IllegalStateException(name + " phải là khoá riêng tối thiểu 32 ký tự trước khi chạy production.");
        }
    }
}
