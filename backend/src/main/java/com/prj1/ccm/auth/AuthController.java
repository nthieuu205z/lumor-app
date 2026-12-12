package com.prj1.ccm.auth;

import com.prj1.ccm.dongho.DongHoNghiepVu;
import com.prj1.ccm.nguoidung.NguoiDung;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
public class AuthController {
    static final String DA_GUI = "Nếu thông tin hợp lệ, một email hướng dẫn đã được gửi. Hãy kiểm tra hộp thư.";

    private final XacThucService xacThucService;
    private final TaiKhoanService taiKhoanService;
    private final NguoiDungRepository nguoiDungRepository;
    private final TaiKhoanRepository taiKhoanRepository;
    private final DongHoNghiepVu dongHo;

    public AuthController(XacThucService xacThucService, TaiKhoanService taiKhoanService,
                          NguoiDungRepository nguoiDungRepository, TaiKhoanRepository taiKhoanRepository,
                          DongHoNghiepVu dongHo) {
        this.xacThucService = xacThucService;
        this.taiKhoanService = taiKhoanService;
        this.nguoiDungRepository = nguoiDungRepository;
        this.taiKhoanRepository = taiKhoanRepository;
        this.dongHo = dongHo;
    }

    /** FR-AUT-01/02: định danh email hoặc SĐT (tài khoản cũ); khoá 15 phút sau 5 lần sai. */
    @PostMapping("/api/auth/login")
    public DangNhapResponse dangNhap(@RequestBody DangNhapRequest request) {
        return xacThucService.dangNhap(request);
    }

    /** Không nhận mật khẩu: trường lạ trong body bị bỏ qua. Luôn 202 cùng một thân. */
    @PostMapping("/api/auth/dang-ky")
    public ResponseEntity<ThongBaoLoi> dangKy(@RequestBody YeuCauDangKy yeuCau) {
        taiKhoanService.dangKy(yeuCau.hoTen(), yeuCau.email(), yeuCau.soDienThoai());
        return ResponseEntity.accepted().body(new ThongBaoLoi(DA_GUI));
    }

    @PostMapping("/api/auth/xac-thuc-email/xem")
    public EmailChe xemMa(@RequestBody YeuCauMa yeuCau) {
        return new EmailChe(taiKhoanService.xemMaXacThuc(yeuCau.ma()));
    }

    @PostMapping("/api/auth/xac-thuc-email")
    public DangNhapResponse xacThucEmail(@RequestBody YeuCauMaMatKhau yeuCau) {
        return taiKhoanService.xacThucEmail(yeuCau.ma(), yeuCau.matKhau());
    }

    @PostMapping("/api/auth/quen-mat-khau")
    public ResponseEntity<ThongBaoLoi> quenMatKhau(@RequestBody YeuCauQuenMatKhau yeuCau) {
        taiKhoanService.quenMatKhau(yeuCau.email());
        return ResponseEntity.accepted().body(new ThongBaoLoi(DA_GUI));
    }

    @PostMapping("/api/auth/dat-lai-mat-khau")
    public ResponseEntity<Void> datLaiMatKhau(@RequestBody YeuCauMaMatKhau yeuCau) {
        taiKhoanService.datLaiMatKhau(yeuCau.ma(), yeuCau.matKhau());
        return ResponseEntity.noContent().build();
    }

    /** Phục hồi phiên sau khi tải lại trang; dangChon = null khi chưa chọn tổ chức. */
    @GetMapping("/api/auth/me")
    public ThongTinMe me(HttpServletRequest request) {
        TaiKhoan tk = taiKhoanHienTai(request);
        TaiKhoan day = nguoiDungRepository.findTaiKhoanChoXacThuc(tk.id()).orElseThrow();
        NguoiDung nd = (NguoiDung) request.getAttribute(AuthInterceptor.CURRENT_USER_ATTRIBUTE);
        DangChon dangChon = nd == null ? null : new DangChon(nd.id(), nd.vaiTro().name(), nd.toChucId() == null ? null
                : new DangChon.ToChuc(nd.toChucId(), nguoiDungRepository.tenToChuc(nd.toChucId())));
        int soNgayLech = nd == null ? 0 : dongHo.soNgayLech(nd.toChucId());
        return new ThongTinMe(new ThongTinMe.TaiKhoanMe(day.id(), day.hoTen(), day.email(), day.soDienThoai()), dangChon, soNgayLech);
    }

    @PostMapping("/api/auth/chuyen-to-chuc")
    public DangNhapResponse chuyenToChuc(@RequestBody YeuCauChuyenToChuc yeuCau, HttpServletRequest request) {
        return taiKhoanService.chuyenToChuc(taiKhoanHienTai(request).id(), yeuCau.nguoiDungId());
    }

    @GetMapping("/api/tai-khoan/to-chuc")
    public List<TaiKhoanRepository.ThanhVien> toChucCuaToi(HttpServletRequest request) {
        return taiKhoanRepository.thanhVienCua(taiKhoanHienTai(request).id());
    }

    private TaiKhoan taiKhoanHienTai(HttpServletRequest request) {
        return (TaiKhoan) request.getAttribute(AuthInterceptor.CURRENT_ACCOUNT_ATTRIBUTE);
    }

    public record YeuCauDangKy(String hoTen, String email, String soDienThoai, String captcha) {
    }

    public record YeuCauMa(String ma) {
    }

    public record YeuCauMaMatKhau(String ma, String matKhau) {
    }

    public record YeuCauQuenMatKhau(String email) {
    }

    public record YeuCauChuyenToChuc(Long nguoiDungId) {
    }

    public record EmailChe(String emailChe) {
    }

    public record ThongTinMe(TaiKhoanMe taiKhoan, DangChon dangChon, int soNgayLech) {
        public record TaiKhoanMe(Long id, String hoTen, String email, String soDienThoai) {
        }
    }
}
