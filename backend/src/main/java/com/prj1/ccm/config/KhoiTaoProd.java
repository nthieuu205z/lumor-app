package com.prj1.ccm.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * H16: DB prod mới tinh chỉ có dữ liệu mẫu của V2 (5 tài khoản, 2 toà) + tổ chức "demo" rỗng. Xoá chúng trước khi guard/khởi tạo QTHT chạy.
 * Chỉ chạy khi mọi thứ còn đúng như V2 tạo ra; có thêm bất kỳ gì khác thì không đụng (guard sẽ từ chối nếu tài khoản mẫu còn hoạt động).
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class KhoiTaoProd implements ApplicationRunner {
    private static final Logger LOG = LoggerFactory.getLogger(KhoiTaoProd.class);
    private static final String SDT = ProductionConfigurationGuard.SDT_MAU_V2;
    private final Environment env;
    private final JdbcTemplate jdbc;

    public KhoiTaoProd(Environment env, JdbcTemplate jdbc) { this.env = env; this.jdbc = jdbc; }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!env.acceptsProfiles(Profiles.of("prod", "production")) && !env.getProperty("lumor.demo.bat", Boolean.class, false)) return;
        boolean trinhNguyen = dem("SELECT count(*) FROM TO_CHUC WHERE ma <> 'demo'") == 0
                && dem("SELECT count(*) FROM TOA_NHA WHERE ma_toa NOT IN ('TN-A','TN-B')") == 0
                && dem("SELECT count(*) FROM TAI_KHOAN WHERE so_dien_thoai IS NULL OR so_dien_thoai NOT IN (" + SDT + ")") == 0
                && dem("SELECT count(*) FROM NGUOI_DUNG WHERE so_dien_thoai IS NULL OR so_dien_thoai NOT IN (" + SDT + ")") == 0
                && dem("SELECT count(*) FROM PHONG") == 0
                && dem("SELECT count(*) FROM NHAT_KY_THAO_TAC") == 0;
        if (!trinhNguyen || dem("SELECT count(*) FROM TAI_KHOAN WHERE so_dien_thoai IN (" + SDT + ")") == 0) return;
        jdbc.update("DELETE FROM PHAN_QUYEN_TOA");
        jdbc.update("DELETE FROM NGUOI_DUNG");
        jdbc.update("DELETE FROM TAI_KHOAN");
        jdbc.update("DELETE FROM TOA_NHA");
        jdbc.update("DELETE FROM TO_CHUC WHERE ma = 'demo'");
        LOG.warn("Khởi tạo prod: đã xoá dữ liệu mẫu V2 khỏi DB trống (5 tài khoản, 2 toà, tổ chức demo rỗng).");
    }

    private long dem(String sql) { return jdbc.queryForObject(sql, Long.class); }
}
