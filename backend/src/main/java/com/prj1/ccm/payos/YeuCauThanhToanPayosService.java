package com.prj1.ccm.payos;

import com.prj1.ccm.nguoidung.NguoiDung;
import com.prj1.ccm.nguoidung.VaiTro;
import com.prj1.ccm.toanha.PhanQuyenToaService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.Objects;

/** Tạo QR payOS cho đúng số còn nợ của một hoá đơn và trả tình trạng cho màn đang chờ. Số tiền luôn tính từ DB. */
@Service
public class YeuCauThanhToanPayosService {
    private static final Logger LOG = LoggerFactory.getLogger(YeuCauThanhToanPayosService.class);
    private static final Duration HAN_QR = Duration.ofMinutes(30);
    private static final int GIAY_GIUA_HAI_LAN_HOI = 20;

    private final PayosRepository repo;
    private final CauHinhPayosService cauHinh;
    private final PayosMaHoaKhoa maHoa;
    private final PayosClient client;
    private final PhanQuyenToaService phanQuyenToa;
    private final PayosDoiSoatService doiSoat;
    private final String publicUrl;

    YeuCauThanhToanPayosService(PayosRepository repo, CauHinhPayosService cauHinh, PayosMaHoaKhoa maHoa, PayosClient client,
                                PhanQuyenToaService phanQuyenToa, PayosDoiSoatService doiSoat,
                                @Value("${app.lien-ket.public-url}") String publicUrl) {
        this.repo = repo;
        this.cauHinh = cauHinh;
        this.maHoa = maHoa;
        this.client = client;
        this.phanQuyenToa = phanQuyenToa;
        this.doiSoat = doiSoat;
        this.publicUrl = publicUrl.endsWith("/") ? publicUrl.substring(0, publicUrl.length() - 1) : publicUrl;
    }

    /** payOS bật cho tổ chức = máy chủ có khoá chủ và tổ chức đã lưu khoá. */
    public boolean bat(Long toChucId) {
        return toChucId != null && maHoa.sanSang() && repo.timCauHinh(toChucId).isPresent();
    }

