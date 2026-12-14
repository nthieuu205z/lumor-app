package com.prj1.ccm.publicportal;

import com.prj1.ccm.auth.JwtTokenService;
import com.prj1.ccm.auth.NguoiDungRepository;
import com.prj1.ccm.support.HaiToChucFixture;
import com.prj1.ccm.toanha.TrangThaiPhongService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** S5: cổng công khai chỉ thấy toà đang đăng của tổ chức hoạt động; ảnh phòng sạch EXIF; GET công khai không ghi DB. */
@Testcontainers
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
class CongKhaiPhongIntegrationTest {
    private static final Path STORAGE_ROOT = createStorageRoot();
    @Container
    static final PostgreSQLContainer<?> POSTGRES = new com.prj1.ccm.support.TestPostgres("postgres:17-alpine");

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired JwtTokenService tokens;
    @Autowired NguoiDungRepository thanhVienRepo;
    @MockitoSpyBean TrangThaiPhongService trangThaiPhong;

    @DynamicPropertySource
    static void ds(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        r.add("spring.datasource.username", POSTGRES::getUsername);
        r.add("spring.datasource.password", POSTGRES::getPassword);
        r.add("app.anh.storage-root", () -> STORAGE_ROOT.toString());
    }

    private static Path createStorageRoot() {
        try { return Files.createTempDirectory("anh-phong-test"); } catch (Exception e) { throw new IllegalStateException(e); }
    }

    private String publicGet(String url) throws Exception {
        return mvc.perform(get(url)).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
    }

    private int status(org.springframework.test.web.servlet.RequestBuilder rb) throws Exception {
        return mvc.perform(rb).andReturn().getResponse().getStatus();
    }

