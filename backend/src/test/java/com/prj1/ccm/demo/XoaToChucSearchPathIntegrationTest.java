package com.prj1.ccm.demo;

import com.prj1.ccm.support.TestPostgres;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;

@Testcontainers
@SpringBootTest(properties = {"lumor.demo.bat=true", "app.nhac-tien.enabled=false"})
class XoaToChucSearchPathIntegrationTest {
    @Container
    static final TestPostgres POSTGRES = new TestPostgres("postgres:17-alpine");

    @DynamicPropertySource
    static void ds(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        r.add("spring.datasource.username", POSTGRES::getUsername);
        r.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Autowired JdbcTemplate jdbc;

    /** SECURITY DEFINER phải chặn pg_temp đứng trước public (tên bảng/hàm tạm bị chiếm quyền). */
    @Test
    void searchPath_pgTempDungCuoi() {
        String cfg = jdbc.queryForObject(
                "SELECT array_to_string(proconfig, ',') FROM pg_proc WHERE proname = 'xoa_to_chuc'", String.class);
        assertThat(cfg).contains("search_path=public, pg_temp");
    }
}
