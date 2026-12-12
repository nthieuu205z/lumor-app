package com.prj1.ccm.config;

import com.prj1.ccm.support.TestPostgres;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import javax.sql.DataSource;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;

/** H16: DB mới tinh (chỉ V2 + tổ chức demo) được dọn sạch; DB có thêm gì thì không đụng. */
@Testcontainers
@SpringBootTest(properties = "app.nhac-tien.enabled=false")
class KhoiTaoProdTest {
    @Container
    static final TestPostgres POSTGRES = new TestPostgres("postgres:17-alpine");

    @DynamicPropertySource
    static void ds(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        r.add("spring.datasource.username", POSTGRES::getUsername);
        r.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Autowired JdbcTemplate jdbc;
    @Autowired DataSource dataSource;

    @BeforeEach
    void damBaoDbTrinhNguyen() {
        if (dem("TAI_KHOAN") == 0 && dem("TO_CHUC") == 0) {
            Flyway fw = Flyway.configure().dataSource(dataSource).cleanDisabled(false).load();
            fw.clean();
            fw.migrate();
        }
    }

    private long dem(String bang) { return jdbc.queryForObject("SELECT count(*) FROM " + bang, Long.class); }

    private void chayProd() {
        MockEnvironment env = new MockEnvironment();
        env.setActiveProfiles("prod");
        new KhoiTaoProd(env, jdbc).run(new DefaultApplicationArguments());
    }

    @Test
    void donDuLieuMauV2ChiKhiTrinhNguyen() {
        assertThat(dem("TAI_KHOAN")).isEqualTo(5);
        jdbc.update("INSERT INTO TAI_KHOAN(ho_ten, email, trang_thai) VALUES ('Người thật', 'that@example.vn', 'CHO_XAC_THUC')");
        chayProd();
        assertThat(dem("TAI_KHOAN")).as("có người thật thì không xoá gì").isEqualTo(6);
        assertThat(dem("TOA_NHA")).isEqualTo(2);

        jdbc.update("DELETE FROM TAI_KHOAN WHERE email = 'that@example.vn'");
        chayProd();
        assertThat(dem("TAI_KHOAN") + dem("NGUOI_DUNG") + dem("TOA_NHA") + dem("PHAN_QUYEN_TOA") + dem("TO_CHUC")).isZero();
    }

    @Test
    void coDemo_dbTrinhNguyen_xoaTaiKhoanMauV2() {
        assertThat(dem("TAI_KHOAN")).isEqualTo(5);
        MockEnvironment env = new MockEnvironment().withProperty("lumor.demo.bat", "true");
        new KhoiTaoProd(env, jdbc).run(new DefaultApplicationArguments());
        assertThat(dem("TAI_KHOAN") + dem("NGUOI_DUNG") + dem("TOA_NHA") + dem("PHAN_QUYEN_TOA") + dem("TO_CHUC")).isZero();
    }
}
