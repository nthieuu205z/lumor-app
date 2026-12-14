package com.prj1.ccm.payos;

import com.prj1.ccm.billing.ThanhToanService;
import com.prj1.ccm.dongho.DongHoNghiepVu;
import com.prj1.ccm.hopdong.HopDongService;
import com.prj1.ccm.thongbao.ThongBaoService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.text.NumberFormat;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.Locale;

/**
 * Lõi ghi nhận tiền payOS về, dùng chung cho webhook và đối soát bù. Tiền luôn đi qua {@link ThanhToanService#ghiNhanTuPayos}
 * (không có đường ghi thứ hai). Mỗi giao dịch xử lý trong một transaction, xếp hàng theo dòng yêu cầu (FOR UPDATE).
 */
@Service
public class PayosXuLyService {
    private static final Logger LOG = LoggerFactory.getLogger(PayosXuLyService.class);

    /** Một giao dịch tiền về, đã qua chữ ký (webhook) hoặc lấy thẳng từ payOS (đối soát). */
    record GiaoDich(long orderCode, String paymentLinkId, BigDecimal amount, String reference, String thoiDiem, JsonNode duLieu) {
    }

    private final PayosRepository repo;
    private final PayosMaHoaKhoa maHoa;
    private final CauHinhPayosService cauHinh;
    private final ThanhToanService thanhToanService;
    private final HopDongService hopDongService;
    private final ThongBaoService thongBaoService;
    private final ObjectMapper json;
    private final Clock clock;

    PayosXuLyService(PayosRepository repo, PayosMaHoaKhoa maHoa, CauHinhPayosService cauHinh, ThanhToanService thanhToanService, HopDongService hopDongService,
                     ThongBaoService thongBaoService, ObjectMapper json, Clock clock) {
        this.repo = repo;
        this.maHoa = maHoa;
        this.cauHinh = cauHinh;
        this.thanhToanService = thanhToanService;
        this.hopDongService = hopDongService;
        this.thongBaoService = thongBaoService;
        this.json = json;
        this.clock = clock;
    }

    /** @return mã HTTP trả payOS: 200 đã nhận, 401 chữ ký sai (không nói lý do), 404 mã webhook lạ, 503 máy chủ thiếu khoá chủ. */
    @Transactional
    public int nhanWebhook(String maWebhook, String than, String ip) {
        if (maWebhook == null || maWebhook.length() > 43) return 404;
        var ch = repo.timTheoMaWebhook(maWebhook);
        if (ch.isEmpty()) return 404;
        if (!maHoa.sanSang()) return 503;
        JsonNode goc;
        try {
            goc = json.readTree(than == null ? "" : than);
        } catch (RuntimeException e) {
            goc = null;
        }
        JsonNode data = goc == null ? null : goc.path("data");
        String chuKy = goc == null ? null : goc.path("signature").asString(null);
        if (!PayosChuKy.webhookHopLe(cauHinh.khoa(ch.get()).checksumKey(), data, chuKy)) {
            LOG.warn("payOS webhook chu ky sai to_chuc={} ip={}", ch.get().toChucId(), ip);
            return 401;
        }
        long toChuc = ch.get().toChucId();
        repo.datWebhookXacNhan(toChuc); // chữ ký đúng = payOS tới được Lumor và checksum key đúng
        BigDecimal amount = data.path("amount").decimalValue();
        String reference = data.path("reference").asString("");
        long orderCode = data.path("orderCode").asLong(-1);
        String thoiDiem = data.path("transactionDateTime").asString(null);
        if (!"00".equals(data.path("code").asString("")) || amount.signum() <= 0) {
            ghiBoQua(toChuc, new GiaoDich(orderCode, null, amount, reference, thoiDiem, data), "WEBHOOK");
            return 200;
        }
        ghi(toChuc, new GiaoDich(orderCode, data.path("paymentLinkId").asString(null), amount, reference, thoiDiem, data), "WEBHOOK");
        return 200;
    }

