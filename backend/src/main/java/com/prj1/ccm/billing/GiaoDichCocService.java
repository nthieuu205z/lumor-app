package com.prj1.ccm.billing;

import com.prj1.ccm.nguoidung.NguoiDung;
import com.prj1.ccm.nguoidung.VaiTro;
import com.prj1.ccm.nguoithue.NhatKyThaoTacRepository;
import com.prj1.ccm.toanha.PhanQuyenToaService;
import com.prj1.ccm.billing.calc.QuyTacThanhLyHopDong;
import com.prj1.ccm.billing.calc.TienTe;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;

@Service
public class GiaoDichCocService {
    private static final int MONEY_SCALE = 2;
    private static final int MONEY_PRECISION = 15;
    private static final String THONG_BAO_YEU_CAU_KHONG_HOP_LE = "Yêu cầu thu tiền cọc không hợp lệ.";
    private static final String THONG_BAO_SO_TIEN_LON_HON_KHONG = "Số tiền cọc phải lớn hơn 0.";
    private static final String THONG_BAO_VUOT_MUC_COC =
            "Tổng tiền cọc đã thu (%s) cộng khoản này vượt số tiền cọc theo hợp đồng (%s).";

    private final GiaoDichCocRepository giaoDichCocRepository;
    private final PhanQuyenToaService phanQuyenToaService;
    private final NhatKyThaoTacRepository nhatKyThaoTacRepository;
    private final ThanhToanRepository thanhToanRepository;
    private final Clock clock;
    private final QuyTacThanhLyHopDong quyTacThanhLyHopDong = new QuyTacThanhLyHopDong();

    public GiaoDichCocService(
            GiaoDichCocRepository giaoDichCocRepository,
            PhanQuyenToaService phanQuyenToaService,
            NhatKyThaoTacRepository nhatKyThaoTacRepository,
            ThanhToanRepository thanhToanRepository,
            Clock clock
    ) {
        this.giaoDichCocRepository = giaoDichCocRepository;
        this.phanQuyenToaService = phanQuyenToaService;
        this.nhatKyThaoTacRepository = nhatKyThaoTacRepository;
        this.thanhToanRepository = thanhToanRepository;
        this.clock = clock;
    }

    /** FR-TNT-08, FR-TNT-09 and BR-07 settle the collected deposit after the final invoice is issued. */
    @Transactional
    public ThongTinQuyetToan quyetToan(Long hopDongId, Long hoaDonCuoiId, BigDecimal khauTru, String lyDo, String maToa, int soNgayHan, NguoiDung nguoiDung) {
        if (khauTru != null && (khauTru.scale() > MONEY_SCALE || khauTru.precision() - khauTru.scale() > MONEY_PRECISION - MONEY_SCALE)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, THONG_BAO_YEU_CAU_KHONG_HOP_LE);
        BigDecimal khauTruHopLe = khauTru == null ? BigDecimal.ZERO.setScale(MONEY_SCALE) : khauTru.setScale(MONEY_SCALE);
        if (khauTruHopLe.signum() < 0 || (khauTruHopLe.signum() > 0 && (lyDo == null || lyDo.isBlank()))) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Khấu trừ hư hỏng cần số tiền không âm và lý do không rỗng.");
        BigDecimal daThu = giaoDichCocRepository.tongThuCoc(hopDongId).setScale(MONEY_SCALE);
        BigDecimal congNo = giaoDichCocRepository.tongCongNo(hopDongId).setScale(MONEY_SCALE);
        BigDecimal tongHoaDonCuoi = giaoDichCocRepository.tongTienHoaDon(hoaDonCuoiId).setScale(MONEY_SCALE);
        LocalDate ngay = LocalDate.now(clock);
        LocalDate ngayBienLai = LocalDate.now(clock.withZone(java.time.ZoneId.of("Asia/Ho_Chi_Minh")));
        if (khauTruHopLe.signum() > 0) giaoDichCocRepository.ghi(new GiaoDichCocRepository.GiaoDichCocMoi(hopDongId, LoaiGiaoDichCoc.KHAU_TRU_COC, khauTruHopLe, ngay, nguoiDung.id(), lyDo.trim(), ngayBienLai));
        BigDecimal ketQua = quyTacThanhLyHopDong.tinhKetQuaQuyetToan(
                new TienTe(daThu), new TienTe(congNo), new TienTe(khauTruHopLe)
        ).giaTri();
        thanhToanCongNoBangQuyetToan(hopDongId, nguoiDung.id());
        if (ketQua.signum() > 0) giaoDichCocRepository.ghi(new GiaoDichCocRepository.GiaoDichCocMoi(hopDongId, LoaiGiaoDichCoc.HOAN_COC, ketQua, ngay, nguoiDung.id(), null, ngayBienLai));
        Long hoaDonQuyetToanId = ketQua.signum() < 0 ? giaoDichCocRepository.taoHoaDonQuyetToan(hopDongId, "QT-" + maToa + "-" + hopDongId, ngay, ngay.plusDays(soNgayHan), ketQua.negate()) : null;
        return ThongTinQuyetToan.tao(hoaDonCuoiId, tongHoaDonCuoi, daThu, congNo, khauTruHopLe,
                (ketQua.signum() > 0 ? ketQua : BigDecimal.ZERO).setScale(MONEY_SCALE), hoaDonQuyetToanId);
    }