    @Test
    void chiToaDangDangCuaToChucHoatDongLenCong_vaToChucKiaKhongBatDuocToaNay() throws Exception {
        var f = new HaiToChucFixture(jdbc, tokens, thanhVienRepo);
        // mặc định tắt: không toà nào lên cổng
        assertThat(publicGet("/api/public/phong")).doesNotContain(f.a.marker()).doesNotContain(f.b.marker());
        assertThat(publicGet("/api/public/toa-nha")).doesNotContain(f.a.marker());

        String chuA = f.token(f.a.thanhVien().get("QL"));
        assertThat(status(put("/api/toa-nha/" + f.a.toaNhaId() + "/dang-cong-khai").header("Authorization", "Bearer " + chuA)
                .contentType(MediaType.APPLICATION_JSON).content("{\"dangCongKhai\":true}"))).isEqualTo(200);
        String phongA = publicGet("/api/public/phong");
        assertThat(phongA).contains(f.a.marker()).doesNotContain(f.b.marker());
        assertThat(publicGet("/api/public/phong/" + f.a.phongId())).contains(f.a.marker());
        assertThat(status(get("/api/public/phong/" + f.b.phongId()))).isEqualTo(404);

        // thành viên B (kể cả tài khoản hai nơi đang chọn B) bật/đọc/sửa toà và phòng của A -> 404
        for (String ten : new String[]{"CHU", "QL", "M1", "M4"}) {
            String tokenB = f.token(f.b.thanhVien().get(ten));
            String bearer = "Bearer " + tokenB;
            assertThat(status(put("/api/toa-nha/" + f.a.toaNhaId() + "/dang-cong-khai").header("Authorization", bearer)
                    .contentType(MediaType.APPLICATION_JSON).content("{\"dangCongKhai\":false}"))).as(ten).isEqualTo(404);
            assertThat(status(put("/api/phong/" + f.a.phongId() + "/thong-tin-cong-khai").header("Authorization", bearer)
                    .contentType(MediaType.APPLICATION_JSON).content("{\"moTa\":\"x\",\"tienIch\":[]}"))).as(ten).isEqualTo(404);
            assertThat(status(multipart("/api/phong/" + f.a.phongId() + "/anh").file(new MockMultipartFile("tep", "a.jpg", "image/jpeg", jpeg(10, 10, false)))
                    .header("Authorization", bearer))).as(ten).isEqualTo(404);
        }
        assertThat(jdbc.queryForObject("SELECT dang_cong_khai FROM TOA_NHA WHERE id = ?", Boolean.class, f.a.toaNhaId())).isTrue();

        // đặt lịch hẹn: toà đang đăng nhận, toà tắt 404
        String lich = "{\"hoTen\":\"Khach Moi\",\"soDienThoai\":\"0900000009\",\"toaNhaId\":%d,\"phongId\":%d,\"thoiGianHen\":\"%s\"}";
        String hen = LocalDateTime.now().plusDays(2).withNano(0).toString();
        assertThat(status(post("/api/public/dat-lich-hen").contentType(MediaType.APPLICATION_JSON)
                .content(lich.formatted(f.a.toaNhaId(), f.a.phongId(), hen)))).isEqualTo(201);
        assertThat(status(post("/api/public/dat-lich-hen").contentType(MediaType.APPLICATION_JSON)
                .content(lich.formatted(f.b.toaNhaId(), f.b.phongId(), hen)))).isEqualTo(404);

        // tổ chức bị khoá -> toà biến mất; mở lại -> trở lại
        jdbc.update("UPDATE TO_CHUC SET trang_thai = 'BI_KHOA' WHERE id = ?", f.a.id());
        assertThat(publicGet("/api/public/phong")).doesNotContain(f.a.marker());
        assertThat(publicGet("/api/public/toa-nha")).doesNotContain(f.a.marker());
        assertThat(status(get("/api/public/phong/" + f.a.phongId()))).isEqualTo(404);
        jdbc.update("UPDATE TO_CHUC SET trang_thai = 'HOAT_DONG' WHERE id = ?", f.a.id());
        assertThat(publicGet("/api/public/phong")).contains(f.a.marker());

        // tắt đăng -> biến mất
        assertThat(status(put("/api/toa-nha/" + f.a.toaNhaId() + "/dang-cong-khai").header("Authorization", "Bearer " + chuA)
                .contentType(MediaType.APPLICATION_JSON).content("{\"dangCongKhai\":false}"))).isEqualTo(200);
        assertThat(publicGet("/api/public/phong")).doesNotContain(f.a.marker());
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void datLichThongBaoChoQuanLyHoatDongHoacChuDuocGanToa() throws Exception {
        var f = new HaiToChucFixture(jdbc, tokens, thanhVienRepo);
        var a = f.a.thanhVien();
        jdbc.update("UPDATE TOA_NHA SET dang_cong_khai = TRUE WHERE id = ?", f.a.toaNhaId());
        jdbc.update("INSERT INTO PHAN_QUYEN_TOA(nguoi_dung_id, toa_nha_id) VALUES (?, ?)", a.get("CHU"), f.a.toaNhaId());
        String body = """
                {"hoTen":"Khach Test","soDienThoai":"0900000009","toaNhaId":%d,"thoiGianHen":"%s"}
                """.formatted(f.a.toaNhaId(), LocalDateTime.now().plusDays(2).withNano(0));
        for (var nguoiNhan : java.util.List.of(java.util.List.of(a.get("QL"), a.get("M1")), java.util.List.of(a.get("CHU")))) {
            var res = mvc.perform(post("/api/public/dat-lich-hen").contentType(MediaType.APPLICATION_JSON).content(body))
                    .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isCreated()).andReturn();
            Number id = com.jayway.jsonpath.JsonPath.read(res.getResponse().getContentAsString(), "$.lichHenId");
            assertThat(jdbc.queryForList("SELECT nguoi_nhan_id FROM THONG_BAO WHERE doi_tuong_loai = 'LICH_HEN_XEM_PHONG' AND doi_tuong_id = ?",
                    Long.class, id.longValue())).containsExactlyInAnyOrderElementsOf(nguoiNhan);
            jdbc.update("UPDATE NGUOI_DUNG SET trang_thai = 'BI_KHOA' WHERE id IN (?, ?)", a.get("QL"), a.get("M1"));
        }
    }

