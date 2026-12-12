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

import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSetMetaData;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@Testcontainers
@SpringBootTest(properties = "app.nhac-tien.enabled=false")
class UserChiDocIntegrationTest {
    @Container
    static final TestPostgres POSTGRES = new TestPostgres("postgres:17-alpine");

    @DynamicPropertySource
    static void ds(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        r.add("spring.datasource.username", POSTGRES::getUsername);
        r.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Autowired JdbcTemplate jdbc;

    private String docSqlScript() throws Exception {
        Path p = Path.of("../deploy/demo/user-chi-doc.sql");
        if (!Files.exists(p)) {
            p = Path.of("deploy/demo/user-chi-doc.sql");
        }
        return Files.readString(p);
    }

    private Connection moKetNoiChiDoc() throws Exception {
        jdbc.execute(docSqlScript());
        jdbc.execute("ALTER ROLE lumor_doc PASSWORD 'MatKhauChiDocThu2026'");
        return DriverManager.getConnection(POSTGRES.getJdbcUrl(), "lumor_doc", "MatKhauChiDocThu2026");
    }

    @Test
    void doc_toChucVaHoaDon_duoc() throws Exception {
        try (var conn = moKetNoiChiDoc(); var st = conn.createStatement()) {
            try (var rs = st.executeQuery("SELECT ma FROM TO_CHUC ORDER BY id")) {
                assertThat(rs.next()).isTrue();
            }
            try (var rs = st.executeQuery("SELECT COUNT(*) FROM HOA_DON")) {
                assertThat(rs.next()).isTrue();
            }
        }
    }

    @Test
    void xemTaiKhoan_khongCoCotMatKhau() throws Exception {
        try (var conn = moKetNoiChiDoc();
             var st = conn.createStatement();
             var rs = st.executeQuery("SELECT * FROM xem.tai_khoan")) {
            ResultSetMetaData md = rs.getMetaData();
            List<String> cot = new ArrayList<>();
            for (int i = 1; i <= md.getColumnCount(); i++) {
                cot.add(md.getColumnLabel(i).toLowerCase());
            }
            assertThat(cot).contains("id", "ho_ten", "so_dien_thoai", "trang_thai");
            assertThat(cot).doesNotContain("mat_khau_hash", "phien_ban_token");
            assertThat(rs.next()).isTrue();
        }
    }

    @Test
    void cotMatKhau_biTuChoi() throws Exception {
        try (var conn = moKetNoiChiDoc(); var st = conn.createStatement()) {
            assertThatThrownBy(() -> st.executeQuery("SELECT mat_khau_hash FROM tai_khoan"))
                    .isInstanceOf(SQLException.class)
                    .hasMessageContaining("permission denied");
            assertThatThrownBy(() -> st.executeQuery("SELECT * FROM tai_khoan"))
                    .isInstanceOf(SQLException.class)
                    .hasMessageContaining("permission denied");
        }
    }

    @Test
    void ghiXoa_biTuChoi() throws Exception {
        try (var conn = moKetNoiChiDoc(); var st = conn.createStatement()) {
            assertThatThrownBy(() -> st.executeUpdate("INSERT INTO to_chuc(ma, ten, trang_thai) VALUES ('x', 'X', 'HOAT_DONG')"))
                    .isInstanceOf(SQLException.class)
                    .hasMessageContaining("permission denied");
            assertThatThrownBy(() -> st.executeUpdate("UPDATE to_chuc SET ten = 'Y'"))
                    .isInstanceOf(SQLException.class)
                    .hasMessageContaining("permission denied");
            assertThatThrownBy(() -> st.executeUpdate("DELETE FROM to_chuc"))
                    .isInstanceOf(SQLException.class)
                    .hasMessageContaining("permission denied");
            assertThatThrownBy(() -> st.execute("TRUNCATE to_chuc"))
                    .isInstanceOf(SQLException.class)
                    .hasMessageContaining("permission denied");
        }
    }

    @Test
    void chayLaiScript_khongLoi() throws Exception {
        String sql = docSqlScript();
        assertThatCode(() -> {
            jdbc.execute(sql);
            jdbc.execute(sql);
        }).doesNotThrowAnyException();

        try (var conn = moKetNoiChiDoc(); var st = conn.createStatement(); var rs = st.executeQuery("SELECT * FROM xem.tai_khoan")) {
            assertThat(rs.next()).isTrue();
        }
    }
}
