package com.prj1.ccm.tochuc;

import com.prj1.ccm.auth.JwtTokenService;
import com.prj1.ccm.auth.NguoiDungRepository;
import com.prj1.ccm.support.EndpointDanhMuc;
import com.prj1.ccm.support.HaiToChucFixture;
import com.prj1.ccm.support.HaiToChucFixture.ToChuc;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;

/**
 * Quét mọi endpoint nghiệp vụ (tach-to-chuc/endpoints.txt) bằng 8 danh tính của tổ chức này trên id của tổ chức kia,
 * cả hai chiều (spec §5.4). Endpoint ghi gọi với thân HỢP LỆ theo bảng mẫu tach-to-chuc/bodies.txt (kể cả multipart) trên fixture
 * thật của mọi thực thể, nên phải vượt qua validate và bị chặn ở tầng quyền (403/404); endpoint còn dừng ở 400/409/5xx được đánh dấu
 * "?" trong bodies.txt và test khẳng định danh sách đó khớp đúng.
 */
@Testcontainers
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
class TachToChucIntegrationTest {
    @Container
    static final PostgreSQLContainer<?> POSTGRES = new com.prj1.ccm.support.TestPostgres("postgres:17-alpine");
    private static final Pattern BIEN = Pattern.compile("\\{([A-Za-z]+)}");
    private static final long KHONG_CO = 987_654_321L;
    private static final String XUAT_CAN_THU = "/api/bao-cao/can-thu/xuat-excel";

    private static boolean coVaiXuatCanThu(String danhTinh) {
        return Set.of("CHU_A", "CHU_B", "QL_A", "QL_B", "M1_A", "M1_B", "M4_B").contains(danhTinh);
    }

    @Autowired MockMvc mockMvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired JwtTokenService tokens;
    @Autowired NguoiDungRepository thanhVienRepo;

