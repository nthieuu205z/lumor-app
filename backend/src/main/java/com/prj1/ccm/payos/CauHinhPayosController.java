package com.prj1.ccm.payos;

import com.prj1.ccm.auth.AuthInterceptor;
import com.prj1.ccm.nguoidung.NguoiDung;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Cấu hình payOS của tổ chức đang chọn; chỉ CHỦ. Không có id trong đường dẫn nên không thể trỏ sang tổ chức khác. */
@RestController
@RequestMapping("/api/payos/cau-hinh")
public class CauHinhPayosController {
    private final CauHinhPayosService service;

    CauHinhPayosController(CauHinhPayosService service) {
        this.service = service;
    }

    @GetMapping
    public CauHinhPayosDto lay(HttpServletRequest request) {
        return service.lay(nguoiDung(request));
    }

    @PutMapping
    public CauHinhPayosDto luu(@RequestBody(required = false) CauHinhPayosService.YeuCauLuuCauHinh yeuCau, HttpServletRequest request) {
        return service.luu(nguoiDung(request), yeuCau);
    }

    @PostMapping("/kiem-tra")
    public CauHinhPayosDto kiemTra(HttpServletRequest request) {
        return service.kiemTra(nguoiDung(request));
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void xoa(HttpServletRequest request) {
        service.xoa(nguoiDung(request));
    }

    private static NguoiDung nguoiDung(HttpServletRequest request) {
        return (NguoiDung) request.getAttribute(AuthInterceptor.CURRENT_USER_ATTRIBUTE);
    }
}
