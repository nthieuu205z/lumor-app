package com.prj1.ccm.payos;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentMatchers;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Clock;
import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class PayosGiaLapGuardTest {
    private static final String BAT = "lumor.demo.thanh-toan-gia-lap=true";
    private static final String DEMO = "lumor.demo.bat=true";
    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final ApplicationContextRunner runner = new ApplicationContextRunner()
            .withUserConfiguration(PayosGiaLapService.class, PayosMaHoaKhoa.class)
            .withBean(JdbcTemplate.class, () -> jdbc)
            .withBean(PayosRepository.class, () -> mock(PayosRepository.class))
            .withBean(PayosXuLyService.class, () -> mock(PayosXuLyService.class))
            .withBean(Clock.class, Clock::systemUTC);

    @Test void macDinhTatKeCaTrongDemo() {
        runner.withPropertyValues(DEMO).run(ctx -> assertThat(ctx).doesNotHaveBean(PayosGiaLapService.class));
        verify(jdbc, never()).queryForObject(anyString(), ArgumentMatchers.<Class<Object>>any());
    }

    @Test void tuChoiBatNgoaiDemo() {
        runner.withPropertyValues(BAT).run(ctx -> assertThat(ctx).getFailure().hasRootCauseMessage(
                "Thanh toán giả lập chỉ được bật cùng lumor.demo.bat."));
        verify(jdbc, never()).queryForObject(anyString(), ArgumentMatchers.<Class<Object>>any());
    }

    @Test void tuChoiCaHaiProfileSanXuat() {
        for (String profile : new String[]{"prod", "production"}) {
            runner.withInitializer(ctx -> ctx.getEnvironment().setActiveProfiles(profile))
                    .withPropertyValues(BAT, DEMO).run(ctx -> assertThat(ctx).getFailure().hasRootCauseMessage(
                            "Không được bật lumor.demo.bat trong profile prod/production."));
        }
        verify(jdbc, never()).queryForObject(anyString(), ArgumentMatchers.<Class<Object>>any());
    }

    @Test void tuChoiNeuCoKhoaChuHoacCauHinhDaLuu() {
        String loi = "Thanh toán giả lập không được bật cùng cấu hình payOS thật.";
        String khoaFixture = Base64.getEncoder().encodeToString(new byte[32]);
        runner.withPropertyValues(BAT, DEMO, "app.payos.master-key=" + khoaFixture)
                .run(ctx -> assertThat(ctx).getFailure().hasRootCauseMessage(loi));
        when(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM CAU_HINH_PAYOS)", Boolean.class)).thenReturn(true);
        runner.withPropertyValues(BAT, DEMO).run(ctx -> assertThat(ctx).getFailure().hasRootCauseMessage(loi));
    }
}
