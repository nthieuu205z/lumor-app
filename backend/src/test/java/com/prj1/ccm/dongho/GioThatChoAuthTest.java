package com.prj1.ccm.dongho;

import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class GioThatChoAuthTest {
    static final List<String> NHOM_A = List.of(
            "auth/JwtTokenService",
            "auth/MaDungMotLanService",
            "auth/TaiKhoanService",
            "auth/XacThucService",
            "auth/AuthInterceptor",
            "auth/DonDepDangKyBoDo",
            "config/RateLimitFilter",
            "nguoithue/AnhDinhKemService",
            "thamgia/MaThamGiaService",
            "thanhvien/ThanhVienService",
            "thanhvien/NhanLoiMoiSauXacThuc",
            "nentang/NenTangService",
            // Hạn QR và thời gian nhận tiền không đổi khi tua ngày nghiệp vụ của hộp cát.
            "payos/YeuCauThanhToanPayosService",
            "payos/PayosGiaLapService"
    );

    @Test
    void nhomA_boDoLechTrongConstructor_conLaiKhong() throws IOException {
        Path goc = Path.of("src/main/java/com/prj1/ccm");
        try (var tep = Files.walk(goc)) {
            for (Path p : tep.filter(f -> f.toString().endsWith(".java")).toList()) {
                String ten = goc.relativize(p).toString().replace('\\', '/').replace(".java", "");
                boolean boLech = Files.readString(p).contains("DongHoNghiepVu.gioThat(");
                assertThat(boLech).as(ten).isEqualTo(NHOM_A.contains(ten));
            }
        }
    }
}
