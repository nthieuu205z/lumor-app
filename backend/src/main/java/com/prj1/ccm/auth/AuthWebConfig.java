package com.prj1.ccm.auth;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class AuthWebConfig implements WebMvcConfigurer {
    private final AuthInterceptor authInterceptor;

    public AuthWebConfig(AuthInterceptor authInterceptor) {
        this.authInterceptor = authInterceptor;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(authInterceptor)
                .addPathPatterns("/api/**")
                .excludePathPatterns(
                        "/api/health",
                        "/api/auth/login",
                        "/api/auth/dang-ky",
                        "/api/auth/xac-thuc-email",
                        "/api/auth/xac-thuc-email/xem",
                        "/api/auth/quen-mat-khau",
                        "/api/auth/dat-lai-mat-khau",
                        "/api/public/**",
                        "/api/payos/webhook/*",
                        "/api/toa-nha/*/ky-thanh-toan/*/hoa-don/*/ma-qr-chuyen-khoan/xem",
                        "/error"
                );
    }
}