    @DynamicPropertySource
    static void ds(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        r.add("spring.datasource.username", POSTGRES::getUsername);
        r.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Test
    void khongDanhTinhNaoCuaToChucNayChamDuocDuLieuToChucKia_haiChieu() throws Exception {
        HaiToChucFixture f = new HaiToChucFixture(jdbc, tokens, thanhVienRepo);
        List<String> endpoints = EndpointDanhMuc.nghiepVu();
        var bodies = EndpointDanhMuc.bodies();
        Map<String, String> truoc = checksum();
        int soRequest = 0, soHai = 0;
        List<String> loi = new ArrayList<>();
        Map<String, Set<String>> chamQuyen = new TreeMap<>(); // endpoint ghi -> các kết quả khác 403/404 (kèm đoạn thân)
        for (ToChuc[] cap : new ToChuc[][]{{f.a, f.b}, {f.b, f.a}}) {
            ToChuc nan = cap[0], tanCong = cap[1];
            Map<String, String> danhTinh = f.danhTinh(tanCong);
            assertThat(danhTinh).hasSize(8);
            for (String e : endpoints) {
                String[] p = e.split(" ", 2);
                String url = thayBien(p[1], nan);
                boolean coId = !url.equals(p[1]);
                for (var dt : danhTinh.entrySet()) {
                    soRequest++;
                    int status;
                    String thanPhanHoi;
                    try {
                        var res = mockMvc.perform(yeuCau(p[0], url, bodies.get(e), nan, dt.getValue())).andReturn().getResponse();
                        status = res.getStatus();
                        thanPhanHoi = res.getContentAsString();
                    } catch (Exception ex) {
                        status = -1;
                        thanPhanHoi = ex.getClass().getSimpleName() + ": " + ex.getMessage();
                    }
                    String ghi = tanCong.nhan() + "->" + nan.nhan() + " " + dt.getKey() + " " + e + " = " + status;
                    if (coId && status / 100 == 2) { soHai++; loi.add("2xx tren id kia: " + ghi); }
                    if (thanPhanHoi.contains(nan.marker())) loi.add("lo marker: " + ghi);
                    if (e.equals("POST " + XUAT_CAN_THU)) {
                        // POST chỉ chuyển đổi thân gửi lên, không có dữ liệu tổ chức đích hay thao tác ghi.
                        if (status != (coVaiXuatCanThu(dt.getKey()) ? 200 : 403)) loi.add("quyen xuat XLSX: " + ghi);
                        continue;
                    }
                    var than = bodies.get(e);
                    if (than != null && !than.spec().equals("SELF") && status != 403 && status != 404) {
                        chamQuyen.computeIfAbsent(e, k -> new TreeSet<>()).add(dt.getKey().replaceAll("_[AB]$", "") + "=" + status + " "
                                + thanPhanHoi.substring(0, Math.min(90, thanPhanHoi.length())).replace('\n', ' '));
                    }
                }
            }
        }
        Set<String> chuaPhuThuc = chamQuyen.keySet();
        Set<String> chuaPhuKhaiBao = new TreeSet<>();
        bodies.forEach((k, v) -> { if (v.chuaPhu()) chuaPhuKhaiBao.add(k); });
        int ghi = EndpointDanhMuc.ghi().size() - 1; // Không tính POST chỉ chuyển đổi XLSX.
        System.out.println("TACH_TO_CHUC: " + soRequest + " request, " + endpoints.size() + " handler x 8 danh tinh x 2 chieu, " + soHai
                + " phan hoi 2xx tren id to chuc kia; " + (ghi - chuaPhuThuc.size()) + "/" + ghi + " endpoint ghi bi chan o tang quyen (403/404), "
                + chuaPhuThuc.size() + " chua phu");
        chamQuyen.forEach((k, v) -> System.out.println("  CHUA_PHU " + k + " <- " + v.stream().limit(3).toList()));
        assertThat(soRequest).isEqualTo(endpoints.size() * 8 * 2);
        assertThat(loi).as("vi pham tach to chuc").isEmpty();
        assertThat(chuaPhuThuc).as("endpoint ghi chua toi tang quyen (bodies.txt danh dau '?')").isEqualTo(chuaPhuKhaiBao);
        assertThat(checksum()).as("du lieu khong doi sau luot quet").isEqualTo(truoc);
    }

    @Test
    void xuatCanThu_chiChuyenBangDaGuiThanhXlsx_khongDocDuLieuToChucKhac() throws Exception {
        HaiToChucFixture f = new HaiToChucFixture(jdbc, tokens, thanhVienRepo);
        String path = XUAT_CAN_THU;
        String body = "[[\"=Tên Việt\",\"+Toà & A\",\"001\",2,40,1234.56],[\"-Tên\",\"@Toà\",\"010\",1,0,1]]";
        var truoc = checksum();
        for (ToChuc org : List.of(f.a, f.b)) {
            var danhTinh = f.danhTinh(org);
            for (var dt : danhTinh.entrySet()) {
                var response = mockMvc.perform(request(HttpMethod.POST, path).contentType(MediaType.APPLICATION_JSON)
                        .content(body).header("Authorization", "Bearer " + dt.getValue())).andReturn().getResponse();
                boolean quanLy = coVaiXuatCanThu(dt.getKey());
                assertThat(response.getStatus()).as(dt.getKey()).isEqualTo(quanLy ? 200 : 403);
                if (!quanLy) continue;
                assertThat(response.getContentType()).isEqualTo("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
                assertThat(response.getHeader("Content-Disposition")).endsWith("can-thu.xlsx");
                kiemWorkbookCanThu(response.getContentAsByteArray());
            }
        }
        assertThat(mockMvc.perform(request(HttpMethod.POST, path).contentType(MediaType.APPLICATION_JSON).content(body))
                .andReturn().getResponse().getStatus()).isEqualTo(401);
        String chu = f.danhTinh(f.a).get("CHU_A");
        for (String sai : List.of("[[42,\"B\",\"001\",2,40,1234.56]]", "[[\"A\",\"B\",\"001\",2,40,\"1234.56\"]]",
                "[[\"A\",\"B\",\"001\",2,40,1e1000000]]", "[[\"A\",\"B\",\"001\",2.5,40,1]]", "[null]", "{}", body + " []",
                "[[\"" + "a".repeat(256) + "\",\"B\",\"001\",2,40,1]]",
                "[" + (body.substring(1, body.length() - 1) + ",").repeat(2500) + "[]]")) {
            assertThat(mockMvc.perform(request(HttpMethod.POST, path).contentType(MediaType.APPLICATION_JSON).content(sai)
                    .header("Authorization", "Bearer " + chu)).andReturn().getResponse().getStatus()).isEqualTo(400);
        }
        assertThat(mockMvc.perform(request(HttpMethod.POST, path).contentType(MediaType.APPLICATION_JSON).content(" ".repeat(4_194_305))
                .header("Authorization", "Bearer " + chu)).andReturn().getResponse().getStatus()).isEqualTo(413);
        assertThat(checksum()).isEqualTo(truoc);
    }

    private static void kiemWorkbookCanThu(byte[] bytes) throws Exception {
        var entries = new java.util.HashMap<String, byte[]>();
        try (var zip = new java.util.zip.ZipInputStream(new java.io.ByteArrayInputStream(bytes))) {
            java.util.zip.ZipEntry entry;
            while ((entry = zip.getNextEntry()) != null) entries.put(entry.getName(), zip.readAllBytes());
        }
        assertThat(entries.keySet()).containsExactlyInAnyOrder("[Content_Types].xml", "_rels/.rels", "xl/workbook.xml",
                "xl/_rels/workbook.xml.rels", "xl/worksheets/sheet1.xml");
        var xml = javax.xml.parsers.DocumentBuilderFactory.newDefaultInstance().newDocumentBuilder();
        var sheet = xml.parse(new java.io.ByteArrayInputStream(entries.get("xl/worksheets/sheet1.xml")));
        var cells = sheet.getElementsByTagName("c");
        var expected = List.of("Họ tên", "Toà", "Phòng", "Số tháng", "Trễ lâu nhất (ngày)", "Còn nợ",
                "=Tên Việt", "+Toà & A", "001", "2", "40", "1234.56", "-Tên", "@Toà", "010", "1", "0", "1");
        assertThat(sheet.getElementsByTagName("row").getLength()).isEqualTo(3);
        assertThat(sheet.getElementsByTagName("f").getLength()).isZero();
        assertThat(cells.getLength()).isEqualTo(expected.size());
        for (int i = 0; i < expected.size(); i++) {
            var cell = (org.w3c.dom.Element) cells.item(i);
            boolean text = i < 6 || i % 6 < 3;
            assertThat(cell.getTextContent()).isEqualTo(expected.get(i));
            assertThat(cell.getAttribute("t")).isEqualTo(text ? "inlineStr" : "");
            assertThat(cell.getElementsByTagName(text ? "t" : "v").getLength()).isEqualTo(1);
        }
    }

    /** H19: chủ trọ tổ chức B không lập được bút toán đối ứng lên thanh toán của tổ chức A. */
    @Test
    void h19_chuToChucKhacKhongLapDuocButToanDoiUng() throws Exception {
        HaiToChucFixture f = new HaiToChucFixture(jdbc, tokens, thanhVienRepo);
        long tt = f.a.phu("thanhToanId");
        Integer truoc = jdbc.queryForObject("SELECT COUNT(*) FROM THANH_TOAN", Integer.class);
        mockMvc.perform(request(HttpMethod.POST, "/api/thanh-toan/" + tt + "/doi-ung").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"soTien\":1000,\"lyDo\":\"H19\"}")
                        .header("Authorization", "Bearer " + f.danhTinh(f.b).get("CHU_B")))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isNotFound());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM THANH_TOAN", Integer.class)).isEqualTo(truoc);
    }

