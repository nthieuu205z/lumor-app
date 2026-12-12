package com.prj1.ccm.demo;

import com.prj1.ccm.thongbao.NhacTienService;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/dieu-khien")
@ConditionalOnProperty(name = "lumor.demo.bat", havingValue = "true")
public class DieuKhienController {
    private final HopCatService hopCatService;
    private final String trangHtml;

    public DieuKhienController(HopCatService hopCatService) {
        this.hopCatService = hopCatService;
        try {
            this.trangHtml = new ClassPathResource("dieu-khien/index.html").getContentAsString(StandardCharsets.UTF_8);
        } catch (IOException ex) {
            throw new UncheckedIOException("Không đọc được giao diện điều khiển.", ex);
        }
    }

    public record YeuCauTua(LocalDate ngay) {
    }

    @GetMapping(value = {"", "/"}, produces = MediaType.TEXT_HTML_VALUE + ";charset=UTF-8")
    public String trang() {
        return trangHtml;
    }

    @GetMapping("/api/hop-cat")
    public List<HopCatService.HopCat> danhSach() {
        return hopCatService.danhSach();
    }

    @PostMapping("/api/hop-cat/{ma}/tua")
    public HopCatService.HopCat tuaToi(@PathVariable String ma, @RequestBody(required = false) YeuCauTua yeuCau) {
        return hopCatService.tuaToi(ma, yeuCau == null ? null : yeuCau.ngay());
    }

    @PostMapping("/api/hop-cat/{ma}/chay-dinh-ky")
    public NhacTienService.KetQuaXuLy chayDinhKy(@PathVariable String ma) {
        return hopCatService.chayDinhKy(ma);
    }

    @PostMapping("/api/hop-cat/{ma}/khoi-phuc")
    public HopCatService.HopCat khoiPhuc(@PathVariable String ma) {
        return hopCatService.khoiPhuc(ma);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> loiThamSo(IllegalArgumentException ex) {
        String thongBao = ex.getMessage() == null || ex.getMessage().isBlank() ? "Yêu cầu không hợp lệ." : ex.getMessage();
        return ResponseEntity.badRequest().body(Map.of("thongBao", thongBao));
    }
}
