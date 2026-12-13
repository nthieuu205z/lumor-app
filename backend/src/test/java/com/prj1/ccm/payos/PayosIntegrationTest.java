package com.prj1.ccm.payos;

import com.prj1.ccm.auth.JwtTokenService;
import com.prj1.ccm.auth.NguoiDungRepository;
import com.prj1.ccm.support.HaiToChucFixture;
import com.prj1.ccm.support.HaiToChucFixture.ToChuc;
import com.prj1.ccm.support.TaiKhoanThu;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/** payOS end-to-end với một máy chủ payOS giả (HttpServer): cấu hình khoá, tạo QR, webhook, đối soát, lệch tiền, tách tổ chức. */
@Testcontainers
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@ExtendWith(OutputCaptureExtension.class)
class PayosIntegrationTest {
    @Container
    static final PostgreSQLContainer<?> POSTGRES = new com.prj1.ccm.support.TestPostgres("postgres:17-alpine");
    static final FakePayos PAYOS = FakePayos.khoiDong();
    private static final JsonMapper JSON = JsonMapper.builder().build();

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        r.add("spring.datasource.username", POSTGRES::getUsername);
        r.add("spring.datasource.password", POSTGRES::getPassword);
        r.add("app.payos.master-key", () -> Base64.getEncoder().encodeToString(new byte[32]));
        r.add("app.payos.base-url", () -> "http://127.0.0.1:" + PAYOS.server.getAddress().getPort());
        r.add("app.payos.doi-soat-bat", () -> "false");
    }

    @AfterAll
    static void dung() {
        PAYOS.server.stop(0);
    }

    @org.springframework.boot.test.web.server.LocalServerPort int port;
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired JwtTokenService tokens;
    @Autowired NguoiDungRepository thanhVienRepo;
    @Autowired PayosDoiSoatService doiSoat;
    @Autowired YeuCauThanhToanPayosService yeuCauService;

    HaiToChucFixture f;
    Khoa kA, kB;

    @BeforeEach
    void batDau() {
        PAYOS.appPort = port;
        PAYOS.guiWebhookMau = true;
        f = new HaiToChucFixture(jdbc, tokens, thanhVienRepo);
        kA = new Khoa(f.a);
        kB = new Khoa(f.b);
        // fixture có sẵn một dòng thu 1.000.000 mà không cập nhật da_thu: bỏ đi để hoá đơn còn nợ nguyên 3.000.000
        jdbc.update("DELETE FROM THANH_TOAN WHERE id IN (?, ?)", f.a.phu("thanhToanId"), f.b.phu("thanhToanId"));
    }

    // ---------------------------------------------------------------- P1: cấu hình

    @Test
    void cauHinh_chiChuDuocVao_khoaKhongLoRa_clientIdTrungToChucKhac409() throws Exception {
        for (String ai : List.of("QL", "NT", "THO")) {
            assertThat(goi(get("/api/payos/cau-hinh"), tok(f.a, ai)).status).as("GET " + ai).isEqualTo(403);
            assertThat(goi(put("/api/payos/cau-hinh"), tok(f.a, ai), kA.json()).status).as("PUT " + ai).isEqualTo(403);
            assertThat(goi(post("/api/payos/cau-hinh/kiem-tra"), tok(f.a, ai)).status).isEqualTo(403);
            assertThat(goi(delete("/api/payos/cau-hinh"), tok(f.a, ai)).status).isEqualTo(403);
        }
        assertThat(goi(get("/api/payos/cau-hinh"), tok(f.a, "CHU")).json().path("daCauHinh").asBoolean()).isFalse();
        assertThat(goi(get("/api/payos/cau-hinh"), tok(f.a, "CHU")).json().path("mayChuSanSang").asBoolean()).isTrue();

        Res luu = goi(put("/api/payos/cau-hinh"), tok(f.a, "CHU"), kA.json());
        assertThat(luu.status).isEqualTo(200);
        assertThat(luu.json().path("daCauHinh").asBoolean()).isTrue();
        assertThat(luu.json().path("cuoi4Client").asString()).isEqualTo(kA.clientId.substring(kA.clientId.length() - 4));
        assertThat(luu.json().path("cuoi4Checksum").asString()).isEqualTo(kA.checksum.substring(kA.checksum.length() - 4));
        assertThat(luu.json().path("webhookUrl").asString()).contains("/api/payos/webhook/");
        Res doc = goi(get("/api/payos/cau-hinh"), tok(f.a, "CHU"));
        for (String khoa : List.of(kA.clientId, kA.apiKey, kA.checksum)) {
            assertThat(luu.body).doesNotContain(khoa);
            assertThat(doc.body).doesNotContain(khoa);
            assertThat(jdbc.queryForObject("SELECT count(*) FROM CAU_HINH_PAYOS WHERE position(convert_to(?, 'UTF8') in client_id_mh) > 0 "
                    + "OR position(convert_to(?, 'UTF8') in api_key_mh) > 0 OR position(convert_to(?, 'UTF8') in checksum_key_mh) > 0",
                    Integer.class, khoa, khoa, khoa)).as("DB không chứa khoá dạng chữ thường").isZero();
            assertThat(jdbc.queryForObject("SELECT count(*) FROM NHAT_KY_THAO_TAC WHERE gia_tri_truoc LIKE ? OR gia_tri_sau LIKE ?",
                    Integer.class, "%" + khoa + "%", "%" + khoa + "%")).as("nhật ký không chứa khoá").isZero();
        }
        assertThat(jdbc.queryForObject("SELECT count(*) FROM NHAT_KY_THAO_TAC WHERE hanh_dong = 'CAU_HINH_PAYOS_LUU' AND nguoi_dung_id = ?",
                Integer.class, f.a.thanhVien().get("CHU"))).isEqualTo(1);

        // tổ chức khác không thấy / không động tới cấu hình của A
        assertThat(goi(get("/api/payos/cau-hinh"), tok(f.b, "CHU")).json().path("daCauHinh").asBoolean()).isFalse();
        assertThat(goi(delete("/api/payos/cau-hinh"), tok(f.b, "CHU")).status).isEqualTo(204);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM CAU_HINH_PAYOS WHERE to_chuc_id = ?", Integer.class, f.a.id())).isEqualTo(1);

        // client id đã thuộc tổ chức khác -> 409; khoá riêng của B -> 200
        Res trung = goi(put("/api/payos/cau-hinh"), tok(f.b, "CHU"), new Khoa(f.b, kA.clientId).json());
        assertThat(trung.status).isEqualTo(409);
        assertThat(trung.body).doesNotContain(kA.clientId);
        assertThat(goi(put("/api/payos/cau-hinh"), tok(f.b, "CHU"), kB.json()).status).isEqualTo(200);
        // định dạng sai / thiếu thân -> 400
        assertThat(goi(put("/api/payos/cau-hinh"), tok(f.b, "CHU"), "{\"clientId\":\"a b\",\"apiKey\":\"x\",\"checksumKey\":\"y\"}").status).isEqualTo(400);
        assertThat(goi(put("/api/payos/cau-hinh"), tok(f.b, "CHU"), "{}").status).isEqualTo(400);
    }

    @Test
    void kiemTraKetNoi_sai401_dung_webhookMauVe_datXacNhan_vaKhongLogKhoa(CapturedOutput log) throws Exception {
        assertThat(goi(post("/api/payos/cau-hinh/kiem-tra"), tok(f.a, "CHU")).body).contains("PAYOS_CHUA_CAU_HINH");
        // khoá sai: máy chủ giả trả 401
        goi(put("/api/payos/cau-hinh"), tok(f.a, "CHU"), new Khoa(f.a, kA.clientId, "api-key-sai-" + UUID.randomUUID(), kA.checksum).json());
        PAYOS.dangKy(kA);
        Res sai = goi(post("/api/payos/cau-hinh/kiem-tra"), tok(f.a, "CHU"));
        assertThat(sai.status).isEqualTo(409);
        assertThat(sai.json().path("thongBao").asString()).contains("Sai client id");
        assertThat(goi(get("/api/payos/cau-hinh"), tok(f.a, "CHU")).json().path("webhookXacNhanLuc").isNull()).isTrue();

        // khoá đúng: payOS giả bắn webhook mẫu có chữ ký trong lúc xác nhận
        goi(put("/api/payos/cau-hinh"), tok(f.a, "CHU"), kA.json());
        Res dung = goi(post("/api/payos/cau-hinh/kiem-tra"), tok(f.a, "CHU"));
        assertThat(dung.status).isEqualTo(200);
        assertThat(dung.json().path("webhookXacNhanLuc").isNull()).isFalse();
        assertThat(dung.json().path("kiemTraLuc").isNull()).isFalse();
        assertThat(dung.json().path("tenTkNhan").asString()).isEqualTo("NGUYEN VAN A");
        assertThat(dung.json().path("cuoi4TkNhan").asString()).isEqualTo("8888");
        assertThat(PAYOS.webhookUrlNhan.get(kA.clientId)).endsWith("/api/payos/webhook/" + maWebhook(f.a));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM PAYOS_GIAO_DICH WHERE to_chuc_id = ? AND ket_qua = 'BO_QUA' AND order_code = 123",
                Integer.class, f.a.id())).isEqualTo(1);

        // webhook không về: vẫn 200 nhưng chưa xác nhận
        PAYOS.guiWebhookMau = false;
        goi(put("/api/payos/cau-hinh"), tok(f.a, "CHU"), kA.json());
        Res khongVe = goi(post("/api/payos/cau-hinh/kiem-tra"), tok(f.a, "CHU"));
        assertThat(khongVe.status).isEqualTo(200);
        assertThat(khongVe.json().path("webhookXacNhanLuc").isNull()).isTrue();
        for (String khoa : List.of(kA.clientId, kA.apiKey, kA.checksum)) assertThat(log.getAll()).doesNotContain(khoa);
    }

    @Test
    void xoaCauHinh_chuyenYeuCauChoSangHuy_vaVietQrQuayLai() throws Exception {
        caiDat(f.a, kA);
        long yc = taoQrKhach(f.a).path("id").asLong();
        assertThat(goi(get("/api/cong/thanh-toan"), tok(f.a, "NT")).json().path("payosBat").asBoolean()).isTrue();
        assertThat(goi(delete("/api/payos/cau-hinh"), tok(f.a, "CHU")).status).isEqualTo(204);
        assertThat(trangThaiYeuCau(yc)).isEqualTo("HUY");
        assertThat(goi(get("/api/cong/thanh-toan"), tok(f.a, "NT")).json().path("payosBat").asBoolean()).isFalse();
        Res khongCo = goi(post("/api/cong/hoa-don/" + f.a.hoaDonId() + "/payos"), tok(f.a, "NT"));
        assertThat(khongCo.status).isEqualTo(409);
        assertThat(khongCo.json().path("thongBao").asString()).isEqualTo("PAYOS_CHUA_CAU_HINH");
        // tổ chức chưa từng cấu hình: như cũ
        assertThat(goi(get("/api/cong/thanh-toan"), tok(f.b, "NT")).json().path("payosBat").asBoolean()).isFalse();
        assertThat(goi(post("/api/cong/hoa-don/" + f.b.hoaDonId() + "/payos"), tok(f.b, "NT")).status).isEqualTo(409);
    }

    // ---------------------------------------------------------------- P2: khách tự trả

    @Test
    void khachTuTra_qrDungSoNo_webhookLap3Lan_motDongThu_thongBao_bienLaiPdf(CapturedOutput log) throws Exception {
        caiDat(f.a, kA);
        Res tao = goi(post("/api/cong/hoa-don/" + f.a.hoaDonId() + "/payos"), tok(f.a, "NT"), "{\"soTien\":1}"); // soTien của khách bị bỏ qua
        assertThat(tao.status).isEqualTo(200);
        JsonNode yc = tao.json();
        assertThat(yc.path("soTien").asString()).isEqualTo("3000000.00");
        assertThat(yc.path("trangThai").asString()).isEqualTo("CHO");
        assertThat(yc.path("qrCode").asString()).startsWith("0002");
        assertThat(yc.path("tenTkNhan").asString()).isEqualTo("NGUYEN VAN A");
        JsonNode guiPayos = PAYOS.taoLink.getLast();
        assertThat(guiPayos.path("amount").asLong()).isEqualTo(3_000_000);
        assertThat(guiPayos.path("description").asString()).isEqualTo("TT" + guiPayos.path("orderCode").asLong()).hasSizeLessThanOrEqualTo(9);
        assertThat(guiPayos.path("returnUrl").asString()).endsWith("/hoa-don-cua-toi");
        long thoiHan = guiPayos.path("expiredAt").asLong() - java.time.Instant.now().getEpochSecond();
        assertThat(thoiHan).isBetween(29L * 60, 30L * 60 + 5);
        // dùng lại yêu cầu còn hạn, cùng số tiền
        assertThat(taoQrKhach(f.a).path("id").asLong()).isEqualTo(yc.path("id").asLong());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM YEU_CAU_THANH_TOAN_PAYOS WHERE hoa_don_id = ?", Integer.class, f.a.hoaDonId())).isEqualTo(1);
        // khách tổ chức khác / vai khác -> 404 / 403
        assertThat(goi(post("/api/cong/hoa-don/" + f.a.hoaDonId() + "/payos"), tok(f.b, "NT")).status).isEqualTo(404);
        assertThat(goi(post("/api/cong/hoa-don/" + f.a.hoaDonId() + "/payos"), tok(f.a, "QL")).status).isEqualTo(403);

        String webhook = webhookBody(kA, guiPayos.path("orderCode").asLong(), "plink-" + guiPayos.path("orderCode").asLong(), 3_000_000, "TF-AC2-1");
        for (int i = 0; i < 3; i++) assertThat(goi(post("/api/payos/webhook/" + maWebhook(f.a)), null, webhook).status).isEqualTo(200);

        assertThat(jdbc.queryForObject("SELECT count(*) FROM THANH_TOAN WHERE hoa_don_id = ?", Integer.class, f.a.hoaDonId())).isEqualTo(1);
        Map<String, Object> tt = jdbc.queryForMap("SELECT id, so_tien, loai, hinh_thuc, nguoi_thu_id FROM THANH_TOAN WHERE hoa_don_id = ?", f.a.hoaDonId());
        assertThat(tt.get("hinh_thuc")).isEqualTo("CHUYEN_KHOAN");
        assertThat(tt.get("nguoi_thu_id")).isNull();
        assertThat(jdbc.queryForObject("SELECT trang_thai || ':' || da_thu FROM HOA_DON WHERE id = ?", String.class, f.a.hoaDonId())).startsWith("DA_THANH_TOAN:3000000");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM PAYOS_GIAO_DICH WHERE yeu_cau_id = ? AND ket_qua = 'DA_GHI'", Integer.class, yc.path("id").asLong())).isEqualTo(1);
        Res tinhTrang = goi(get("/api/payos/yeu-cau/" + yc.path("id").asLong()), tok(f.a, "NT"));
        assertThat(tinhTrang.json().path("trangThai").asString()).isEqualTo("DA_NHAN");
        assertThat(tinhTrang.json().path("daNhan").asString()).isEqualTo("3000000.00");
        assertThat(tinhTrang.json().path("conNo").asString()).isEqualTo("0.00");
        assertThat(tinhTrang.json().path("hoaDonTrangThai").asString()).isEqualTo("DA_THANH_TOAN");
        // Chủ và QL toà có thông báo; biên lai PDF (không người thu) tải được
        for (String ai : List.of("CHU", "QL")) {
            assertThat(jdbc.queryForObject("SELECT count(*) FROM THONG_BAO WHERE nguoi_nhan_id = ? AND tieu_de = 'Đã nhận tiền qua payOS'",
                    Integer.class, f.a.thanhVien().get(ai))).as(ai).isEqualTo(1);
        }
        assertThat(jdbc.queryForObject("SELECT noi_dung FROM THONG_BAO WHERE nguoi_nhan_id = ? AND tieu_de = 'Đã nhận tiền qua payOS'",
                String.class, f.a.thanhVien().get("CHU"))).contains("payOS").contains("3.000.000");
        var pdf = mvc.perform(get("/api/thanh-toan/" + tt.get("id") + "/bien-lai-pdf").header("Authorization", "Bearer " + tok(f.a, "QL"))).andReturn().getResponse();
        assertThat(pdf.getStatus()).isEqualTo(200);
        assertThat(new String(pdf.getContentAsByteArray(), 0, 4, StandardCharsets.ISO_8859_1)).isEqualTo("%PDF");
        // sổ hoá đơn hiện dòng thu; nhật ký ghi theo người tạo yêu cầu
        assertThat(jdbc.queryForObject("SELECT count(*) FROM NHAT_KY_THAO_TAC WHERE hanh_dong = 'GHI_NHAN_THANH_TOAN_PAYOS' AND nguoi_dung_id = ?",
                Integer.class, f.a.thanhVien().get("NT"))).isEqualTo(1);
        for (String khoa : List.of(kA.clientId, kA.apiKey, kA.checksum)) assertThat(log.getAll()).doesNotContain(khoa);
    }

    @Test
    void webhookGiaVaLech_401_khongGhi_khongLoLyDo() throws Exception {
        caiDat(f.a, kA);
        caiDat(f.b, kB);
        JsonNode yc = taoQrKhach(f.a);
        long oc = orderCode(yc.path("id").asLong());
        String ma = maWebhook(f.a);
        String tot = webhookBody(kA, oc, "plink-" + oc, 3_000_000, "TF-GIA-1");
        String suaAmount = tot.replace("\"amount\":3000000", "\"amount\":3000001");
        String kyBangKhoaB = webhookBody(kB, oc, "plink-" + oc, 3_000_000, "TF-GIA-2");
        for (String xau : List.of(suaAmount, kyBangKhoaB, "khong phai json", "{}", "{\"data\":{\"amount\":1},\"signature\":\"abc\"}")) {
            Res r = goi(post("/api/payos/webhook/" + ma), null, xau);
            assertThat(r.status).isEqualTo(401);
            assertThat(r.body).isEmpty();
        }
        assertThat(goi(post("/api/payos/webhook/ma-khong-ton-tai"), null, tot).status).isEqualTo(404);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM THANH_TOAN WHERE hoa_don_id = ?", Integer.class, f.a.hoaDonId())).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM PAYOS_GIAO_DICH WHERE to_chuc_id = ?", Integer.class, f.a.id())).isZero();
        assertThat(trangThaiYeuCau(yc.path("id").asLong())).isEqualTo("CHO");
    }

    @Test
    void orderCodeCuaToChucKhacGuiVaoWebhookToChucA_boQua_khongGhiThuChoB() throws Exception {
        caiDat(f.a, kA);
        caiDat(f.b, kB);
        long ycB = taoQrKhach(f.b).path("id").asLong();
        long ocB = orderCode(ycB);
        // ký bằng khoá của A (hợp lệ với mã webhook của A) nhưng mang orderCode + paymentLinkId của B
        Res r = goi(post("/api/payos/webhook/" + maWebhook(f.a)), null, webhookBody(kA, ocB, "plink-" + ocB, 3_000_000, "TF-CHEO-1"));
        assertThat(r.status).isEqualTo(200);
        assertThat(jdbc.queryForObject("SELECT ket_qua FROM PAYOS_GIAO_DICH WHERE to_chuc_id = ?", String.class, f.a.id())).isEqualTo("BO_QUA");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM THANH_TOAN WHERE hoa_don_id = ?", Integer.class, f.b.hoaDonId())).isZero();
        assertThat(trangThaiYeuCau(ycB)).isEqualTo("CHO");
    }

    @Test
    void chuyenThieu_conNoDung_qrMoiChoPhanConLai_roiTraDu() throws Exception {
        caiDat(f.a, kA);
        JsonNode yc = taoQrKhach(f.a);
        long oc = orderCode(yc.path("id").asLong());
        webhook(kA, f.a, oc, 1_000_000, "TF-THIEU-1");
        Res tt = goi(get("/api/payos/yeu-cau/" + yc.path("id").asLong()), tok(f.a, "NT"));
        assertThat(tt.json().path("trangThai").asString()).isEqualTo("DA_NHAN_MOT_PHAN");
        assertThat(tt.json().path("conNo").asString()).isEqualTo("2000000.00");
        assertThat(tt.json().path("hoaDonTrangThai").asString()).isEqualTo("DA_THU_MOT_PHAN");
        JsonNode moi = taoQrKhach(f.a);
        assertThat(moi.path("id").asLong()).isNotEqualTo(yc.path("id").asLong());
        assertThat(moi.path("soTien").asString()).isEqualTo("2000000.00");
        webhook(kA, f.a, orderCode(moi.path("id").asLong()), 2_000_000, "TF-THIEU-2");
        assertThat(jdbc.queryForObject("SELECT trang_thai FROM HOA_DON WHERE id = ?", String.class, f.a.hoaDonId())).isEqualTo("DA_THANH_TOAN");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM THANH_TOAN WHERE hoa_don_id = ?", Integer.class, f.a.hoaDonId())).isEqualTo(2);
    }

    @Test
    void chuyenThua_phanDuThanhSoDuKhaDung_vaThongBaoGhiRo() throws Exception {
        caiDat(f.a, kA);
        JsonNode yc = taoQrKhach(f.a);
        webhook(kA, f.a, orderCode(yc.path("id").asLong()), 3_500_000, "TF-THUA-1");
        assertThat(jdbc.queryForObject("SELECT COALESCE(SUM(so_tien), 0) FROM SO_DU_KHA_DUNG WHERE hop_dong_id = ?", java.math.BigDecimal.class, f.a.hopDongId()))
                .isEqualByComparingTo("500000");
        assertThat(trangThaiYeuCau(yc.path("id").asLong())).isEqualTo("DA_NHAN");
        assertThat(jdbc.queryForObject("SELECT noi_dung FROM THONG_BAO WHERE nguoi_nhan_id = ? AND tieu_de = 'Đã nhận tiền qua payOS'",
                String.class, f.a.thanhVien().get("CHU"))).contains("thừa 500.000 đ, đã thành số dư");
    }

    @Test
    void ghiThuTayBiTuChoi_vaWebhookPayosVanGhiDuoc() throws Exception {
        caiDat(f.a, kA);
        JsonNode yc = taoQrKhach(f.a);
        int truoc = jdbc.queryForObject("SELECT count(*) FROM THANH_TOAN WHERE hoa_don_id = ?", Integer.class, f.a.hoaDonId());
        Res ghiTay = goi(post("/api/toa-nha/" + f.a.toaNhaId() + "/ky-thanh-toan/" + f.a.kyId() + "/hoa-don/" + f.a.hoaDonId() + "/thanh-toan"),
                tok(f.a, "QL"), "{\"soTien\":3000000,\"hinhThuc\":\"TIEN_MAT\",\"ngayThu\":\"2040-01-06\",\"xacNhanThuThem\":false}");
        assertThat(ghiTay.status).isIn(403, 410);
        assertThat(ghiTay.body).contains("Chỉ thu qua QR payOS");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM THANH_TOAN WHERE hoa_don_id = ?", Integer.class, f.a.hoaDonId())).isEqualTo(truoc);
        webhook(kA, f.a, orderCode(yc.path("id").asLong()), 3_000_000, "TF-TM-1");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM THANH_TOAN WHERE hoa_don_id = ?", Integer.class, f.a.hoaDonId())).isEqualTo(truoc + 1);
        assertThat(trangThaiYeuCau(yc.path("id").asLong())).isEqualTo("DA_NHAN");
    }

    @Test
    void hoaDonDaHuyKhiTienVe_canXuLy_khongGhiThu_baoChu() throws Exception {
        caiDat(f.a, kA);
        JsonNode yc = taoQrKhach(f.a);
        jdbc.update("UPDATE HOA_DON SET trang_thai = 'DA_HUY' WHERE id = ?", f.a.hoaDonId());
        webhook(kA, f.a, orderCode(yc.path("id").asLong()), 3_000_000, "TF-HUY-1");
        assertThat(trangThaiYeuCau(yc.path("id").asLong())).isEqualTo("CAN_XU_LY");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM THANH_TOAN WHERE hoa_don_id = ?", Integer.class, f.a.hoaDonId())).isZero();
        assertThat(jdbc.queryForObject("SELECT ket_qua FROM PAYOS_GIAO_DICH WHERE yeu_cau_id = ?", String.class, yc.path("id").asLong())).isEqualTo("CAN_XU_LY");
        assertThat(jdbc.queryForObject("SELECT noi_dung FROM THONG_BAO WHERE nguoi_nhan_id = ? AND tieu_de = 'Tiền payOS cần xử lý'",
                String.class, f.a.thanhVien().get("CHU"))).contains("đã huỷ").contains("xử lý tay");
        assertThat(goi(get("/api/payos/yeu-cau/" + yc.path("id").asLong()), tok(f.a, "NT")).json().path("trangThai").asString()).isEqualTo("CAN_XU_LY");
    }

    @Test
    void thayTheHoaDon_huyYeuCauChoVaBaoPayosHuy() throws Exception {
        caiDat(f.a, kA);
        JsonNode yc = taoQrKhach(f.a);
        long oc = orderCode(yc.path("id").asLong());
        yeuCauService.huyChoCuaHoaDon(f.a.hoaDonId());
        assertThat(trangThaiYeuCau(yc.path("id").asLong())).isEqualTo("HUY");
        assertThat(PAYOS.daHuy).contains(oc);
        // tiền về muộn vào yêu cầu đã huỷ trên hoá đơn đã huỷ: vẫn bị bắt ở bước ghi thu, không im lặng
        jdbc.update("UPDATE HOA_DON SET trang_thai = 'DA_HUY' WHERE id = ?", f.a.hoaDonId());
        webhook(kA, f.a, oc, 3_000_000, "TF-MUON-1");
        assertThat(trangThaiYeuCau(yc.path("id").asLong())).isEqualTo("CAN_XU_LY");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM THONG_BAO WHERE nguoi_nhan_id = ? AND tieu_de = 'Tiền payOS cần xử lý'",
                Integer.class, f.a.thanhVien().get("CHU"))).isEqualTo(1);
    }

    // ---------------------------------------------------------------- P2: QL tạo QR tại quầy

    @Test
    void qlTaoQr_soTienNhoHonNo_quyenToa_vaTachToChuc() throws Exception {
        caiDat(f.a, kA);
        String url = "/api/toa-nha/" + f.a.toaNhaId() + "/ky-thanh-toan/" + f.a.kyId() + "/hoa-don/" + f.a.hoaDonId() + "/payos";
        Res nho = goi(post(url), tok(f.a, "QL"), "{\"soTien\":2000}");
        assertThat(nho.status).isEqualTo(200);
        assertThat(nho.json().path("soTien").asString()).isEqualTo("2000.00");
        assertThat(PAYOS.taoLink.getLast().path("amount").asLong()).isEqualTo(2000);
        assertThat(PAYOS.taoLink.getLast().path("returnUrl").asString()).endsWith("/thu-tien");
        assertThat(goi(post(url), tok(f.a, "QL"), "{\"soTien\":2000}").json().path("id").asLong()).isEqualTo(nho.json().path("id").asLong());
        assertThat(goi(post(url), tok(f.a, "QL"), "{\"soTien\":3000001}").status).isEqualTo(400);
        assertThat(goi(post(url), tok(f.a, "QL"), "{\"soTien\":0}").status).isEqualTo(400);
        assertThat(goi(post(url), tok(f.a, "QL"), "{\"soTien\":1000.5}").status).isEqualTo(409);
        assertThat(goi(post(url), tok(f.a, "QL")).json().path("soTien").asString()).isEqualTo("3000000.00");
        // QL cùng tổ chức nhưng không được giao toà -> 403; tổ chức khác -> 404; khách / thợ -> 403
        long qlKhongQuyen = TaiKhoanThu.tao(jdbc, "QUAN_LY", f.a.id());
        assertThat(goi(post(url), f.token(qlKhongQuyen), "{\"soTien\":2000}").status).isEqualTo(403);
        assertThat(goi(post(url), tok(f.b, "QL"), "{\"soTien\":2000}").status).isEqualTo(404);
        assertThat(goi(post(url), tok(f.a, "NT"), "{\"soTien\":2000}").status).isEqualTo(403);
        assertThat(goi(post(url), tok(f.a, "THO"), "{\"soTien\":2000}").status).isEqualTo(403);
        // QL xem được tình trạng yêu cầu của mình; QL tổ chức khác thì 404; khách không tạo ra nó cũng 404
        assertThat(goi(get("/api/payos/yeu-cau/" + nho.json().path("id").asLong()), tok(f.a, "QL")).status).isEqualTo(200);
        String trangThaiUrl = "/api/payos/yeu-cau/" + nho.json().path("id").asLong();
        assertThat(goi(get(trangThaiUrl), tok(f.a, "CHU")).status).isEqualTo(403);
        jdbc.update("INSERT INTO PHAN_QUYEN_TOA(nguoi_dung_id, toa_nha_id) VALUES (?, ?)", f.a.thanhVien().get("CHU"), f.a.toaNhaId());
        assertThat(goi(get(trangThaiUrl), tok(f.a, "CHU")).status).isEqualTo(200);
        assertThat(goi(get("/api/payos/yeu-cau/" + nho.json().path("id").asLong()), tok(f.b, "QL")).status).isEqualTo(404);
        assertThat(goi(get("/api/payos/yeu-cau/" + nho.json().path("id").asLong()), tok(f.a, "NT")).status).isEqualTo(404);
    }

    @Test
    void rangBuocTaoYeuCau_hoaDonDuTien_phanLe_nhapVaHuy() throws Exception {
        caiDat(f.a, kA);
        String khach = "/api/cong/hoa-don/" + f.a.hoaDonId() + "/payos";
        jdbc.update("UPDATE HOA_DON SET tong_tien = 3000000.50 WHERE id = ?", f.a.hoaDonId());
        assertThat(goi(post(khach), tok(f.a, "NT")).status).isEqualTo(409);
        jdbc.update("UPDATE HOA_DON SET tong_tien = 3000000, da_thu = 3000000 WHERE id = ?", f.a.hoaDonId());
        assertThat(goi(post(khach), tok(f.a, "NT")).status).isEqualTo(409);
        jdbc.update("UPDATE HOA_DON SET da_thu = 0, trang_thai = 'DA_HUY' WHERE id = ?", f.a.hoaDonId());
        assertThat(goi(post(khach), tok(f.a, "NT")).status).isEqualTo(409);
        jdbc.update("UPDATE HOA_DON SET trang_thai = 'NHAP' WHERE id = ?", f.a.hoaDonId());
        assertThat(goi(post(khach), tok(f.a, "NT")).status).isEqualTo(404);
    }

    // ---------------------------------------------------------------- P2: đối soát bù, song song

    @Test
    void webhookLac_hoiLaziKhiManHinhDangMo_vaSchedulerBuDungMotDongThu() throws Exception {
        caiDat(f.a, kA);
        JsonNode yc = taoQrKhach(f.a);
        long id = yc.path("id").asLong(), oc = orderCode(id);
        // payOS chưa thấy tiền: không đổi, tạm chưa hỏi lại vì vừa hỏi lúc tạo
        assertThat(goi(get("/api/payos/yeu-cau/" + id), tok(f.a, "NT")).json().path("trangThai").asString()).isEqualTo("CHO");
        PAYOS.traLoi.put(oc, paidJson(oc, 3_000_000, "TF-LAC-1"));
        // vừa hỏi < 20 giây: chưa hỏi payOS lại
        assertThat(goi(get("/api/payos/yeu-cau/" + id), tok(f.a, "NT")).json().path("trangThai").asString()).isEqualTo("CHO");
        jdbc.update("UPDATE YEU_CAU_THANH_TOAN_PAYOS SET doi_soat_luc = now() - interval '30 seconds' WHERE id = ?", id);
        Res lazy = goi(get("/api/payos/yeu-cau/" + id), tok(f.a, "NT"));
        assertThat(lazy.json().path("trangThai").asString()).isEqualTo("DA_NHAN");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM THANH_TOAN WHERE hoa_don_id = ?", Integer.class, f.a.hoaDonId())).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT nguon FROM PAYOS_GIAO_DICH WHERE yeu_cau_id = ?", String.class, id)).isEqualTo("DOI_SOAT");

        // scheduler: yêu cầu khác (tổ chức B) với PAID; chạy hai lần vẫn một dòng thu
        caiDat(f.b, kB);
        long ycB = taoQrKhach(f.b).path("id").asLong(), ocB = orderCode(ycB);
        PAYOS.traLoi.put(ocB, paidJson(ocB, 3_000_000, "TF-LAC-2"));
        assertThat(doiSoat.doiSoatDenHan()).as("vừa tạo: chưa tới hạn hỏi").isZero();
        jdbc.update("UPDATE YEU_CAU_THANH_TOAN_PAYOS SET doi_soat_luc = now() - interval '10 minutes' WHERE id = ?", ycB);
        assertThat(doiSoat.doiSoatDenHan()).isEqualTo(1);
        assertThat(doiSoat.doiSoatDenHan()).isZero();
        assertThat(trangThaiYeuCau(ycB)).isEqualTo("DA_NHAN");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM THANH_TOAN WHERE hoa_don_id = ?", Integer.class, f.b.hoaDonId())).isEqualTo(1);
    }

    @Test
    void doiSoat_amountPaidKhongTachDuocGiaoDich_canXuLy_vaQuaHanThanhHetHan() throws Exception {
        caiDat(f.a, kA);
        long id = taoQrKhach(f.a).path("id").asLong(), oc = orderCode(id);
        PAYOS.traLoi.put(oc, "{\"orderCode\":" + oc + ",\"status\":\"PAID\",\"amountPaid\":3000000,\"transactions\":[]}");
        doiSoat.doiSoatMot(id);
        assertThat(trangThaiYeuCau(id)).isEqualTo("CAN_XU_LY");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM THANH_TOAN WHERE hoa_don_id = ?", Integer.class, f.a.hoaDonId())).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM THONG_BAO WHERE nguoi_nhan_id = ? AND tieu_de = 'Tiền payOS cần xử lý'",
                Integer.class, f.a.thanhVien().get("CHU"))).isEqualTo(1);

        caiDat(f.b, kB);
        long idB = taoQrKhach(f.b).path("id").asLong(), ocB = orderCode(idB);
        PAYOS.traLoi.put(ocB, "{\"orderCode\":" + ocB + ",\"status\":\"EXPIRED\",\"amountPaid\":0,\"transactions\":[]}");
        doiSoat.doiSoatMot(idB);
        assertThat(trangThaiYeuCau(idB)).isEqualTo("HET_HAN");
    }

    @Test
    void webhookVaDoiSoatChayDongThoiCungGiaoDich_motDongThuDuyNhat() throws Exception {
        caiDat(f.a, kA);
        long id = taoQrKhach(f.a).path("id").asLong(), oc = orderCode(id);
        PAYOS.traLoi.put(oc, paidJson(oc, 3_000_000, "TF-SONG-1"));
        String webhook = webhookBody(kA, oc, "plink-" + oc, 3_000_000, "TF-SONG-1");
        String ma = maWebhook(f.a);
        int soLuong = 6;
        CountDownLatch xuatPhat = new CountDownLatch(1), xong = new CountDownLatch(soLuong);
        List<Throwable> loi = new CopyOnWriteArrayList<>();
        for (int i = 0; i < soLuong; i++) {
            boolean laWebhook = i % 2 == 0;
            Thread.ofPlatform().start(() -> {
                try {
                    xuatPhat.await();
                    if (laWebhook) goi(post("/api/payos/webhook/" + ma), null, webhook);
                    else doiSoat.doiSoatMot(id);
                } catch (Throwable t) {
                    loi.add(t);
                } finally {
                    xong.countDown();
                }
            });
        }
        xuatPhat.countDown();
        xong.await();
        assertThat(loi).isEmpty();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM THANH_TOAN WHERE hoa_don_id = ?", Integer.class, f.a.hoaDonId())).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM PAYOS_GIAO_DICH WHERE yeu_cau_id = ? AND ket_qua = 'DA_GHI'", Integer.class, id)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT da_thu FROM HOA_DON WHERE id = ?", java.math.BigDecimal.class, f.a.hoaDonId())).isEqualByComparingTo("3000000");
    }

    // ---------------------------------------------------------------- v2: trả gộp, ghi tay, migrate

    @Test
    void traGop3HoaDon_traDu_ca3DaThanhToan_webhookLapMotLan_vaDungLaiYeuCau() throws Exception {
        caiDat(f.a, kA);
        long h2 = hoaDonThem(f.a, 2, 1_000_000), h3 = hoaDonThem(f.a, 3, 2_000_000);
        String ids = ids(f.a.hoaDonId(), h2, h3);
        Res tao = goi(post("/api/cong/payos/gop"), tok(f.a, "NT"), "{\"hoaDonIds\":" + ids + ",\"soTien\":1}");
        assertThat(tao.status).as(tao.body).isEqualTo(200);
        assertThat(tao.json().path("soTien").asString()).isEqualTo("6000000.00");
        assertThat(tao.json().path("soHoaDon").asInt()).isEqualTo(3);
        JsonNode gui = PAYOS.taoLink.getLast();
        assertThat(gui.path("amount").asLong()).isEqualTo(6_000_000);
        assertThat(gui.path("description").asString()).hasSizeLessThanOrEqualTo(9);
        assertThat(goi(post("/api/cong/payos/gop"), tok(f.a, "NT"), "{\"hoaDonIds\":" + ids(h3, h2, f.a.hoaDonId()) + "}").json().path("id").asLong())
                .isEqualTo(tao.json().path("id").asLong());
        long id = tao.json().path("id").asLong(), oc = orderCode(id);
        for (int i = 0; i < 3; i++) webhook(kA, f.a, oc, 6_000_000, "TF-GOP-1");
        for (long h : List.of(f.a.hoaDonId(), h2, h3)) {
            assertThat(jdbc.queryForObject("SELECT trang_thai FROM HOA_DON WHERE id = ?", String.class, h)).isEqualTo("DA_THANH_TOAN");
            assertThat(jdbc.queryForObject("SELECT count(*) FROM THANH_TOAN WHERE hoa_don_id = ?", Integer.class, h)).isEqualTo(1);
        }
        assertThat(trangThaiYeuCau(id)).isEqualTo("DA_NHAN");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM PAYOS_GIAO_DICH WHERE yeu_cau_id = ? AND ket_qua = 'DA_GHI'", Integer.class, id)).isEqualTo(1);
        Res tt = goi(get("/api/payos/yeu-cau/" + id), tok(f.a, "NT"));
        assertThat(tt.json().path("conNo").asString()).isEqualTo("0.00");
        assertThat(tt.json().path("hoaDonTrangThai").asString()).isEqualTo("DA_THANH_TOAN");
    }

    @Test
    void traGopThieu_phanBoHoaDonCuNhatTruoc() throws Exception {
        caiDat(f.a, kA);
        long h2 = hoaDonThem(f.a, 2, 1_000_000), h3 = hoaDonThem(f.a, 3, 2_000_000);
        long id = goi(post("/api/cong/payos/gop"), tok(f.a, "NT"), "{\"hoaDonIds\":" + ids(h3, f.a.hoaDonId(), h2) + "}").json().path("id").asLong();
        webhook(kA, f.a, orderCode(id), 3_500_000, "TF-GOP-2");
        assertThat(daThu(f.a.hoaDonId())).isEqualByComparingTo("3000000");
        assertThat(daThu(h2)).isEqualByComparingTo("500000");
        assertThat(daThu(h3)).isEqualByComparingTo("0");
        assertThat(trangThaiYeuCau(id)).isEqualTo("DA_NHAN_MOT_PHAN");
        assertThat(goi(get("/api/payos/yeu-cau/" + id), tok(f.a, "NT")).json().path("conNo").asString()).isEqualTo("2500000.00");
    }

    @Test
    void traGop_motHoaDonDaTraQrRiengTrongLucCho_phanDoVaoSoDu_hoaDonKiaKhongHong() throws Exception {
        caiDat(f.a, kA);
        long h2 = hoaDonThem(f.a, 2, 1_000_000);
        long id = goi(post("/api/cong/payos/gop"), tok(f.a, "NT"), "{\"hoaDonIds\":" + ids(f.a.hoaDonId(), h2) + "}").json().path("id").asLong();
        webhook(kA, f.a, orderCode(taoQrKhach(f.a).path("id").asLong()), 3_000_000, "TF-GOP-3a"); // hoá đơn cũ nhất đã trả bằng QR riêng
        webhook(kA, f.a, orderCode(id), 4_000_000, "TF-GOP-3");
        assertThat(daThu(h2)).isEqualByComparingTo("1000000");
        assertThat(jdbc.queryForObject("SELECT trang_thai FROM HOA_DON WHERE id = ?", String.class, h2)).isEqualTo("DA_THANH_TOAN");
        assertThat(jdbc.queryForObject("SELECT COALESCE(SUM(so_tien), 0) FROM SO_DU_KHA_DUNG WHERE hop_dong_id = ?", java.math.BigDecimal.class, f.a.hopDongId()))
                .isEqualByComparingTo("3000000");
        assertThat(trangThaiYeuCau(id)).isEqualTo("DA_NHAN");
    }

    @Test
    void traGop_hoaDonBiHuyTrongLucCho_phanDoCanXuLy_hoaDonKiaVanGhi() throws Exception {
        caiDat(f.a, kA);
        long h2 = hoaDonThem(f.a, 2, 1_000_000);
        long id = goi(post("/api/cong/payos/gop"), tok(f.a, "NT"), "{\"hoaDonIds\":" + ids(f.a.hoaDonId(), h2) + "}").json().path("id").asLong();
        jdbc.update("UPDATE HOA_DON SET trang_thai = 'DA_HUY' WHERE id = ?", f.a.hoaDonId());
        webhook(kA, f.a, orderCode(id), 4_000_000, "TF-GOP-4");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM THANH_TOAN WHERE hoa_don_id = ?", Integer.class, f.a.hoaDonId())).isZero();
        assertThat(daThu(h2)).isEqualByComparingTo("1000000");
        assertThat(trangThaiYeuCau(id)).isEqualTo("CAN_XU_LY");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM THONG_BAO WHERE nguoi_nhan_id = ? AND tieu_de = 'Tiền payOS cần xử lý'", Integer.class,
                f.a.thanhVien().get("CHU"))).isEqualTo(1);
    }

    @Test
    void traGop_khachGopHoaDonNguoiKhacHoacHopDongKhac_404Hoac400_qlGopNgoaiToa_403Hoac404() throws Exception {
        caiDat(f.a, kA);
        long h2 = hoaDonThem(f.a, 2, 1_000_000);
        String khach = tok(f.a, "NT");
        // hoá đơn của tổ chức khác / của khách khác cùng tổ chức (phòng 2 do M3 thuê) -> 404
        assertThat(goi(post("/api/cong/payos/gop"), khach, "{\"hoaDonIds\":" + ids(f.a.hoaDonId(), f.b.hoaDonId()) + "}").status).isEqualTo(404);
        long ky = jdbc.queryForObject("SELECT id FROM KY_THANH_TOAN WHERE toa_nha_id = ? AND thang = 2", Long.class, f.a.toaNhaId());
        long hdKhac = jdbc.queryForObject("INSERT INTO HOA_DON(to_chuc_id, ma_hoa_don, ky_id, hop_dong_id, ngay_phat_hanh, han_thanh_toan, tong_tien, trang_thai) "
                + "SELECT ?, ?, ?, h.id, DATE '2040-02-05', DATE '2040-02-12', 700000, 'DA_PHAT_HANH' FROM HOP_DONG h WHERE h.phong_id = ? RETURNING id",
                Long.class, f.a.id(), "HD-KHAC-" + UUID.randomUUID(), ky, f.a.phong2Id());
        assertThat(goi(post("/api/cong/payos/gop"), khach, "{\"hoaDonIds\":" + ids(f.a.hoaDonId(), hdKhac) + "}").status).isEqualTo(404);
        // cùng khách nhưng hợp đồng khác (đã thanh lý) -> 400
        long hdCu = jdbc.queryForObject("INSERT INTO HOP_DONG(phong_id, nguoi_thue_id, ngay_bat_dau, ngay_ket_thuc, gia_thue, tien_coc, so_ngay_bao_truoc, trang_thai) "
                + "VALUES (?, ?, DATE '2030-01-01', DATE '2031-01-01', 1, 1, 30, 'DA_THANH_LY') RETURNING id", Long.class, f.a.phongId(), f.a.nguoiThueId());
        long hdCuHoaDon = jdbc.queryForObject("INSERT INTO HOA_DON(to_chuc_id, ma_hoa_don, ky_id, hop_dong_id, ngay_phat_hanh, han_thanh_toan, tong_tien, trang_thai) "
                + "VALUES (?, ?, ?, ?, DATE '2040-02-05', DATE '2040-02-12', 500000, 'DA_PHAT_HANH') RETURNING id", Long.class, f.a.id(), "HD-CU-" + UUID.randomUUID(), ky, hdCu);
        assertThat(goi(post("/api/cong/payos/gop"), khach, "{\"hoaDonIds\":" + ids(h2, hdCuHoaDon) + "}").status).isEqualTo(400);
        assertThat(goi(post("/api/cong/payos/gop"), khach, "{\"hoaDonIds\":[]}").status).isEqualTo(400);
        assertThat(goi(post("/api/cong/payos/gop"), tok(f.a, "QL"), "{\"hoaDonIds\":" + ids(h2) + "}").status).isEqualTo(403);
        // QL
        String url = "/api/toa-nha/" + f.a.toaNhaId() + "/payos/gop";
        Res ok = goi(post(url), tok(f.a, "QL"), "{\"hoaDonIds\":" + ids(f.a.hoaDonId(), h2) + "}");
        assertThat(ok.status).as(ok.body).isEqualTo(200);
        assertThat(ok.json().path("soTien").asString()).isEqualTo("4000000.00");
        assertThat(PAYOS.taoLink.getLast().path("returnUrl").asString()).endsWith("/thu-tien");
        assertThat(goi(post(url), tok(f.a, "QL"), "{\"hoaDonIds\":" + ids(f.a.hoaDonId(), f.b.hoaDonId()) + "}").status).isEqualTo(404);
        long qlKhongQuyen = TaiKhoanThu.tao(jdbc, "QUAN_LY", f.a.id());
        assertThat(goi(post(url), f.token(qlKhongQuyen), "{\"hoaDonIds\":" + ids(h2) + "}").status).isEqualTo(403);
        assertThat(goi(post(url), tok(f.b, "QL"), "{\"hoaDonIds\":" + ids(h2) + "}").status).isEqualTo(404);
        assertThat(goi(post(url), tok(f.a, "NT"), "{\"hoaDonIds\":" + ids(h2) + "}").status).isEqualTo(403);
    }

    @Test
    void ghiTayHoaDonThang_moiHinhThuc_410_khongGhi() throws Exception {
        String url = "/api/toa-nha/" + f.a.toaNhaId() + "/ky-thanh-toan/" + f.a.kyId() + "/hoa-don/" + f.a.hoaDonId() + "/thanh-toan";
        for (String ht : List.of("CHUYEN_KHOAN", "TIEN_MAT")) {
            Res r = goi(post(url), tok(f.a, "QL"), "{\"soTien\":1000,\"hinhThuc\":\"" + ht + "\",\"ngayThu\":\"2040-01-06\",\"xacNhanThuThem\":false,\"lyDo\":\"Khách chuyển thẳng cho chủ nhà\"}");
            assertThat(r.status).isEqualTo(410);
            assertThat(r.body).contains("Chỉ thu qua QR payOS");
        }
        assertThat(jdbc.queryForObject("SELECT count(*) FROM THANH_TOAN WHERE hoa_don_id = ?", Integer.class, f.a.hoaDonId())).isZero();
    }

    // ---------------------------------------------------------------- A2: cọc + hoá đơn quyết toán

    private void choKy(ToChuc t, long daThuCoc) {
        jdbc.update("UPDATE HOP_DONG SET trang_thai = 'CHO_KY' WHERE id = ?", t.hopDongId());
        if (daThuCoc > 0) {
            jdbc.update("INSERT INTO GIAO_DICH_COC(hop_dong_id, loai, so_tien, ngay, nguoi_thu_id) VALUES (?, 'THU_COC', ?, DATE '2040-01-01', ?)",
                    t.hopDongId(), daThuCoc, t.thanhVien().get("QL"));
        }
    }

    private long hoaDonQuyetToan(ToChuc t, long tong) {
        return jdbc.queryForObject("INSERT INTO HOA_DON(to_chuc_id, ma_hoa_don, ky_id, hop_dong_id, ngay_phat_hanh, han_thanh_toan, tong_tien, trang_thai) "
                + "VALUES (?, ?, NULL, ?, DATE '2040-03-01', DATE '2040-03-08', ?, 'DA_PHAT_HANH') RETURNING id", Long.class,
                t.id(), "QT-" + UUID.randomUUID(), t.hopDongId(), tong);
    }

    @Test
    void nguoiThue_taoQrTienCocChoHopDongCuaMinh_vaWebhookGhiSoCoc() throws Exception {
        caiDat(f.a, kA);
        choKy(f.a, 0);
        String url = "/api/cong/hop-dong/" + f.a.hopDongId() + "/coc/payos";

        Res tao = goi(post(url), tok(f.a, "NT"));
        assertThat(tao.status).as(tao.body).isEqualTo(200);
        assertThat(tao.json().path("soTien").asString()).isEqualTo("3000000.00");
        long id = tao.json().path("id").asLong();
        webhook(kA, f.a, orderCode(id), 3_000_000, "TF-NT-COC-1");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM THONG_BAO WHERE doi_tuong_loai = 'HOP_DONG' AND doi_tuong_id = ? AND tieu_de = 'Đã nhận cọc qua payOS' AND nguoi_nhan_id IN (?, ?)",
                Integer.class, f.a.hopDongId(), f.a.thanhVien().get("CHU"), f.a.thanhVien().get("QL"))).isEqualTo(2);

        assertThat(jdbc.queryForObject("SELECT count(*) FROM GIAO_DICH_COC WHERE hop_dong_id = ? AND nguoi_thu_id IS NULL AND loai = 'THU_COC'", Integer.class, f.a.hopDongId())).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT trang_thai FROM HOP_DONG WHERE id = ?", String.class, f.a.hopDongId())).isEqualTo("DA_COC");
    }

    @Test
    void coc_hopDongDocLapNgaySauKhiHoanHetCoc_vanPhaiNopDu() throws Exception {
        caiDat(f.a, kA);
        long cu = f.a.hopDongId();
        ghiSoCoc(cu, "THU_COC", 3_000_000);
        ghiSoCoc(cu, "HOAN_COC", 3_000_000);
        jdbc.update("UPDATE HOP_DONG SET trang_thai = 'DA_THANH_LY' WHERE id = ?", cu);
        Res moi = goi(post("/api/hop-dong"), tok(f.a, "QL"), """
                {"phongId":%d,"nguoiThueId":%d,"ngayBatDau":"2041-01-02","ngayKetThuc":"2042-01-01",
                 "giaThue":"3000000","tienCoc":"3000000","soNgayBaoTruoc":30,"dichVuApDung":[]}
                """.formatted(f.a.phongId(), f.a.nguoiThueId()));
        assertThat(moi.status).as(moi.body).isEqualTo(201);
        long id = moi.json().path("id").asLong();
        jdbc.update("""
                INSERT INTO HOP_DONG_HO_SO(hop_dong_id, ngay_lap, trang_thai_tai_lieu, ghi_nhan_ky_boi_id, ngay_ky, thoi_diem_ghi_nhan_ky)
                VALUES (?, DATE '2041-01-02', 'DA_GHI_NHAN_KY', ?, DATE '2041-01-02', TIMESTAMP '2041-01-02 09:00:00')
                """, id, f.a.thanhVien().get("QL"));

        Res qr = goi(post("/api/hop-dong/" + id + "/coc/payos"), tok(f.a, "QL"));
        assertThat(qr.status).as(qr.body).isEqualTo(200);
        assertThat(qr.json().path("soTien").asString()).isEqualTo("3000000.00");
        assertThat(PAYOS.taoLink.getLast().path("amount").asLong()).isEqualTo(3_000_000);
        assertThat(trangThaiHopDong(id)).isEqualTo("CHO_KY");
    }

    @Test
    void giaHan_taoQrChiThuPhanChenh_webhookLapChiGhiMotLan() throws Exception {
        caiDat(f.a, kA);
        long cu = f.a.hopDongId();
        ghiSoCoc(cu, "THU_COC", 3_000_000);
        long moi = giaHan(3_500_000, "500000.00");

        Res qr = goi(post("/api/cong/hop-dong/" + moi + "/coc/payos"), tok(f.a, "NT"));
        assertThat(qr.status).as(qr.body).isEqualTo(200);
        assertThat(qr.json().path("soTien").asString()).isEqualTo("500000.00");
        assertThat(PAYOS.taoLink.getLast().path("amount").asLong()).isEqualTo(500_000);
        assertThat(trangThaiHopDong(moi)).isEqualTo("CHO_KY");
        long order = orderCode(qr.json().path("id").asLong());
        webhook(kA, f.a, order, 500_000, "TF-GIAHAN-COC-1");
        webhook(kA, f.a, order, 500_000, "TF-GIAHAN-COC-1");
        assertThat(trangThaiHopDong(moi)).isEqualTo("DA_COC");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM GIAO_DICH_COC WHERE hop_dong_id = ? AND loai = 'THU_COC'", Integer.class, moi)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM NHAT_KY_THAO_TAC WHERE doi_tuong = ? AND hanh_dong = 'NHAN_COC_PAYOS'", Integer.class, "HOP_DONG:" + moi)).isEqualTo(1);
        jdbc.update("UPDATE HOA_DON SET tong_tien = 0 WHERE id = ?", f.a.hoaDonId());
        Res thanhLyCu = goi(post("/api/hop-dong/" + cu + "/thanh-ly"), tok(f.a, "QL"));
        assertThat(thanhLyCu.status).as(thanhLyCu.body).isEqualTo(200);
        assertThat(thanhLyCu.json().path("quyetToan").path("daThuCoc").asString()).isEqualTo("0.00");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM GIAO_DICH_COC WHERE hop_dong_id = ? AND loai = 'HOAN_COC'", Integer.class, cu)).isZero();
        jdbc.update("""
                INSERT INTO HOA_DON(to_chuc_id, ma_hoa_don, ky_id, hop_dong_id, ngay_phat_hanh, han_thanh_toan, tong_tien, trang_thai)
                VALUES (?, ?, ?, ?, DATE '2040-01-05', DATE '2040-01-12', 0, 'DA_PHAT_HANH')
                """, f.a.id(), "GIAHAN-" + moi, f.a.kyId(), moi);
        Res thanhLyMoi = goi(post("/api/hop-dong/" + moi + "/thanh-ly"), tok(f.a, "QL"));
        assertThat(thanhLyMoi.status).as(thanhLyMoi.body).isEqualTo(200);
        assertThat(thanhLyMoi.json().path("quyetToan").path("hoanCoc").asString()).isEqualTo("3500000.00");
    }

    @Test
    void giaHan_cocCuDaHoanVaKhauTru_chiChuyenSoDuThucTe() throws Exception {
        caiDat(f.a, kA);
        long cu = f.a.hopDongId();
        ghiSoCoc(cu, "THU_COC", 3_000_000);
        ghiSoCoc(cu, "HOAN_COC", 1_000_000);
        ghiSoCoc(cu, "KHAU_TRU_COC", 500_000);
        long moi = giaHan(3_000_000, "1500000.00");

        assertThat(trangThaiHopDong(moi)).isEqualTo("CHO_KY");
        Res qr = goi(post("/api/hop-dong/" + moi + "/coc/payos"), tok(f.a, "QL"));
        assertThat(qr.status).as(qr.body).isEqualTo(200);
        assertThat(qr.json().path("soTien").asString()).isEqualTo("1500000.00");
    }

    @Test
    void coc_hopDongLegacyLienNgay_khongTuSuyRaGiaHanHayThuTien() throws Exception {
        caiDat(f.a, kA);
        long cu = f.a.hopDongId();
        ghiSoCoc(cu, "THU_COC", 3_000_000);
        long moi = jdbc.queryForObject("""
                INSERT INTO HOP_DONG(phong_id, nguoi_thue_id, ngay_bat_dau, ngay_ket_thuc, gia_thue, tien_coc, so_ngay_bao_truoc, trang_thai)
                SELECT phong_id, nguoi_thue_id, DATE '2041-01-02', DATE '2042-01-01', 3500000, 3500000, 30, 'CHO_KY'
                FROM HOP_DONG WHERE id = ? RETURNING id
                """, Long.class, cu);
        String url = "/api/cong/hop-dong/" + moi + "/coc/payos";
        Res daPhatHanh = goi(post(url), tok(f.a, "NT"));
        assertThat(daPhatHanh.status).as(daPhatHanh.body).isEqualTo(200);
        long yeuCau = daPhatHanh.json().path("id").asLong();
        jdbc.update("UPDATE HOP_DONG SET tien_coc_chuyen_sang = NULL WHERE id IN (?, ?)", cu, moi);

        Res qr = goi(post(url), tok(f.a, "NT"));
        assertThat(qr.status).as(qr.body).isEqualTo(409);
        assertThat(qr.body).contains("Cần đối chiếu tiền cọc");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM YEU_CAU_THANH_TOAN_PAYOS WHERE hop_dong_id = ?", Integer.class, moi)).isEqualTo(1);
        webhook(kA, f.a, orderCode(yeuCau), 500_000, "TF-LEGACY-COC-1");
        assertThat(trangThaiYeuCau(yeuCau)).isEqualTo("CAN_XU_LY");
        assertThat(trangThaiHopDong(moi)).isEqualTo("CHO_KY");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM GIAO_DICH_COC WHERE hop_dong_id = ?", Integer.class, moi)).isZero();
        assertThat(goi(post("/api/hop-dong/" + cu + "/thanh-ly"), tok(f.a, "QL")).status).isEqualTo(409);
        assertThat(goi(post("/api/hop-dong/" + moi + "/thanh-ly"), tok(f.a, "QL")).status).isEqualTo(409);
        jdbc.update("UPDATE HOP_DONG SET trang_thai = 'DA_COC' WHERE id = ?", moi);
        Res kichHoat = goi(post("/api/hop-dong/" + moi + "/kich-hoat"), tok(f.a, "QL"));
        assertThat(kichHoat.status).isEqualTo(409);
        assertThat(kichHoat.body).contains("Cần đối chiếu tiền cọc");
    }

    @Test
    void giaHan_soDuVuotGioiHanLuuSo_tuChoiKhongChuyenCoc() throws Exception {
        long cu = f.a.hopDongId();
        ghiSoCoc(cu, "THU_COC", 5_000_000_000_000L);
        ghiSoCoc(cu, "THU_COC", 5_000_000_000_000L);
        Res giaHan = yeuCauGiaHan(3_000_000);
        assertThat(giaHan.status).as(giaHan.body).isEqualTo(409);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM HOP_DONG WHERE phong_id = ?", Integer.class, f.a.phongId())).isEqualTo(1);
    }

    private long giaHan(long giaThue, String canThu) throws Exception {
        Res giaHan = yeuCauGiaHan(giaThue);
        assertThat(giaHan.status).as(giaHan.body).isEqualTo(201);
        assertThat(giaHan.json().path("tienCocCanThu").asString()).isEqualTo(canThu);
        return giaHan.json().path("hopDong").path("id").asLong();
    }

    private Res yeuCauGiaHan(long giaThue) throws Exception {
        var hetHan = java.time.LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh")).plusDays(7);
        jdbc.update("UPDATE HOP_DONG SET ngay_bat_dau = ?, ngay_ket_thuc = ? WHERE id = ?",
                hetHan.minusYears(1), hetHan, f.a.hopDongId());
        return goi(post("/api/hop-dong/" + f.a.hopDongId() + "/gia-han"), tok(f.a, "QL"),
                "{\"ngayKetThuc\":\"%s\",\"giaThue\":\"%d\"}".formatted(hetHan.plusYears(1), giaThue));
    }

    private void ghiSoCoc(long id, String loai, long soTien) {
        jdbc.update("INSERT INTO GIAO_DICH_COC(hop_dong_id, loai, so_tien, ngay, nguoi_thu_id, ly_do) VALUES (?, ?, ?, DATE '2040-01-01', ?, 'Fixture')",
                id, loai, soTien, f.a.thanhVien().get("QL"));
    }

    private String trangThaiHopDong(long id) {
        return jdbc.queryForObject("SELECT trang_thai FROM HOP_DONG WHERE id = ?", String.class, id);
    }

    @Test
    void coc_qrDungPhanConThieu_webhookLapMotGiaoDich_thieuGiuChoKy_duThiDaCoc() throws Exception {
        caiDat(f.a, kA);
        choKy(f.a, 1_000_000);
        String url = "/api/hop-dong/" + f.a.hopDongId() + "/coc/payos";
        Res tao = goi(post(url), tok(f.a, "QL"));
        assertThat(tao.status).as(tao.body).isEqualTo(200);
        assertThat(tao.json().path("soTien").asString()).isEqualTo("2000000.00");
        assertThat(PAYOS.taoLink.getLast().path("amount").asLong()).isEqualTo(2_000_000);
        long id = tao.json().path("id").asLong();
        assertThat(goi(post(url), tok(f.a, "QL")).json().path("id").asLong()).isEqualTo(id); // dùng lại yêu cầu còn hạn
        assertThat(goi(post("/api/cong/hop-dong/" + f.a.hopDongId() + "/coc/payos"), tok(f.a, "NT")).json().path("id").asLong()).isEqualTo(id);
        assertThat(goi(get("/api/payos/yeu-cau/" + id), tok(f.a, "NT")).status).isEqualTo(200);
        assertThat(jdbc.queryForObject("SELECT hop_dong_id || ':' || COALESCE(hoa_don_id::text, 'null') FROM YEU_CAU_THANH_TOAN_PAYOS WHERE id = ?", String.class, id))
                .isEqualTo(f.a.hopDongId() + ":null");

        String lan1 = webhookBody(kA, orderCode(id), "plink-" + orderCode(id), 500_000, "TF-COC-1");
        for (int i = 0; i < 3; i++) assertThat(goi(post("/api/payos/webhook/" + maWebhook(f.a)), null, lan1).status).isEqualTo(200);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM GIAO_DICH_COC WHERE hop_dong_id = ? AND nguoi_thu_id IS NULL AND loai = 'THU_COC'", Integer.class, f.a.hopDongId())).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT trang_thai FROM HOP_DONG WHERE id = ?", String.class, f.a.hopDongId())).isEqualTo("CHO_KY");
        assertThat(trangThaiYeuCau(id)).isEqualTo("DA_NHAN_MOT_PHAN");
        Res tt = goi(get("/api/payos/yeu-cau/" + id), tok(f.a, "QL"));
        assertThat(tt.status).isEqualTo(200);
        assertThat(tt.json().path("conNo").asString()).isEqualTo("1500000.00");

        webhook(kA, f.a, orderCode(id), 1_500_000, "TF-COC-2");
        assertThat(jdbc.queryForObject("SELECT trang_thai FROM HOP_DONG WHERE id = ?", String.class, f.a.hopDongId())).isEqualTo("DA_COC");
        assertThat(jdbc.queryForObject("SELECT SUM(so_tien) FROM GIAO_DICH_COC WHERE hop_dong_id = ? AND loai = 'THU_COC'", java.math.BigDecimal.class, f.a.hopDongId()))
                .isEqualByComparingTo("3000000");
        assertThat(trangThaiYeuCau(id)).isEqualTo("DA_NHAN");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM NHAT_KY_THAO_TAC WHERE doi_tuong = ? AND hanh_dong = 'NHAN_COC_PAYOS'", Integer.class, "HOP_DONG:" + f.a.hopDongId())).isEqualTo(1);
        assertThat(goi(post(url), tok(f.a, "QL")).status).isEqualTo(409); // cọc đã đủ
    }

    @Test
    void taoQrCoc_hopDongChoKyNhungKhongConThieu_tuDongDanhDauDaCocVaGhiNhatKy() throws Exception {
        jdbc.update("UPDATE HOP_DONG SET tien_coc = 0, trang_thai = 'CHO_KY' WHERE id = ?", f.a.hopDongId());

        Res tao = goi(post("/api/hop-dong/" + f.a.hopDongId() + "/coc/payos"), tok(f.a, "QL"));

        assertThat(tao.status).as(tao.body).isEqualTo(200);
        assertThat(tao.json().path("trangThai").asString()).isEqualTo("DA_COC");
        assertThat(jdbc.queryForObject("SELECT trang_thai FROM HOP_DONG WHERE id = ?", String.class, f.a.hopDongId())).isEqualTo("DA_COC");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM YEU_CAU_THANH_TOAN_PAYOS WHERE hop_dong_id = ?", Integer.class, f.a.hopDongId())).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM NHAT_KY_THAO_TAC WHERE doi_tuong = ? AND hanh_dong = 'NHAN_COC_PAYOS_KHONG_CAN_THU'",
                Integer.class, "HOP_DONG:" + f.a.hopDongId())).isEqualTo(1);
    }

    @Test
    void cocVeSauKhiHopDongThanhLy_duocDanhDauCanXuLyVaBaoChuQuanLy() throws Exception {
        caiDat(f.a, kA);
        choKy(f.a, 0);
        Res tao = goi(post("/api/cong/hop-dong/" + f.a.hopDongId() + "/coc/payos"), tok(f.a, "NT"));
        long id = tao.json().path("id").asLong();
        assertThat(tao.status).as(tao.body).isEqualTo(200);
        Res thanhLy = goi(post("/api/hop-dong/" + f.a.hopDongId() + "/thanh-ly"), tok(f.a, "QL"));
        assertThat(thanhLy.status).as(thanhLy.body).isEqualTo(200);
        assertThat(trangThaiYeuCau(id)).isEqualTo("HUY");

        webhook(kA, f.a, orderCode(id), 3_000_000, "TF-COC-MUON-1");
        webhook(kA, f.a, orderCode(id), 3_000_000, "TF-COC-MUON-1");

        assertThat(trangThaiYeuCau(id)).isEqualTo("CAN_XU_LY");
        assertThat(jdbc.queryForObject("SELECT ket_qua FROM PAYOS_GIAO_DICH WHERE yeu_cau_id = ?", String.class, id)).isEqualTo("CAN_XU_LY");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM GIAO_DICH_COC WHERE hop_dong_id = ? AND nguoi_thu_id IS NULL", Integer.class, f.a.hopDongId())).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM THONG_BAO WHERE nguoi_nhan_id IN (?, ?) AND tieu_de = 'Tiền payOS cần xử lý'",
                Integer.class, f.a.thanhVien().get("CHU"), f.a.thanhVien().get("QL"))).isEqualTo(2);
    }

    @org.springframework.beans.factory.annotation.Autowired
    YeuCauThanhToanPayosService yeuCauPayosService;

    @Test
    void taoQrCocVaQuyetToan_kiemVaiTroTruocKhiTimDoiTuong() throws Exception {
        var coc = org.junit.jupiter.api.Assertions.assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> yeuCauPayosService.taoCocChoNhanVien(f.a.hopDongId(), null));
        assertThat(coc.getStatusCode().value()).isEqualTo(403);
        var qt = org.junit.jupiter.api.Assertions.assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> yeuCauPayosService.taoQuyetToanChoNhanVien(f.a.hopDongId(), hoaDonQuyetToan(f.a, 1000), null));
        assertThat(qt.getStatusCode().value()).isEqualTo(403);
        assertThat(goi(post("/api/hop-dong/0/coc/payos"), tok(f.a, "NT")).status).isEqualTo(403);
        assertThat(goi(post("/api/hop-dong/0/hoa-don-quyet-toan/0/payos"), tok(f.a, "NT")).status).isEqualTo(403);
    }

    @Test
    void coc_chuaBatPayos409_quyenVaToChuc_vaNhanCocTay410() throws Exception {
        choKy(f.a, 0);
        String url = "/api/hop-dong/" + f.a.hopDongId() + "/coc/payos";
        Res chua = goi(post(url), tok(f.a, "QL"));
        assertThat(chua.status).isEqualTo(409);
        assertThat(chua.json().path("thongBao").asString()).isEqualTo("PAYOS_CHUA_CAU_HINH");
        caiDat(f.a, kA);
        assertThat(goi(post(url), tok(f.a, "NT")).status).isEqualTo(403);
        assertThat(goi(post(url), tok(f.a, "THO")).status).isEqualTo(403);
        assertThat(goi(post(url), tok(f.b, "QL")).status).isEqualTo(404);
        assertThat(goi(post(url), tok(f.a, "QL")).status).isEqualTo(200);
        // hợp đồng không còn chờ cọc -> 409
        jdbc.update("UPDATE HOP_DONG SET trang_thai = 'HIEU_LUC' WHERE id = ?", f.a.hopDongId());
        assertThat(goi(post(url), tok(f.a, "QL")).status).isEqualTo(409);
        // bấm tay nhận cọc / thu cọc tay: chặn, không đổi gì
        jdbc.update("UPDATE HOP_DONG SET trang_thai = 'CHO_KY' WHERE id = ?", f.a.hopDongId());
        String nhanCocUrl = "/api/hop-dong/" + f.a.hopDongId() + "/nhan-coc";
        assertThat(goi(post(nhanCocUrl), tok(f.a, "THO")).status).isEqualTo(403);
        assertThat(goi(post(nhanCocUrl), tok(f.b, "QL")).status).isEqualTo(404);
        Res nhan = goi(post(nhanCocUrl), tok(f.a, "QL"));
        assertThat(nhan.status).isEqualTo(410);
        assertThat(nhan.body).contains("Chỉ thu qua QR payOS");
        assertThat(goi(post("/api/hop-dong/" + f.a.hopDongId() + "/giao-dich-coc"), tok(f.a, "QL"), "{\"soTien\":1000,\"ngay\":\"2040-01-02\"}").status).isEqualTo(410);
        assertThat(jdbc.queryForObject("SELECT trang_thai FROM HOP_DONG WHERE id = ?", String.class, f.a.hopDongId())).isEqualTo("CHO_KY");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM GIAO_DICH_COC WHERE hop_dong_id = ?", Integer.class, f.a.hopDongId())).isZero();
    }

    @Test
    void hoaDonQuyetToan_qrPayos_webhookTraDu_vaChanSaiHopDongHoacHoaDonCoKy() throws Exception {
        long qt = hoaDonQuyetToan(f.a, 800_000);
        String url = "/api/hop-dong/" + f.a.hopDongId() + "/hoa-don-quyet-toan/" + qt + "/payos";
        Res chua = goi(post(url), tok(f.a, "QL"));
        assertThat(chua.status).isEqualTo(409);
        assertThat(chua.json().path("thongBao").asString()).isEqualTo("PAYOS_CHUA_CAU_HINH");
        caiDat(f.a, kA);
        Res tao = goi(post(url), tok(f.a, "QL"));
        assertThat(tao.status).as(tao.body).isEqualTo(200);
        assertThat(tao.json().path("soTien").asString()).isEqualTo("800000.00");
        assertThat(PAYOS.taoLink.getLast().path("returnUrl").asString()).endsWith("/thu-tien");
        assertThat(goi(post(url), tok(f.a, "NT")).status).isEqualTo(403);
        assertThat(goi(post(url), tok(f.b, "QL")).status).isEqualTo(404);
        // hoá đơn tháng (có kỳ) hoặc hoá đơn của hợp đồng khác không đi đường này
        assertThat(goi(post("/api/hop-dong/" + f.a.hopDongId() + "/hoa-don-quyet-toan/" + f.a.hoaDonId() + "/payos"), tok(f.a, "QL")).status).isEqualTo(404);
        assertThat(goi(post("/api/hop-dong/" + f.b.hopDongId() + "/hoa-don-quyet-toan/" + qt + "/payos"), tok(f.a, "QL")).status).isEqualTo(404);

        long id = tao.json().path("id").asLong();
        String body = webhookBody(kA, orderCode(id), "plink-" + orderCode(id), 800_000, "TF-QT-1");
        for (int i = 0; i < 2; i++) assertThat(goi(post("/api/payos/webhook/" + maWebhook(f.a)), null, body).status).isEqualTo(200);
        assertThat(jdbc.queryForObject("SELECT trang_thai || ':' || da_thu FROM HOA_DON WHERE id = ?", String.class, qt)).startsWith("DA_THANH_TOAN:800000");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM THANH_TOAN WHERE hoa_don_id = ? AND nguoi_thu_id IS NULL AND hinh_thuc = 'CHUYEN_KHOAN'", Integer.class, qt)).isEqualTo(1);
        assertThat(trangThaiYeuCau(id)).isEqualTo("DA_NHAN");
        assertThat(goi(post(url), tok(f.a, "QL")).status).isEqualTo(409); // đã trả đủ
    }

    @Test
    void yeuCauPayos_ratBuocMotTrongHaiLoai_hoaDonHoacHopDong() {
        String chen = "INSERT INTO YEU_CAU_THANH_TOAN_PAYOS(order_code, to_chuc_id, hoa_don_id, hop_dong_id, so_tien, payment_link_id, chuoi_emv, checkout_url, het_han_luc, nguoi_tao_id, trang_thai) "
                + "VALUES (nextval('seq_payos_order_code'), ?, ?, ?, 1000, 'pl', 'emv', 'https://x', now() + interval '1 hour', ?, 'HUY')";
        long ql = f.a.thanhVien().get("QL");
        org.junit.jupiter.api.Assertions.assertThrows(org.springframework.dao.DataIntegrityViolationException.class,
                () -> jdbc.update(chen, f.a.id(), f.a.hoaDonId(), f.a.hopDongId(), ql));
        org.junit.jupiter.api.Assertions.assertThrows(org.springframework.dao.DataIntegrityViolationException.class,
                () -> jdbc.update(chen, f.a.id(), null, null, ql));
        assertThat(jdbc.update(chen, f.a.id(), f.a.hoaDonId(), null, ql)).isEqualTo(1);
        assertThat(jdbc.update(chen, f.a.id(), null, f.a.hopDongId(), ql)).isEqualTo(1);
    }

    @Test
    void duLieuV69Cu_migrateThanhMotDongNoi_daNhanTinhTuGiaoDich() throws Exception {
        caiDat(f.a, kA);
        long id = taoQrKhach(f.a).path("id").asLong();
        webhook(kA, f.a, orderCode(id), 1_000_000, "TF-V69-1");
        jdbc.update("DELETE FROM YEU_CAU_PAYOS_HOA_DON WHERE yeu_cau_id = ?", id);
        String sql = new String(getClass().getResourceAsStream("/db/migration/V72__payos_tra_gop.sql").readAllBytes(), StandardCharsets.UTF_8);
        int a = sql.indexOf("INSERT INTO YEU_CAU_PAYOS_HOA_DON");
        String insert = sql.substring(a, sql.indexOf(";", a)) + " WHERE y.id = " + id;
        jdbc.execute(insert);
        Map<String, Object> d = jdbc.queryForMap("SELECT hoa_don_id, so_tien_phan_bo, da_phan_bo FROM YEU_CAU_PAYOS_HOA_DON WHERE yeu_cau_id = ?", id);
        assertThat(d.get("hoa_don_id")).isEqualTo(f.a.hoaDonId());
        assertThat((java.math.BigDecimal) d.get("so_tien_phan_bo")).isEqualByComparingTo("3000000");
        assertThat((java.math.BigDecimal) d.get("da_phan_bo")).isEqualByComparingTo("1000000");
    }

    // ---------------------------------------------------------------- v3: Đơn thanh toán & kết quả khách

    @Test
    void donThanhToan_phanQuyenToa_loc_phanTrang_vaKhongLoOrgKhac() throws Exception {
        caiDat(f.a, kA);
        caiDat(f.b, kB);
        long ycA = taoQrKhach(f.a).path("id").asLong();
        long ocA = orderCode(ycA);
        long ycB = taoQrKhach(f.b).path("id").asLong();
        long ocB = orderCode(ycB);

        // Không tồn tại -> 404; Thợ / Khách -> 403
        assertThat(goi(get("/api/payos/don-thanh-toan/99999999"), tok(f.a, "CHU")).status).isEqualTo(404);
        assertThat(goi(get("/api/payos/don-thanh-toan"), tok(f.a, "NT")).status).isEqualTo(403);
        assertThat(goi(get("/api/payos/don-thanh-toan"), tok(f.a, "THO")).status).isEqualTo(403);
        assertThat(goi(get("/api/payos/don-thanh-toan/" + ocA), tok(f.a, "NT")).status).isEqualTo(403);
        assertThat(goi(get("/api/payos/don-thanh-toan/" + ocA), tok(f.a, "THO")).status).isEqualTo(403);

        // Chủ / QL tổ chức A thấy đơn A, không thấy đơn B (404)
        jdbc.update("INSERT INTO PHAN_QUYEN_TOA(nguoi_dung_id, toa_nha_id) VALUES (?, ?) ON CONFLICT DO NOTHING", f.a.thanhVien().get("CHU"), f.a.toaNhaId());
        Res listA = goi(get("/api/payos/don-thanh-toan?trang=0&kichThuoc=10"), tok(f.a, "CHU"));
        assertThat(listA.status).isEqualTo(200);
        assertThat(listA.json().path("tongSo").asLong()).isEqualTo(1);
        assertThat(listA.json().path("cacDon").get(0).path("orderCode").asLong()).isEqualTo(ocA);
        assertThat(listA.json().toString()).doesNotContain(String.valueOf(ocB)).doesNotContain("checkoutUrl");
        assertThat(goi(get("/api/payos/don-thanh-toan/" + ocB), tok(f.a, "CHU")).status).isEqualTo(404);
        assertThat(goi(get("/api/payos/don-thanh-toan/" + ocB), tok(f.a, "QL")).status).isEqualTo(404);

        // QL không được giao toà của đơn A -> list rỗng, filter toaNhaId=403, detail=403
        long qlKhongQuyen = TaiKhoanThu.tao(jdbc, "QUAN_LY", f.a.id());
        Res listKhongQuyen = goi(get("/api/payos/don-thanh-toan"), f.token(qlKhongQuyen));
        assertThat(listKhongQuyen.status).isEqualTo(200);
        assertThat(listKhongQuyen.json().path("tongSo").asLong()).isZero();
        assertThat(listKhongQuyen.json().path("tongDem").path("cho").asLong()).isZero();
        assertThat(goi(get("/api/payos/don-thanh-toan?toaNhaId=" + f.a.toaNhaId()), f.token(qlKhongQuyen)).status).isEqualTo(403);
        assertThat(goi(get("/api/payos/don-thanh-toan/" + ocA), f.token(qlKhongQuyen)).status).isEqualTo(403);
        assertThat(goi(get("/api/payos/don-thanh-toan?toaNhaId=" + f.b.toaNhaId()), tok(f.a, "QL")).status).isEqualTo(404);

        // Lọc theo trạng thái, tìm theo mã, tìm theo ngày
        Res timMa = goi(get("/api/payos/don-thanh-toan?q=" + ocA + "&trangThai=CHO&toaNhaId=" + f.a.toaNhaId()), tok(f.a, "QL"));
        assertThat(timMa.status).isEqualTo(200);
        assertThat(timMa.json().path("tongSo").asLong()).isEqualTo(1);
        assertThat(goi(get("/api/payos/don-thanh-toan?trangThai=DA_NHAN"), tok(f.a, "QL")).json().path("tongSo").asLong()).isZero();
    }

    @Test
    void donThanhToanVaKhach_traGopDu_thieu_canXuLy_vaDonCuKhongSuyDoan() throws Exception {
        caiDat(f.a, kA);
        long h2 = hoaDonThem(f.a, 2, 1_000_000);
        long h3 = hoaDonThem(f.a, 3, 2_000_000);
        // 1) Trả gộp 2 hoá đơn nhận đủ -> cả 2 có chi tiết phân bổ xác minh + biên lai riêng cho khách tải
        Res tao = goi(post("/api/cong/payos/gop"), tok(f.a, "NT"), "{\"hoaDonIds\":" + ids(f.a.hoaDonId(), h2) + "}");
        long id1 = tao.json().path("id").asLong(), oc1 = orderCode(id1);
        webhook(kA, f.a, oc1, 4_000_000, "TF-CT-1");

        Res ttKhach = goi(get("/api/payos/yeu-cau/" + id1), tok(f.a, "NT"));
        assertThat(ttKhach.status).isEqualTo(200);
        assertThat(ttKhach.json().path("orderCode").asLong()).isEqualTo(oc1);
        assertThat(ttKhach.json().path("coChiTietPhanBoXacMinh").asBoolean()).isTrue();
        assertThat(ttKhach.json().path("hoaDon").size()).isEqualTo(2);
        assertThat(ttKhach.json().path("bienLai").size()).isEqualTo(2);
        long blId1 = ttKhach.json().path("bienLai").get(0).path("thanhToanId").asLong();
        assertThat(goi(get("/api/thanh-toan/" + blId1 + "/bien-lai-pdf"), tok(f.a, "NT")).status).isEqualTo(200);

        Res ct1 = goi(get("/api/payos/don-thanh-toan/" + oc1), tok(f.a, "QL"));
        assertThat(ct1.status).isEqualTo(200);
        assertThat(ct1.json().path("soTienNganHangBaoNhan").asString()).isEqualTo("4000000.00");
        assertThat(ct1.json().path("soTienDaGhiThu").asString()).isEqualTo("4000000.00");
        assertThat(ct1.json().path("coChiTietPhanBoXacMinh").asBoolean()).isTrue();
        assertThat(ct1.json().path("hoaDon").get(0).path("soTienDaGhi").asString()).isEqualTo("3000000.00");
        assertThat(ct1.json().path("hoaDon").get(1).path("soTienDaGhi").asString()).isEqualTo("1000000.00");

        // 2) Nhận một phần -> soTienDaGhi = phần thực ghi, conNo > 0
        long id2 = goi(post("/api/cong/hoa-don/" + h3 + "/payos"), tok(f.a, "NT")).json().path("id").asLong();
        long oc2 = orderCode(id2);
        webhook(kA, f.a, oc2, 500_000, "TF-CT-2");
        Res ttMotPhan = goi(get("/api/payos/yeu-cau/" + id2), tok(f.a, "NT"));
        assertThat(ttMotPhan.json().path("trangThai").asString()).isEqualTo("DA_NHAN_MOT_PHAN");
        assertThat(ttMotPhan.json().path("daNhan").asString()).isEqualTo("500000.00");
        assertThat(ttMotPhan.json().path("conNo").asString()).isEqualTo("1500000.00");

        // 3) Tiền về nhưng 1 hoá đơn bị huỷ trong lúc chờ -> CAN_XU_LY có lý do thật, phân biệt tiền ngân hàng nhận vs tiền đã ghi thu
        long h4 = hoaDonThem(f.a, 4, 1_000_000);
        long h5 = hoaDonThem(f.a, 5, 1_000_000);
        long id3 = goi(post("/api/cong/payos/gop"), tok(f.a, "NT"), "{\"hoaDonIds\":" + ids(h4, h5) + "}").json().path("id").asLong();
        long oc3 = orderCode(id3);
        jdbc.update("UPDATE HOA_DON SET trang_thai = 'DA_HUY' WHERE id = ?", h4);
        webhook(kA, f.a, oc3, 2_000_000, "TF-CT-3");
        jdbc.update("INSERT INTO PHAN_QUYEN_TOA(nguoi_dung_id, toa_nha_id) VALUES (?, ?) ON CONFLICT DO NOTHING", f.a.thanhVien().get("CHU"), f.a.toaNhaId());
        Res ct3 = goi(get("/api/payos/don-thanh-toan/" + oc3), tok(f.a, "CHU"));
        assertThat(ct3.json().path("trangThai").asString()).isEqualTo("CAN_XU_LY");
        assertThat(ct3.json().path("soTienNganHangBaoNhan").asString()).isEqualTo("2000000.00");
        assertThat(ct3.json().path("soTienDaGhiThu").asString()).isEqualTo("1000000.00");
        assertThat(ct3.json().path("lyDoCanXuLy").asString()).contains("đã huỷ");

        // 4) Đơn cũ thiếu YEU_CAU_PAYOS_CHI_TIET -> coChiTietPhanBoXacMinh=false, không suy đoán soTienDaGhi
        jdbc.update("DELETE FROM YEU_CAU_PAYOS_CHI_TIET WHERE yeu_cau_id = ?", id1);
        Res ctCu = goi(get("/api/payos/don-thanh-toan/" + oc1), tok(f.a, "QL"));
        assertThat(ctCu.json().path("coChiTietPhanBoXacMinh").asBoolean()).isFalse();
        assertThat(ctCu.json().path("soTienDaGhiThu").isNull()).isTrue();
        assertThat(ctCu.json().path("hoaDon").get(0).path("soTienDaGhi").isNull()).isTrue();
    }

    @Test
    void donThanhToan_hoaDonDaTraTruoc_tienVaoSoDuKhongTinhVaoHoaDon_nhungCoBienLai() throws Exception {
        caiDat(f.a, kA);
        long h2 = hoaDonThem(f.a, 2, 1_000_000);
        long id = goi(post("/api/cong/payos/gop"), tok(f.a, "NT"), "{\"hoaDonIds\":" + ids(f.a.hoaDonId(), h2) + "}").json().path("id").asLong();
        long oc = orderCode(id);
        webhook(kA, f.a, orderCode(taoQrKhach(f.a).path("id").asLong()), 3_000_000, "TF-DA-TRA-TRUOC");
        webhook(kA, f.a, oc, 3_000_000, "TF-VAO-SO-DU");

        Res don = goi(get("/api/payos/don-thanh-toan/" + oc), tok(f.a, "QL"));
        assertThat(don.json().path("soTienDaGhiThu").asString()).isEqualTo("0.00");
        assertThat(don.json().path("soTienVaoSoDu").asString()).isEqualTo("3000000.00");
        assertThat(don.json().path("hoaDon").get(0).path("soTienDaGhi").asString()).isEqualTo("0.00");
        var ketQua = goi(get("/api/payos/yeu-cau/" + id), tok(f.a, "NT")).json();
        assertThat(ketQua.path("hoaDon").get(0).path("soTienDaGhi").asString()).isEqualTo("0.00");
        assertThat(ketQua.path("soTienVaoSoDu").asString()).isEqualTo("3000000.00");
        assertThat(ketQua.path("bienLai").size()).isEqualTo(1);
        var bienLai = ketQua.path("bienLai").get(0);
        assertThat(bienLai.path("soTien").asString()).isEqualTo("3000000.00");
        String url = "/api/thanh-toan/" + bienLai.path("thanhToanId").asLong() + "/bien-lai-pdf";
        assertThat(goi(get(url), tok(f.a, "NT")).status).isEqualTo(200);
        assertThat(goi(get(url), tok(f.b, "NT")).status).isEqualTo(403);
    }

    @Test
    void donThanhToan_hienDonCocKhongCoHoaDon() throws Exception {
        caiDat(f.a, kA);
        jdbc.update("UPDATE HOP_DONG SET tien_coc = 1000000, trang_thai = 'CHO_KY' WHERE id = ?", f.a.hopDongId());
        Res tao = goi(post("/api/cong/hop-dong/" + f.a.hopDongId() + "/coc/payos"), tok(f.a, "NT"));
        assertThat(tao.status).isEqualTo(200);
        long id = tao.json().path("id").asLong(), oc = orderCode(id);
        webhook(kA, f.a, oc, 1_000_000, "TF-DON-COC");
        var danhSach = goi(get("/api/payos/don-thanh-toan?q=" + oc), tok(f.a, "QL")).json();
        assertThat(danhSach.path("tongSo").asInt()).isOne();
        assertThat(danhSach.path("cacDon").get(0).path("soHoaDon").asInt()).isZero();
        Res don = goi(get("/api/payos/don-thanh-toan/" + oc), tok(f.a, "QL"));
        assertThat(don.status).isEqualTo(200);
        assertThat(don.json().path("hoaDon").size()).isZero();
        assertThat(don.json().path("hopDongCocId").asLong()).isEqualTo(f.a.hopDongId());
        assertThat(don.json().path("soTienGhiSoCoc").asString()).isEqualTo("1000000.00");
        assertThat(don.json().path("trangThai").asString()).isEqualTo("DA_NHAN");
        assertThat(goi(get("/api/payos/don-thanh-toan/" + oc), tok(f.b, "QL")).status).isEqualTo(404);
        var ketQua = goi(get("/api/payos/yeu-cau/" + id), tok(f.a, "NT")).json();
        assertThat(ketQua.path("orderCode").asLong()).isEqualTo(oc);
        assertThat(ketQua.path("bienLai").size()).isZero();
    }

    // ---------------------------------------------------------------- helpers
    private long hoaDonThem(ToChuc t, int thang, long tong) {
        long ky = jdbc.queryForObject("INSERT INTO KY_THANH_TOAN(toa_nha_id, nam, thang, ngay_bat_dau, ngay_ket_thuc, trang_thai) "
                + "VALUES (?, 2040, ?, make_date(2040, ?, 1), make_date(2040, ?, 20), 'DA_CHOT') RETURNING id", Long.class, t.toaNhaId(), thang, thang, thang);
        return jdbc.queryForObject("INSERT INTO HOA_DON(to_chuc_id, ma_hoa_don, ky_id, hop_dong_id, ngay_phat_hanh, han_thanh_toan, tong_tien, trang_thai) "
                + "VALUES (?, ?, ?, ?, make_date(2040, ?, 5), make_date(2040, ?, 12), ?, 'DA_PHAT_HANH') RETURNING id", Long.class,
                t.id(), "HD-" + UUID.randomUUID(), ky, t.hopDongId(), thang, thang, tong);
    }

    private static String ids(long... v) {
        return java.util.Arrays.toString(v);
    }

    private java.math.BigDecimal daThu(long hoaDonId) {
        return jdbc.queryForObject("SELECT da_thu FROM HOA_DON WHERE id = ?", java.math.BigDecimal.class, hoaDonId);
    }


    private void caiDat(ToChuc t, Khoa k) throws Exception {
        PAYOS.dangKy(k);
        assertThat(goi(put("/api/payos/cau-hinh"), tok(t, "CHU"), k.json()).status).isEqualTo(200);
    }

    private JsonNode taoQrKhach(ToChuc t) throws Exception {
        Res r = goi(post("/api/cong/hoa-don/" + t.hoaDonId() + "/payos"), tok(t, "NT"));
        assertThat(r.status).as(r.body).isEqualTo(200);
        return r.json();
    }

    private void webhook(Khoa k, ToChuc t, long orderCode, long amount, String reference) throws Exception {
        assertThat(goi(post("/api/payos/webhook/" + maWebhook(t)), null, webhookBody(k, orderCode, "plink-" + orderCode, amount, reference)).status).isEqualTo(200);
    }

    private String maWebhook(ToChuc t) {
        return jdbc.queryForObject("SELECT ma_webhook FROM CAU_HINH_PAYOS WHERE to_chuc_id = ?", String.class, t.id());
    }

    private long orderCode(long yeuCauId) {
        return jdbc.queryForObject("SELECT order_code FROM YEU_CAU_THANH_TOAN_PAYOS WHERE id = ?", Long.class, yeuCauId);
    }

    private String trangThaiYeuCau(long id) {
        return jdbc.queryForObject("SELECT trang_thai FROM YEU_CAU_THANH_TOAN_PAYOS WHERE id = ?", String.class, id);
    }

    private String tok(ToChuc t, String ai) {
        return f.token(t.thanhVien().get(ai));
    }

    private static String webhookBody(Khoa k, long orderCode, String paymentLinkId, long amount, String reference) {
        return FakePayos.webhookJson(k.checksum, orderCode, paymentLinkId, amount, reference);
    }

    private static String paidJson(long orderCode, long amount, String reference) {
        return "{\"orderCode\":" + orderCode + ",\"status\":\"PAID\",\"amountPaid\":" + amount + ",\"amountRemaining\":0,\"transactions\":[{\"reference\":\""
                + reference + "\",\"amount\":" + amount + ",\"transactionDateTime\":\"2026-12-12 10:00:00\",\"accountNumber\":\"12345678888\"}]}";
    }

    record Res(int status, String body) {
        JsonNode json() {
            return JSON.readTree(body);
        }
    }

    private Res goi(MockHttpServletRequestBuilder rb, String token) throws Exception {
        return goi(rb, token, null);
    }

    private Res goi(MockHttpServletRequestBuilder rb, String token, String body) throws Exception {
        if (token != null) rb.header("Authorization", "Bearer " + token);
        if (body != null) rb.contentType(MediaType.APPLICATION_JSON).content(body);
        var res = mvc.perform(rb).andReturn().getResponse();
        return new Res(res.getStatus(), res.getContentAsString(StandardCharsets.UTF_8));
    }

    /** Bộ khoá payOS của một tổ chức thử (ngẫu nhiên, mỗi lần một bộ). */
    static final class Khoa {
        final String clientId, apiKey, checksum;

        Khoa(ToChuc t) {
            this(t, "client-" + UUID.randomUUID(), "apikey-" + UUID.randomUUID(), UUID.randomUUID().toString().replace("-", "") + UUID.randomUUID().toString().replace("-", ""));
        }

        Khoa(ToChuc t, String clientId) {
            this(t, clientId, "apikey-" + UUID.randomUUID(), UUID.randomUUID().toString().replace("-", ""));
        }

        Khoa(ToChuc t, String clientId, String apiKey, String checksum) {
            this.clientId = clientId;
            this.apiKey = apiKey;
            this.checksum = checksum;
        }

        String json() {
            return JSON.writeValueAsString(Map.of("clientId", clientId, "apiKey", apiKey, "checksumKey", checksum));
        }
    }

    /** payOS giả: kiểm header + chữ ký tạo link, trả QR, trả trạng thái do test đặt, bắn webhook mẫu khi confirm-webhook. */
    static final class FakePayos {
        final HttpServer server;
        volatile int appPort;
        volatile boolean guiWebhookMau = true;
        final Map<String, String[]> khoaTheoClient = new ConcurrentHashMap<>(); // clientId -> {apiKey, checksum}
        final Map<String, String> webhookUrlNhan = new ConcurrentHashMap<>();
        final List<JsonNode> taoLink = new CopyOnWriteArrayList<>();
        final Map<Long, String> traLoi = new ConcurrentHashMap<>();
        final List<Long> daHuy = new CopyOnWriteArrayList<>();

        private FakePayos(HttpServer server) {
            this.server = server;
        }

        static FakePayos khoiDong() {
            try {
                HttpServer s = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
                FakePayos f = new FakePayos(s);
                s.createContext("/", f::xuLy);
                s.start();
                return f;
            } catch (IOException e) {
                throw new IllegalStateException(e);
            }
        }

        void dangKy(Khoa k) {
            khoaTheoClient.put(k.clientId, new String[]{k.apiKey, k.checksum});
        }

        private void xuLy(HttpExchange ex) throws IOException {
            try {
                String[] khoa = khoaTheoClient.get(ex.getRequestHeaders().getFirst("x-client-id"));
                String path = ex.getRequestURI().getPath();
                String than = new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
                if (khoa == null || !khoa[0].equals(ex.getRequestHeaders().getFirst("x-api-key"))) {
                    tra(ex, 401, "{\"code\":\"401\",\"desc\":\"Unauthorized\"}");
                } else if (path.equals("/v2/payment-requests") && ex.getRequestMethod().equals("POST")) {
                    JsonNode b = JSON.readTree(than);
                    String kyDung = PayosChuKy.taoLink(khoa[1], b.path("amount").asLong(), b.path("cancelUrl").asString(), b.path("description").asString(),
                            b.path("orderCode").asLong(), b.path("returnUrl").asString());
                    if (!kyDung.equals(b.path("signature").asString())) {
                        tra(ex, 400, "{\"code\":\"201\",\"desc\":\"Signature sai\"}");
                        return;
                    }
                    taoLink.add(b);
                    long oc = b.path("orderCode").asLong();
                    tra(ex, 200, "{\"code\":\"00\",\"desc\":\"success\",\"data\":{\"paymentLinkId\":\"plink-" + oc + "\",\"checkoutUrl\":\"https://pay.test/" + oc
                            + "\",\"qrCode\":\"00020101021238570010A00000072701270006970422011312345678888020801QRIBFTTA5303704540" + b.path("amount").asLong()
                            + "5802VN6304ABCD\",\"accountName\":\"NGUYEN VAN A\",\"accountNumber\":\"12345678888\",\"status\":\"PENDING\"}}");
                } else if (path.startsWith("/v2/payment-requests/") && path.endsWith("/cancel")) {
                    daHuy.add(Long.parseLong(path.split("/")[3]));
                    tra(ex, 200, "{\"code\":\"00\",\"desc\":\"success\",\"data\":{}}");
                } else if (path.startsWith("/v2/payment-requests/")) {
                    long oc = Long.parseLong(path.substring(path.lastIndexOf('/') + 1));
                    tra(ex, 200, "{\"code\":\"00\",\"desc\":\"success\",\"data\":" + traLoi.getOrDefault(oc,
                            "{\"orderCode\":" + oc + ",\"status\":\"PENDING\",\"amountPaid\":0,\"transactions\":[]}") + "}");
                } else if (path.equals("/confirm-webhook")) {
                    String url = JSON.readTree(than).path("webhookUrl").asString();
                    webhookUrlNhan.put(ex.getRequestHeaders().getFirst("x-client-id"), url);
                    if (guiWebhookMau) {
                        HttpRequest rq = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + appPort + URI.create(url).getPath()))
                                .header("Content-Type", "application/json")
                                .POST(HttpRequest.BodyPublishers.ofString(webhookJson(khoa[1], 123, "124c33293c43417ab7879e14c8d9eb18", 3000, "TF230204212323"))).build();
                        HttpClient.newHttpClient().send(rq, HttpResponse.BodyHandlers.discarding());
                    }
                    tra(ex, 200, "{\"code\":\"00\",\"desc\":\"success\",\"data\":{\"webhookUrl\":\"" + url + "\",\"accountNumber\":\"12345678888\","
                            + "\"accountName\":\"NGUYEN VAN A\",\"name\":\"Kenh\",\"shortName\":\"K\"}}");
                } else {
                    tra(ex, 404, "{}");
                }
            } catch (Exception e) {
                tra(ex, 500, "{}");
            }
        }

        static String webhookJson(String checksum, long orderCode, String paymentLinkId, long amount, String reference) {
            Map<String, Object> data = new LinkedHashMap<>();
            data.put("orderCode", orderCode);
            data.put("amount", amount);
            data.put("description", "TT" + orderCode);
            data.put("accountNumber", "12345678888");
            data.put("reference", reference);
            data.put("transactionDateTime", "2026-12-12 10:02:00");
            data.put("currency", "VND");
            data.put("paymentLinkId", paymentLinkId);
            data.put("code", "00");
            data.put("desc", "Thành công");
            data.put("counterAccountName", null);
            data.put("virtualAccountNumber", "");
            Map<String, Object> goc = new LinkedHashMap<>();
            goc.put("code", "00");
            goc.put("desc", "success");
            goc.put("success", true);
            goc.put("data", data);
            goc.put("signature", PayosChuKy.webhook(checksum, JSON.valueToTree(data)));
            return JSON.writeValueAsString(goc);
        }

        private static void tra(HttpExchange ex, int ma, String body) throws IOException {
            byte[] b = body.getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().add("Content-Type", "application/json");
            ex.sendResponseHeaders(ma, b.length);
            ex.getResponseBody().write(b);
            ex.close();
        }
    }
}
