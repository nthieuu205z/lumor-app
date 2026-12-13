package com.prj1.ccm.billing;

import com.prj1.ccm.billing.calc.QuyTacTrangThaiHoaDon;
import com.prj1.ccm.billing.calc.TienTe;
import com.prj1.ccm.billing.calc.TongThanhToan;
import com.prj1.ccm.billing.calc.TrangThaiHoaDon;
import com.prj1.ccm.nguoidung.NguoiDung;
import com.prj1.ccm.nguoidung.VaiTro;
import com.prj1.ccm.nguoithue.NhatKyThaoTacRepository;
import com.prj1.ccm.toanha.PhanQuyenToaService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Service
public class ThanhToanService {
    private static final int MONEY_SCALE = 2;
    private static final int MONEY_PRECISION = 15;
    private static final int GIO_DOI_UNG_CUA_QUAN_LY = 24;
    private static final String THONG_BAO_YEU_CAU_KHONG_HOP_LE = "Yêu cầu ghi nhận thanh toán không hợp lệ.";
    private static final String THONG_BAO_SO_TIEN_LON_HON_KHONG = "Số tiền thanh toán phải lớn hơn 0.";
    private static final String THONG_BAO_HOA_DON_DA_THANH_TOAN =
            "Hoá đơn đã thanh toán đủ; phần thu thêm sẽ thành số dư. Hãy xác nhận để tiếp tục.";
    private static final String THONG_BAO_HOA_DON_CHUA_PHAT_HANH = "Chỉ hoá đơn đã phát hành mới được ghi nhận thanh toán.";
    private static final String THONG_BAO_HOA_DON_DA_HUY = "Hoá đơn đã huỷ không được ghi nhận thanh toán.";
    private static final String THONG_BAO_CHUYEN_TRANG_THAI_KHONG_HOP_LE = "Không thể cập nhật trạng thái hoá đơn.";
    private static final String THONG_BAO_DOI_UNG_KHONG_HOP_LE = "Yêu cầu bút toán đối ứng không hợp lệ.";
    private static final String THONG_BAO_DOI_UNG_SO_TIEN_LON_HON_KHONG = "Số tiền đối ứng phải lớn hơn 0.";
    private static final String THONG_BAO_DOI_UNG_CUA_DOI_UNG = "Không được lập bút toán đối ứng cho một bút toán đối ứng.";
    private static final int LY_DO_GHI_TAY_TOI_THIEU = 10;
    private static final String THONG_BAO_GHI_TAY_CHUYEN_KHOAN_THIEU_LY_DO = "Ghi tay chuyển khoản cần nhập lý do ít nhất 10 ký tự.";
    private static final String THONG_BAO_QUAN_LY_QUA_HAN_DOI_UNG =
            "Đã quá 24 giờ kể từ khi ghi nhận; vui lòng nhờ Chủ sở hữu lập bút toán đối ứng.";

    private final PhanQuyenToaService phanQuyenToaService;
    private final ThanhToanRepository thanhToanRepository;
    private final NhatKyThaoTacRepository nhatKyThaoTacRepository;
    private final Clock clock;
    private final QuyTacTrangThaiHoaDon quyTacTrangThaiHoaDon = new QuyTacTrangThaiHoaDon();

    public ThanhToanService(
            PhanQuyenToaService phanQuyenToaService,
            ThanhToanRepository thanhToanRepository,
            NhatKyThaoTacRepository nhatKyThaoTacRepository,
            Clock clock
    ) {
        this.phanQuyenToaService = phanQuyenToaService;
        this.thanhToanRepository = thanhToanRepository;
        this.nhatKyThaoTacRepository = nhatKyThaoTacRepository;
        this.clock = clock;
    }