    private void thanhToanCongNoBangQuyetToan(Long hopDongId, Long nguoiThucHienId) {
        java.time.Instant lucQuyetToan = clock.instant();
        for (GiaoDichCocRepository.HoaDonCongNo hoaDon : giaoDichCocRepository.layHoaDonCongNo(hopDongId)) {
            BigDecimal soTienQuyetToan = hoaDon.tongTien().subtract(hoaDon.daThu());
            thanhToanRepository.ghiNhanQuyetToan(hoaDon.hoaDonId(), soTienQuyetToan, nguoiThucHienId, lucQuyetToan);
            thanhToanRepository.capNhatDaThu(hoaDon.hoaDonId(), hoaDon.tongTien());
            thanhToanRepository.capNhatTrangThai(hoaDon.hoaDonId(), com.prj1.ccm.billing.calc.TrangThaiHoaDon.DA_THANH_TOAN);
        }
    }

    /** FR-TNT-04, CR-009, BR-07, and US-09 record one immutable deposit receipt outside the invoice ledger. */
    @Transactional
    public ThongTinGiaoDichCoc thuCoc(Long hopDongId, YeuCauThuCoc yeuCau, NguoiDung nguoiDung) {
        kiemTraVaiTro(nguoiDung);
        YeuCauThuCoc hopLe = chuanHoa(yeuCau);
        GiaoDichCocRepository.HopDongTrongPhamVi hopDong = giaoDichCocRepository
                .timHopDongVaKhoa(hopDongId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        phanQuyenToaService.layToaNhaNeuNhanVienDuocXem(nguoiDung, hopDong.toaNhaId());

        BigDecimal daThu = giaoDichCocRepository.tongThuCoc(hopDongId).setScale(MONEY_SCALE);
        BigDecimal tongSauKhiThu = daThu.add(hopLe.soTien());
        BigDecimal tienCocThoaThuan = hopDong.tienCoc().setScale(MONEY_SCALE);
        if (tongSauKhiThu.compareTo(tienCocThoaThuan) > 0) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    THONG_BAO_VUOT_MUC_COC.formatted(daThu.toPlainString(), tienCocThoaThuan.toPlainString())
            );
        }

