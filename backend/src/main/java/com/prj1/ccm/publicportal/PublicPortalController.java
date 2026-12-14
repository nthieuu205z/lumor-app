package com.prj1.ccm.publicportal;

import com.prj1.ccm.demo.HopCatService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/public")
public class PublicPortalController {
    private final PublicPortalService publicPortalService;
    private final com.prj1.ccm.nguoithue.AnhDinhKemService anhService;

    private final Optional<HopCatService> hopCats;

    public PublicPortalController(PublicPortalService publicPortalService, com.prj1.ccm.nguoithue.AnhDinhKemService anhService,
                                  Optional<HopCatService> hopCats) {
        this.publicPortalService = publicPortalService;
        this.anhService = anhService;
        this.hopCats = hopCats;
    }

    @GetMapping("/hop-cat")
    public List<String> danhSachHopCat() {
        return hopCats.stream().flatMap(s -> s.danhSach().stream())
                .filter(h -> h.toChucId() != null).map(HopCatService.HopCat::ma).toList();
    }

    @GetMapping("/toa-nha")
    public List<PublicToaNhaDto> layDanhSachToaNha(@RequestParam(required = false) String hopCat) {
        if (hopCats.isPresent() && hopCat == null) return List.of();
        return publicPortalService.layDanhSachToaNha(toChucCongKhai(hopCat));
    }

    @GetMapping("/phong")
    public List<PublicPhongDto> layDanhSachPhong(
            @RequestParam(required = false) Long toaNhaId,
            @RequestParam(required = false) BigDecimal giaTu,
            @RequestParam(required = false) BigDecimal giaDen,
            @RequestParam(required = false) String loaiPhong,
            @RequestParam(required = false) String tuKhoa,
            @RequestParam(required = false, defaultValue = "true") Boolean chiPhongTrong,
            @RequestParam(required = false) String hopCat
    ) {
        if (hopCats.isPresent() && hopCat == null) return List.of();
        return publicPortalService.layDanhSachPhong(toaNhaId, giaTu, giaDen, loaiPhong, tuKhoa, chiPhongTrong, toChucCongKhai(hopCat));
    }

    @GetMapping("/phong/{id}")
    public ResponseEntity<PublicPhongDto> layChiTietPhong(@PathVariable Long id, @RequestParam(required = false) String hopCat) {
        if (hopCats.isPresent() && hopCat == null) return ResponseEntity.notFound().build();
        return publicPortalService.layChiTietPhong(id, toChucCongKhai(hopCat))
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    /** Chỉ ảnh phòng của toà đang đăng; ảnh khác (người thuê, công tơ…) luôn 404. */
    @GetMapping("/anh/{id}")
    public ResponseEntity<byte[]> anhPhong(@PathVariable Long id) {
        var a = anhService.docAnhPhongCongKhai(id);
        return ResponseEntity.ok().contentType(org.springframework.http.MediaType.parseMediaType(a.loai()))
                .header("Cache-Control", "public, max-age=86400").body(a.duLieu());
    }

    @PostMapping("/dat-lich-hen")
    public ResponseEntity<Map<String, Object>> datLichHen(@RequestBody YeuCauDatLichHen yeuCau,
                                                          @RequestParam(required = false) String hopCat) {
        try {
            if (hopCats.isPresent() && hopCat == null) throw new IllegalArgumentException("Chọn hộp cát trước khi đặt lịch xem phòng.");
            Long lichHenId = publicPortalService.datLichHen(yeuCau, toChucCongKhai(hopCat));
            return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                    "thanhCong", true,
                    "lichHenId", lichHenId,
                    "thongBao", "Đặt lịch hẹn xem phòng thành công! Ban quản lý toà nhà sẽ liên hệ với bạn trong thời gian sớm nhất."
            ));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of(
                    "thanhCong", false,
                    "thongBao", ex.getMessage()
            ));
        }
    }

    private Long toChucCongKhai(String hopCat) {
        if (hopCat == null) return null;
        return hopCats.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND)).timToChucIdHoac404(hopCat);
    }
}

