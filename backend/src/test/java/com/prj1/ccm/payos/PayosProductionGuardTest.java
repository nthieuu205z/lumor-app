package com.prj1.ccm.payos;

import com.prj1.ccm.config.ProductionConfigurationGuard;
import org.junit.jupiter.api.Test;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.env.MockEnvironment;

import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Guard prod: khoá chủ payOS KHÔNG bắt buộc (demo không đặt), nhưng có thì phải đúng, và DB đã có cấu hình thì không được thiếu. */
class PayosProductionGuardTest {
    private static final String KHOA = "khoa-rieng-" + "x".repeat(40);

    private void chay(String khoaChu, long soCauHinhTrongDb) {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        when(jdbc.queryForObject(contains("rolsuper"), eq(Boolean.class))).thenReturn(false);
        when(jdbc.queryForObject(contains("TAI_KHOAN"), eq(Long.class))).thenReturn(0L);
        when(jdbc.queryForObject(contains("CAU_HINH_PAYOS"), eq(Long.class))).thenReturn(soCauHinhTrongDb);
        MockEnvironment env = new MockEnvironment().withProperty("app.auth.jwt-secret", KHOA).withProperty("app.anh.link-secret", KHOA)
                .withProperty("app.email.provider", "brevo").withProperty("app.email.api-key", "khoa-email")
                .withProperty("app.lien-ket.public-url", "https://ardo.example.vn");
        if (khoaChu != null) env.setProperty("app.payos.master-key", khoaChu);
        env.setActiveProfiles("prod");
        new ProductionConfigurationGuard(env, jdbc).run(new DefaultApplicationArguments());
    }

    @Test
    void khongDatKhoaChu_vaDbChuaCoCauHinh_vanKhoiDong_payOsTat() {
        assertThatCode(() -> chay(null, 0)).doesNotThrowAnyException();
        assertThatCode(() -> chay("", 0)).doesNotThrowAnyException();
    }

    @Test
    void dbDaCoCauHinh_maThieuKhoaChu_baoLoiRo() {
        assertThatThrownBy(() -> chay(null, 2)).hasMessageContaining("ARDO_PAYOS_MASTER_KEY").hasMessageContaining("cấu hình payOS");
    }

    @Test
    void khoaChuSaiDinhDang_tuChoiKhoiDong_dungDinhDang_chay() {
        assertThatThrownBy(() -> chay("khong-phai-base64!!", 0)).hasMessageContaining("32 byte");
        assertThatThrownBy(() -> chay(Base64.getEncoder().encodeToString(new byte[10]), 0)).hasMessageContaining("32 byte");
        assertThatCode(() -> chay(Base64.getEncoder().encodeToString(new byte[32]), 3)).doesNotThrowAnyException();
    }
}
