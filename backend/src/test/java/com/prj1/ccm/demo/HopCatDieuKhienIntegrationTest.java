package com.prj1.ccm.demo;

import com.prj1.ccm.dongho.DongHoNghiepVu;
import com.prj1.ccm.payos.PayosClient;
import com.prj1.ccm.payos.PayosDoiSoatService;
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
import org.springframework.test.context.bean.override.mockito.MockitoBean;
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
import static org.mockito.Mockito.verifyNoInteractions;

@Testcontainers
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "lumor.demo.bat=true",
                "lumor.demo.thanh-toan-gia-lap=true",
                "app.payos.master-key=",
                "app.payos.base-url=http://127.0.0.1:1",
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
    @Autowired PayosDoiSoatService doiSoat;
    @MockitoBean PayosClient provider;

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

    @Test
    @Order(5)
    void lichHenCongKhaiDiVaoDungHopCatDuPhongTrungTen() throws Exception {
        var phong1 = phongTrongCuaHopCat("hop-cat-1");
        var phong2 = phongTrongCuaHopCat("hop-cat-2");
        String id1 = phong1.get("phong_id").toString(), id2 = phong2.get("phong_id").toString();
        String toa1 = phong1.get("toa_nha_id").toString(), toa2 = phong2.get("toa_nha_id").toString();
        String scope = "?hopCat=hop-cat-2";
        assertThat(json.readTree(get(urlApp("/api/public/hop-cat"), null).getBody()).toString())
                .isEqualTo("[\"hop-cat-1\",\"hop-cat-2\"]");
        assertThat(json.readTree(get(urlApp("/api/public/toa-nha"), null).getBody()).size()).isZero();
        assertThat(json.readTree(get(urlApp("/api/public/phong"), null).getBody()).size()).isZero();
        assertThat(ids(get(urlApp("/api/public/toa-nha" + scope), null)))
                .contains(toa2).doesNotContain(toa1);
        assertThat(ids(get(urlApp("/api/public/phong" + scope), null)))
                .contains(id2).doesNotContain(id1);
        assertThat(get(urlApp("/api/public/phong/" + id1 + scope), null).getStatusCode().value()).isEqualTo(404);
        assertThat(get(urlApp("/api/public/phong/" + id2 + scope), null).getStatusCode().value()).isEqualTo(200);
        assertThat(get(urlApp("/api/public/phong?hopCat=khong-ton-tai"), null).getStatusCode().value()).isEqualTo(404);

        var yeuCau = new java.util.HashMap<String, Object>(Map.of("hoTen", "Khách thử cách ly", "soDienThoai", "0900000018",
                "thoiGianHen", LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh")).plusDays(1) + "T09:30", "phongId", id1, "toaNhaId", toa1));
        String datLich = "/api/public/dat-lich-hen";
        assertThat(postJson(urlApp(datLich), yeuCau, null).getStatusCode().value()).isEqualTo(400);
        assertThat(postJson(urlApp(datLich + scope), yeuCau, null).getStatusCode().value()).isEqualTo(404);
        yeuCau.put("phongId", id2); yeuCau.put("toaNhaId", toa2);
        var daDat = postJson(urlApp(datLich + scope), yeuCau, null);
        assertThat(daDat.getStatusCode().value()).isEqualTo(201);
        String lich = json.readTree(daDat.getBody()).path("lichHenId").asText();
        assertThat(ids(get(urlApp("/api/lich-hen?toaNhaId=" + toa2), dangNhap((String) phong2.get("so_dien_thoai"))))).contains(lich);
        assertThat(ids(get(urlApp("/api/lich-hen"), dangNhap((String) phong1.get("so_dien_thoai"))))).doesNotContain(lich);
    }

    private java.util.List<String> ids(ResponseEntity<String> res) throws Exception {
        assertThat(res.getStatusCode().value()).isEqualTo(200);
        var ids = new java.util.ArrayList<String>();
        for (var item : json.readTree(res.getBody())) ids.add(item.path("id").asText());
        return ids;
    }

    private Map<String, Object> phongTrongCuaHopCat(String ma) {
        return jdbc.queryForMap("""
                SELECT p.id AS phong_id, t.id AS toa_nha_id, tk.so_dien_thoai
                FROM phong p JOIN toa_nha t ON t.id = p.toa_nha_id JOIN to_chuc tc ON tc.id = t.to_chuc_id
                JOIN phan_quyen_toa pq ON pq.toa_nha_id = t.id JOIN nguoi_dung nd ON nd.id = pq.nguoi_dung_id
                JOIN tai_khoan tk ON tk.id = nd.tai_khoan_id
                WHERE tc.ma = ? AND t.ma_toa = 'DEMO-P1' AND t.dang_cong_khai AND p.trang_thai = 'TRONG' AND nd.vai_tro = 'QUAN_LY'
                ORDER BY p.id, nd.id LIMIT 1
                """, ma);
    }

    @Test
    @Order(10)
    void giaLapQuaCongRieng_ghiHoaDonVaBienLaiMotLan_roiKhoiPhuc() throws Exception {
        var hd = jdbc.queryForMap("""
                SELECT hd.id, hd.to_chuc_id, tk.so_dien_thoai, hd.tong_tien - hd.da_thu AS con_no
                FROM hoa_don hd JOIN to_chuc tc ON tc.id = hd.to_chuc_id
                JOIN hop_dong h ON h.id = hd.hop_dong_id JOIN nguoi_dung nd ON nd.nguoi_thue_id = h.nguoi_thue_id
                JOIN tai_khoan tk ON tk.id = nd.tai_khoan_id
                WHERE tc.ma = 'hop-cat-1' AND hd.trang_thai = 'DA_PHAT_HANH' AND hd.tong_tien > hd.da_thu
                  AND nd.vai_tro = 'NGUOI_THUE' ORDER BY hd.id LIMIT 1
                """);
        long hoaDonId = ((Number) hd.get("id")).longValue();
        String token = dangNhap((String) hd.get("so_dien_thoai"));
        String path = "/dieu-khien/api/hop-cat/hop-cat-1/thanh-toan-gia-lap";
        String path2 = path.replace("hop-cat-1", "hop-cat-2");
        var res = postJson(urlApp("/api/cong/hoa-don/" + hoaDonId + "/payos"), null, token);
        assertThat(res.getStatusCode().value()).isEqualTo(200);
        var yc = json.readTree(res.getBody());
        assertThat(yc.path("giaLap").asBoolean()).isTrue();
        long code = yc.path("orderCode").asLong();
        long id = yc.path("id").asLong();
        assertThat(yc.path("qrCode").asText()).isEqualTo("LUMOR-DEMO:" + code);
        assertThat(yc.path("checkoutUrl").isNull()).isTrue();
        assertThat(yc.path("soTien").asText()).isEqualTo(hd.get("con_no").toString());
        String status = "/api/payos/yeu-cau/" + id;
        assertThat(json.readTree(get(urlApp(status), token).getBody()).path("trangThai").asText()).isEqualTo("CHO");
        jdbc.update("UPDATE yeu_cau_thanh_toan_payos SET doi_soat_luc = NULL WHERE id = ?", id);
        assertThat(doiSoat.doiSoatDenHan()).isZero();
        assertThat(get(urlApp(path), null).getStatusCode().value()).isEqualTo(404);
        var publicPost = http.post().uri(urlApp(path + "/" + code)).header("X-Dieu-Khien", "1")
                .header("Forwarded", "host=localhost:" + CONG_DIEU_KHIEN)
                .header("X-Forwarded-Port", Integer.toString(CONG_DIEU_KHIEN))
                .exchange((req, resp) -> resp.getStatusCode().value());
        assertThat(publicPost).isEqualTo(404);
        int thieuHeader = http.post().uri(urlDieuKhien(path + "/" + code)).exchange((req, resp) -> resp.getStatusCode().value());
        assertThat(thieuHeader).isEqualTo(403);
        assertThat(postJson(urlDieuKhien(path2 + "/" + code), null, null).getStatusCode().value()).isEqualTo(404);
        assertThat(get(urlDieuKhien(path.replace("hop-cat-1", "hop-cat-1-extra")), null).getStatusCode().value()).isEqualTo(404);
        assertThat(json.readTree(get(urlDieuKhien(path2), null).getBody())).isEmpty();
        var listed = json.readTree(get(urlDieuKhien(path), null).getBody()).get(0);
        assertThat(listed.path("orderCode").asLong()).isEqualTo(code);
        assertThat(listed.path("soTien").asText()).isEqualTo(yc.path("soTien").asText());
        assertThat(listed.path("phamVi").asText()).isNotBlank();

        for (int lan = 0; lan < 2; lan++) {
            var xacNhan = postJson(urlDieuKhien(path + "/" + code), Map.of("soTien", 1), null);
            assertThat(xacNhan.getStatusCode().value()).isEqualTo(200);
            assertThat(json.readTree(xacNhan.getBody()).path("trangThai").asText()).isEqualTo("DA_NHAN");
        }
        var kq = json.readTree(get(urlApp(status), token).getBody());
        assertThat(kq.path("trangThai").asText()).isEqualTo("DA_NHAN");
        assertThat(kq.path("daNhan").asText()).isEqualTo(yc.path("soTien").asText());
        assertThat(kq.path("conNo").asText()).isEqualTo("0.00");
        assertThat(kq.path("giaLap").asBoolean()).isTrue();
        assertThat(kq.path("orderCode").asLong()).isEqualTo(code);
        assertThat(kq.path("hoaDon").get(0).path("soTienDaGhi").asText()).isEqualTo(yc.path("soTien").asText());
        long bienLaiId = kq.path("bienLai").get(0).path("thanhToanId").asLong();
        String owner = dangNhap("0981000011");
        String don = "/api/payos/don-thanh-toan";
        var danhSach = get(urlApp(don + "?q=" + code), owner);
        assertThat(danhSach.getStatusCode().value()).isEqualTo(200);
        var list = json.readTree(danhSach.getBody()).path("cacDon");
        assertThat(list).hasSize(1);
        assertThat(list.get(0).path("giaLap").asBoolean()).isTrue();
        var chiTiet = get(urlApp(don + "/" + code), owner);
        assertThat(chiTiet.getStatusCode().value()).isEqualTo(200);
        var ct = json.readTree(chiTiet.getBody());
        assertThat(ct.path("giaLap").asBoolean()).isTrue();
        assertThat(ct.path("hoaDon").get(0).path("thanhToanId").asLong()).isEqualTo(bienLaiId);
        var pdf = http.get().uri(urlApp("/api/thanh-toan/" + bienLaiId + "/bien-lai-pdf"))
                .header("Authorization", "Bearer " + token).retrieve().body(byte[].class);
        var reader = new com.lowagie.text.pdf.PdfReader(pdf);
        try {
            assertThat(new com.lowagie.text.pdf.parser.PdfTextExtractor(reader).getTextFromPage(1))
                    .contains("GIẢ LẬP", "Không có chuyển tiền thật");
        } finally {
            reader.close();
        }
        assertThat(jdbc.queryForObject("SELECT trang_thai FROM hoa_don WHERE id = ?", String.class, hoaDonId)).isEqualTo("DA_THANH_TOAN");
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM payos_giao_dich gd JOIN thanh_toan tt ON tt.id = gd.thanh_toan_id
                WHERE gd.yeu_cau_id = ? AND tt.hoa_don_id = ? AND tt.so_tien = gd.so_tien AND tt.ma_bien_lai <> ''
                """, Long.class, id, hoaDonId)).isEqualTo(1L);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM payos_giao_dich WHERE yeu_cau_id = ?", Long.class, id)).isEqualTo(1L);
        assertThat(postJson(urlDieuKhien("/dieu-khien/api/hop-cat/hop-cat-1/khoi-phuc"), null, null).getStatusCode().value()).isEqualTo(200);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM payos_giao_dich WHERE order_code = ?", Long.class, code)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM yeu_cau_payos_chi_tiet WHERE yeu_cau_id = ?", Long.class, id)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM yeu_cau_thanh_toan_payos WHERE id = ?", Long.class, id)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM thanh_toan WHERE hoa_don_id = ?", Long.class, hoaDonId)).isZero();
        verifyNoInteractions(provider);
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
        assertThat(ghiThu.getStatusCode().value()).isEqualTo(410);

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
