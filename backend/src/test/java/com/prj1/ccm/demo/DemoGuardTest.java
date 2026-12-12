package com.prj1.ccm.demo;

import com.prj1.ccm.dongho.DongHoConfig;
import org.junit.jupiter.api.Test;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.env.MockEnvironment;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class DemoGuardTest {
    private MockEnvironment envDemo() {
        return new MockEnvironment().withProperty("lumor.demo.bat", "true");
    }

    @Test
    void coDemo_profileProduction_tuChoiKhoiDong() {
        MockEnvironment env = envDemo();
        env.setActiveProfiles("production");
        JdbcTemplate jdbc = mock(JdbcTemplate.class);

        assertThatThrownBy(() -> new DongHoConfig().dongHo(true, env))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new DemoGuard(env, jdbc).run(new DefaultApplicationArguments()))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void coDemo_dbCoToChucThat_tuChoi() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        when(jdbc.queryForObject(contains("TO_CHUC"), eq(Long.class))).thenReturn(1L);

        assertThatThrownBy(() -> new DemoGuard(envDemo(), jdbc).run(new DefaultApplicationArguments()))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void coDemo_chiHopCatVaDemo_choQua() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        when(jdbc.queryForObject(contains("TO_CHUC"), eq(Long.class))).thenReturn(0L);

        assertThatCode(() -> new DemoGuard(envDemo(), jdbc).run(new DefaultApplicationArguments()))
                .doesNotThrowAnyException();
    }

    @Test
    void tatCo_khongKiemGi() {
        MockEnvironment env = new MockEnvironment().withProperty("lumor.demo.bat", "false");
        env.setActiveProfiles("prod");
        JdbcTemplate jdbc = mock(JdbcTemplate.class);

        assertThatCode(() -> new DongHoConfig().dongHo(false, env)).doesNotThrowAnyException();
        assertThatCode(() -> new DemoGuard(env, jdbc).run(new DefaultApplicationArguments())).doesNotThrowAnyException();
        verifyNoInteractions(jdbc);
    }
}