    @Test
    void getCongKhaiKhongGhiDb() throws Exception {
        var f = new HaiToChucFixture(jdbc, tokens, thanhVienRepo);
        jdbc.update("UPDATE TOA_NHA SET dang_cong_khai = TRUE WHERE id IN (?, ?)", f.a.toaNhaId(), f.b.toaNhaId());
        // hợp đồng đã hết hạn nhưng phòng còn ghi TRONG/DANG_THUE lệch: nếu GET còn đồng bộ thì bảng PHONG sẽ đổi
        jdbc.update("UPDATE PHONG SET trang_thai = 'DANG_THUE' WHERE id = ?", f.a.phongId());
        String truoc = bang();
        mvc.perform(get("/api/public/toa-nha")).andReturn();
        mvc.perform(get("/api/public/phong")).andReturn();
        mvc.perform(get("/api/public/phong/" + f.a.phongId())).andReturn();
        verify(trangThaiPhong, never()).dongBoTheoToaNhaId(any(), any());
        assertThat(bang()).isEqualTo(truoc);
    }

    private String bang() {
        return jdbc.queryForObject("SELECT (SELECT md5(string_agg(x::text, '|' ORDER BY x::text)) FROM PHONG x) || (SELECT count(*) FROM LICH_HEN_XEM_PHONG)"
                + " || (SELECT count(*) FROM ANH_DINH_KEM) || (SELECT md5(string_agg(x::text, '|' ORDER BY x::text)) FROM TOA_NHA x)", String.class);
    }