    /** FR-INV-11, FR-INV-12, FR-INV-13, BR-08, BR-12, and BR-18 record one immutable payment entry. */
    @Transactional
    public ThongTinThanhToan ghiNhan(
            Long toaNhaId,
            Long kyId,
            Long hoaDonId,
            YeuCauThanhToan yeuCau,
            NguoiDung nguoiDung
    ) {
        kiemTraVaiTro(nguoiDung);
        phanQuyenToaService.layToaNhaNeuNhanVienDuocXem(nguoiDung, toaNhaId);
        YeuCauThanhToan hopLe = chuanHoa(yeuCau);
        // Chuyển khoản thường đi qua payOS (ghiNhanTuPayos); ghi tay chuyển khoản là ca ngoại lệ nên bắt buộc có lý do, ghi vào nhật ký.
        String lyDo = hopLe.lyDo() == null ? "" : hopLe.lyDo().trim();
        if (hopLe.hinhThuc() == HinhThucThanhToan.CHUYEN_KHOAN && lyDo.length() < LY_DO_GHI_TAY_TOI_THIEU) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, THONG_BAO_GHI_TAY_CHUYEN_KHOAN_THIEU_LY_DO);
        }

        ThanhToanRepository.HoaDonThanhToan hoaDon = thanhToanRepository
                .timHoaDon(toaNhaId, kyId, hoaDonId, true)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        return ghiNhanTrenHoaDon(hoaDon, hopLe, nguoiDung.id(), nguoiDung.id(), "GHI_NHAN_THANH_TOAN",
                hopLe.hinhThuc() == HinhThucThanhToan.CHUYEN_KHOAN ? lyDo : null);
    }

    /** Preserve authorization and resource lookup before the manual-collection endpoint returns 410. */
    public void kiemTraQuyenGhiNhanThuTay(Long toaNhaId, Long kyId, Long hoaDonId, NguoiDung nguoiDung) {
        kiemTraVaiTro(nguoiDung);
        phanQuyenToaService.layToaNhaNeuNhanVienDuocXem(nguoiDung, toaNhaId);
        thanhToanRepository.timHoaDon(toaNhaId, kyId, hoaDonId, false)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    /** Preserve authorization and contract/invoice binding before manual settlement collection returns 410. */
    public void kiemTraQuyenGhiNhanThuTayQuyetToan(Long hopDongId, Long hoaDonId, NguoiDung nguoiDung) {
        kiemTraVaiTro(nguoiDung);
        Long toaNhaId = thanhToanRepository.timToaNhaCuaHopDong(hopDongId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        phanQuyenToaService.layToaNhaNeuNhanVienDuocXem(nguoiDung, toaNhaId);
        thanhToanRepository.timHoaDonQuyetToan(hopDongId, hoaDonId, false)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    /** Kết quả ghi thu payOS: {@code tuChoi} khác null = không ghi (hoá đơn không còn nhận tiền), giao dịch chờ xử lý tay. */
    public record KetQuaGhiNhanPayos(ThongTinThanhToan thanhToan, String tuChoi) {
        public static final String HOA_DON_DA_HUY = "HOA_DON_DA_HUY";
        public static final String HOA_DON_DA_QUYET_TOAN = "HOA_DON_DA_QUYET_TOAN";
    }

    /**
     * Ghi thu cho tiền payOS đã về: cùng sổ THANH_TOAN, cùng luật trạng thái và số dư với {@link #ghiNhan}, nhưng không có người thu
     * (nguoi_thu_id NULL) và trả {@code tuChoi} thay vì ném lỗi khi hoá đơn đã huỷ để không làm hỏng transaction của webhook.
     * Chạy trong transaction của người gọi.
     */
    @Transactional
    public KetQuaGhiNhanPayos ghiNhanTuPayos(Long hoaDonId, BigDecimal soTien, LocalDate ngayThu, Long nguoiTaoYeuCauId) {
        YeuCauThanhToan hopLe = chuanHoa(new YeuCauThanhToan(soTien, HinhThucThanhToan.CHUYEN_KHOAN, ngayThu, true));
        ThanhToanRepository.HoaDonThanhToan hoaDon = thanhToanRepository.timHoaDonTheoId(hoaDonId, true)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        TrangThaiHoaDon truoc = tinhTrangThai(hoaDon, tongDaiSo(hoaDonId));
        if (truoc == TrangThaiHoaDon.NHAP || truoc == TrangThaiHoaDon.DA_HUY) {
            return new KetQuaGhiNhanPayos(null, KetQuaGhiNhanPayos.HOA_DON_DA_HUY);
        }
        if (truoc == TrangThaiHoaDon.DA_THANH_TOAN && thanhToanRepository.coThanhToanQuyetToan(hoaDonId)) {
            return new KetQuaGhiNhanPayos(null, KetQuaGhiNhanPayos.HOA_DON_DA_QUYET_TOAN);
        }
        return new KetQuaGhiNhanPayos(ghiNhanTrenHoaDon(hoaDon, hopLe, null, nguoiTaoYeuCauId, "GHI_NHAN_THANH_TOAN_PAYOS", null), null);
    }

    /** Phần chung sau khi đã kiểm quyền và khoá hoá đơn; ném CONFLICT khi hoá đơn không nhận được tiền. */
    private ThongTinThanhToan ghiNhanTrenHoaDon(
            ThanhToanRepository.HoaDonThanhToan hoaDon,
            YeuCauThanhToan hopLe,
            Long nguoiThuId,
            Long nguoiNhatKyId,
            String hanhDong,
            String lyDoGhiTay
    ) {
        BigDecimal daThuTruoc = tongDaiSo(hoaDon.hoaDonId());
        TrangThaiHoaDon trangThaiTruoc = tinhTrangThai(hoaDon, daThuTruoc);
        if (trangThaiTruoc == TrangThaiHoaDon.NHAP) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, THONG_BAO_HOA_DON_CHUA_PHAT_HANH);
        }
        if (trangThaiTruoc == TrangThaiHoaDon.DA_HUY) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, THONG_BAO_HOA_DON_DA_HUY);
        }
        if (trangThaiTruoc == TrangThaiHoaDon.DA_THANH_TOAN
                && (thanhToanRepository.coThanhToanQuyetToan(hoaDon.hoaDonId())
                || !Boolean.TRUE.equals(hopLe.xacNhanThuThem()))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, THONG_BAO_HOA_DON_DA_THANH_TOAN);
        }

        ThanhToanRepository.ThanhToanDaGhi thanhToan = thanhToanRepository.ghiNhan(
                new ThanhToanRepository.ThanhToanMoi(
                        hoaDon.hoaDonId(),
                        hopLe.soTien(),
                        hopLe.hinhThuc(),
                        hopLe.ngayThu(),
                        nguoiThuId,
                        clock.instant()
                )
        );
        BigDecimal daThu = tongDaiSo(hoaDon.hoaDonId());
        BigDecimal soDuTangThem = daThu.subtract(hoaDon.tongTien())
                .max(BigDecimal.ZERO)
                .subtract(daThuTruoc.subtract(hoaDon.tongTien()).max(BigDecimal.ZERO));
        TrangThaiHoaDon trangThaiMoi = chuyenTrangThai(
                trangThaiTruoc,
                hoaDon.tongTien(),
                daThu,
                hoaDon.hanThanhToan()
        );

        thanhToanRepository.capNhatDaThu(hoaDon.hoaDonId(), daThu);
        thanhToanRepository.capNhatTrangThai(hoaDon.hoaDonId(), trangThaiMoi);
        if (soDuTangThem.signum() > 0) {
            thanhToanRepository.taoSoDuKhaDung(
                    hoaDon.hopDongId(), hoaDon.hoaDonId(), soDuTangThem, LocalDate.now(clock)
            );
        }
        nhatKyThaoTacRepository.ghi(
                nguoiNhatKyId,
                hanhDong,
                "HOA_DON:" + hoaDon.hoaDonId(),
                trangThaiTruoc.name() + ":" + daThuTruoc.toPlainString(),
                trangThaiMoi.name() + ":" + daThu.toPlainString(),
                null,
                null,
                lyDoGhiTay,
                null
        );

        BigDecimal conLai = hoaDon.tongTien().subtract(daThu).max(BigDecimal.ZERO).setScale(2);
        BigDecimal soTienThanhSoDu = daThu.subtract(hoaDon.tongTien()).max(BigDecimal.ZERO).setScale(2);
        return new ThongTinThanhToan(
                thanhToan.thanhToanId(),
                hoaDon.hoaDonId(),
                thanhToan.maBienLai(),
                hopLe.soTien().toPlainString(),
                hopLe.hinhThuc().name(),
                "THU",
                hopLe.ngayThu().toString(),
                hoaDon.tongTien().toPlainString(),
                daThu.toPlainString(),
                conLai.toPlainString(),
                soTienThanhSoDu.toPlainString(),
                trangThaiMoi.name()
        );
    }

    /** FR-TNT-08 records a settlement-invoice payment with the existing immutable payment ledger. */
    @Transactional
    public ThongTinThanhToan ghiNhanHoaDonQuyetToan(Long hopDongId, Long hoaDonId, YeuCauThanhToan yeuCau, NguoiDung nguoiDung) {
        kiemTraVaiTro(nguoiDung);
        Long toaNhaId = thanhToanRepository.timToaNhaCuaHopDong(hopDongId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        phanQuyenToaService.layToaNhaNeuNhanVienDuocXem(nguoiDung, toaNhaId);
        thanhToanRepository.timHoaDonQuyetToan(hopDongId, hoaDonId, true)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        return ghiNhan(toaNhaId, null, hoaDonId, yeuCau, nguoiDung);
    }

    /** FR-INV-14, CR-010, and BR-18 create an immutable negative counter-entry. */
    @Transactional
    public ThongTinThanhToan ghiNhanDoiUng(Long thanhToanId, YeuCauDoiUng yeuCau, NguoiDung nguoiDung) {
        kiemTraVaiTro(nguoiDung);
        YeuCauDoiUng hopLe = chuanHoaDoiUng(yeuCau);
        ThanhToanRepository.ThanhToanCanDoiUng thanhToanGoc = thanhToanRepository
                .timThanhToanCanDoiUng(thanhToanId, true)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (nguoiDung.vaiTro() == VaiTro.QUAN_LY) {
            phanQuyenToaService.layToaNhaNeuNhanVienDuocXem(nguoiDung, thanhToanGoc.toaNhaId());
        }
        // H19: chủ trọ không có dòng PHAN_QUYEN_TOA nên kiểm theo tổ chức; trước đây chủ tổ chức khác lọt.
        phanQuyenToaService.kiemTraCungToChuc(nguoiDung, thanhToanGoc.toChucId());
        if ("DOI_UNG".equals(thanhToanGoc.loai())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, THONG_BAO_DOI_UNG_CUA_DOI_UNG);
        }
        kiemTraThoiHanDoiUngCuaQuanLy(nguoiDung, thanhToanGoc.thoiDiemTao());

        BigDecimal daThuTruoc = tongDaiSo(thanhToanGoc.hoaDonId());
        TrangThaiHoaDon trangThaiTruoc = tinhTrangThai(thanhToanGoc, daThuTruoc);
        ThanhToanRepository.ThanhToanDaGhi doiUng = thanhToanRepository.ghiNhanDoiUng(
                new ThanhToanRepository.ThanhToanDoiUngMoi(
                        thanhToanGoc.hoaDonId(),
                        hopLe.soTien().negate(),
                        thanhToanGoc.thanhToanId(),
                        hopLe.lyDo().trim(),
                        nguoiDung.id(),
                        clock.instant()
                )
        );
        BigDecimal daThu = tongDaiSo(thanhToanGoc.hoaDonId());
        TrangThaiHoaDon trangThaiMoi = chuyenTrangThaiDoiUng(
                trangThaiTruoc,
                thanhToanGoc.tongTien(),
                daThu,
                thanhToanGoc.hanThanhToan()
        );
        thanhToanRepository.capNhatDaThu(thanhToanGoc.hoaDonId(), daThu);
        thanhToanRepository.capNhatTrangThai(thanhToanGoc.hoaDonId(), trangThaiMoi);
        nhatKyThaoTacRepository.ghi(
                nguoiDung.id(),
                "LAP_BUT_TOAN_DOI_UNG",
                "THANH_TOAN:" + thanhToanGoc.thanhToanId(),
                trangThaiTruoc.name() + ":" + daThuTruoc.toPlainString(),
                trangThaiMoi.name() + ":" + daThu.toPlainString(),
                null,
                null,
                hopLe.lyDo().trim(),
                null
        );
        BigDecimal conLai = thanhToanGoc.tongTien().subtract(daThu).max(BigDecimal.ZERO).setScale(MONEY_SCALE);
        BigDecimal soTienThanhSoDu = daThu.subtract(thanhToanGoc.tongTien()).max(BigDecimal.ZERO).setScale(MONEY_SCALE);
        return new ThongTinThanhToan(
                doiUng.thanhToanId(),
                thanhToanGoc.hoaDonId(),
                doiUng.maBienLai(),
                hopLe.soTien().negate().toPlainString(),
                null,
                "DOI_UNG",
                null,
                thanhToanGoc.tongTien().toPlainString(),
                daThu.toPlainString(),
                conLai.toPlainString(),
                soTienThanhSoDu.toPlainString(),
                trangThaiMoi.name()
        );
    }

    private BigDecimal tongDaiSo(Long hoaDonId) {
        return TongThanhToan.tinh(
                thanhToanRepository.layCacSoTien(hoaDonId).stream().map(TienTe::new).toList()
        ).giaTri();
    }

    private TrangThaiHoaDon tinhTrangThai(
            ThanhToanRepository.HoaDonThanhToan hoaDon,
            BigDecimal daThu
    ) {
        if (hoaDon.trangThaiLuu() == TrangThaiHoaDon.NHAP || hoaDon.trangThaiLuu() == TrangThaiHoaDon.DA_HUY) {
            return hoaDon.trangThaiLuu();
        }
        if (daThu.signum() == 0 && !LocalDate.now(clock).isAfter(hoaDon.hanThanhToan())) {
            return hoaDon.trangThaiLuu();
        }
        return quyTacTrangThaiHoaDon.ghiNhanThanhToan(
                hoaDon.trangThaiLuu(),
                new TienTe(hoaDon.tongTien()),
                new TienTe(daThu),
                LocalDate.now(clock),
                hoaDon.hanThanhToan()
        );
    }

    private TrangThaiHoaDon tinhTrangThai(
            ThanhToanRepository.ThanhToanCanDoiUng hoaDon,
            BigDecimal daThu
    ) {
        return tinhTrangThai(
                new ThanhToanRepository.HoaDonThanhToan(
                        hoaDon.hoaDonId(), null, hoaDon.tongTien(), hoaDon.trangThaiLuu(), hoaDon.hanThanhToan()
                ),
                daThu
        );
    }

    private TrangThaiHoaDon chuyenTrangThai(
            TrangThaiHoaDon trangThaiHienTai,
            BigDecimal tongTien,
            BigDecimal daThu,
            LocalDate hanThanhToan
    ) {
        try {
            return quyTacTrangThaiHoaDon.ghiNhanThanhToan(
                    trangThaiHienTai,
                    new TienTe(tongTien),
                    new TienTe(daThu),
                    LocalDate.now(clock),
                    hanThanhToan
            );
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, THONG_BAO_CHUYEN_TRANG_THAI_KHONG_HOP_LE, exception);
        }
    }

    private TrangThaiHoaDon chuyenTrangThaiDoiUng(
            TrangThaiHoaDon trangThaiHienTai,
            BigDecimal tongTien,
            BigDecimal daThu,
            LocalDate hanThanhToan
    ) {
        try {
            return quyTacTrangThaiHoaDon.ghiNhanThanhToanDoiUng(
                    trangThaiHienTai,
                    new TienTe(tongTien),
                    new TienTe(daThu),
                    LocalDate.now(clock),
                    hanThanhToan
            );
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, THONG_BAO_CHUYEN_TRANG_THAI_KHONG_HOP_LE, exception);
        }
    }

    private YeuCauThanhToan chuanHoa(YeuCauThanhToan yeuCau) {
        if (yeuCau == null || yeuCau.soTien() == null || yeuCau.hinhThuc() == null || yeuCau.ngayThu() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, THONG_BAO_YEU_CAU_KHONG_HOP_LE);
        }
        if (yeuCau.soTien().signum() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, THONG_BAO_SO_TIEN_LON_HON_KHONG);
        }
        if (yeuCau.soTien().scale() > MONEY_SCALE
                || yeuCau.soTien().precision() - yeuCau.soTien().scale() > MONEY_PRECISION - MONEY_SCALE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, THONG_BAO_YEU_CAU_KHONG_HOP_LE);
        }
        return new YeuCauThanhToan(yeuCau.soTien().setScale(MONEY_SCALE), yeuCau.hinhThuc(), yeuCau.ngayThu(), yeuCau.xacNhanThuThem(), yeuCau.lyDo());
    }

    private YeuCauDoiUng chuanHoaDoiUng(YeuCauDoiUng yeuCau) {
        if (yeuCau == null || yeuCau.soTien() == null || yeuCau.lyDo() == null || yeuCau.lyDo().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, THONG_BAO_DOI_UNG_KHONG_HOP_LE);
        }
        if (yeuCau.soTien().signum() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, THONG_BAO_DOI_UNG_SO_TIEN_LON_HON_KHONG);
        }
        if (yeuCau.soTien().scale() > MONEY_SCALE
                || yeuCau.soTien().precision() - yeuCau.soTien().scale() > MONEY_PRECISION - MONEY_SCALE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, THONG_BAO_DOI_UNG_KHONG_HOP_LE);
        }
        return new YeuCauDoiUng(yeuCau.soTien().setScale(MONEY_SCALE), yeuCau.lyDo());
    }

    private void kiemTraThoiHanDoiUngCuaQuanLy(NguoiDung nguoiDung, LocalDateTime thoiDiemTao) {
        if (nguoiDung.vaiTro() == VaiTro.QUAN_LY
                && LocalDateTime.now(clock).isAfter(thoiDiemTao.plusHours(GIO_DOI_UNG_CUA_QUAN_LY))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, THONG_BAO_QUAN_LY_QUA_HAN_DOI_UNG);
        }
    }

    private void kiemTraVaiTro(NguoiDung nguoiDung) {
        if (nguoiDung == null || (nguoiDung.vaiTro() != VaiTro.CHU && nguoiDung.vaiTro() != VaiTro.QUAN_LY)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
    }
}
