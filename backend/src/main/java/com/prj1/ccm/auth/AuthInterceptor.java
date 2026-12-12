package com.prj1.ccm.auth;

import com.prj1.ccm.dongho.DongHoNghiepVu;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.MDC;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.io.IOException;
import java.time.Clock;
import java.util.Objects;
import java.util.Optional;

@Component
public class AuthInterceptor implements HandlerInterceptor {
    public static final String CURRENT_USER_ATTRIBUTE = AuthInterceptor.class.getName() + ".CURRENT_USER";
    public static final String CURRENT_ACCOUNT_ATTRIBUTE = AuthInterceptor.class.getName() + ".CURRENT_ACCOUNT";

    private final JwtTokenService jwtTokenService;
    private final NguoiDungRepository nguoiDungRepository;
    private final AuthErrorWriter authErrorWriter;
    private final Clock clock;

    public AuthInterceptor(
            JwtTokenService jwtTokenService,
            NguoiDungRepository nguoiDungRepository,
            AuthErrorWriter authErrorWriter,
            Clock clock
    ) {
        this.jwtTokenService = jwtTokenService;
        this.nguoiDungRepository = nguoiDungRepository;
        this.authErrorWriter = authErrorWriter;
        this.clock = DongHoNghiepVu.gioThat(clock);
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws IOException {
        DongHoNghiepVu.xoaToChuc();
        String authorization = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (authorization == null || !authorization.startsWith("Bearer ")) {
            if (laLienKetAnhDaKy(request)) {
                // Legacy image links are bearer capabilities. Common-notification images
                // perform a second, recipient/sender permission check in the service.
                return true;
            }
            authErrorWriter.write(response, HttpStatus.UNAUTHORIZED.value(), "Phiên đăng nhập không hợp lệ hoặc đã hết hạn");
            return false;
        }

        String token = authorization.substring("Bearer ".length()).trim();
        Optional<JwtTokenService.TokenClaims> tokenClaims = jwtTokenService.parse(token);
        if (tokenClaims.isEmpty()) {
            authErrorWriter.write(response, HttpStatus.UNAUTHORIZED.value(), "Phiên đăng nhập không hợp lệ hoặc đã hết hạn");
            return false;
        }

        JwtTokenService.TokenClaims claims = tokenClaims.get();
        if (claims.nguoiDungId() == null) {
            return choTokenChuaChonToChuc(request, response, claims);
        }
        Optional<NguoiDungDangNhap> thanhVien = nguoiDungRepository.findThanhVienChoXacThuc(claims.nguoiDungId());
        if (thanhVien.isEmpty() || !khop(thanhVien.get(), claims)) {
            authErrorWriter.write(response, HttpStatus.UNAUTHORIZED.value(), "Phiên đăng nhập không hợp lệ hoặc đã hết hạn");
            return false;
        }
        if (thanhVien.get().toChucBiKhoa()) {
            authErrorWriter.writeMa(response, HttpStatus.FORBIDDEN.value(), "TO_CHUC_BI_KHOA", "Tổ chức đang tạm khoá");
            return false;
        }

        NguoiDungDangNhap nguoiDung = thanhVien.get();
        request.setAttribute(CURRENT_ACCOUNT_ATTRIBUTE, nguoiDung.taiKhoan());
        request.setAttribute(CURRENT_USER_ATTRIBUTE, nguoiDung.toNguoiDung());
        MDC.put("taiKhoan", String.valueOf(nguoiDung.taiKhoanId()));
        MDC.put("toChuc", String.valueOf(nguoiDung.toChucId()));
        MDC.put("nguoiDung", String.valueOf(nguoiDung.id()));
        if (nguoiDung.toChucId() != null) {
            DongHoNghiepVu.datToChuc(nguoiDung.toChucId());
        }
        return true;
    }

    /** Token chưa chọn tổ chức: chỉ nhóm mức tài khoản (spec §2) đi qua; mọi endpoint nghiệp vụ -> 403 CHUA_CHON_TO_CHUC. */
    private boolean choTokenChuaChonToChuc(HttpServletRequest request, HttpServletResponse response,
                                           JwtTokenService.TokenClaims claims) throws IOException {
        Optional<TaiKhoan> taiKhoan = nguoiDungRepository.findTaiKhoanChoXacThuc(claims.taiKhoanId())
                .filter(tk -> "HOAT_DONG".equals(tk.trangThai()) && tk.phienBanToken() == claims.phienBanTaiKhoan());
        if (taiKhoan.isEmpty()) {
            authErrorWriter.write(response, HttpStatus.UNAUTHORIZED.value(), "Phiên đăng nhập không hợp lệ hoặc đã hết hạn");
            return false;
        }
        if (!laNhomMucTaiKhoan(request)) {
            authErrorWriter.writeMa(response, HttpStatus.FORBIDDEN.value(), "CHUA_CHON_TO_CHUC", "Chưa chọn tổ chức");
            return false;
        }
        request.setAttribute(CURRENT_ACCOUNT_ATTRIBUTE, taiKhoan.get());
        MDC.put("taiKhoan", String.valueOf(taiKhoan.get().id()));
        return true;
    }

    static boolean laNhomMucTaiKhoan(HttpServletRequest request) {
        String path = request.getRequestURI().substring(request.getContextPath().length());
        String method = request.getMethod();
        return path.equals("/api/auth/me") && method.equals("GET")
                || path.equals("/api/auth/chuyen-to-chuc") && method.equals("POST")
                || path.equals("/api/to-chuc") && method.equals("POST")
                || path.startsWith("/api/tai-khoan/") || path.startsWith("/api/tham-gia");
    }

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler, Exception ex) {
        DongHoNghiepVu.xoaToChuc();
        MDC.remove("taiKhoan");
        MDC.remove("toChuc");
        MDC.remove("nguoiDung");
    }

    /** Tài khoản và thành viên đều hoạt động, đúng phiên bản, đúng chủ, và claim to_chuc_id/vai khớp DB. */
    private boolean khop(NguoiDungDangNhap nd, JwtTokenService.TokenClaims claims) {
        return nd.hoatDong()
                && !nd.dangBiKhoa(clock.instant())
                && Objects.equals(nd.taiKhoanId(), claims.taiKhoanId())
                && nd.phienBanTaiKhoan() == claims.phienBanTaiKhoan()
                && nd.phienBanToken() == claims.phienBanToken()
                && Objects.equals(nd.toChucId(), claims.toChucId())
                && nd.vaiTro().name().equals(claims.vaiTro());
    }

    private boolean laLienKetAnhDaKy(HttpServletRequest request) {
        String path = request.getRequestURI();
        String contextPath = request.getContextPath();
        return path.startsWith(contextPath + "/api/anh/") && path.endsWith("/xem");
    }
}
