package com.prj1.ccm.auth;

import com.prj1.ccm.dongho.DongHoNghiepVu;
import com.prj1.ccm.email.MauThu;
import com.prj1.ccm.email.ThuBatDongBo;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Duration;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Đăng ký, xác thực email + đặt mật khẩu, quên/đặt lại mật khẩu (spec §3). Đăng ký và quên mật khẩu luôn trả
 * cùng một kết quả dù email có tồn tại hay không; thư gửi bất đồng bộ nên thời gian cũng không khác.
 */
@Service
public class TaiKhoanService {
    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");

    private final TaiKhoanRepository repo;
    private final MaDungMotLanService ma;
    private final PasswordHasher hasher;
    private final MauThu mauThu;
    private final ThuBatDongBo thu;
    private final XacThucService xacThuc;
    private final NguoiDungRepository nguoiDungRepo;
    private final List<SauXacThucEmail> sauXacThuc;
    private final Clock clock;
    private final Duration hanXacThuc;
    private final Duration hanDatLai;

    public TaiKhoanService(TaiKhoanRepository repo, MaDungMotLanService ma, PasswordHasher hasher, MauThu mauThu,
                           ThuBatDongBo thu, XacThucService xacThuc, NguoiDungRepository nguoiDungRepo,
                           List<SauXacThucEmail> sauXacThuc, Clock clock,
                           @Value("${app.lien-ket.xac-thuc-gio:24}") long xacThucGio,
                           @Value("${app.lien-ket.dat-lai-phut:30}") long datLaiPhut) {
        this.repo = repo;
        this.ma = ma;
        this.hasher = hasher;
        this.mauThu = mauThu;
        this.thu = thu;
        this.xacThuc = xacThuc;
        this.nguoiDungRepo = nguoiDungRepo;
        this.sauXacThuc = sauXacThuc;
        this.clock = DongHoNghiepVu.gioThat(clock);
        this.hanXacThuc = Duration.ofHours(xacThucGio);
        this.hanDatLai = Duration.ofMinutes(datLaiPhut);
    }

    public static String chuanHoaEmail(String email) {
        String e = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        if (e.length() > 255 || !EMAIL.matcher(e).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email không hợp lệ");
        }
        return e;
    }

    @Transactional
    public void dangKy(String hoTen, String emailTho, String soDienThoai) {
        String email = chuanHoaEmail(emailTho);
        String ten = hoTen == null ? "" : hoTen.trim();
        if (ten.isEmpty() || ten.length() > 255) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Họ tên không hợp lệ");
        }
        String sdt = SoDienThoaiKey.tu(soDienThoai);
        if (sdt.length() > 20) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Số điện thoại không hợp lệ");

        TaiKhoanRepository.Hang hang = repo.timTheoEmailKhoa(email).orElse(null);
        if (hang == null) {
            Long id = repo.taoChoXacThuc(ten, email, sdt.isEmpty() ? null : sdt).orElse(null);
            hang = id != null ? new TaiKhoanRepository.Hang(id, ten, email, "CHO_XAC_THUC") : repo.timTheoEmailKhoa(email).orElseThrow();
        }
        switch (hang.trangThai()) {
            case "CHO_XAC_THUC" -> thu.gui(mauThu.xacThucEmail(email, hang.hoTen(),
                    ma.tao(hang.id(), MaDungMotLanService.XAC_THUC_EMAIL, hanXacThuc, null)));
            case "HOAT_DONG" -> thu.gui(mauThu.daCoTaiKhoan(email));
            default -> { // BI_KHOA: không gửi gì, vẫn trả 202 như mọi trường hợp
            }
        }
    }

    /** Email che cho trang đặt mật khẩu: "n***@gmail.com". */
    @Transactional(readOnly = true)
    public String xemMaXacThuc(String token) {
        long id = ma.xem(token, MaDungMotLanService.XAC_THUC_EMAIL);
        String email = repo.timTheoId(id).orElseThrow(MaDungMotLanService.MaKhongHopLe::new).email();
        int a = email.indexOf('@');
        return email.charAt(0) + "***" + email.substring(a);
    }

    /** Đặt mật khẩu + kích hoạt, rồi cho S3 nhận lời mời đang chờ; trả token (thường chưa có thành viên). */
    @Transactional
    public DangNhapResponse xacThucEmail(String token, String matKhau) {
        kiemTraMatKhau(matKhau);
        long id = ma.dung(token, MaDungMotLanService.XAC_THUC_EMAIL);
        if (!repo.kichHoat(id, hasher.hash(matKhau), clock.instant())) throw new MaDungMotLanService.MaKhongHopLe();
        String email = repo.timTheoId(id).orElseThrow().email();
        sauXacThuc.forEach(h -> h.sauXacThuc(id, email));
        return xacThuc.phatToken(id);
    }

    @Transactional
    public void quenMatKhau(String emailTho) {
        String email = chuanHoaEmail(emailTho);
        repo.timHoatDongTheoEmail(email).ifPresent(hang ->
                thu.gui(mauThu.datLaiMatKhau(email, ma.tao(hang.id(), MaDungMotLanService.DAT_LAI_MAT_KHAU, hanDatLai, null))));
    }

    @Transactional
    public void datLaiMatKhau(String token, String matKhau) {
        kiemTraMatKhau(matKhau);
        long id = ma.dung(token, MaDungMotLanService.DAT_LAI_MAT_KHAU);
        if (!repo.datMatKhau(id, hasher.hash(matKhau))) throw new MaDungMotLanService.MaKhongHopLe();
        nguoiDungRepo.xoaTheoDoiDangNhap(repo.khoaDangNhapCua(id));
    }

    /** Thành viên phải của chính tài khoản, HOAT_DONG, tổ chức HOAT_DONG; sai bất kỳ điều nào -> 404 (không lộ id người khác). */
    @Transactional
    public DangNhapResponse chuyenToChuc(long taiKhoanId, Long nguoiDungId) {
        if (nguoiDungId == null || !repo.chuyenDuoc(taiKhoanId, nguoiDungId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        return xacThuc.phanHoi(nguoiDungRepo.findThanhVienChoXacThuc(nguoiDungId).orElseThrow());
    }

    private static void kiemTraMatKhau(String matKhau) {
        if (matKhau == null || matKhau.length() < 8 || matKhau.length() > 128) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu phải có từ 8 đến 128 ký tự");
        }
    }
}
