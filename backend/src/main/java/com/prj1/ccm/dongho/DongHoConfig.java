package com.prj1.ccm.dongho;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;
import java.time.ZoneId;

@Configuration
public class DongHoConfig {

    @Bean
    public DongHoNghiepVu dongHo(@Value("${lumor.demo.bat:false}") boolean batDemo) {
        return new DongHoNghiepVu(Clock.system(ZoneId.of("Asia/Ho_Chi_Minh")), batDemo);
    }
}
