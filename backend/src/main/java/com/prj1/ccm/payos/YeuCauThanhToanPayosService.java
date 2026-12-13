package com.prj1.ccm.payos;

import com.prj1.ccm.dongho.DongHoNghiepVu;
import com.prj1.ccm.hopdong.HopDongService;
import com.prj1.ccm.nguoidung.NguoiDung;
import com.prj1.ccm.nguoidung.VaiTro;
import com.prj1.ccm.toanha.PhanQuyenToaService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Clock;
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
    private final HopDongService hopDongService;
    private final ObjectProvider<PayosGiaLapService> giaLap;
    private final Clock gioThat;
    private final String publicUrl;

    YeuCauThanhToanPayosService(PayosRepository repo, CauHinhPayosService cauHinh, PayosMaHoaKhoa maHoa, PayosClient client,
                                PhanQuyenToaService phanQuyenToa, PayosDoiSoatService doiSoat, HopDongService hopDongService,
                                ObjectProvider<PayosGiaLapService> giaLap, Clock clock,
                                @Value("${app.lien-ket.public-url}") String publicUrl) {
        this.repo = repo;
        this.cauHinh = cauHinh;
        this.maHoa = maHoa;
        this.client = client;
        this.phanQuyenToa = phanQuyenToa;
        this.doiSoat = doiSoat;
        this.hopDongService = hopDongService;
        this.giaLap = giaLap;
        this.gioThat = DongHoNghiepVu.gioThat(clock);
        this.publicUrl = publicUrl.endsWith("/") ? publicUrl.substring(0, publicUrl.length() - 1) : publicUrl;
    }

    /** payOS bật cho tổ chức = máy chủ có khoá chủ và tổ chức đã lưu khoá. */
    public boolean bat(Long toChucId) {
        if (toChucId == null) return false;
        var moPhong = giaLap.getIfAvailable();
        return moPhong != null ? moPhong.bat(toChucId) : maHoa.sanSang() && repo.timCauHinh(toChucId).isPresent();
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
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Số tiền có phần lẻ dưới 1 đồng, vui lòng yêu cầu chủ nhà điều chỉnh hoá đơn.");
        }
        phanBo.replaceAll(v -> v.setScale(2));
        BigDecimal soTien = phanBo.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        return phatHanh(dau.toChucId(), dau.id(), null, soTien, () -> repo.timDungLai(hds.stream().map(PayosRepository.HoaDon::id).sorted().toList(), nguoiDung.id(), soTien),
                hds, phanBo, nguoiDung, duongQuayLai);
    }

    private static void kiemTraNhanVien(NguoiDung nguoiDung) {
        if (nguoiDung == null || (nguoiDung.vaiTro() != VaiTro.CHU && nguoiDung.vaiTro() != VaiTro.QUAN_LY)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
    }

    /** Chủ / QL: QR trả hoá đơn quyết toán (không kỳ) của một hợp đồng; số tiền = còn nợ do server tính. */
    public YeuCauPayosDto taoQuyetToanChoNhanVien(Long hopDongId, Long hoaDonId, NguoiDung nguoiDung) {
        kiemTraNhanVien(nguoiDung);
        var hoaDon = repo.timHoaDonQuyetToan(hopDongId, hoaDonId).filter(h -> Objects.equals(h.toChucId(), nguoiDung.toChucId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        phanQuyenToa.layToaNhaNeuNhanVienDuocXem(nguoiDung, hoaDon.toaNhaId());
        return tao(List.of(hoaDon), null, nguoiDung, "/thu-tien");
    }

    /** Chủ / QL: QR thu cọc; số tiền = cọc thoả thuận trừ cọc đã thu, chỉ khi hợp đồng đang chờ cọc. */
    @Transactional
    public YeuCauPayosDto taoCocChoNhanVien(Long hopDongId, NguoiDung nguoiDung) {
        kiemTraNhanVien(nguoiDung);
        var hd = repo.timHopDongCoc(hopDongId).filter(h -> Objects.equals(h.toChucId(), nguoiDung.toChucId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        phanQuyenToa.layToaNhaNeuNhanVienDuocXem(nguoiDung, hd.toaNhaId());
        return taoCoc(hd, nguoiDung, "/thu-tien");
    }

    /** Người thuê: chỉ tạo QR cọc cho hợp đồng đang chờ cọc thuộc chính mình. */
    @Transactional
    public YeuCauPayosDto taoCocChoNguoiThue(Long hopDongId, NguoiDung nguoiDung) {
        if (nguoiDung == null || nguoiDung.vaiTro() != VaiTro.NGUOI_THUE || nguoiDung.nguoiThueId() == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        var hd = repo.timHopDongCocCuaNguoiThue(hopDongId, nguoiDung.nguoiThueId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (!Objects.equals(hd.toChucId(), nguoiDung.toChucId())) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return taoCoc(hd, nguoiDung, "/hoa-don-cua-toi");
    }

    private YeuCauPayosDto taoCoc(PayosRepository.HopDongCoc daKiemQuyen, NguoiDung nguoiDung, String duongQuayLai) {
        repo.khoaHopDong(daKiemQuyen.id());
        var hd = repo.timHopDongCoc(daKiemQuyen.id()).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (!"CHO_KY".equals(hd.trangThai())) throw new ResponseStatusException(HttpStatus.CONFLICT, "Hợp đồng không còn chờ cọc.");
        if (hd.canDoiChieu()) throw new ResponseStatusException(HttpStatus.CONFLICT, "Cần đối chiếu tiền cọc của hợp đồng cũ trước khi tiếp tục.");
        if (hd.daChuyenCoc()) throw new ResponseStatusException(HttpStatus.CONFLICT, "Cọc đã được chuyển sang hợp đồng gia hạn.");
        BigDecimal conThieu = hd.tienCoc().subtract(hd.soDu());
        if (conThieu.signum() <= 0) {
            hopDongService.danhDauDaCocKhongCanThu(hd.id(), nguoiDung.id());
            return new YeuCauPayosDto(null, "DA_COC", "0.00", null, null, null, null, null, 0, null, null);
        }
        if (conThieu.stripTrailingZeros().scale() > 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "Số tiền cọc có phần lẻ dưới 1 đồng, vui lòng yêu cầu chủ nhà điều chỉnh hợp đồng.");
        BigDecimal soTien = conThieu.setScale(2);
        return phatHanh(hd.toChucId(), null, hd.id(), soTien, () -> repo.timDungLaiCoc(hd.id(), soTien), List.of(), List.of(), nguoiDung, duongQuayLai);
    }

    /** Tạo (hoặc dùng lại) link payOS và lưu yêu cầu; {@code hds}/{@code phanBo} rỗng với yêu cầu cọc. */
    private YeuCauPayosDto phatHanh(long toChucId, Long hoaDonId, Long hopDongId, BigDecimal soTien,
                                    java.util.function.Supplier<java.util.Optional<PayosRepository.YeuCau>> dungLaiYeuCau,
                                    List<PayosRepository.HoaDon> hds, List<BigDecimal> phanBo, NguoiDung nguoiDung, String duongQuayLai) {
        var moPhong = giaLap.getIfAvailable();
        boolean giaLapDon = moPhong != null && moPhong.bat(toChucId);
        var ch = giaLapDon ? null : repo.timCauHinh(toChucId).filter(c -> maHoa.sanSang())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, CauHinhPayosService.CHUA_CAU_HINH));
        var dungLai = dungLaiYeuCau.get().filter(y -> PayosGiaLapService.laDonGiaLap(y) == giaLapDon);
        if (dungLai.isPresent()) return dto(dungLai.get(), hds.size());

        long orderCode = repo.layOrderCodeMoi();
        String moTa = "TT" + orderCode;
        if (moTa.length() > 9) throw new IllegalStateException("Mô tả payOS tối đa 9 ký tự");
        // Giờ thật (không theo đồng hồ nghiệp vụ): hạn QR do payOS đếm bằng giờ thật.
        Instant hetHan = gioThat.instant().plus(HAN_QR);
        String quayLai = publicUrl + duongQuayLai;
        PayosClient.LinkMoi link;
        try {
            link = giaLapDon ? moPhong.taoLink(orderCode)
                    : client.taoLink(cauHinh.khoa(ch), orderCode, soTien.longValueExact(), moTa, quayLai, quayLai, hetHan.getEpochSecond());
        } catch (PayosClient.PayosLoi e) {
            LOG.warn("payOS tao link to_chuc={} HTTP {}", toChucId, e.httpStatus());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Chưa tạo được mã QR payOS. Vui lòng thử lại sau.");
        }
        String soTk = link.accountNumber();
        String tenTk = link.accountName() != null || ch == null ? link.accountName() : ch.tenTkNhan();
        String cuoi4 = soTk != null && !soTk.isEmpty() ? soTk.substring(Math.max(0, soTk.length() - 4)) : ch == null ? null : ch.cuoi4TkNhan();
        java.util.function.Supplier<YeuCauPayosDto> luu = () -> {
            var yc = repo.themYeuCau(orderCode, toChucId, hoaDonId, hopDongId, soTien, link.paymentLinkId(), link.qrCode(), link.checkoutUrl(),
                    tenTk, cuoi4, hetHan, nguoiDung.id());
            for (int i = 0; i < hds.size(); i++) repo.themLienKet(yc.id(), toChucId, hds.get(i).id(), phanBo.get(i));
            return dto(yc, hds.size());
        };
        return giaLapDon ? moPhong.luuDon(luu) : luu.get();
    }

    /** Khách tạo đơn hoặc đứng tên hợp đồng cọc; Chủ/QL phải có quyền toà, kể cả khi là người tạo đơn. */
    public TinhTrangYeuCauPayosDto tinhTrang(Long id, NguoiDung nguoiDung) {
        var yc = repo.timYeuCau(id).filter(y -> Objects.equals(y.toChucId(), nguoiDung.toChucId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (yc.hopDongId() != null && nguoiDung.vaiTro() == VaiTro.NGUOI_THUE) {
            if (nguoiDung.nguoiThueId() == null || repo.timHopDongCocCuaNguoiThue(yc.hopDongId(), nguoiDung.nguoiThueId()).isEmpty()) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND);
            }
        } else if (nguoiDung.vaiTro() == VaiTro.CHU || nguoiDung.vaiTro() == VaiTro.QUAN_LY) {
            long toaNhaId = yc.hopDongId() != null
                    ? repo.timHopDongCoc(yc.hopDongId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND)).toaNhaId()
                    : repo.timHoaDon(yc.hoaDonId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND)).toaNhaId();
            phanQuyenToa.layToaNhaNeuNhanVienDuocXem(nguoiDung, toaNhaId);
        } else if (nguoiDung.vaiTro() != VaiTro.NGUOI_THUE || yc.nguoiTaoId() != nguoiDung.id()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        boolean moPhong = PayosGiaLapService.laDonGiaLap(yc);
        if (!moPhong && "CHO".equals(yc.trangThai()) && repo.giaoQuyenDoiSoat(yc.id(), GIAY_GIUA_HAI_LAN_HOI)) doiSoat.doiSoatMot(yc.id());
        var moi = repo.timYeuCau(id).orElseThrow();
        String trangThaiDon = moPhong && "CHO".equals(moi.trangThai()) && !moi.hetHanLuc().isAfter(gioThat.instant())
                ? "HET_HAN" : moi.trangThai();
        if (moi.hopDongId() != null) { // cọc: còn nợ = cọc thoả thuận - đã thu, trạng thái = của hợp đồng
            var hd = repo.timHopDongCoc(moi.hopDongId()).orElseThrow();
            BigDecimal conNo = hd.daChuyenCoc() || "DA_THANH_LY".equals(hd.trangThai()) ? BigDecimal.ZERO
                    : hd.tienCoc().subtract(hd.soDu()).max(BigDecimal.ZERO);
            return new TinhTrangYeuCauPayosDto(trangThaiDon, moi.soTien().toPlainString(), repo.daNhan(moi.id()).toPlainString(),
                    hd.trangThai(), conNo.setScale(2).toPlainString(), moi.hetHanLuc(), moi.orderCode(),
                    repo.lyDoCanXuLy(moi.id()), null, false, List.of(), List.of(), moPhong);
        }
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
                trangThaiDon,
                moi.soTien().toPlainString(),
                repo.daNhan(moi.id()).toPlainString(),
                trangThaiHd,
                conNo.setScale(2).toPlainString(),
                moi.hetHanLuc(),
                moi.orderCode(),
                repo.lyDoCanXuLy(moi.id()),
                PayosRepository.tongVaoSoDu(chiTietList),
                coChiTietXacMinh,
                hoaDonKetQua,
                bienLai,
                moPhong
        );
    }

    /**
     * Gọi trong transaction thay thế hoá đơn: chuyển yêu cầu CHO sang HUY ngay, báo payOS huỷ sau khi commit
     * (lỗi chỉ log: tiền về muộn vẫn được bắt ở bước ghi thu).
     */
    public void huyChoCuaHoaDon(Long hoaDonId) {
        huyBenPayosSauCommit(repo.huyChoCuaHoaDon(hoaDonId));
    }

    public void huyChoCuaHopDong(Long hopDongId) {
        huyBenPayosSauCommit(repo.huyChoCuaHopDong(hopDongId));
    }

    private void huyBenPayosSauCommit(List<long[]> cacYeuCau) {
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
        boolean moPhong = PayosGiaLapService.laDonGiaLap(y);
        return new YeuCauPayosDto(y.id(), y.trangThai(), y.soTien().toPlainString(), y.qrCode(), moPhong ? null : y.checkoutUrl(), y.hetHanLuc(),
                y.tenTkNhan(), y.cuoi4TkNhan(), soHoaDon, moPhong ? true : null, moPhong ? y.orderCode() : null);
    }
}
