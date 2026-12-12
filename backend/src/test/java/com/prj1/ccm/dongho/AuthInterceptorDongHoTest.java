package com.prj1.ccm.dongho;

import com.prj1.ccm.auth.AuthInterceptor;
import com.prj1.ccm.auth.AuthErrorWriter;
import com.prj1.ccm.auth.JwtTokenService;
import com.prj1.ccm.auth.NguoiDungDangNhap;
import com.prj1.ccm.auth.NguoiDungRepository;
import com.prj1.ccm.auth.TaiKhoan;
import com.prj1.ccm.nguoidung.TrangThaiNguoiDung;
import com.prj1.ccm.nguoidung.VaiTro;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import tools.jackson.databind.ObjectMapper;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class AuthInterceptorDongHoTest {
    private static final ZoneId HCM = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final Instant BAY_GIO = Instant.parse("2026-12-12T03:00:00Z");
    private static final LocalDate HOM_NAY = LocalDate.of(2026, 12, 12);

    @AfterEach
    void don() {
        DongHoNghiepVu.xoaToChuc();
    }

    private AuthInterceptor interceptor(JwtTokenService jwt, NguoiDungRepository repo, Clock clock) {
        return new AuthInterceptor(jwt, repo, new AuthErrorWriter(new ObjectMapper()), clock);
    }

    @Test
    void tokenHopLe_datToChuc_vaAfterCompletionXoa() throws Exception {
        DongHoNghiepVu dongHo = new DongHoNghiepVu(Clock.fixed(BAY_GIO, HCM), true);
        dongHo.tuaToi(11L, HOM_NAY.plusDays(13));
        JwtTokenService jwt = new JwtTokenService(new ObjectMapper(), Clock.fixed(BAY_GIO, HCM),
                "01234567890123456789012345678901", 1800);
        NguoiDungDangNhap nd = new NguoiDungDangNhap(5L, "QL", "0999000020", "hash",
                VaiTro.QUAN_LY, TrangThaiNguoiDung.HOAT_DONG, 0, null, 0, null, null, 1L, 11L, 0, "ql@example.com", false);
        NguoiDungRepository repo = mock(NguoiDungRepository.class);
        when(repo.findThanhVienChoXacThuc(5L)).thenReturn(Optional.of(nd));
        AuthInterceptor ai = interceptor(jwt, repo, dongHo);

        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/api/hoa-don");
        req.addHeader("Authorization", "Bearer " + jwt.createToken(nd));
        MockHttpServletResponse res = new MockHttpServletResponse();

        assertThat(ai.preHandle(req, res, new Object())).isTrue();
        assertThat(LocalDate.now(dongHo)).isEqualTo(HOM_NAY.plusDays(13));

        ai.afterCompletion(req, res, new Object(), null);
        assertThat(LocalDate.now(dongHo)).isEqualTo(HOM_NAY);
    }

    @Test
    void tokenSaiKhongDeLaiToChuc() throws Exception {
        DongHoNghiepVu dongHo = new DongHoNghiepVu(Clock.fixed(BAY_GIO, HCM), true);
        dongHo.tuaToi(99L, HOM_NAY.plusDays(15));
        DongHoNghiepVu.datToChuc(99L);

        JwtTokenService jwt = new JwtTokenService(new ObjectMapper(), Clock.fixed(BAY_GIO, HCM),
                "01234567890123456789012345678901", 1800);
        AuthInterceptor ai = interceptor(jwt, mock(NguoiDungRepository.class), dongHo);

        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/api/hoa-don");
        req.addHeader("Authorization", "Bearer token-rac");
        MockHttpServletResponse res = new MockHttpServletResponse();

        assertThat(ai.preHandle(req, res, new Object())).isFalse();
        assertThat(res.getStatus()).isEqualTo(401);
        assertThat(LocalDate.now(dongHo)).isEqualTo(HOM_NAY);
    }

    @Test
    void tokenChuaChonToChuc_khongCoDoLech() throws Exception {
        DongHoNghiepVu dongHo = new DongHoNghiepVu(Clock.fixed(BAY_GIO, HCM), true);
        dongHo.tuaToi(99L, HOM_NAY.plusDays(15));
        DongHoNghiepVu.datToChuc(99L);

        JwtTokenService jwt = new JwtTokenService(new ObjectMapper(), Clock.fixed(BAY_GIO, HCM),
                "01234567890123456789012345678901", 1800);
        NguoiDungRepository repo = mock(NguoiDungRepository.class);
        when(repo.findTaiKhoanChoXacThuc(7L)).thenReturn(Optional.of(
                new TaiKhoan(7L, "U", "u@example.com", "0900000007", "HOAT_DONG", 0)
        ));
        AuthInterceptor ai = interceptor(jwt, repo, dongHo);

        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/api/auth/me");
        req.addHeader("Authorization", "Bearer " + jwt.createTokenTaiKhoan(7L, 0));
        MockHttpServletResponse res = new MockHttpServletResponse();

        assertThat(ai.preHandle(req, res, new Object())).isTrue();
        assertThat(LocalDate.now(dongHo)).isEqualTo(HOM_NAY);
    }
}
