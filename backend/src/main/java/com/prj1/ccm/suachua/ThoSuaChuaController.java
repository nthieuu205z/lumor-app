package com.prj1.ccm.suachua;

import com.prj1.ccm.auth.AuthInterceptor;
import com.prj1.ccm.nguoidung.NguoiDung;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/tho")
public class ThoSuaChuaController {
    private final YeuCauSuaChuaService yeuCauSuaChuaService;

    public ThoSuaChuaController(YeuCauSuaChuaService yeuCauSuaChuaService) {
        this.yeuCauSuaChuaService = yeuCauSuaChuaService;
    }

    @GetMapping("/loi-moi-sua-chua")
    public List<YeuCauSuaChuaService.LoiMoiTho> loiMoi(HttpServletRequest request) {
        return yeuCauSuaChuaService.loiMoiCuaToi((NguoiDung) request.getAttribute(AuthInterceptor.CURRENT_USER_ATTRIBUTE));
    }

    @PostMapping("/cong-viec/{id}/phan-hoi-loi-moi")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void phanHoi(@PathVariable Long id, @RequestBody PhanHoiLoiMoi body, HttpServletRequest request) {
        yeuCauSuaChuaService.phanHoiLoiMoi(id, body.ma(), body.nhan(),
                (NguoiDung) request.getAttribute(AuthInterceptor.CURRENT_USER_ATTRIBUTE));
    }

    record PhanHoiLoiMoi(UUID ma, Boolean nhan) {}

    /** FR-MNT-04 exposes one combined call for the assigned worker's work list. */
    @GetMapping("/viec-cua-toi")
    public List<ThongTinYeuCauSuaChua> viecCuaToi(HttpServletRequest request) {
        return yeuCauSuaChuaService.viecCuaToi(
                (NguoiDung) request.getAttribute(AuthInterceptor.CURRENT_USER_ATTRIBUTE)
        );
    }
}
