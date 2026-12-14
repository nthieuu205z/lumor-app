package com.prj1.ccm.report;

import com.prj1.ccm.auth.AuthInterceptor;
import com.prj1.ccm.nguoidung.NguoiDung;
import com.prj1.ccm.nguoidung.VaiTro;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** FR-RPT-04 exports the exact DTOs and filters used by the report screens. */
@RestController
@RequestMapping("/api/bao-cao")
public class BaoCaoExcelController {
    private static final MediaType XLSX = MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    private static final JsonMapper CAN_THU_JSON = JsonMapper.builder()
            .enable(DeserializationFeature.USE_BIG_DECIMAL_FOR_FLOATS, DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
            .build();
    private final TongQuanBaoCaoService tongQuan;
    private final CongNoBaoCaoService congNo;
    private final TieuThuBaoCaoService tieuThu;
    private final ChiPhiBaoTriBaoCaoService chiPhi;

    public BaoCaoExcelController(TongQuanBaoCaoService tongQuan, CongNoBaoCaoService congNo,
                                 TieuThuBaoCaoService tieuThu, ChiPhiBaoTriBaoCaoService chiPhi) {
        this.tongQuan = tongQuan;
        this.congNo = congNo;
        this.tieuThu = tieuThu;
        this.chiPhi = chiPhi;
    }

    /** FR-RPT-01/FR-RPT-02/FR-RPT-04 reuses the scoped financial overview calculation. */
    @GetMapping("/tong-quan/xuat-excel")
    public ResponseEntity<byte[]> tongQuan(@RequestParam(required = false) Long toaNhaId,
            @RequestParam(required = false) String tuNgay, @RequestParam(required = false) String denNgay,
            @RequestParam(required = false, defaultValue = "false") boolean tatCa,
            HttpServletRequest request) {
        ThongTinTongQuanBaoCao data = tongQuan.layTongQuan(toaNhaId, tuNgay, denNgay, tatCa, user(request));
        List<List<?>> rows = rows("Tổng quan", data.tinhLuc(), data.toaNhaId(), data.tuNgay(), data.denNgay());
        ThongTinKpiTongQuan kpi = data.kpi();
        rows.add(row("Doanh thu phát hành", "Đã thu", "Công nợ", "Tỷ lệ lấp đầy (%)", "Tổng phòng", "Đang thuê", "Phòng trống", "Sự cố đang mở"));
        rows.add(row(tien(kpi.doanhThuPhatHanh()), tien(kpi.daThu()), tien(kpi.congNo()), tien(kpi.tyLeLapDay()), kpi.tongSoPhong(), kpi.soPhongDangThue(), kpi.soPhongTrong(), kpi.soSuCoDangMo()));
        rows.add(row("Tháng", "Doanh thu phát hành", "Đã thu", "Công nợ"));
        for (ThongTinBaoCaoTheoThang month : data.theoThang()) rows.add(row(month.nhan(), tien(month.doanhThuPhatHanh()), tien(month.daThu()), tien(month.congNo())));
        return file("tong-quan", rows);
    }

    /** FR-RPT-02/FR-RPT-03/FR-RPT-04 retains the server's overdue sorting and exact amounts. */
    @GetMapping("/cong-no/xuat-excel")
    public ResponseEntity<byte[]> congNo(@RequestParam(required = false) Long toaNhaId, HttpServletRequest request) {
        ThongTinCongNoBaoCao data = congNo.layCongNo(toaNhaId, user(request));
        List<List<?>> rows = rows("Công nợ", data.tinhLuc(), data.toaNhaId(), null, null);
        rows.add(row("Mã hoá đơn", "Toà nhà", "Phòng", "Người thuê", "Ngày phát hành", "Hạn thanh toán", "Tổng tiền", "Đã thu", "Còn lại", "Ngày quá hạn", "Hợp đồng", "Kỳ"));
        for (ThongTinKhoanNoBaoCao debt : data.congNo()) rows.add(row(debt.maHoaDon(), debt.tenToaNha(), debt.soPhong(), debt.hoTenNguoiThue(), debt.ngayPhatHanh(), debt.hanThanhToan(), tien(debt.tongTien()), tien(debt.daThu()), tien(debt.conLai()), debt.soNgayQuaHan(), debt.hopDongId(), debt.kyId()));
        return file("cong-no", rows);
    }

    // Chỉ tuần tự hóa bảng đã hiển thị: không nhận ID để tra cứu, không lưu dữ liệu.
    @PostMapping(path = "/can-thu/xuat-excel", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<byte[]> canThu(HttpServletRequest request) throws IOException {
        NguoiDung actor = user(request);
        if (actor == null || actor.toChucId() == null || (actor.vaiTro() != VaiTro.CHU && actor.vaiTro() != VaiTro.QUAN_LY)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        int maxBytes = 4 * 1024 * 1024;
        byte[] body = request.getInputStream().readNBytes(maxBytes + 1);
        if (body.length > maxBytes) throw new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE, "Bảng công nợ vượt quá 4 MiB.");
        JsonNode table;
        try {
            table = CAN_THU_JSON.readTree(body);
        } catch (JacksonException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        if (!table.isArray() || table.size() > 5000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bảng công nợ không hợp lệ hoặc vượt quá 5.000 dòng.");
        }
        List<List<?>> rows = new ArrayList<>();
        rows.add(row("Họ tên", "Toà", "Phòng", "Số tháng", "Trễ lâu nhất (ngày)", "Còn nợ"));
        for (JsonNode line : table) {
            if (!line.isArray() || line.size() != 6) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
            rows.add(row(vanBan(line.get(0)), vanBan(line.get(1)), vanBan(line.get(2)),
                    soNguyen(line.get(3)), soNguyen(line.get(4)), soTienCanThu(line.get(5))));
        }
        return file("can-thu", rows);
    }

    private static String vanBan(JsonNode node) {
        if (!node.isString()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        String text = node.asString();
        if (text.codePointCount(0, text.length()) > 255) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        return text;
    }

    private static int soNguyen(JsonNode node) {
        if (!node.isIntegralNumber() || !node.canConvertToInt() || node.intValue() < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        return node.intValue();
    }

    private static BigDecimal soTienCanThu(JsonNode node) {
        if (!node.isNumber()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        BigDecimal amount = node.decimalValue();
        // Giới hạn phần nguyên và số lẻ để Excel giữ được đến đơn vị nhỏ nhất.
        if (amount.signum() < 0 || amount.scale() > 2 || amount.scale() < -13 || amount.precision() - amount.scale() > 13) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        return amount;
    }

    /** FR-RPT-02/FR-RPT-04/FR-RPT-05 leaves missing meter readings blank, never zero. */
    @GetMapping("/tieu-thu/xuat-excel")
    public ResponseEntity<byte[]> tieuThu(@RequestParam(required = false) Long toaNhaId,
            @RequestParam(required = false) Long phongId, @RequestParam(required = false) Long kyId, HttpServletRequest request) {
        ThongTinTieuThuBaoCao data = tieuThu.layTieuThu(toaNhaId, phongId, kyId, user(request));
        List<List<?>> rows = rows("Tiêu thụ điện nước", data.tinhLuc(), data.toaNhaId(), null, null);
        rows.add(row("Phòng đã lọc", data.phongId(), "Kỳ đã lọc", data.kyId()));
        rows.add(row("Kỳ", "Từ ngày", "Đến ngày", "Toà nhà", "Phòng", "Dịch vụ", "Đơn vị", "Chỉ số đầu", "Chỉ số cuối", "Cuối công tơ cũ", "Đầu công tơ mới", "Mức tiêu thụ", "Trạng thái"));
        for (ThongTinDongTieuThuBaoCao meter : data.cacDong()) rows.add(row(meter.nhanKy(), meter.tuNgay(), meter.denNgay(), meter.tenToaNha(), meter.soPhong(), meter.tenDichVu(), meter.donVi(), tien(meter.chiSoDau()), tien(meter.chiSoCuoi()), tien(meter.chiSoCuoiCongToCu()), tien(meter.chiSoDauCongToMoi()), tien(meter.mucTieuThu()), meter.coDuLieu() ? "Đã ghi" : "Chưa có dữ liệu"));
        return file("tieu-thu", rows);
    }

    /** FR-RPT-02/FR-RPT-04/FR-RPT-08 shares the maintenance filters and totals with the UI. */
    @GetMapping("/chi-phi-bao-tri/xuat-excel")
    public ResponseEntity<byte[]> chiPhi(@RequestParam(required = false) Long toaNhaId,
            @RequestParam(required = false) Long phongId, @RequestParam String tuNgay, @RequestParam String denNgay, HttpServletRequest request) {
        ThongTinChiPhiBaoTriBaoCao data = chiPhi.layChiPhi(toaNhaId, phongId, tuNgay, denNgay, user(request));
        List<List<?>> rows = rows("Chi phí bảo trì", data.tinhLuc(), data.toaNhaId(), data.tuNgay(), data.denNgay());
        rows.add(row("Phòng đã lọc", data.phongId(), "Chủ nhà chịu", tien(data.tongChiPhiChuNha()), "Người thuê chịu", tien(data.tongChiPhiNguoiThue())));
        rows.add(row("Mã yêu cầu", "Toà nhà", "Phòng", "Hạng mục", "Tháng", "Trạng thái", "Chi phí", "Bên chịu", "Trạng thái chi phí", "Tạo lúc"));
        for (ThongTinDongChiPhiBaoTriBaoCao repair : data.cacDong()) rows.add(row(repair.yeuCauId(), repair.tenToaNha(), repair.soPhong(), repair.hangMuc(), repair.nhanThang(), repair.tenTrangThai(), tien(repair.chiPhi()), repair.benChiuChiPhi(), repair.tenTrangThaiChiPhi(), repair.taoLuc()));
        return file("chi-phi-bao-tri", rows);
    }

    private NguoiDung user(HttpServletRequest request) { return (NguoiDung) request.getAttribute(AuthInterceptor.CURRENT_USER_ATTRIBUTE); }
    private static BigDecimal tien(String value) { return value == null ? null : new BigDecimal(value); }
    private static List<?> row(Object... values) { return Arrays.asList(values); }
    private static List<List<?>> rows(String title, String timestamp, Long building, String from, String to) {
        List<List<?>> rows = new ArrayList<>();
        rows.add(row(title));
        rows.add(row("Tính lúc", timestamp));
        rows.add(row("Toà nhà đã lọc", building == null ? "Tất cả toà được phân quyền" : building));
        if (from != null) rows.add(row("Từ ngày", from, "Đến ngày", to));
        return rows;
    }
    private static ResponseEntity<byte[]> file(String name, List<List<?>> rows) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(XLSX)
                .header("Content-Disposition", "attachment; filename=bao-cao-" + name + ".xlsx")
                .body(XlsxBaoCao.viet(rows));
    }
}