    /** Một giao dịch lấy từ payOS lúc đối soát. */
    @Transactional
    public void ghiTuDoiSoat(long toChucId, GiaoDich g) {
        ghi(toChucId, g, "DOI_SOAT");
    }

    /** Chỉ gọi trong transaction của simulator sau khi đã khoá và kiểm tra đơn. */
    void ghiGiaLap(PayosRepository.YeuCau y) {
        // V69 chỉ có hai nguồn; đánh dấu rõ provenance nội bộ trong reference và JSON.
        ghi(y.toChucId(), new GiaoDich(y.orderCode(), y.paymentLinkId(), y.soTien(), PayosGiaLapService.dau(y.orderCode()),
                null, json.createObjectNode().put("giaLap", true)), "DOI_SOAT", true);
    }

    /** payOS báo đã thu tiền nhưng không tách được giao dịch: không im lặng, chuyển CẦN XỬ LÝ và báo Chủ/QL. */
    @Transactional
    public void canXuLyKhongTachDuoc(long yeuCauId, BigDecimal amountPaid) {
        var yc = repo.timYeuCau(yeuCauId).orElse(null);
        if (yc == null || PayosGiaLapService.laDonGiaLap(yc) || !"CHO".equals(yc.trangThai())) return;
        repo.datTrangThai(yc.id(), "CAN_XU_LY");
        if (yc.hoaDonId() == null) {
            LOG.error("payOS bao da thu {} cho coc hop_dong={} nhung khong tach duoc giao dich (yeu_cau={})", amountPaid, yc.hopDongId(), yc.id());
            return;
        }
        var hd = repo.timHoaDon(yc.hoaDonId()).orElseThrow();
        String lyDo = "payOS báo đã nhận %s đ cho hoá đơn %s (phòng %s) nhưng Lumor không tách được giao dịch — xử lý tay."
                .formatted(tien(amountPaid), hd.maHoaDon(), hd.soPhong());
        repo.datLyDoCanXuLy(yc.id(), lyDo);
        thongBaoService.taoKhiPayosCanXuLy(hd.id(), hd.toaNhaId(), hd.toChucId(), lyDo);
    }

    private void ghi(long toChucId, GiaoDich g, String nguon) {
        ghi(toChucId, g, nguon, false);
    }

    private void ghi(long toChucId, GiaoDich g, String nguon, boolean giaLap) {
        // Webhook không đi qua AuthInterceptor: tự đặt tổ chức để ngày thu và trạng thái hoá đơn theo đồng hồ nghiệp vụ của tổ chức.
        DongHoNghiepVu.trongToChuc(toChucId, () -> {
            ghiTrongDongHo(toChucId, g, nguon, giaLap);
            return null;
        });
    }

