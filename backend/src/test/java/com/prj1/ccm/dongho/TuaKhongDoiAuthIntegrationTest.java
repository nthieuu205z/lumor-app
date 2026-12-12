package com.prj1.ccm.dongho;

import com.prj1.ccm.auth.JwtTokenService;
import com.prj1.ccm.auth.MaDungMotLanService;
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
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Base64;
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
class TuaKhongDoiAuthIntegrationTest {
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
    @Autowired JwtTokenService jwt;
    @Autowired MaDungMotLanService maDungMotLan;
    @Autowired DongHoNghiepVu dongHo;
    @Autowired DongHoToChucRepository dongHoRepo;

    private Long toChucTao;

    @AfterEach
    void don() {
        DongHoNghiepVu.xoaToChuc();
        if (toChucTao != null) {
            dongHo.khoiPhuc(toChucTao);
            toChucTao = null;
        }
    }

    private record TaiKhoanMau(long toChucId, long taiKhoanId, String sdt, String matKhau) {}

    private TaiKhoanMau taoToChucVaQl() {
        String suf = UUID.randomUUID().toString().substring(0, 8);
        String sdt = "0975" + String.format("%06d", Math.abs(suf.hashCode()) % 900000 + 100000);
        String mk = "MatKhauTest123!";
        long tc = jdbc.queryForObject(
                "INSERT INTO TO_CHUC(ma, ten, trang_thai) VALUES (?, ?, 'HOAT_DONG') RETURNING id",
                Long.class, "hop-cat-auth-" + suf, "Hop Auth " + suf);
        long tk = jdbc.queryForObject(
                "INSERT INTO TAI_KHOAN(ho_ten, so_dien_thoai, mat_khau_hash, trang_thai) VALUES (?, ?, ?, 'HOAT_DONG') RETURNING id",
                Long.class, "QL Auth", sdt, hasher.hash(mk));
        jdbc.update(
                "INSERT INTO NGUOI_DUNG(tai_khoan_id, to_chuc_id, ho_ten, so_dien_thoai, vai_tro, trang_thai) VALUES (?, ?, 'QL Auth', ?, 'QUAN_LY', 'HOAT_DONG')",
                tk, tc, sdt);
        toChucTao = tc;
        return new TaiKhoanMau(tc, tk, sdt, mk);
    }

    private String login(String dinhDanh, String matKhau) throws Exception {
        String body = mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("dinhDanh", dinhDanh, "matKhau", matKhau))))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return json.readTree(body).path("token").asText();
    }

    @Test
    void tokenCuVanDung_sauKhiTua() throws Exception {
        TaiKhoanMau m = taoToChucVaQl();
        String token = login(m.sdt(), m.matKhau());
        int lech = dongHo.tuaToi(m.toChucId(), LocalDate.now(DongHoNghiepVu.gioThat(dongHo)).plusDays(30));
        dongHoRepo.luu(m.toChucId(), lech);

        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.soNgayLech").value(30));
    }

    @Test
    void jwtHetHanTheoGioThat() throws Exception {
        TaiKhoanMau m = taoToChucVaQl();
        Instant nowThat = DongHoNghiepVu.gioThat(dongHo).instant();
        int lech = dongHo.tuaToi(m.toChucId(), LocalDate.now(DongHoNghiepVu.gioThat(dongHo)).plusDays(30));
        dongHoRepo.luu(m.toChucId(), lech);

        String token = login(m.sdt(), m.matKhau());
        JsonNode payload = json.readTree(Base64.getUrlDecoder().decode(token.split("\\.")[1]));
        long exp = payload.path("exp").asLong();
        long expectedExp = nowThat.plusSeconds(jwt.tokenTtlSeconds()).getEpochSecond();

        assertThat(Math.abs(exp - expectedExp)).isLessThan(60L);
    }

    @Test
    void khoaDangNhapTheoGioThat() throws Exception {
        TaiKhoanMau m = taoToChucVaQl();
        int lech = dongHo.tuaToi(m.toChucId(), LocalDate.now(DongHoNghiepVu.gioThat(dongHo)).plusDays(30));
        dongHoRepo.luu(m.toChucId(), lech);
        Instant truoc = Instant.now();

        for (int i = 0; i < 5; i++) {
            mvc.perform(post("/api/auth/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(json.writeValueAsString(Map.of("dinhDanh", m.sdt(), "matKhau", "sai-roi"))))
                    .andExpect(status().isUnauthorized());
        }

        Timestamp khoaDen = jdbc.queryForObject(
                "SELECT khoa_den FROM THEO_DOI_DANG_NHAP WHERE so_dien_thoai_key = ?",
                Timestamp.class, m.sdt());
        assertThat(khoaDen).isNotNull();
        assertThat(khoaDen.toInstant()).isAfterOrEqualTo(truoc);
        assertThat(khoaDen.toInstant()).isBefore(Instant.now().plus(Duration.ofHours(1)));
    }

    @Test
    void maDungMotLanHetHanTheoGioThat() {
        TaiKhoanMau m = taoToChucVaQl();
        int lech = dongHo.tuaToi(m.toChucId(), LocalDate.now(DongHoNghiepVu.gioThat(dongHo)).plusDays(30));
        dongHoRepo.luu(m.toChucId(), lech);

        DongHoNghiepVu.trongToChuc(m.toChucId(), () ->
                maDungMotLan.tao(m.taiKhoanId(), MaDungMotLanService.XAC_THUC_EMAIL, Duration.ofHours(12), null));

        Timestamp hetHan = jdbc.queryForObject(
                "SELECT het_han FROM MA_DUNG_MOT_LAN WHERE tai_khoan_id = ? AND dung_luc IS NULL",
                Timestamp.class, m.taiKhoanId());
        assertThat(hetHan).isNotNull();
        assertThat(hetHan.toInstant()).isBefore(Instant.now().plus(Duration.ofDays(1)));
    }
}
