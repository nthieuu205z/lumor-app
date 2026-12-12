package com.prj1.ccm.demo;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.apache.catalina.connector.Connector;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.tomcat.servlet.TomcatServletWebServerFactory;
import org.springframework.boot.web.server.WebServerFactoryCustomizer;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/** AC6: API & trang điều khiển chỉ trả lời trên cổng riêng; cổng công khai trả 404. */
@Configuration
@ConditionalOnProperty(name = "lumor.demo.bat", havingValue = "true")
public class CongDieuKhienConfig {

    @Bean
    public WebServerFactoryCustomizer<TomcatServletWebServerFactory> congDieuKhienTomcat(
            @Value("${lumor.demo.cong-dieu-khien:8081}") int congDieuKhien
    ) {
        if (congDieuKhien <= 0 || congDieuKhien > 65535) {
            throw new IllegalStateException("Cổng điều khiển (lumor.demo.cong-dieu-khien) không hợp lệ: " + congDieuKhien);
        }
        return factory -> {
            Connector connector = new Connector(TomcatServletWebServerFactory.DEFAULT_PROTOCOL);
            connector.setPort(congDieuKhien);
            factory.addAdditionalConnectors(connector);
        };
    }

    @Bean
    public FilterRegistrationBean<OncePerRequestFilter> locCongDieuKhien(
            @Value("${lumor.demo.cong-dieu-khien:8081}") int congDieuKhien
    ) {
        var bean = new FilterRegistrationBean<OncePerRequestFilter>(new OncePerRequestFilter() {
            @Override
            protected void doFilterInternal(
                    HttpServletRequest request,
                    HttpServletResponse response,
                    FilterChain chain
            ) throws ServletException, IOException {
                // Đường đã giải mã + bỏ ;param (như Spring MVC thấy), để /%64ieu-khien hay /dieu-khien;x không lọt cổng công khai.
                String path = request.getServletPath() + (request.getPathInfo() == null ? "" : request.getPathInfo());
                boolean laDieuKhien = path.equals("/dieu-khien") || path.startsWith("/dieu-khien/");
                boolean dungCong = request.getLocalPort() == congDieuKhien;
                if (laDieuKhien != dungCong) {
                    response.sendError(HttpServletResponse.SC_NOT_FOUND);
                    return;
                }
                // Header tuỳ biến bắt trình duyệt preflight CORS: trang lạ không bắn POST đơn giản vào API điều khiển được.
                if (laDieuKhien && "POST".equals(request.getMethod()) && !"1".equals(request.getHeader("X-Dieu-Khien"))) {
                    response.sendError(HttpServletResponse.SC_FORBIDDEN);
                    return;
                }
                chain.doFilter(request, response);
            }
        });
        bean.setOrder(Ordered.HIGHEST_PRECEDENCE);
        return bean;
    }
}