    private void ghiTrongDongHo(long toChucId, GiaoDich g, String nguon, boolean giaLap) {
        String ma = g.reference() == null || g.reference().isBlank() ? bam(g.orderCode() + "|" + g.amount().toPlainString() + "|" + g.thoiDiem()) : g.reference();
        var yc = repo.khoaYeuCau(toChucId, g.orderCode()).filter(y -> y.paymentLinkId().equals(g.paymentLinkId()));
        if (yc.isPresent() && PayosGiaLapService.laDonGiaLap(yc.get()) != giaLap) return;
        if (repo.daCoGiaoDich(toChucId, ma)) return; // idempotent: payOS gửi lặp / webhook và đối soát cùng giao dịch
        if (yc.isEmpty()) { // webhook mẫu của confirm-webhook, hoặc orderCode của tổ chức khác
            repo.themGiaoDich(toChucId, ma, null, g.orderCode(), g.amount(), g.thoiDiem(), nguon, "BO_QUA", null, g.duLieu().toString());
            return;
        }
        var y = yc.get();
        if (y.hopDongId() != null) {
            ghiCoc(toChucId, y, g, ma, nguon);
            return;
        }
        var lienKet = repo.lienKet(y.id()); // cũ nhất trước
        repo.khoaHoaDon(lienKet.stream().map(PayosRepository.LienKet::hoaDonId).toList()); // id tăng dần, cùng thứ tự mọi luồng
        LocalDate ngayThu = LocalDate.now(clock);
        BigDecimal conLai = g.amount();
        BigDecimal thua = BigDecimal.ZERO, daGhi = BigDecimal.ZERO;
        Long thanhToanDau = null;
        PayosRepository.HoaDon hdDau = null;
        var maHdDaGhi = new ArrayList<String>();
        var lyDoCanXuLyList = new ArrayList<String>();
        record ChiTietTam(long hoaDonId, BigDecimal soTienYeuCau, BigDecimal soTienDaGhi, Long thanhToanId, String trangThai, String lyDo) {}
        var chiTietList = new ArrayList<ChiTietTam>();
        boolean canXuLy = false;
        for (int i = 0; i < lienKet.size() && conLai.signum() > 0; i++) {
            var l = lienKet.get(i);
            // Mỗi hoá đơn nhận tối đa phần đã tính cho nó; phần dư của cả yêu cầu dồn vào hoá đơn cuối (thành số dư như luật cũ).
            BigDecimal phan = i == lienKet.size() - 1 ? conLai : conLai.min(l.soTienPhanBo().subtract(l.daPhanBo()).max(BigDecimal.ZERO));
            if (phan.signum() <= 0) continue;
            conLai = conLai.subtract(phan);
            repo.congDaPhanBo(y.id(), l.hoaDonId(), phan);
            var hd = repo.timHoaDon(l.hoaDonId()).orElseThrow();
            var ket = thanhToanService.ghiNhanTuPayos(l.hoaDonId(), phan, ngayThu, y.nguoiTaoId());
            if (ket.tuChoi() != null) {
                canXuLy = true;
                String lyDo = ThanhToanService.KetQuaGhiNhanPayos.HOA_DON_DA_HUY.equals(ket.tuChoi()) ? "đã huỷ" : "đã quyết toán";
                String chiTietLyDo = "Hoá đơn %s %s khi tiền về (%s đ)".formatted(hd.maHoaDon(), lyDo, tien(phan));
                lyDoCanXuLyList.add(chiTietLyDo);
                chiTietList.add(new ChiTietTam(l.hoaDonId(), phan, BigDecimal.ZERO, null, ket.tuChoi(), chiTietLyDo));
                thongBaoService.taoKhiPayosCanXuLy(hd.id(), hd.toaNhaId(), hd.toChucId(),
                        "Tiền đã về nhưng hoá đơn %s (phòng %s) %s: %s đ đang chờ — xử lý tay (mã giao dịch %s)."
                                .formatted(hd.maHoaDon(), hd.soPhong(), lyDo, tien(phan), ma));
                continue;
            }
            var tt = ket.thanhToan();
            if (thanhToanDau == null) { thanhToanDau = tt.thanhToanId(); hdDau = hd; }
            maHdDaGhi.add(hd.maHoaDon());
            BigDecimal daThuSau = new BigDecimal(tt.daThu()), tong = new BigDecimal(tt.tongTien());
            BigDecimal vaoSoDu = daThuSau.subtract(tong).max(BigDecimal.ZERO)
                    .subtract(daThuSau.subtract(phan).subtract(tong).max(BigDecimal.ZERO));
            BigDecimal apVaoHoaDon = phan.subtract(vaoSoDu);
            daGhi = daGhi.add(apVaoHoaDon);
            thua = thua.add(vaoSoDu);
            chiTietList.add(new ChiTietTam(l.hoaDonId(), phan, apVaoHoaDon, tt.thanhToanId(), "DA_GHI", null));
        }
        Long giaoDichId = repo.themGiaoDich(toChucId, ma, y.id(), g.orderCode(), g.amount(), g.thoiDiem(), nguon, thanhToanDau == null ? "CAN_XU_LY" : "DA_GHI", thanhToanDau, g.duLieu().toString());
        for (var ct : chiTietList) {
            repo.themChiTietPhanBo(y.id(), giaoDichId, ct.hoaDonId(), toChucId, ct.soTienYeuCau(), ct.soTienDaGhi(), ct.thanhToanId(), ct.trangThai(), ct.lyDo());
        }
        if (!lyDoCanXuLyList.isEmpty()) {
            repo.datLyDoCanXuLy(y.id(), String.join("; ", lyDoCanXuLyList));
        }
        repo.datTrangThai(y.id(), canXuLy ? "CAN_XU_LY" : repo.daNhan(y.id()).compareTo(y.soTien()) >= 0 ? "DA_NHAN" : "DA_NHAN_MOT_PHAN");
        if (hdDau == null) return;
        String noiDung = maHdDaGhi.size() == 1
                ? "Phòng %s đã trả %s đ cho hoá đơn %s qua payOS".formatted(hdDau.soPhong(), tien(daGhi), hdDau.maHoaDon())
                : "Phòng %s đã trả %s đ cho %d hoá đơn (%s) qua payOS".formatted(hdDau.soPhong(), tien(daGhi), maHdDaGhi.size(), String.join(", ", maHdDaGhi));
        thongBaoService.taoKhiPayosDaNhan(hdDau.id(), hdDau.toaNhaId(), hdDau.toChucId(), noiDung + (thua.signum() > 0 ? " (thừa %s đ, đã thành số dư)".formatted(tien(thua)) : ""));
    }