    /** Khách: chỉ hoá đơn của chính mình; số tiền = toàn bộ còn nợ (không nhận số tiền từ khách). */
    public YeuCauPayosDto taoChoNguoiThue(Long hoaDonId, NguoiDung nguoiDung) {
        if (nguoiDung == null || nguoiDung.vaiTro() != VaiTro.NGUOI_THUE || nguoiDung.nguoiThueId() == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        var hoaDon = repo.timHoaDonCuaNguoiThue(hoaDonId, nguoiDung.nguoiThueId())
                .filter(h -> !"NHAP".equals(h.trangThai()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        return tao(hoaDon, null, nguoiDung, "/hoa-don-cua-toi");
    }

    /** Chủ / QL có quyền toà; {@code soTien} tuỳ chọn, 0 < soTien <= còn nợ. */
    public YeuCauPayosDto taoChoNhanVien(Long toaNhaId, Long kyId, Long hoaDonId, BigDecimal soTien, NguoiDung nguoiDung) {
        phanQuyenToa.layToaNhaNeuNhanVienDuocXem(nguoiDung, toaNhaId);
        var hoaDon = repo.timHoaDonTrongToa(toaNhaId, kyId, hoaDonId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        return tao(hoaDon, soTien, nguoiDung, "/thu-tien");
    }

    private YeuCauPayosDto tao(PayosRepository.HoaDon hd, BigDecimal soTienYeuCau, NguoiDung nguoiDung, String duongQuayLai) {
        if (!Objects.equals(hd.toChucId(), nguoiDung.toChucId())) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        if ("NHAP".equals(hd.trangThai()) || "DA_HUY".equals(hd.trangThai())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Hoá đơn không còn nhận thanh toán.");
        }
        BigDecimal conNo = hd.tongTien().subtract(hd.daThu());
        if (conNo.signum() <= 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "Hoá đơn đã thanh toán đủ.");
        BigDecimal soTien = soTienYeuCau == null ? conNo : soTienYeuCau;
        if (soTien.signum() <= 0 || soTien.compareTo(conNo) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Số tiền phải lớn hơn 0 và không vượt quá số còn nợ.");
        }
        if (soTien.stripTrailingZeros().scale() > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Số tiền có phần lẻ dưới 1 đồng, hãy dùng VietQR.");
        }
        soTien = soTien.setScale(2);
        var ch = repo.timCauHinh(hd.toChucId()).filter(c -> maHoa.sanSang())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, CauHinhPayosService.CHUA_CAU_HINH));
        var dungLai = repo.timDungLai(hd.id(), nguoiDung.id(), soTien);
        if (dungLai.isPresent()) return dto(dungLai.get());

        long orderCode = repo.layOrderCodeMoi();
        String moTa = "TT" + orderCode;
        if (moTa.length() > 9) throw new IllegalStateException("Mô tả payOS tối đa 9 ký tự");
        // Giờ thật (không theo đồng hồ nghiệp vụ): hạn QR do payOS đếm bằng giờ thật.
        Instant hetHan = Instant.now().plus(HAN_QR);
        String quayLai = publicUrl + duongQuayLai;
        PayosClient.LinkMoi link;
        try {
            link = client.taoLink(cauHinh.khoa(ch), orderCode, soTien.longValueExact(), moTa, quayLai, quayLai, hetHan.getEpochSecond());
        } catch (PayosClient.PayosLoi e) {
            LOG.warn("payOS tao link to_chuc={} HTTP {}", hd.toChucId(), e.httpStatus());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Chưa tạo được mã QR payOS. Thử lại sau hoặc dùng VietQR.");
        }
        String soTk = link.accountNumber();
        return dto(repo.themYeuCau(orderCode, hd.toChucId(), hd.id(), soTien, link.paymentLinkId(), link.qrCode(), link.checkoutUrl(),
                link.accountName() != null ? link.accountName() : ch.tenTkNhan(),
                soTk != null && !soTk.isEmpty() ? soTk.substring(Math.max(0, soTk.length() - 4)) : ch.cuoi4TkNhan(),
                hetHan, nguoiDung.id()));
    }

    /** Người tạo, hoặc Chủ / QL có quyền toà của hoá đơn đó; người khác -> 404. Nếu còn CHO và đã lâu chưa hỏi payOS thì hỏi (đối soát lười). */
    public TinhTrangYeuCauPayosDto tinhTrang(Long id, NguoiDung nguoiDung) {
        var yc = repo.timYeuCau(id).filter(y -> Objects.equals(y.toChucId(), nguoiDung.toChucId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (yc.nguoiTaoId() != nguoiDung.id()) {
            if (nguoiDung.vaiTro() != VaiTro.CHU && nguoiDung.vaiTro() != VaiTro.QUAN_LY) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
            var hd = repo.timHoaDon(yc.hoaDonId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
            if (nguoiDung.vaiTro() == VaiTro.QUAN_LY) phanQuyenToa.layToaNhaNeuNhanVienDuocXem(nguoiDung, hd.toaNhaId());
        }
        if ("CHO".equals(yc.trangThai()) && repo.giaoQuyenDoiSoat(yc.id(), GIAY_GIUA_HAI_LAN_HOI)) doiSoat.doiSoatMot(yc.id());
        var moi = repo.timYeuCau(id).orElseThrow();
        var hd = repo.timHoaDon(moi.hoaDonId()).orElseThrow();
        return new TinhTrangYeuCauPayosDto(moi.trangThai(), moi.soTien().toPlainString(), repo.daNhan(moi.id()).toPlainString(),
                hd.trangThai(), hd.tongTien().subtract(hd.daThu()).max(BigDecimal.ZERO).setScale(2).toPlainString(), moi.hetHanLuc());
    }

    /**
     * Gọi trong transaction thay thế hoá đơn: chuyển yêu cầu CHO sang HUY ngay, báo payOS huỷ sau khi commit
     * (lỗi chỉ log: tiền về muộn vẫn được bắt ở bước ghi thu).
     */
    public void huyChoCuaHoaDon(Long hoaDonId) {
        var cacYeuCau = repo.huyChoCuaHoaDon(hoaDonId);
        if (cacYeuCau.isEmpty()) return;
        Runnable huyBenPayos = () -> cacYeuCau.forEach(a -> {
            try {
                repo.timCauHinh(a[0]).filter(c -> maHoa.sanSang()).ifPresent(c -> client.huy(cauHinh.khoa(c), a[1]));
            } catch (RuntimeException e) {
                LOG.warn("payOS huy order={} that bai: {}", a[1], e.getClass().getSimpleName());
            }
        });
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    huyBenPayos.run();
                }
            });
        } else {
            huyBenPayos.run();
        }
    }

    private static YeuCauPayosDto dto(PayosRepository.YeuCau y) {
        return new YeuCauPayosDto(y.id(), y.trangThai(), y.soTien().toPlainString(), y.qrCode(), y.checkoutUrl(), y.hetHanLuc(),
                y.tenTkNhan(), y.cuoi4TkNhan());
    }
}
