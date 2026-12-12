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

import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.dao.DataAccessException;
import org.springframework.mock.env.MockEnvironment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@Testcontainers
@SpringBootTest(properties = {"lumor.demo.bat=true", "app.nhac-tien.enabled=false"})
class MaHopCatChatIntegrationTest {
    @Container
    static final TestPostgres POSTGRES = new TestPostgres("postgres:17-alpine");

    @DynamicPropertySource
    static void ds(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        r.add("spring.datasource.username", POSTGRES::getUsername);
        r.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Autowired JdbcTemplate jdbc;
    @Autowired XoaToChucRepository repo;

    @Test
    void maGiongHopCatNhungKhongPhaiHopCat_laToChucThat_vaKhongXoaDuoc() {
        for (String ma : new String[] {"hop-cat-ab12", "hop-cat-10", "hop-cat-0"}) {
            long id = jdbc.queryForObject(
                    "INSERT INTO TO_CHUC(ma, ten, trang_thai) VALUES (?, 'x', 'HOAT_DONG') RETURNING id", Long.class, ma);
            var env = new MockEnvironment().withProperty("lumor.demo.bat", "true");
            assertThatThrownBy(() -> new DemoGuard(env, jdbc).run(new DefaultApplicationArguments()))
                    .as(ma).isInstanceOf(IllegalStateException.class);
            assertThatThrownBy(() -> repo.xoa(id)).as(ma).isInstanceOf(DataAccessException.class);
            assertThat(jdbc.queryForObject("SELECT count(*) FROM TO_CHUC WHERE id = ?", Long.class, id)).isEqualTo(1L);
            jdbc.update("DELETE FROM TO_CHUC WHERE id = ?", id);
        }
    }
}
