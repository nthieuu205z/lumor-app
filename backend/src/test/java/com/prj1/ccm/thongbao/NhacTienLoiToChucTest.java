package com.prj1.ccm.thongbao;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.transaction.PlatformTransactionManager;

import java.time.Clock;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class NhacTienLoiToChucTest {
    @Test
    void loiMotToChuc_ghiWarnKemToChucIdVaStacktrace() {
        NhacTienRepository repo = mock(NhacTienRepository.class);
        when(repo.timCacToChucHoatDong()).thenReturn(List.of(7L));
        when(repo.timHoaDonDenMoc(any(), eq(7L))).thenThrow(new IllegalStateException("hong"));
        NhacTienService service = new NhacTienService(
                repo, mock(ThongBaoRepository.class), Clock.systemUTC(), mock(PlatformTransactionManager.class));

        Logger logger = (Logger) LoggerFactory.getLogger(NhacTienService.class);
        ListAppender<ILoggingEvent> appender = new ListAppender<>();
        appender.start();
        logger.addAppender(appender);
        try {
            assertThat(service.xuLy().soThatBai()).isEqualTo(1);
        } finally {
            logger.detachAppender(appender);
        }
        assertThat(appender.list).anyMatch(e -> e.getLevel() == Level.WARN
                && e.getFormattedMessage().contains("toChucId=7")
                && e.getThrowableProxy() != null);
    }
}