        LocalDate ngayBienLai = LocalDate.now(clock.withZone(java.time.ZoneId.of("Asia/Ho_Chi_Minh")));
        GiaoDichCocRepository.GiaoDichCocDaGhi giaoDich = giaoDichCocRepository.ghi(
                new GiaoDichCocRepository.GiaoDichCocMoi(
                        hopDongId,
                        LoaiGiaoDichCoc.THU_COC,
                        hopLe.soTien(),
                        hopLe.ngay(),
                        nguoiDung.id(),
                        hopLe.lyDo(),
                        ngayBienLai
                )
        );
        nhatKyThaoTacRepository.ghi(
                nguoiDung.id(),
                "THU_COC",
                "HOP_DONG:" + hopDongId,
                daThu.toPlainString(),
                tongSauKhiThu.toPlainString(),
                null,
                null,
                hopLe.lyDo(),
                null
        );
        return ThongTinGiaoDichCoc.tao(giaoDich);
    }

    /**
     * Cọc về qua payOS: ghi một khoản THU_COC không người thu (nguoi_thu_id NULL), như {@code ThanhToanService#ghiNhanTuPayos}.
     * Ghi đúng số tiền thật đã về (kể cả vượt cọc: tiền thừa nằm trong sổ cọc và được hoàn khi quyết toán).
     *
     * @return số cọc còn thiếu sau khoản này (<= 0 là đã đủ)
     */
    @Transactional
    public BigDecimal ghiThuCocTuPayos(Long hopDongId, BigDecimal soTien) {
        GiaoDichCocRepository.HopDongTrongPhamVi hopDong = giaoDichCocRepository.timHopDongVaKhoa(hopDongId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        LocalDate ngay = LocalDate.now(clock);
        giaoDichCocRepository.ghi(new GiaoDichCocRepository.GiaoDichCocMoi(hopDongId, LoaiGiaoDichCoc.THU_COC, soTien.setScale(MONEY_SCALE), ngay, null, null,
                LocalDate.now(clock.withZone(java.time.ZoneId.of("Asia/Ho_Chi_Minh")))));
        return hopDong.tienCoc().subtract(giaoDichCocRepository.tongThuCoc(hopDongId));
    }

    /** FR-TNT-04, CR-009, and BR-07 expose the agreed deposit, the collected total, and its independent transactions. */
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public ThongTinTienCoc xem(Long hopDongId, NguoiDung nguoiDung) {
        kiemTraVaiTro(nguoiDung);
        GiaoDichCocRepository.HopDongTrongPhamVi hopDong = giaoDichCocRepository
                .timHopDong(hopDongId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        phanQuyenToaService.layToaNhaNeuNhanVienDuocXem(nguoiDung, hopDong.toaNhaId());
        BigDecimal tongDaThu = giaoDichCocRepository.tongThuCoc(hopDongId).setScale(MONEY_SCALE);
        return ThongTinTienCoc.tao(
                hopDongId,
                hopDong.tienCoc().setScale(MONEY_SCALE),
                tongDaThu,
                giaoDichCocRepository.timTheoHopDong(hopDongId).stream()
                        .map(ThongTinGiaoDichCoc::tao)
                        .toList()
        );
    }

    private YeuCauThuCoc chuanHoa(YeuCauThuCoc yeuCau) {
        if (yeuCau == null || yeuCau.soTien() == null || yeuCau.ngay() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, THONG_BAO_YEU_CAU_KHONG_HOP_LE);
        }
        if (yeuCau.soTien().signum() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, THONG_BAO_SO_TIEN_LON_HON_KHONG);
        }
        if (yeuCau.soTien().scale() > MONEY_SCALE
                || yeuCau.soTien().precision() - yeuCau.soTien().scale() > MONEY_PRECISION - MONEY_SCALE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, THONG_BAO_YEU_CAU_KHONG_HOP_LE);
        }
        return new YeuCauThuCoc(
                yeuCau.soTien().setScale(MONEY_SCALE),
                yeuCau.ngay(),
                yeuCau.lyDo() == null || yeuCau.lyDo().isBlank() ? null : yeuCau.lyDo().trim()
        );
    }

    private void kiemTraVaiTro(NguoiDung nguoiDung) {
        if (nguoiDung == null || (nguoiDung.vaiTro() != VaiTro.CHU && nguoiDung.vaiTro() != VaiTro.QUAN_LY)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
    }
}
