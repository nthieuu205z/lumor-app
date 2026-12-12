package com.prj1.ccm.dongho;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "lumor.demo.bat", havingValue = "true")
public class NapDongHoKhiKhoiDong implements ApplicationRunner {
    private final DongHoNghiepVu dongHo;
    private final DongHoToChucRepository repo;

    public NapDongHoKhiKhoiDong(DongHoNghiepVu dongHo, DongHoToChucRepository repo) {
        this.dongHo = dongHo;
        this.repo = repo;
    }

    @Override
    public void run(ApplicationArguments args) {
        repo.tatCa().forEach(dongHo::nap);
    }
}
