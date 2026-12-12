package com.prj1.ccm.demo;

import com.prj1.ccm.auth.PasswordHasher;
import com.prj1.ccm.billing.PresentationDemoSeeder;
import com.prj1.ccm.support.TestPostgres;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import tools.jackson.databind.ObjectMapper;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@Testcontainers
@SpringBootTest(properties = {"lumor.demo.bat=true", "app.nhac-tien.enabled=false"})
@AutoConfigureMockMvc
class NapHopCatIntegrationTest {
    @Container
    static final TestPostgres POSTGRES = new TestPostgres("postgres:17-alpine");

    @DynamicPropertySource
    static void ds(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        r.add("spring.datasource.username", POSTGRES::getUsername);
        r.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Autowired PresentationDemoSeeder seeder;
    @Autowired PasswordHasher hasher;
    @Autowired JdbcTemplate jdbc;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    @Test
    void haiHopCat_khongTrungSdt() {
        String hash = hasher.hash("MatKhauHopCat2026!");
        Long id1 = seeder.napToChuc("hop-cat-1", "Hiếu", "0981", hash);
        Long id2 = seeder.napToChuc("hop-cat-2", "Đức", "0982", hash);

        List<String> sdt1 = jdbc.queryForList(
                "SELECT tk.so_dien_thoai FROM TAI_KHOAN tk JOIN NGUOI_DUNG nd ON nd.tai_khoan_id = tk.id WHERE nd.to_chuc_id = ?",
                String.class, id1);
        List<String> sdt2 = jdbc.queryForList(
                "SELECT tk.so_dien_thoai FROM TAI_KHOAN tk JOIN NGUOI_DUNG nd ON nd.tai_khoan_id = tk.id WHERE nd.to_chuc_id = ?",
                String.class, id2);

        assertThat(sdt1).isNotEmpty().allMatch(s -> s.startsWith("0981"));
        assertThat(sdt2).isNotEmpty().allMatch(s -> s.startsWith("0982"));
        Set<String> giao = new HashSet<>(sdt1);
        giao.retainAll(sdt2);
        assertThat(giao).isEmpty();
    }

    @Test
    void dangNhapDuocBangSdtHopCat() throws Exception {
        String matKhau = "MatKhauHopCat2026!";
        if (jdbc.queryForList("SELECT id FROM TO_CHUC WHERE ma = 'hop-cat-3'", Long.class).isEmpty()) {
            seeder.napToChuc("hop-cat-3", "Bạn 3", "0983", hasher.hash(matKhau));
        }

        String res = mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("soDienThoai", "0983000020", "matKhau", matKhau))))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        assertThat(json.readTree(res).path("token").asText()).isNotBlank();
    }

    @Test
    void tienToSaiBiTuChoi() {
        String hash = hasher.hash("MatKhauHopCat2026!");
        assertThatThrownBy(() -> seeder.napToChuc("hop-cat-8", "Lỗi 1", "099", hash))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> seeder.napToChuc("hop-cat-9", "Lỗi 2", "0a81", hash))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
