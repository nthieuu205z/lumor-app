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
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/** Tạo QR payOS cho đúng số còn nợ của một hoặc nhiều hoá đơn (cùng hợp đồng) và trả tình trạng cho màn đang chờ. Số tiền luôn tính từ DB. */
@Service
public class YeuCauThanhToanPayosService {
    private static final Logger LOG = LoggerFactory.getLogger(YeuCauThanhToanPayosService.class);
    private static final Duration HAN_QR = Duration.ofMinutes(30);
    private static final int GIAY_GIUA_HAI_LAN_HOI = 20;
    /** Giới hạn một QR trả gộp (2 năm hoá đơn tháng). */
    private static final int TOI_DA_HOA_DON = 24;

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

    /**
     * Khách: chỉ hoá đơn của chính mình, cùng một hợp đồng; số tiền = tổng còn nợ do server tính (không nhận số tiền từ khách).
     * Một hoá đơn = QR một tháng; nhiều hoá đơn = một QR trả gộp.
     */
    public YeuCauPayosDto taoChoNguoiThue(List<Long> hoaDonIds, NguoiDung nguoiDung) {
        if (nguoiDung == null || nguoiDung.vaiTro() != VaiTro.NGUOI_THUE || nguoiDung.nguoiThueId() == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        var ids = chuanHoaIds(hoaDonIds);
        var hoaDon = repo.timHoaDonCuaNguoiThue(ids, nguoiDung.nguoiThueId());
        if (hoaDon.size() != ids.size() || hoaDon.stream().anyMatch(h -> "NHAP".equals(h.trangThai()))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        return tao(hoaDon, null, nguoiDung, "/hoa-don-cua-toi");
    }

    /** Chủ / QL có quyền toà; {@code soTien} tuỳ chọn, 0 < soTien <= còn nợ. */
    public YeuCauPayosDto taoChoNhanVien(Long toaNhaId, Long kyId, Long hoaDonId, BigDecimal soTien, NguoiDung nguoiDung) {
        phanQuyenToa.layToaNhaNeuNhanVienDuocXem(nguoiDung, toaNhaId);
        var hoaDon = repo.timHoaDonTrongToa(toaNhaId, kyId, hoaDonId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        return tao(List.of(hoaDon), soTien, nguoiDung, "/thu-tien");
    }

    /** Chủ / QL gộp nhiều hoá đơn còn nợ của một khách trong một toà mình phụ trách; số tiền do server tính. */
    public YeuCauPayosDto taoGopChoNhanVien(Long toaNhaId, List<Long> hoaDonIds, NguoiDung nguoiDung) {
        phanQuyenToa.layToaNhaNeuNhanVienDuocXem(nguoiDung, toaNhaId);
        var ids = chuanHoaIds(hoaDonIds);
        var hoaDon = repo.timHoaDonTrongToa(toaNhaId, ids);
        if (hoaDon.size() != ids.size()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return tao(hoaDon, null, nguoiDung, "/thu-tien");
    }

    private static List<Long> chuanHoaIds(List<Long> hoaDonIds) {
        var ids = hoaDonIds == null ? List.<Long>of() : hoaDonIds.stream().filter(Objects::nonNull).distinct().sorted().toList();
        if (ids.isEmpty() || ids.size() > TOI_DA_HOA_DON) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chọn từ 1 đến " + TOI_DA_HOA_DON + " hoá đơn.");
        }
        return ids;
    }

    /** {@code hds} đã sắp cũ nhất trước. Nhiều hoá đơn: phải cùng hợp đồng; số tiền = tổng còn nợ từng hoá đơn. */
    private YeuCauPayosDto tao(List<PayosRepository.HoaDon> hds, BigDecimal soTienYeuCau, NguoiDung nguoiDung, String duongQuayLai) {
        var dau = hds.get(0);
        for (var hd : hds) {
            if (!Objects.equals(hd.toChucId(), nguoiDung.toChucId())) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        if (hds.stream().map(PayosRepository.HoaDon::hopDongId).distinct().count() > 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ gộp được các hoá đơn của cùng một hợp đồng.");
        }
        var phanBo = new ArrayList<BigDecimal>();
        for (var hd : hds) {
            if ("NHAP".equals(hd.trangThai()) || "DA_HUY".equals(hd.trangThai())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Hoá đơn không còn nhận thanh toán.");
            }
            BigDecimal conNo = hd.tongTien().subtract(hd.daThu());
            if (conNo.signum() <= 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "Hoá đơn đã thanh toán đủ.");
            phanBo.add(conNo);
        }
        if (hds.size() == 1 && soTienYeuCau != null) { // số tiền tuỳ chọn chỉ có ở QR một hoá đơn
            if (soTienYeuCau.signum() <= 0 || soTienYeuCau.compareTo(phanBo.get(0)) > 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Số tiền phải lớn hơn 0 và không vượt quá số còn nợ.");
            }
            phanBo.set(0, soTienYeuCau);
        }
        if (phanBo.stream().anyMatch(v -> v.stripTrailingZeros().scale() > 0)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Số tiền có phần lẻ dưới 1 đồng, hãy ghi thu trực tiếp.");
        }
        phanBo.replaceAll(v -> v.setScale(2));
        BigDecimal soTien = phanBo.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        var ch = repo.timCauHinh(dau.toChucId()).filter(c -> maHoa.sanSang())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, CauHinhPayosService.CHUA_CAU_HINH));
        var dungLai = repo.timDungLai(hds.stream().map(PayosRepository.HoaDon::id).sorted().toList(), nguoiDung.id(), soTien);
        if (dungLai.isPresent()) return dto(dungLai.get(), hds.size());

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
            LOG.warn("payOS tao link to_chuc={} HTTP {}", dau.toChucId(), e.httpStatus());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Chưa tạo được mã QR payOS. Thử lại sau hoặc thanh toán trực tiếp.");
        }
        String soTk = link.accountNumber();
        var yc = repo.themYeuCau(orderCode, dau.toChucId(), dau.id(), soTien, link.paymentLinkId(), link.qrCode(), link.checkoutUrl(),
                link.accountName() != null ? link.accountName() : ch.tenTkNhan(),
                soTk != null && !soTk.isEmpty() ? soTk.substring(Math.max(0, soTk.length() - 4)) : ch.cuoi4TkNhan(),
                hetHan, nguoiDung.id());
        for (int i = 0; i < hds.size(); i++) repo.themLienKet(yc.id(), dau.toChucId(), hds.get(i).id(), phanBo.get(i));
        return dto(yc, hds.size());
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
        var hoaDonThongTin = repo.hoaDonTrongYeuCau(moi.id());
        var chiTietList = repo.chiTietPhanBo(moi.id());
        boolean coChiTietXacMinh = !chiTietList.isEmpty();
        var daGhiTheoHd = new java.util.HashMap<Long, BigDecimal>();
        var thanhToanTheoHd = new java.util.HashMap<Long, PayosRepository.ChiTietPhanBo>();
        for (var ct : chiTietList) {
            if ("DA_GHI".equals(ct.trangThai())) {
                daGhiTheoHd.merge(ct.hoaDonId(), ct.soTienDaGhi(), BigDecimal::add);
                thanhToanTheoHd.put(ct.hoaDonId(), ct);
            }
        }

        // Nhiều hoá đơn: còn nợ = tổng; trạng thái hoá đơn = của hoá đơn cũ nhất còn nợ (hết nợ thì của hoá đơn cuối).
        BigDecimal conNo = BigDecimal.ZERO;
        String trangThaiHd = null;
        var hoaDonKetQua = new ArrayList<TinhTrangYeuCauPayosDto.HoaDonKetQua>();
        for (var h : hoaDonThongTin) {
            BigDecimal no = h.tongTien().subtract(h.daThu()).max(BigDecimal.ZERO);
            if (trangThaiHd == null || conNo.signum() == 0) trangThaiHd = h.trangThai();
            conNo = conNo.add(no);
            BigDecimal daGhi = coChiTietXacMinh ? daGhiTheoHd.getOrDefault(h.id(), BigDecimal.ZERO) : null;
            var ct = thanhToanTheoHd.get(h.id());
            hoaDonKetQua.add(new TinhTrangYeuCauPayosDto.HoaDonKetQua(
                    h.id(),
                    h.maHoaDon(),
                    h.thang(),
                    h.nam(),
                    h.trangThai(),
                    h.soTienDuThu().setScale(2).toPlainString(),
                    daGhi == null ? null : daGhi.setScale(2).toPlainString(),
                    no.setScale(2).toPlainString(),
                    ct == null ? null : ct.thanhToanId(),
                    ct == null ? null : ct.maBienLai()
            ));
        }

        List<PayosRepository.BienLaiXacMinh> bienLaiNguon = coChiTietXacMinh
                ? repo.bienLaiTuChiTiet(moi.id())
                : (hoaDonThongTin.size() == 1 ? repo.bienLaiDonCuMotHoaDon(moi.id()) : List.of());
        var bienLai = bienLaiNguon.stream()
                .map(b -> new TinhTrangYeuCauPayosDto.BienLaiNgan(
                        b.thanhToanId(), b.maBienLai(), b.maHoaDon(), b.soTien().setScale(2).toPlainString()))
                .toList();

        return new TinhTrangYeuCauPayosDto(
                moi.trangThai(),
                moi.soTien().toPlainString(),
                repo.daNhan(moi.id()).toPlainString(),
                trangThaiHd,
                conNo.setScale(2).toPlainString(),
                moi.hetHanLuc(),
                moi.orderCode(),
                repo.lyDoCanXuLy(moi.id()),
                coChiTietXacMinh,
                hoaDonKetQua,
                bienLai
        );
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

    private static YeuCauPayosDto dto(PayosRepository.YeuCau y, int soHoaDon) {
        return new YeuCauPayosDto(y.id(), y.trangThai(), y.soTien().toPlainString(), y.qrCode(), y.checkoutUrl(), y.hetHanLuc(),
                y.tenTkNhan(), y.cuoi4TkNhan(), soHoaDon);
    }
}