    /** Thân hợp lệ theo bảng mẫu: JSON, "-" (không thân), "SELF" ({}), "FILE k=tên:loại; p=v" / "FORM p=v" (multipart). */
    private org.springframework.test.web.servlet.RequestBuilder yeuCau(String method, String url, EndpointDanhMuc.Than than, ToChuc t, String token) {
        HttpMethod m = HttpMethod.valueOf(method);
        String spec = than == null ? "SELF" : than.spec();
        if (spec.startsWith("FILE ") || spec.startsWith("FORM ")) {
            var mp = multipart(m, url);
            for (String phan : spec.substring(5).split(";")) {
                String[] kv = phan.strip().split("=", 2);
                if (spec.startsWith("FILE ") && kv[1].contains(":") && !kv[1].contains("$")) {
                    String[] tepLoai = kv[1].split(":", 2);
                    mp.file(new MockMultipartFile(kv[0], tepLoai[0], tepLoai[1], tepLoai[1].equals("image/png") ? PNG : "%PDF-1.4 thu".getBytes()));
                } else {
                    mp.param(kv[0], thayBienThan(kv[1], t));
                }
            }
            return mp.header("Authorization", "Bearer " + token);
        } else {
            var rb = request(m, url);
            if (spec.equals("SELF")) rb = rb.contentType(MediaType.APPLICATION_JSON).content("{}");
            else if (!spec.equals("-")) rb = rb.contentType(MediaType.APPLICATION_JSON).content(thayBienThan(spec, t));
            return rb.header("Authorization", "Bearer " + token).header("Idempotency-Key", java.util.UUID.randomUUID().toString());
        }
    }

