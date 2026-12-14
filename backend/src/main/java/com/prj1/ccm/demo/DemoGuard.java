package com.prj1.ccm.demo;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** AC8: chặn bật chế độ demo điều khiển trên profile production hoặc trên database có tổ chức thật. */
@Component
@ConditionalOnProperty(name = "lumor.demo.bat", havingValue = "true")
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
public class DemoGuard implements ApplicationRunner {
    private final Environment env;
    private final JdbcTemplate jdbc;

    public DemoGuard(Environment env, JdbcTemplate jdbc) {
        this.env = env;
        this.jdbc = jdbc;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!env.getProperty("lumor.demo.bat", Boolean.class, false)) {
            return;
        }
        kiemTraMoiTruong(env, jdbc);
    }

    public static void kiemTraMoiTruong(Environment env, JdbcTemplate jdbc) {
        if (env.acceptsProfiles(Profiles.of("prod", "production"))) {
            throw new IllegalStateException("Không được bật lumor.demo.bat trong profile prod/production.");
        }
        Long soToChucThat = jdbc.queryForObject(
                "SELECT count(*) FROM TO_CHUC WHERE ma <> 'demo' AND ma !~ '" + HopCatService.MAU_MA_HOP_CAT + "'",
                Long.class
        );
        if (soToChucThat != null && soToChucThat > 0) {
            throw new IllegalStateException(
                    "Từ chối bật chế độ demo điều khiển vì database đang có " + soToChucThat + " tổ chức thật.");
        }
    }
}
