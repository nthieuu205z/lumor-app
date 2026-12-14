package com.prj1.ccm.payos;

import com.prj1.ccm.auth.AuthInterceptor;
import com.prj1.ccm.nguoidung.NguoiDung;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

/** Tra cứu đơn thanh toán payOS cho Chủ và Quản lý (chỉ đọc). */
@RestController
@RequestMapping("/api/payos/don-thanh-toan")
public class DonThanhToanController {
    private final DonThanhToanService service;

    DonThanhToanController(DonThanhToanService service) {
        this.service = service;
    }

    @GetMapping
    public DonThanhToanService.DanhSachDonThanhToanDto danhSach(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String trangThai,
            @RequestParam(required = false) Long toaNhaId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate tuNgay,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate denNgay,
            @RequestParam(defaultValue = "0") int trang,
            @RequestParam(defaultValue = "20") int kichThuoc,
            HttpServletRequest request
    ) {
        return service.danhSach(nguoiDung(request), q, trangThai, toaNhaId, tuNgay, denNgay, trang, kichThuoc);
    }

    @GetMapping("/{orderCode}")
    public DonThanhToanService.ChiTietDonThanhToanDto chiTiet(
            @PathVariable long orderCode,
            HttpServletRequest request
    ) {
        return service.chiTiet(nguoiDung(request), orderCode);
    }

    private static NguoiDung nguoiDung(HttpServletRequest request) {
        return (NguoiDung) request.getAttribute(AuthInterceptor.CURRENT_USER_ATTRIBUTE);
    }
}
