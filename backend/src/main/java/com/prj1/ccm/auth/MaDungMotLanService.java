package com.prj1.ccm.auth;

import com.prj1.ccm.dongho.DongHoNghiepVu;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;

/** Link xác thực email / đặt lại mật khẩu: 32 byte ngẫu nhiên, DB chỉ giữ sha256, dùng một lần (spec §3). */
@Service
public class MaDungMotLanService {
    public static final String XAC_THUC_EMAIL = "XAC_THUC_EMAIL";
    public static final String DAT_LAI_MAT_KHAU = "DAT_LAI_MAT_KHAU";

    private final JdbcTemplate jdbc;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    public MaDungMotLanService(JdbcTemplate jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = DongHoNghiepVu.gioThat(clock);
    }

    /** Tạo mã mới (vô hiệu mã cũ chưa dùng cùng mục đích); trả token gốc, chỉ có ở đây. */
    @Transactional
    public String tao(long taiKhoanId, String mucDich, Duration hieuLuc, Long taoBoiId) {
        byte[] byteNgauNhien = new byte[32];
        random.nextBytes(byteNgauNhien);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(byteNgauNhien);
        Instant now = clock.instant();
        jdbc.update("UPDATE MA_DUNG_MOT_LAN SET dung_luc = ? WHERE tai_khoan_id = ? AND muc_dich = ? AND dung_luc IS NULL",
                Timestamp.from(now), taiKhoanId, mucDich);
        jdbc.update("INSERT INTO MA_DUNG_MOT_LAN(tai_khoan_id, muc_dich, ma_hash, het_han, tao_boi_id) VALUES (?, ?, ?, ?, ?)",
                taiKhoanId, mucDich, sha256(token), Timestamp.from(now.plus(hieuLuc)), taoBoiId);
        return token;
    }

    /** Xem mà không tiêu thụ. Không hợp lệ -> {@link MaKhongHopLe} (một thông điệp cho mọi lý do). */
    @Transactional(readOnly = true)
    public long xem(String token, String mucDich) {
        return tim(token, mucDich, false).orElseThrow(MaKhongHopLe::new);
    }

    /** Tiêu thụ trong transaction của người gọi, khoá hàng; trả tài khoản. Người gọi lỗi sau đó thì rollback trả mã lại. */
    @Transactional
    public long dung(String token, String mucDich) {
        long taiKhoanId = tim(token, mucDich, true).orElseThrow(MaKhongHopLe::new);
        jdbc.update("UPDATE MA_DUNG_MOT_LAN SET dung_luc = ? WHERE ma_hash = ?", Timestamp.from(clock.instant()), sha256(token));
        return taiKhoanId;
    }

    private Optional<Long> tim(String token, String mucDich, boolean khoa) {
        if (token == null || token.isBlank() || token.length() > 100) return Optional.empty();
        return jdbc.query("SELECT tai_khoan_id FROM MA_DUNG_MOT_LAN WHERE ma_hash = ? AND muc_dich = ? AND dung_luc IS NULL AND het_han > ?"
                        + (khoa ? " FOR UPDATE" : ""),
                (rs, n) -> rs.getLong(1), sha256(token), mucDich, Timestamp.from(clock.instant())).stream().findFirst();
    }

    static String sha256(String s) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    public static class MaKhongHopLe extends ResponseStatusException {
        public MaKhongHopLe() {
            super(HttpStatus.BAD_REQUEST, "Liên kết không hợp lệ, đã hết hạn hoặc đã được dùng");
        }
    }
}
