package com.prj1.ccm.portal;

import com.prj1.ccm.nguoidung.NguoiDung;
import com.prj1.ccm.nguoidung.VaiTro;
import com.prj1.ccm.payos.YeuCauThanhToanPayosService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CongThanhToanService {
    private final CongThanhToanRepository repository;
    private final YeuCauThanhToanPayosService payos;

    CongThanhToanService(CongThanhToanRepository repository, YeuCauThanhToanPayosService payos) {
        this.repository = repository;
        this.payos = payos;
    }

    @Transactional(readOnly = true)
    public ThongTinThanhToanCong thongTin(NguoiDung nguoiDung) {
        if (nguoiDung == null || nguoiDung.vaiTro() != VaiTro.NGUOI_THUE || nguoiDung.nguoiThueId() == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        var t = repository.findTheoNguoiThue(nguoiDung.nguoiThueId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Chưa có hợp đồng đang hiệu lực"));
        return new ThongTinThanhToanCong(t.toaNhaId(), t.tenToaNha(), payos.bat(nguoiDung.toChucId()));
    }
}