    /** Tiền cọc về: chỉ ghi vào sổ cọc nếu hợp đồng còn nhận cọc; nếu không, ghi CAN_XU_LY và báo Chủ/QL. */
    private void ghiCoc(long toChucId, PayosRepository.YeuCau y, GiaoDich g, String ma, String nguon) {
        var hd = repo.timHopDongCoc(y.hopDongId()).orElseThrow(); // Đã khoá cùng thứ tự với thanh lý.
        if (hd.canDoiChieu() || hd.daChuyenCoc() || !java.util.Set.of("CHO_KY", "DA_COC", "HIEU_LUC").contains(hd.trangThai())) {
            repo.themGiaoDich(toChucId, ma, y.id(), g.orderCode(), g.amount(), g.thoiDiem(), nguon, "CAN_XU_LY", null, g.duLieu().toString());
            repo.datTrangThai(y.id(), "CAN_XU_LY");
            thongBaoService.taoKhiPayosCoc(hd.id(), hd.toaNhaId(), toChucId, true,
                    "Tiền cọc %s đ đã về nhưng hợp đồng #%d %s — cần xử lý (mã giao dịch %s)."
                            .formatted(tien(g.amount()), hd.id(), hd.canDoiChieu() ? "cần đối chiếu cọc cũ"
                                    : hd.daChuyenCoc() ? "đã chuyển cọc sang hợp đồng gia hạn" : "không còn nhận cọc", ma));
            return;
        }
        hopDongService.ghiNhanCocTuPayos(y.hopDongId(), g.amount(), y.nguoiTaoId());
        repo.themGiaoDichCoc(toChucId, ma, y.id(), g.orderCode(), g.amount(), g.thoiDiem(), nguon, g.duLieu().toString());
        repo.datTrangThai(y.id(), repo.daNhan(y.id()).compareTo(y.soTien()) >= 0 ? "DA_NHAN" : "DA_NHAN_MOT_PHAN");
        thongBaoService.taoKhiPayosCoc(hd.id(), hd.toaNhaId(), toChucId, false,
                "Đã nhận %s đ tiền cọc cho hợp đồng #%d qua payOS.".formatted(tien(g.amount()), hd.id()));
    }

    private void ghiBoQua(long toChucId, GiaoDich g, String nguon) {
        String ma = g.reference() == null || g.reference().isBlank() ? bam(g.orderCode() + "|" + g.amount().toPlainString() + "|" + g.thoiDiem()) : g.reference();
        repo.themGiaoDich(toChucId, ma, null, g.orderCode(), g.amount(), g.thoiDiem(), nguon, "BO_QUA", null, g.duLieu().toString());
    }

    private static String tien(BigDecimal v) {
        return NumberFormat.getIntegerInstance(Locale.of("vi", "VN")).format(v);
    }

    private static String bam(String s) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
