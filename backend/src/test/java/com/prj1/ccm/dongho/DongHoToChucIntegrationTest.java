package com.prj1.ccm.dongho;

import com.prj1.ccm.auth.PasswordHasher;
import com.prj1.ccm.support.TestPostgres;
import org.junit.jupiter.api.AfterEach;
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

import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@Testcontainers
@SpringBootTest(properties = {"lumor.demo.bat=true", "app.nhac-tien.enabled=false"})
@AutoConfigureMockMvc
class DongHoToChucIntegrationTest {
    @Container
    static final TestPostgres POSTGRES = new TestPostgres("postgres:17-alpine");

    @DynamicPropertySource
    static void ds(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        r.add("spring.datasource.username", POSTGRES::getUsername);
        r.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired ObjectMapper json;
    @Autowired PasswordHasher hasher;
    @Autowired DongHoNghiepVu dongHo;
    @Autowired DongHoToChucRepository dongHoRepo;
    @Autowired NapDongHoKhiKhoiDong napDongHo;

    @AfterEach
    void don() {
        DongHoNghiepVu.xoaToChuc();
    }

    private long taoToChuc(String ma) {
        return jdbc.queryForObject(
                "INSERT INTO TO_CHUC(ma, ten, trang_thai) VALUES (?, ?, 'HOAT_DONG') RETURNING id",
                Long.class, ma, "To chuc " + ma);
    }

    private String taoQlVaDangNhap(long toChucId, String sdt) throws Exception {
        String mk = "MatKhauTest123!";
        long tk = jdbc.queryForObject(
                "INSERT INTO TAI_KHOAN(ho_ten, so_dien_thoai, mat_khau_hash, trang_thai) VALUES (?, ?, ?, 'HOAT_DONG') RETURNING id",
                Long.class, "QL " + sdt, sdt, hasher.hash(mk));
        jdbc.update(
                "INSERT INTO NGUOI_DUNG(tai_khoan_id, to_chuc_id, ho_ten, so_dien_thoai, vai_tro, trang_thai) VALUES (?, ?, 'QL', ?, 'QUAN_LY', 'HOAT_DONG')",
                tk, toChucId, sdt);
        String body = mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("dinhDanh", sdt, "matKhau", mk))))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return json.readTree(body).path("token").asText();
    }

    @Test
    void luuRoiKhoiDongLai_napLaiDungDoLech() {
        long tc = taoToChuc("hop-cat-kđ-" + UUID.randomUUID().toString().substring(0, 8));
        try {
            dongHoRepo.luu(tc, 13);
            dongHo.khoiPhuc(tc);
            assertThat(dongHo.soNgayLech(tc)).isZero();

            napDongHo.run(null);

            LocalDate ngayThat = LocalDate.now(DongHoNghiepVu.gioThat(dongHo));
            assertThat(dongHo.homNay(tc)).isEqualTo(ngayThat.plusDays(13));
        } finally {
            dongHo.khoiPhuc(tc);
        }
    }

    @Test
    void xoaToChuc_xoaLuonDongHo() {
        long tc = taoToChuc("hop-cat-xoa-" + UUID.randomUUID().toString().substring(0, 8));
        dongHoRepo.luu(tc, 7);
        assertThat(dongHoRepo.tatCa()).containsEntry(tc, 7);

        jdbc.update("DELETE FROM TO_CHUC WHERE id = ?", tc);

        assertThat(dongHoRepo.tatCa()).doesNotContainKey(tc);
    }

    @Test
    void meTraSoNgayLech() throws Exception {
        String suf = UUID.randomUUID().toString().substring(0, 6);
        long tcA = taoToChuc("hop-cat-a-" + suf);
        long tcB = taoToChuc("hop-cat-b-" + suf);
        try {
            String sdtA = "0973" + String.format("%06d", Math.abs((suf + "a").hashCode()) % 900000 + 100000);
            String sdtB = "0974" + String.format("%06d", Math.abs((suf + "b").hashCode()) % 900000 + 100000);
            String tokA = taoQlVaDangNhap(tcA, sdtA);
            String tokB = taoQlVaDangNhap(tcB, sdtB);

            dongHo.nap(tcA, 13);
            dongHoRepo.luu(tcA, 13);

            mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + tokA))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.soNgayLech").value(13));

            mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + tokB))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.soNgayLech").value(0));
        } finally {
            dongHo.khoiPhuc(tcA);
            dongHo.khoiPhuc(tcB);
        }
    }
}