    @Test
    void anhPhong_sachExif_gioiHan8Anh_vaKhongLoAnhNguoiThue() throws Exception {
        var f = new HaiToChucFixture(jdbc, tokens, thanhVienRepo);
        String bearer = "Bearer " + f.token(f.a.thanhVien().get("QL"));
        String url = "/api/phong/" + f.a.phongId() + "/anh";
        jdbc.update("DELETE FROM ANH_DINH_KEM WHERE doi_tuong_loai = 'PHONG' AND doi_tuong_id = ?", f.a.phongId()); // fixture đã có 1 ảnh phòng

        byte[] goc = jpeg(2400, 1200, true);
        assertThat(new String(goc, StandardCharsets.ISO_8859_1)).contains("GPSLatitude");
        MvcResult up = mvc.perform(multipart(url).file(new MockMultipartFile("tep", "a.jpg", "image/jpeg", goc)).header("Authorization", bearer)).andReturn();
        assertThat(up.getResponse().getStatus()).isEqualTo(201);
        long anhId = Long.parseLong(up.getResponse().getContentAsString().replaceAll("\\D+", ""));

        // đọc lại bằng đường quản lý: không còn EXIF/GPS, cạnh dài <= 1600
        byte[] luu = mvc.perform(get(url + "/" + anhId).header("Authorization", bearer)).andReturn().getResponse().getContentAsByteArray();
        assertThat(new String(luu, StandardCharsets.ISO_8859_1)).doesNotContain("GPSLatitude").doesNotContain("Exif");
        BufferedImage doc = ImageIO.read(new ByteArrayInputStream(luu));
        assertThat(Math.max(doc.getWidth(), doc.getHeight())).isEqualTo(1600);

        // tệp không phải ảnh -> 400
        assertThat(status(multipart(url).file(new MockMultipartFile("tep", "a.jpg", "image/jpeg", "khong phai anh".getBytes())).header("Authorization", bearer))).isEqualTo(400);

        // toà tắt: ảnh công khai 404; bật: 200 + cache 1 ngày
        assertThat(status(get("/api/public/anh/" + anhId))).isEqualTo(404);
        jdbc.update("UPDATE TOA_NHA SET dang_cong_khai = TRUE WHERE id = ?", f.a.toaNhaId());
        var res = mvc.perform(get("/api/public/anh/" + anhId)).andReturn().getResponse();
        assertThat(res.getStatus()).isEqualTo(200);
        assertThat(res.getHeader("Cache-Control")).isEqualTo("public, max-age=86400");
        assertThat(publicGet("/api/public/phong/" + f.a.phongId())).contains("/api/public/anh/" + anhId);

        // ảnh hồ sơ người thuê không lấy được qua cổng công khai
        long anhNt = jdbc.queryForObject("INSERT INTO ANH_DINH_KEM(doi_tuong_loai, doi_tuong_id, khoa_luu_tru, loai_noi_dung, kich_thuoc) VALUES ('NGUOI_THUE', ?, 'nt-khoa-1.jpg', 'image/jpeg', 10) RETURNING id", Long.class, f.a.nguoiThueId());
        assertThat(status(get("/api/public/anh/" + anhNt))).isEqualTo(404);

        // đổi thứ tự, xoá, tới 8 ảnh rồi ảnh thứ 9 -> 409
        for (int i = 0; i < 7; i++) {
            assertThat(status(multipart(url).file(new MockMultipartFile("tep", "b.jpg", "image/jpeg", jpeg(40, 30, false))).header("Authorization", bearer))).isEqualTo(201);
        }
        assertThat(status(multipart(url).file(new MockMultipartFile("tep", "c.jpg", "image/jpeg", jpeg(40, 30, false))).header("Authorization", bearer))).isEqualTo(409);
        var ids = jdbc.queryForList("SELECT id FROM ANH_DINH_KEM WHERE doi_tuong_loai = 'PHONG' AND doi_tuong_id = ? ORDER BY thu_tu, id", Long.class, f.a.phongId());
        assertThat(ids).hasSize(8).first().isEqualTo(anhId);
        var daoNguoc = new java.util.ArrayList<>(ids);
        java.util.Collections.reverse(daoNguoc);
        assertThat(status(put(url + "/thu-tu").header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON)
                .content("{\"anhIds\":" + daoNguoc + "}"))).isEqualTo(204);
        assertThat(publicGet("/api/public/phong/" + f.a.phongId())).contains("\"anhDaiDien\":\"/api/public/anh/" + daoNguoc.get(0) + "\"");
        assertThat(status(put(url + "/thu-tu").header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON).content("{\"anhIds\":[1]}"))).isEqualTo(400);
        assertThat(status(delete(url + "/" + anhId).header("Authorization", bearer))).isEqualTo(204);
        assertThat(status(get("/api/public/anh/" + anhId))).isEqualTo(404);
    }

    @Test
    void moTaVaTienIch_luuVaKiemGioiHan() throws Exception {
        var f = new HaiToChucFixture(jdbc, tokens, thanhVienRepo);
        String bearer = "Bearer " + f.token(f.a.thanhVien().get("QL"));
        String url = "/api/phong/" + f.a.phongId() + "/thong-tin-cong-khai";
        assertThat(status(put(url).header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON)
                .content("{\"moTa\":\"Phong thoang\",\"tienIch\":[\"Điều hòa\",\"Nước nóng\",\"Điều hòa\"]}"))).isEqualTo(200);
        assertThat(mvc.perform(get(url).header("Authorization", bearer)).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8))
                .contains("\"moTa\":\"Phong thoang\"").contains("[\"Điều hòa\",\"Nước nóng\"]");
        assertThat(status(put(url).header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON)
                .content("{\"moTa\":\"" + "x".repeat(2001) + "\",\"tienIch\":[]}"))).isEqualTo(400);
        assertThat(status(put(url).header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON)
                .content("{\"moTa\":\"\",\"tienIch\":[\"a,b\"]}"))).isEqualTo(400);
    }

    /** JPEG hợp lệ; {@code coGps} chèn thêm đoạn APP1 "Exif" mang chuỗi GPS ngay sau SOI. */
    private static byte[] jpeg(int w, int h, boolean coGps) throws Exception {
        BufferedImage img = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        var g = img.createGraphics();
        g.setPaint(new java.awt.GradientPaint(0, 0, java.awt.Color.DARK_GRAY, w, h, java.awt.Color.ORANGE));
        g.fillRect(0, 0, w, h);
        g.dispose();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(img, "jpg", out);
        byte[] b = out.toByteArray();
        if (!coGps) return b;
        byte[] payload = "Exif\0\0MM\0*\0\0\0\10GPSLatitude=21.0285N GPSLongitude=105.8542E".getBytes(StandardCharsets.ISO_8859_1);
        ByteArrayOutputStream r = new ByteArrayOutputStream();
        r.write(b, 0, 2);
        r.write(0xFF); r.write(0xE1);
        r.write((payload.length + 2) >> 8); r.write((payload.length + 2) & 0xFF);
        r.write(payload);
        r.write(b, 2, b.length - 2);
        return r.toByteArray();
    }
}