    private static final byte[] PNG = java.util.Base64.getDecoder()
            .decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==");
    private static final Pattern BIEN_THAN = Pattern.compile("\\$\\{([A-Za-z0-9]+)}");

    private String thayBienThan(String thanMau, ToChuc t) {
        Matcher m = BIEN_THAN.matcher(thanMau);
        StringBuilder sb = new StringBuilder();
        while (m.find()) m.appendReplacement(sb, Matcher.quoteReplacement(String.valueOf(giaTri(m.group(1), "", "", t))));
        m.appendTail(sb);
        return sb.toString();
    }

    /** Chống chặn nhầm: cùng tổ chức, CHU/QL có quyền toà vẫn 2xx; QL không có quyền toà vẫn 403 (không phải 404). */
    @Test
    void cungToChuc_vanChayDuoc_vaThieuQuyenToaVan403() throws Exception {
        HaiToChucFixture f = new HaiToChucFixture(jdbc, tokens, thanhVienRepo);
        int hai = 0;
        boolean thayMarker = false;
        for (ToChuc t : new ToChuc[]{f.a, f.b}) {
            String chu = f.token(t.thanhVien().get("CHU") != null ? t.thanhVien().get("CHU") : t.thanhVien().get("M4"));
            for (String e : EndpointDanhMuc.nghiepVu()) {
                if (!e.startsWith("GET ")) continue;
                var res = mockMvc.perform(get(thayBien(e.substring(4), t)).header("Authorization", "Bearer " + chu)).andReturn().getResponse();
                if (res.getStatus() / 100 == 2) {
                    hai++;
                    thayMarker |= res.getContentAsString().contains(t.marker());
                }
            }
            String toaPccc = "/api/toa-nha/" + t.toaNhaId() + "/pccc";
            assertThat(mockMvc.perform(get(toaPccc).header("Authorization", "Bearer " + f.token(t.thanhVien().get("QL")))).andReturn().getResponse().getStatus())
                    .as("QL co quyen toa").isEqualTo(200);
            long qlKhongQuyen = com.prj1.ccm.support.TaiKhoanThu.tao(jdbc, "QUAN_LY", t.id());
            assertThat(mockMvc.perform(get(toaPccc).header("Authorization", "Bearer " + f.token(qlKhongQuyen))).andReturn().getResponse().getStatus())
                    .as("QL cung to chuc khong co quyen toa").isEqualTo(403);
            ToChuc kia = t == f.a ? f.b : f.a;
            assertThat(mockMvc.perform(get(toaPccc).header("Authorization", "Bearer " + f.token(kia.thanhVien().get("QL")))).andReturn().getResponse().getStatus())
                    .as("QL to chuc khac").isEqualTo(404);
        }
        System.out.println("CUNG_TO_CHUC: " + hai + " GET 2xx");
        assertThat(hai).as("GET cung to chuc 2xx").isGreaterThanOrEqualTo(30);
        assertThat(thayMarker).isTrue();
    }

