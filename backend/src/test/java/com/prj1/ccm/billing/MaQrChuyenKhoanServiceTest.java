package com.prj1.ccm.billing;

import com.prj1.ccm.nguoidung.NguoiDung;
import com.prj1.ccm.nguoidung.TrangThaiNguoiDung;
import com.prj1.ccm.nguoidung.VaiTro;
import com.prj1.ccm.toanha.PhanQuyenToaService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.net.URI;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class MaQrChuyenKhoanServiceTest {
    private static final Instant NOW = Instant.parse("2026-12-12T08:00:00Z");

    private PhanQuyenToaService phanQuyenToaService;
    private MaQrChuyenKhoanRepository maQrChuyenKhoanRepository;
    private MaQrChuyenKhoanService service;

    private final NguoiDung quanLy = new NguoiDung(
            3L, "Quản lý", "0900000003", "hash", VaiTro.QUAN_LY, TrangThaiNguoiDung.HOAT_DONG, 0, null
    );

    @BeforeEach
    void setUp() {
        phanQuyenToaService = mock(PhanQuyenToaService.class);
        maQrChuyenKhoanRepository = mock(MaQrChuyenKhoanRepository.class);
        service = new MaQrChuyenKhoanService(
                phanQuyenToaService,
                maQrChuyenKhoanRepository,
                Clock.fixed(NOW, ZoneOffset.UTC),
                "test-qr-secret-key"
        );
    }

    @Test
    void taoLienKetVaTaoAnh_tuChoi409KhiThieuHoacSaiTaiKhoanNganHang() {
        when(maQrChuyenKhoanRepository.timHoaDon(2L, 8L, 100L))
                .thenReturn(Optional.of(new MaQrChuyenKhoanRepository.DuLieuMaQrChuyenKhoan(
                        null, null, new BigDecimal("1500000.00"), BigDecimal.ZERO, "HD-100"
                )));

        assertThatThrownBy(() -> service.taoLienKet(2L, 8L, 100L, quanLy))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.CONFLICT));

        // Cấp link lúc còn cấu hình hợp lệ, sau đó xoá/sai tài khoản trước khi tải ảnh
        when(maQrChuyenKhoanRepository.timHoaDon(2L, 8L, 100L))
                .thenReturn(Optional.of(new MaQrChuyenKhoanRepository.DuLieuMaQrChuyenKhoan(
                        "970422", "000000000101", new BigDecimal("1500000.00"), BigDecimal.ZERO, "HD-100"
                )));
        String url = service.taoLienKet(2L, 8L, 100L, quanLy).url();
        String query = URI.create(url).getQuery();
        long hetHan = 0;
        String chuKy = "";
        for (String p : query.split("&")) {
            String[] kv = p.split("=", 2);
            if ("hetHan".equals(kv[0])) hetHan = Long.parseLong(kv[1]);
            if ("chuKy".equals(kv[0])) chuKy = kv[1];
        }

        when(maQrChuyenKhoanRepository.timHoaDon(2L, 8L, 100L))
                .thenReturn(Optional.of(new MaQrChuyenKhoanRepository.DuLieuMaQrChuyenKhoan(
                        "970422", "   ", new BigDecimal("1500000.00"), BigDecimal.ZERO, "HD-100"
                )));
        long hetHanFinal = hetHan;
        String chuKyFinal = chuKy;
        assertThatThrownBy(() -> service.taoAnh(2L, 8L, 100L, hetHanFinal, chuKyFinal))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
    }
}
