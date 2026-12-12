package com.prj1.ccm.demo;

import com.prj1.ccm.dongho.DongHoNghiepVu;
import com.prj1.ccm.support.TestPostgres;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.web.client.RestClient;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.ServerSocket;
import java.net.URI;
import java.time.LocalDate;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

@Testcontainers
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "lumor.demo.bat=true",
                "lumor.demo.nap-luc-khoi-dong=true",
                "lumor.demo.ten-hop-cat=Hiếu,Đức",
                "lumor.demo.mat-khau=MatKhauHopCatTest2026!",
                "app.nhac-tien.enabled=false"
        }
)
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class HopCatDieuKhienIntegrationTest {
    @Container
    static final TestPostgres POSTGRES = new TestPostgres("postgres:17-alpine");

    static final int CONG_DIEU_KHIEN = timCongTrong();

    @DynamicPropertySource
    static void ds(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        r.add("spring.datasource.username", POSTGRES::getUsername);
        r.add("spring.datasource.password", POSTGRES::getPassword);
        r.add("lumor.demo.cong-dieu-khien", () -> CONG_DIEU_KHIEN);
    }

    private static int timCongTrong() {
        try (var s = new ServerSocket(0)) {
            return s.getLocalPort();
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        }
    }

    @LocalServerPort int congUngDung;
    @Autowired JdbcTemplate jdbc;
    @Autowired ObjectMapper json;
    @Autowired DongHoNghiepVu dongHo;

    private final RestClient http = RestClient.create();

    private String urlApp(String path) {
        return "http://127.0.0.1:" + congUngDung + path;
    }

    private String urlDieuKhien(String path) {
        return "http://127.0.0.1:" + CONG_DIEU_KHIEN + path;
    }

    private ResponseEntity<String> get(String url, String token) {
        var req = http.get().uri(url);
        if (token != null) req.header("Authorization", "Bearer " + token);
        return req.exchange((rq, rs) -> ResponseEntity.status(rs.getStatusCode())
                .headers(h -> h.addAll(rs.getHeaders()))
                .body(new String(rs.getBody().readAllBytes(), java.nio.charset.StandardCharsets.UTF_8)));
    }

    private ResponseEntity<String> postJson(String url, Object body, String token) throws Exception {
        var req = http.post().uri(url).contentType(MediaType.APPLICATION_JSON).header("X-Dieu-Khien", "1");
        if (token != null) req.header("Authorization", "Bearer " + token);
        if (body != null) req.body(json.writeValueAsString(body));
        return req.exchange((rq, rs) -> ResponseEntity.status(rs.getStatusCode()).body(new String(rs.getBody().readAllBytes())));
    }

    private String dangNhap(String sdt) throws Exception {
        var res = postJson(urlApp("/api/auth/login"), Map.of("soDienThoai", sdt, "matKhau", "MatKhauHopCatTest2026!"), null);
        assertThat(res.getStatusCode().value()).isEqualTo(200);
        return json.readTree(res.getBody()).path("token").asText();
    }

    private LocalDate ngayThat() {
        return LocalDate.now(DongHoNghiepVu.gioThat(dongHo));
    }

    private String bamDuLieuToChuc(Long toChucId) {
        return jdbc.queryForObject("""
                SELECT md5(concat_ws('|',
                  (SELECT string_agg(t::text, ',' ORDER BY id) FROM TOA_NHA t WHERE to_chuc_id = ?),
                  (SELECT string_agg(hd::text, ',' ORDER BY id) FROM HOA_DON hd WHERE to_chuc_id = ?),
                  (SELECT string_agg(tt::text, ',' ORDER BY tt.id) FROM THANH_TOAN tt JOIN HOA_DON hd ON hd.id = tt.hoa_don_id WHERE hd.to_chuc_id = ?),
                  (SELECT string_agg(dh::text, ',') FROM DONG_HO_TO_CHUC dh WHERE to_chuc_id = ?)
                ))
                """, String.class, toChucId, toChucId, toChucId, toChucId);
    }

    @Test
    @Order(1)
    void khoiDong_napHaiHopCat() throws Exception {
        var res = get(urlDieuKhien("/dieu-khien/api/hop-cat"), null);
        assertThat(res.getStatusCode().value()).isEqualTo(200);

        JsonNode arr = json.readTree(res.getBody());
        assertThat(arr.size()).isEqualTo(2);
        assertThat(arr.get(0).path("ma").asText()).isEqualTo("hop-cat-1");
        assertThat(arr.get(0).path("ten").asText()).isEqualTo("Hiếu");
        assertThat(arr.get(0).path("soNgayLech").asInt()).isEqualTo(0);
        assertThat(arr.get(0).path("homNay").asText()).isEqualTo(ngayThat().toString());
        assertThat(arr.get(0).path("tienToSdt").asText()).isEqualTo("0981");

        assertThat(arr.get(1).path("ma").asText()).isEqualTo("hop-cat-2");
        assertThat(arr.get(1).path("ten").asText()).isEqualTo("Đức");
        assertThat(arr.get(1).path("soNgayLech").asInt()).isEqualTo(0);
        assertThat(arr.get(1).path("tienToSdt").asText()).isEqualTo("0982");
    }

    @Test
    @Order(2)
    void congCongKhai_404_vaCongDieuKhien_khongPhucVuApi() throws Exception {
        String tokenHieu = dangNhap("0981000020");

        assertThat(get(urlApp("/dieu-khien"), null).getStatusCode().value()).isEqualTo(404);
        assertThat(get(urlApp("/dieu-khien/api/hop-cat"), tokenHieu).getStatusCode().value()).isEqualTo(404);
        assertThat(postJson(urlApp("/dieu-khien/api/hop-cat/hop-cat-1/tua"), Map.of("ngay", ngayThat().plusDays(1).toString()), tokenHieu)
                .getStatusCode().value()).isEqualTo(404);

        assertThat(get(urlDieuKhien("/api/health"), null).getStatusCode().value()).isEqualTo(404);
        assertThat(get(urlDieuKhien("/api/auth/me"), tokenHieu).getStatusCode().value()).isEqualTo(404);
    }

    @Test
    @Order(3)
    void hieuTua_ducKhongDoi_vaTuaLuiHoacBangBi400() throws Exception {
        String tokenHieu = dangNhap("0981000020");
        String tokenDuc = dangNhap("0982000020");
        Long idDuc = jdbc.queryForObject("SELECT id FROM TO_CHUC WHERE ma = 'hop-cat-2'", Long.class);
        Long idHieu = jdbc.queryForObject("SELECT id FROM TO_CHUC WHERE ma = 'hop-cat-1'", Long.class);
        String bamDucTruoc = bamDuLieuToChuc(idDuc);

        LocalDate ngay10 = ngayThat().plusDays(10);
        var tua10 = postJson(urlDieuKhien("/dieu-khien/api/hop-cat/hop-cat-1/tua"), Map.of("ngay", ngay10.toString()), null);
        assertThat(tua10.getStatusCode().value()).isEqualTo(200);

        var meHieu = get(urlApp("/api/auth/me"), tokenHieu);
        var meDuc = get(urlApp("/api/auth/me"), tokenDuc);
        assertThat(json.readTree(meHieu.getBody()).path("soNgayLech").asInt()).isEqualTo(10);
        assertThat(json.readTree(meDuc.getBody()).path("soNgayLech").asInt()).isEqualTo(0);
        assertThat(bamDuLieuToChuc(idDuc)).isEqualTo(bamDucTruoc);

        var tuaLui = postJson(urlDieuKhien("/dieu-khien/api/hop-cat/hop-cat-1/tua"), Map.of("ngay", ngayThat().plusDays(5).toString()), null);
        var tuaBang = postJson(urlDieuKhien("/dieu-khien/api/hop-cat/hop-cat-1/tua"), Map.of("ngay", ngay10.toString()), null);
        assertThat(tuaLui.getStatusCode().value()).isEqualTo(400);
        assertThat(tuaBang.getStatusCode().value()).isEqualTo(400);
        assertThat(jdbc.queryForObject("SELECT so_ngay_lech FROM DONG_HO_TO_CHUC WHERE to_chuc_id = ?", Integer.class, idHieu))
                .isEqualTo(10);
    }

    @Test
    @Order(4)
    void khoiPhuc_veMauVaNgayThat_vaTokenCuBi401() throws Exception {
        String tokenHieuCu = dangNhap("0981000020");
        String tokenDuc = dangNhap("0982000020");
        Long idHieuCu = jdbc.queryForObject("SELECT id FROM TO_CHUC WHERE ma = 'hop-cat-1'", Long.class);

        Integer soThanhToanMau = jdbc.queryForObject(
                "SELECT count(*) FROM THANH_TOAN tt JOIN HOA_DON hd ON hd.id = tt.hoa_don_id WHERE hd.to_chuc_id = ?",
                Integer.class, idHieuCu);
        Map<String, Object> hoaDon = jdbc.queryForMap(
                "SELECT hd.id, hd.ky_id, ky.toa_nha_id "
                        + "FROM HOA_DON hd "
                        + "JOIN KY_THANH_TOAN ky ON ky.id = hd.ky_id "
                        + "JOIN TOA_NHA t ON t.id = ky.toa_nha_id "
                        + "WHERE hd.to_chuc_id = ? AND t.ma_toa = 'DEMO-P1' AND hd.trang_thai IN ('DA_PHAT_HANH', 'DA_THU_MOT_PHAN') AND hd.tong_tien > hd.da_thu LIMIT 1",
                idHieuCu);
        var ghiThu = postJson(
                urlApp("/api/toa-nha/" + hoaDon.get("toa_nha_id") + "/ky-thanh-toan/" + hoaDon.get("ky_id") + "/hoa-don/" + hoaDon.get("id") + "/thanh-toan"),
                Map.of("soTien", "100000", "hinhThuc", "TIEN_MAT", "ngayThu", ngayThat().plusDays(10).toString()),
                tokenHieuCu
        );
        assertThat(ghiThu.getStatusCode().value()).isEqualTo(201);

        var kp = postJson(urlDieuKhien("/dieu-khien/api/hop-cat/hop-cat-1/khoi-phuc"), null, null);
        assertThat(kp.getStatusCode().value()).isEqualTo(200);
        assertThat(json.readTree(kp.getBody()).path("soNgayLech").asInt()).isEqualTo(0);

        Long idHieuMoi = jdbc.queryForObject("SELECT id FROM TO_CHUC WHERE ma = 'hop-cat-1'", Long.class);
        assertThat(idHieuMoi).isNotEqualTo(idHieuCu);
        assertThat(jdbc.queryForObject(
                "SELECT count(*) FROM THANH_TOAN tt JOIN HOA_DON hd ON hd.id = tt.hoa_don_id WHERE hd.to_chuc_id = ?",
                Integer.class, idHieuMoi)).isEqualTo(soThanhToanMau);

        assertThat(get(urlApp("/api/auth/me"), tokenHieuCu).getStatusCode().value()).isEqualTo(401);
        assertThat(get(urlApp("/api/auth/me"), tokenDuc).getStatusCode().value()).isEqualTo(200);

        String tokenHieuMoi = dangNhap("0981000020");
        assertThat(json.readTree(get(urlApp("/api/auth/me"), tokenHieuMoi).getBody()).path("soNgayLech").asInt()).isEqualTo(0);
    }

    @Test
    @Order(5)
    void chayDinhKy_chiHopCatDo() throws Exception {
        Long id1 = jdbc.queryForObject("SELECT id FROM TO_CHUC WHERE ma = 'hop-cat-1'", Long.class);
        Long id2 = jdbc.queryForObject("SELECT id FROM TO_CHUC WHERE ma = 'hop-cat-2'", Long.class);
        LocalDate ngay40 = ngayThat().plusDays(40);
        assertThat(postJson(urlDieuKhien("/dieu-khien/api/hop-cat/hop-cat-1/tua"), Map.of("ngay", ngay40.toString()), null)
                .getStatusCode().value()).isEqualTo(200);
        assertThat(postJson(urlDieuKhien("/dieu-khien/api/hop-cat/hop-cat-2/tua"), Map.of("ngay", ngay40.toString()), null)
                .getStatusCode().value()).isEqualTo(200);

        jdbc.update("DELETE FROM NHAC_TIEN_MOC");
        int moc2Truoc = jdbc.queryForObject(
                "SELECT count(*) FROM NHAC_TIEN_MOC m JOIN HOA_DON hd ON hd.id = m.hoa_don_id WHERE hd.to_chuc_id = ?",
                Integer.class, id2);

        var res = postJson(urlDieuKhien("/dieu-khien/api/hop-cat/hop-cat-1/chay-dinh-ky"), null, null);
        assertThat(res.getStatusCode().value()).isEqualTo(200);

        int moc1Sau = jdbc.queryForObject(
                "SELECT count(*) FROM NHAC_TIEN_MOC m JOIN HOA_DON hd ON hd.id = m.hoa_don_id WHERE hd.to_chuc_id = ?",
                Integer.class, id1);
        int moc2Sau = jdbc.queryForObject(
                "SELECT count(*) FROM NHAC_TIEN_MOC m JOIN HOA_DON hd ON hd.id = m.hoa_don_id WHERE hd.to_chuc_id = ?",
                Integer.class, id2);
        assertThat(moc1Sau).isGreaterThan(0);
        assertThat(moc2Sau).isEqualTo(moc2Truoc);
    }

    @Test
    @Order(6)
    void trangDieuKhien_chiCongRieng() {
        var res = get(urlDieuKhien("/dieu-khien"), null);
        assertThat(res.getStatusCode().value()).isEqualTo(200);
        assertThat(res.getHeaders().getContentType()).isNotNull();
        assertThat(res.getHeaders().getContentType().toString()).contains("text/html");
        assertThat(res.getBody()).contains("Khôi phục");

        assertThat(get(urlApp("/dieu-khien"), null).getStatusCode().value()).isEqualTo(404);
    }

    @Test
    @Order(7)
    void postThieuHeaderXDieuKhien_403() {
        var res = http.post().uri(urlDieuKhien("/dieu-khien/api/hop-cat/hop-cat-1/chay-dinh-ky"))
                .exchange((rq, rs) -> ResponseEntity.status(rs.getStatusCode()).body(""));
        assertThat(res.getStatusCode().value()).isEqualTo(403);
        var tua = http.post().uri(urlDieuKhien("/dieu-khien/api/hop-cat/hop-cat-1/tua"))
                .contentType(MediaType.TEXT_PLAIN).body("{\"ngay\":\"2999-01-01\"}")
                .exchange((rq, rs) -> ResponseEntity.status(rs.getStatusCode()).body(""));
        assertThat(tua.getStatusCode().value()).isEqualTo(403);
    }

    @Test
    @Order(8)
    void duongMaHoaTrenCongCongKhai_404() {
        for (String p : new String[] {"/%64ieu-khien", "/%64ieu-khien/api/hop-cat", "/dieu-khien;x", "/dieu-khien;x/api/hop-cat"}) {
            var res = http.get().uri(URI.create(urlApp(p)))
                    .exchange((rq, rs) -> ResponseEntity.status(rs.getStatusCode()).body(""));
            assertThat(res.getStatusCode().value()).as(p).isEqualTo(404);
        }
    }

    @Test
    @Order(9)
    void haiLuongTuaCungLuc_dbKhopBoNho() throws Exception {
        Long id = jdbc.queryForObject("SELECT id FROM TO_CHUC WHERE ma = 'hop-cat-2'", Long.class);
        for (int i = 0; i < 15; i++) {
            LocalDate homNay = dongHo.homNay(id);
            var pool = java.util.concurrent.Executors.newFixedThreadPool(2);
            var vach = new java.util.concurrent.CyclicBarrier(2);
            try {
                var fa = pool.submit(() -> { vach.await(); return postJson(urlDieuKhien("/dieu-khien/api/hop-cat/hop-cat-2/tua"), Map.of("ngay", homNay.plusDays(1).toString()), null); });
                var fb = pool.submit(() -> { vach.await(); return postJson(urlDieuKhien("/dieu-khien/api/hop-cat/hop-cat-2/tua"), Map.of("ngay", homNay.plusDays(2).toString()), null); });
                fa.get();
                fb.get();
            } finally {
                pool.shutdownNow();
            }
            Integer db = jdbc.queryForObject("SELECT so_ngay_lech FROM DONG_HO_TO_CHUC WHERE to_chuc_id = ?", Integer.class, id);
            assertThat(dongHo.homNay(id)).as("vòng " + i).isEqualTo(homNay.plusDays(2));
            assertThat(db).as("DB khớp bộ nhớ, vòng " + i).isEqualTo(dongHo.soNgayLech(id));
        }
    }
}