    @org.junit.jupiter.params.ParameterizedTest
    @org.junit.jupiter.params.provider.ValueSource(strings = {"CHU", "QL"})
    void pccc_ghiDuNamThaoTacVaNhatKy(String vaiTro) throws Exception {
        var f = new HaiToChucFixture(jdbc, tokens, thanhVienRepo);
        var t = f.a;
        long nguoiGhi = t.thanhVien().get(vaiTro);
        long toa = t.toaNhaId();
        if (vaiTro.equals("CHU")) {
            jdbc.update("INSERT INTO PHAN_QUYEN_TOA(nguoi_dung_id, toa_nha_id) VALUES (?, ?)", nguoiGhi, toa);
        }
        String token = f.token(nguoiGhi);
        String pccc = "/api/toa-nha/" + toa + "/pccc";
        Map<String, Integer> ketQua = Map.of("POST ho-so", 201, "POST thiet-bi", 201, "PUT thiet-bi/{id}", 200,
                "POST kiem-tra", 201, "PUT lich-kiem-tra", 204);
        var bodies = EndpointDanhMuc.bodies();
        for (var e : ketQua.entrySet()) {
            String[] p = e.getKey().split(" ", 2);
            String mau = "/api/toa-nha/{toaNhaId}/pccc/" + p[1];
            var than = p[1].equals("kiem-tra")
                    ? new EndpointDanhMuc.Than("{\"ngayKiemTra\":\"2020-01-15\",\"hangMuc\":[{\"ten\":\"Loi thoat\",\"dat\":false}]}", false)
                    : bodies.get(p[0] + " " + mau);
            assertThat(mockMvc.perform(yeuCau(p[0], thayBien(mau, t), than, t, token)).andReturn().getResponse().getStatus())
                    .as(e.getKey()).isEqualTo(e.getValue());
        }
        mockMvc.perform(get(pccc).header("Authorization", "Bearer " + token))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isOk())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.kiemTra[0].dat").value(false))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.ngayKiemTraTiep").value("2041-01-01"))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.hoSo.length()").value(2))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.thietBi.length()").value(2));
        assertThat(jdbc.queryForList("SELECT hanh_dong FROM NHAT_KY_THAO_TAC WHERE nguoi_dung_id = ?", String.class, nguoiGhi))
                .containsExactlyInAnyOrder("THEM_HO_SO_PCCC", "LUU_THIET_BI_PCCC", "LUU_THIET_BI_PCCC", "GHI_KIEM_TRA_PCCC", "DOI_LICH_PCCC");
    }

    @Test
    void pccc_khongGhiNgoaiPhamViHoacSaiVaiTro() throws Exception {
        var f = new HaiToChucFixture(jdbc, tokens, thanhVienRepo);
        var t = f.a;
        long toaKhac = jdbc.queryForObject("""
                INSERT INTO TOA_NHA(to_chuc_id, ma_toa, ten, dia_chi, so_tang, ngay_chot_so, so_ngay_han_tt, tk_ngan_hang, nguong_that_thoat, ma_ngan_hang)
                SELECT to_chuc_id, 'PCCC-B', 'Toa B', dia_chi, so_tang, ngay_chot_so, so_ngay_han_tt, tk_ngan_hang, nguong_that_thoat, ma_ngan_hang
                FROM TOA_NHA WHERE id = ? RETURNING id
                """, Long.class, t.toaNhaId());
        String ql = f.token(t.thanhVien().get("QL"));
        String chuKhac = f.token(f.b.thanhVien().get("CHU"));
        String qtht = f.token(com.prj1.ccm.support.TaiKhoanThu.tao(jdbc, "QTHT", null));
        for (String vai : List.of("THO", "NT")) {
            jdbc.update("INSERT INTO PHAN_QUYEN_TOA(nguoi_dung_id, toa_nha_id) VALUES (?, ?)", t.thanhVien().get(vai), t.toaNhaId());
        }
        var bodies = EndpointDanhMuc.bodies();
        var truoc = checksum();
        for (String e : EndpointDanhMuc.ghi().stream().filter(s -> s.contains("/pccc/")).toList()) {
            String[] p = e.split(" ", 2);
            String url = thayBien(p[1], t);
            String urlToaKhac = p[1].replace("{toaNhaId}", String.valueOf(toaKhac))
                    .replace("{id}", String.valueOf(t.phu("pcccThietBiId")));
            var than = bodies.get(e);
            assertThat(mockMvc.perform(yeuCau(p[0], urlToaKhac, than, t, ql)).andReturn().getResponse().getStatus())
                    .as("QL sang toà khác: %s", e).isEqualTo(403);
            assertThat(mockMvc.perform(yeuCau(p[0], url, than, t, chuKhac)).andReturn().getResponse().getStatus())
                    .as("CHU tổ chức khác: %s", e).isEqualTo(404);
            for (String token : List.of(f.token(t.thanhVien().get("THO")), f.token(t.thanhVien().get("NT")), qtht)) {
                assertThat(mockMvc.perform(yeuCau(p[0], url, than, t, token)).andReturn().getResponse().getStatus())
                        .as("Sai vai trò: %s", e).isEqualTo(403);
            }
        }
        assertThat(checksum()).isEqualTo(truoc);
    }

    /** Spec §2 (S2): token chưa chọn tổ chức - mọi handler nghiệp vụ 403 CHUA_CHON_TO_CHUC; nhóm mức tài khoản không bị chặn nhầm. */
    @Test
    void tokenKhongThanhVien_moiHandlerNghiepVu403ChuaChonToChuc_nhomTaiKhoanKhongBiChan() throws Exception {
        HaiToChucFixture f = new HaiToChucFixture(jdbc, tokens, thanhVienRepo);
        long taiKhoan = com.prj1.ccm.support.TaiKhoanThu.taoTaiKhoan(jdbc, "Khong to chuc", "0955" + System.nanoTime() % 1_000_000, "x");
        String token = tokens.createTokenTaiKhoan(taiKhoan, 0);
        int soKiemTra = 0, ngoaiLe = 0;
        List<String> loi = new ArrayList<>();
        var bodies = EndpointDanhMuc.bodies();
        for (String e : EndpointDanhMuc.nghiepVu()) {
            String[] p = e.split(" ", 2);
            var res = mockMvc.perform(yeuCau(p[0], thayBien(p[1], f.a), bodies.get(e), f.a, token)).andReturn().getResponse();
            soKiemTra++;
            if (res.getStatus() != 403 || !res.getContentAsString().contains("CHUA_CHON_TO_CHUC")) loi.add(e + " = " + res.getStatus());
        }
        System.out.println("KHONG_TO_CHUC: " + soKiemTra + " handler duoc kiem, " + ngoaiLe + " bi tu choi truoc handler");
        assertThat(loi).as("handler nghiep vu khong chan token chua chon to chuc").isEmpty();
        assertThat(soKiemTra).isEqualTo(EndpointDanhMuc.nghiepVu().size());
        for (String e : EndpointDanhMuc.taiKhoan()) {
            String[] p = e.split(" ", 2);
            var rb = request(HttpMethod.valueOf(p[0]), p[1].replaceAll("\\{[^}]+}", "1")).header("Authorization", "Bearer " + token);
            if (!p[0].equals("GET")) rb = rb.contentType(MediaType.APPLICATION_JSON).content("{}");
            int st = mockMvc.perform(rb).andReturn().getResponse().getStatus();
            assertThat(st).as(e).isNotIn(401, 403);
        }
    }

    private String thayBien(String mau, ToChuc t) {
        Matcher m = BIEN.matcher(mau);
        StringBuilder sb = new StringBuilder();
        while (m.find()) {
            String truocBien = mau.substring(0, m.start());
            String doan = truocBien.substring(truocBien.lastIndexOf('/', truocBien.length() - 2) + 1).replace("/", "");
            m.appendReplacement(sb, Matcher.quoteReplacement(String.valueOf(giaTri(m.group(1), doan, mau, t))));
        }
        m.appendTail(sb);
        return sb.toString();
    }

    /** Id của tổ chức bị tấn công theo tên biến đường dẫn / thân; {@code doanTruoc} = đoạn đường dẫn đứng trước biến {id}. */
    private Object giaTri(String ten, String doanTruoc, String mauDuongDan, ToChuc t) {
        return switch (ten) {
            case "toaNhaId" -> t.toaNhaId();
            case "phongId" -> t.phongId();
            case "phong2Id" -> t.phong2Id();
            case "dichVuId" -> t.dichVuId();
            case "kyId" -> t.kyId();
            case "nguoiThueId" -> t.nguoiThueId();
            case "hopDongId" -> t.hopDongId();
            case "hoaDonId" -> t.hoaDonId();
            case "yeuCauId" -> t.yeuCauId();
            case "nguoiDungId", "thoId" -> t.thanhVien().get("THO");
            case "thongBaoThamChieu" -> t.maThongBao();
            case "thanhToanId", "baoGiaId", "bangGiaPhongId", "diemDoId" -> t.phu(ten);
            case "anhPhongId", "anhNguoiThueId" -> t.phu(ten);
            case "anhId" -> t.phu(mauDuongDan.contains("/phong/") ? "anhPhongId" : "anhNguoiThueId");
            case "id" -> switch (doanTruoc) {
                case "toa-nha" -> t.toaNhaId();
                case "yeu-cau-sua-chua", "cong-viec" -> t.yeuCauId();
                case "thong-bao" -> t.thongBaoId();
                case "tai-san" -> t.phu("taiSanId");
                case "lich-hen" -> t.phu("lichHenId");
                case "canh-bao-tieu-thu" -> t.phu("canhBaoId");
                case "nguoi-o-cung" -> t.phu("nguoiOCungId");
                case "thiet-bi" -> t.phu("pcccThietBiId");
                case "ho-so" -> t.phu("pcccHoSoId");
                case "chung-tu" -> t.phu("anhYeuCauId");
                case "thanh-vien" -> t.thanhVien().get("THO");
                case "ma-tham-gia" -> t.phu("maThamGiaId");
                case "to-chuc" -> t.id();
                default -> KHONG_CO;
            };
            default -> KHONG_CO;
        };
    }

    /** Băm từng bảng (trừ nhật ký, tài khoản/thành viên có bộ đếm phiên). */
    private Map<String, String> checksum() {
        Map<String, String> r = new java.util.TreeMap<>();
        for (String bang : jdbc.queryForList("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' "
                + "AND table_name NOT IN ('flyway_schema_history','nhat_ky_thao_tac','tai_khoan','nguoi_dung','lan_dang_nhap_sai','theo_doi_dang_nhap') ORDER BY 1", String.class)) {
            r.put(bang, jdbc.queryForObject("SELECT COALESCE(md5(string_agg(x::text, '|' ORDER BY x::text)), '') || ':' || count(*) FROM " + bang + " x", String.class));
        }
        return r;
    }
}
