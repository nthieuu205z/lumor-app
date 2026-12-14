package com.prj1.ccm.payos;

import com.prj1.ccm.auth.AuthInterceptor;
import com.prj1.ccm.nguoidung.NguoiDung;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;

/** Phía nhân viên và tình trạng; phía khách nằm ở {@code CongNguoiThueController} (cùng tiền tố /api/cong). */
@RestController
public class YeuCauThanhToanPayosController {
    public record YeuCauTaoQr(BigDecimal soTien) {
    }

    private final YeuCauThanhToanPayosService service;

    YeuCauThanhToanPayosController(YeuCauThanhToanPayosService service) {
        this.service = service;
    }

    @PostMapping("/api/toa-nha/{toaNhaId}/ky-thanh-toan/{kyId}/hoa-don/{hoaDonId}/payos")
    public YeuCauPayosDto taoChoNhanVien(@PathVariable Long toaNhaId, @PathVariable Long kyId, @PathVariable Long hoaDonId,
                                         @RequestBody(required = false) YeuCauTaoQr yeuCau, HttpServletRequest request) {
        return service.taoChoNhanVien(toaNhaId, kyId, hoaDonId, yeuCau == null ? null : yeuCau.soTien(), nguoiDung(request));
    }

    public record YeuCauGop(java.util.List<Long> hoaDonIds) {
    }

    /** QR gộp nhiều hoá đơn còn nợ của một khách trong toà; số tiền do server tính. */
    @PostMapping("/api/toa-nha/{toaNhaId}/payos/gop")
    public YeuCauPayosDto taoGopChoNhanVien(@PathVariable Long toaNhaId, @RequestBody(required = false) YeuCauGop yeuCau, HttpServletRequest request) {
        return service.taoGopChoNhanVien(toaNhaId, yeuCau == null ? null : yeuCau.hoaDonIds(), nguoiDung(request));
    }

    /** QR trả hoá đơn quyết toán (không kỳ); số tiền do server tính. */
    @PostMapping("/api/hop-dong/{hopDongId}/hoa-don-quyet-toan/{hoaDonId}/payos")
    public YeuCauPayosDto taoQuyetToan(@PathVariable Long hopDongId, @PathVariable Long hoaDonId, HttpServletRequest request) {
        return service.taoQuyetToanChoNhanVien(hopDongId, hoaDonId, nguoiDung(request));
    }

    /** QR thu cọc = cọc thoả thuận trừ cọc đã thu. */
    @PostMapping("/api/hop-dong/{hopDongId}/coc/payos")
    public YeuCauPayosDto taoCoc(@PathVariable Long hopDongId, HttpServletRequest request) {
        return service.taoCocChoNhanVien(hopDongId, nguoiDung(request));
    }

    @GetMapping("/api/payos/yeu-cau/{id}")
    public TinhTrangYeuCauPayosDto tinhTrang(@PathVariable Long id, HttpServletRequest request) {
        return service.tinhTrang(id, nguoiDung(request));
    }

    private static NguoiDung nguoiDung(HttpServletRequest request) {
        return (NguoiDung) request.getAttribute(AuthInterceptor.CURRENT_USER_ATTRIBUTE);
    }
}
