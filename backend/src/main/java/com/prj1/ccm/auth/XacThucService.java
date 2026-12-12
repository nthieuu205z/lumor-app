package com.prj1.ccm.auth;

import com.prj1.ccm.dongho.DongHoNghiepVu;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;

@Service
public class XacThucService {
    static final int SO_LAN_SAI_TOI_DA = 5;
    static final Duration CUA_SO_SAI = Duration.ofMinutes(15);
    static final Duration THOI_GIAN_KHOA = Duration.ofMinutes(15);

    private final NguoiDungRepository nguoiDungRepository;
    private final PasswordHasher passwordHasher;
    private final JwtTokenService jwtTokenService;
    private final Clock clock;
    private final String dummyPasswordHash;

    public XacThucService(
            NguoiDungRepository nguoiDungRepository,
            PasswordHasher passwordHasher,
            JwtTokenService jwtTokenService,
            Clock clock
    ) {
        this.nguoiDungRepository = nguoiDungRepository;
        this.passwordHasher = passwordHasher;
        this.jwtTokenService = jwtTokenService;
        this.clock = DongHoNghiepVu.gioThat(clock);
        this.dummyPasswordHash = passwordHasher.hash("timing-only-dummy-password");
    }

    /** Khoá theo dõi đăng nhập: "e:<email thường>" hoặc SĐT (chỉ khớp tài khoản cũ). */
    static String khoaDangNhap(String dinhDanh) {
        String d = dinhDanh == null ? "" : dinhDanh.trim();
        return d.contains("@") ? "e:" + d.toLowerCase(java.util.Locale.ROOT) : SoDienThoaiKey.tu(d);
    }

    @Transactional(noRollbackFor = {DangNhapThatBaiException.class, DangNhapTamKhoaException.class})
    public DangNhapResponse dangNhap(DangNhapRequest request) {
        Instant now = clock.instant();
        String khoa = khoaDangNhap(request.dinhDanh());
        if (khoa.length() > 300) {
            throw new DangNhapThatBaiException();
        }
        nguoiDungRepository.taoTheoDoiDangNhapNeuChuaCo(khoa);
        TheoDoiDangNhap theoDoiDangNhap = nguoiDungRepository.findTheoDoiDangNhapChoDangNhap(khoa)
                .orElseThrow(() -> new IllegalStateException("Theo doi dang nhap khong ton tai"));
        NguoiDungDangNhap nguoiDung = nguoiDungRepository.findChoDangNhap(khoa).orElse(null);
        boolean coHash = nguoiDung != null && nguoiDung.matKhauHash() != null;
        // Luôn băm một lần để thời gian như nhau dù tài khoản có tồn tại / đã đặt mật khẩu hay chưa.
        boolean passwordMatches = passwordHasher.matches(request.matKhau(), coHash ? nguoiDung.matKhauHash() : dummyPasswordHash) && coHash;

        if (dangBiKhoa(theoDoiDangNhap, nguoiDung, khoa, now)) {
            throw new DangNhapTamKhoaException(theoDoiDangNhap.khoaDen(), clock.getZone());
        }

        if (!passwordMatches) {
            xuLyDangNhapSai(khoa, nguoiDung, now);
            throw new DangNhapThatBaiException();
        }

        if (!nguoiDung.hoatDong()) {
            throw new DangNhapThatBaiException();
        }

        nguoiDungRepository.datLaiTrangThaiDangNhap(khoa, nguoiDung.taiKhoanId());
        return phanHoi(nguoiDung);
    }

    /** Token cho tài khoản vừa xác thực email: chọn thành viên như lúc đăng nhập. */
    @Transactional
    public DangNhapResponse phatToken(long taiKhoanId) {
        return phanHoi(nguoiDungRepository.findChoDangNhapTheoTaiKhoan(taiKhoanId).orElseThrow());
    }

    /** nguoiDung.id() = null: tài khoản chưa có thành viên hoạt động nào -> token không chọn tổ chức. */
    public DangNhapResponse phanHoi(NguoiDungDangNhap nguoiDung) {
        if (nguoiDung.id() == null) {
            return new DangNhapResponse(jwtTokenService.createTokenTaiKhoan(nguoiDung.taiKhoanId(), nguoiDung.phienBanTaiKhoan()),
                    jwtTokenService.tokenTtlSeconds(), null);
        }
        nguoiDungRepository.datChonLuc(nguoiDung.id());
        DangChon.ToChuc toChuc = nguoiDung.toChucId() == null ? null
                : new DangChon.ToChuc(nguoiDung.toChucId(), nguoiDungRepository.tenToChuc(nguoiDung.toChucId()));
        return new DangNhapResponse(jwtTokenService.createToken(nguoiDung), jwtTokenService.tokenTtlSeconds(),
                new DangChon(nguoiDung.id(), nguoiDung.vaiTro().name(), toChuc));
    }

    private boolean dangBiKhoa(
            TheoDoiDangNhap theoDoiDangNhap,
            NguoiDungDangNhap nguoiDung,
            String soDienThoaiKey,
            Instant now
    ) {
        if (theoDoiDangNhap.khoaDen() == null) {
            return false;
        }
        if (!theoDoiDangNhap.dangBiKhoa(now)) {
            nguoiDungRepository.datLaiTrangThaiDangNhap(soDienThoaiKey, nguoiDung == null ? null : nguoiDung.taiKhoanId());
            return false;
        }
        return true;
    }

    private void xuLyDangNhapSai(String soDienThoaiKey, NguoiDungDangNhap nguoiDung, Instant now) {
        Instant batDauCuaSo = now.minus(CUA_SO_SAI);
        nguoiDungRepository.xoaLanDangNhapSaiTruoc(soDienThoaiKey, batDauCuaSo);
        nguoiDungRepository.ghiNhanLanDangNhapSai(soDienThoaiKey, nguoiDung == null ? null : nguoiDung.taiKhoanId(), now);

        int soLanSai = nguoiDungRepository.demLanDangNhapSaiTu(soDienThoaiKey, batDauCuaSo);
        Instant lanSaiDauTien = nguoiDungRepository.timLanDangNhapSaiSomNhatTu(soDienThoaiKey, batDauCuaSo);
        if (soLanSai >= SO_LAN_SAI_TOI_DA) {
            Instant khoaDen = now.plus(THOI_GIAN_KHOA);
            nguoiDungRepository.capNhatTheoDoiDangNhap(soDienThoaiKey, soLanSai, lanSaiDauTien, khoaDen);
            if (nguoiDung != null) {
                nguoiDungRepository.khoaTamDangNhap(nguoiDung.taiKhoanId(), soLanSai, lanSaiDauTien, khoaDen);
            }
            return;
        }
        nguoiDungRepository.capNhatTheoDoiDangNhap(soDienThoaiKey, soLanSai, lanSaiDauTien, null);
        if (nguoiDung != null) {
            nguoiDungRepository.capNhatDangNhapSai(nguoiDung.taiKhoanId(), soLanSai, lanSaiDauTien);
        }
    }
}
