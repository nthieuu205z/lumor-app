package com.prj1.ccm.nentang;

import com.prj1.ccm.auth.MaDungMotLanService;
import com.prj1.ccm.dongho.DongHoNghiepVu;
import com.prj1.ccm.email.MauThu;
import com.prj1.ccm.nguoidung.NguoiDung;
import com.prj1.ccm.nguoidung.VaiTro;
import com.prj1.ccm.nguoithue.NhatKyThaoTacRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/** QTHT nền tảng (spec §7): chỉ số đếm (SQL COUNT) và khoá/mở khoá tổ chức; không có truy vấn nào trả hàng nghiệp vụ. */
@Service
public class NenTangService {
    public record ToChucTongQuan(long id, String ma, String ten, Instant taoLuc, String trangThai, String lyDoKhoa,
                                 long soToaNha, long soPhong, Map<String, Long> thanhVienTheoVai, Instant dangNhapGanNhat) {
    }

    private final JdbcTemplate jdbc;
    private final NhatKyThaoTacRepository nhatKy;
    private final MaDungMotLanService maMotLan;
    private final MauThu mauThu;
    private final Clock clock;
    private final Duration hanXacThuc;

    public NenTangService(JdbcTemplate jdbc, NhatKyThaoTacRepository nhatKy, MaDungMotLanService maMotLan, MauThu mauThu, Clock clock,
                          @Value("${app.lien-ket.xac-thuc-gio:24}") long xacThucGio) {
        this.jdbc = jdbc;
        this.nhatKy = nhatKy;
        this.maMotLan = maMotLan;
        this.mauThu = mauThu;
        this.clock = DongHoNghiepVu.gioThat(clock);
        this.hanXacThuc = Duration.ofHours(xacThucGio);
    }

    private static void chiQtht(NguoiDung nd) {
        if (nd == null || nd.vaiTro() != VaiTro.QTHT) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    }

    @Transactional(readOnly = true)
    public List<ToChucTongQuan> danhSach(NguoiDung nd, String q, String trangThai) {
        chiQtht(nd);
        if (trangThai != null && !Set.of("HOAT_DONG", "BI_KHOA").contains(trangThai)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        String loc = q == null || q.isBlank() ? null : "%" + q.trim().toLowerCase(Locale.ROOT).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
        return jdbc.query("""
                SELECT tc.id, tc.ma, tc.ten, tc.tao_luc, tc.trang_thai, tc.ly_do_khoa,
                       (SELECT count(*) FROM TOA_NHA t WHERE t.to_chuc_id = tc.id) AS so_toa,
                       (SELECT count(*) FROM PHONG p JOIN TOA_NHA t ON t.id = p.toa_nha_id WHERE t.to_chuc_id = tc.id) AS so_phong,
                       (SELECT max(m.chon_luc) FROM NGUOI_DUNG m WHERE m.to_chuc_id = tc.id) AS dang_nhap
                FROM TO_CHUC tc
                WHERE (?::text IS NULL OR lower(tc.ten) LIKE ?::text OR lower(tc.ma) LIKE ?::text) AND (?::text IS NULL OR tc.trang_thai = ?::text)
                ORDER BY tc.id
                """, (rs, n) -> {
            long id = rs.getLong("id");
            Map<String, Long> theoVai = new LinkedHashMap<>();
            jdbc.query("SELECT vai_tro, count(*) FROM NGUOI_DUNG WHERE to_chuc_id = ? GROUP BY vai_tro ORDER BY vai_tro",
                    r -> {
                        theoVai.put(r.getString(1), r.getLong(2));
                    }, id);
            Timestamp dn = rs.getTimestamp("dang_nhap");
            return new ToChucTongQuan(id, rs.getString("ma"), rs.getString("ten"), rs.getTimestamp("tao_luc").toInstant(), rs.getString("trang_thai"),
                    rs.getString("ly_do_khoa"), rs.getLong("so_toa"), rs.getLong("so_phong"), theoVai, dn == null ? null : dn.toInstant());
        }, loc, loc, loc, trangThai, trangThai);
    }

    @Transactional
    public void khoa(NguoiDung nd, long id, String lyDo, boolean khoa) {
        chiQtht(nd);
        String ly = lyDo == null ? null : lyDo.trim();
        if (khoa && (ly == null || ly.isEmpty() || ly.length() > 500)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Lý do khoá không hợp lệ");
        int n = khoa
                ? jdbc.update("UPDATE TO_CHUC SET trang_thai = 'BI_KHOA', ly_do_khoa = ?, khoa_luc = ? WHERE id = ?", ly, Timestamp.from(clock.instant()), id)
                : jdbc.update("UPDATE TO_CHUC SET trang_thai = 'HOAT_DONG', ly_do_khoa = NULL, khoa_luc = NULL WHERE id = ?", id);
        if (n == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        // nhật ký nền tảng: người làm là thành viên QTHT nên to_chuc_id = NULL (spec §7)
        nhatKy.ghi(nd.id(), "KHOA_TO_CHUC", "TO_CHUC:" + id, khoa ? "HOAT_DONG" : "BI_KHOA", khoa ? "BI_KHOA" : "HOAT_DONG", null, null, ly, null);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> soLieu(NguoiDung nd) {
        chiQtht(nd);
        Timestamp bay = Timestamp.from(clock.instant().minus(Duration.ofDays(7))), ba = Timestamp.from(clock.instant().minus(Duration.ofDays(30)));
        Map<String, Long> theoTrangThai = new LinkedHashMap<>(Map.of("HOAT_DONG", 0L, "BI_KHOA", 0L));
        jdbc.query("SELECT trang_thai, count(*) FROM TO_CHUC GROUP BY trang_thai", r -> {
            theoTrangThai.put(r.getString(1), r.getLong(2));
        });
        Map<String, Object> kq = new LinkedHashMap<>();
        kq.put("toChucTheoTrangThai", theoTrangThai);
        kq.put("taiKhoanMoi7Ngay", dem("SELECT count(*) FROM TAI_KHOAN WHERE tao_luc >= ?", bay));
        kq.put("taiKhoanMoi30Ngay", dem("SELECT count(*) FROM TAI_KHOAN WHERE tao_luc >= ?", ba));
        kq.put("toChucMoi7Ngay", dem("SELECT count(*) FROM TO_CHUC WHERE tao_luc >= ?", bay));
        kq.put("toChucMoi30Ngay", dem("SELECT count(*) FROM TO_CHUC WHERE tao_luc >= ?", ba));
        kq.put("toChucCoDangNhap7Ngay", dem("SELECT count(DISTINCT to_chuc_id) FROM NGUOI_DUNG WHERE to_chuc_id IS NOT NULL AND chon_luc >= ?", bay));
        return kq;
    }

    private long dem(String sql, Object tham) {
        return jdbc.queryForObject(sql, Long.class, tham);
    }

    /**
     * Lệnh khởi tạo QTHT (spec §7): tài khoản CHO_XAC_THUC + thành viên QTHT nếu chưa có; còn chờ xác thực thì cấp link mới.
     * Trả link nếu có (người gọi in ra một lần), rỗng nếu tài khoản đã kích hoạt. Chạy lại không tạo trùng.
     */
    @Transactional
    public Optional<String> khoiTaoQtht(String emailTho) {
        String email = emailTho.trim().toLowerCase(Locale.ROOT);
        long tk = jdbc.query("SELECT id FROM TAI_KHOAN WHERE lower(email) = ?", (rs, n) -> rs.getLong(1), email).stream().findFirst().orElseGet(() ->
                jdbc.queryForObject("INSERT INTO TAI_KHOAN(ho_ten, email, trang_thai) VALUES ('Quản trị nền tảng', ?, 'CHO_XAC_THUC') RETURNING id", Long.class, email));
        jdbc.update("""
                INSERT INTO NGUOI_DUNG(tai_khoan_id, to_chuc_id, ho_ten, so_dien_thoai, vai_tro, trang_thai)
                SELECT id, NULL, ho_ten, so_dien_thoai, 'QTHT', 'HOAT_DONG' FROM TAI_KHOAN WHERE id = ?
                ON CONFLICT DO NOTHING
                """, tk);
        String trangThai = jdbc.queryForObject("SELECT trang_thai FROM TAI_KHOAN WHERE id = ?", String.class, tk);
        if (!trangThai.equals("CHO_XAC_THUC")) return Optional.empty();
        return Optional.of(mauThu.lienKet("/xac-thuc-email", maMotLan.tao(tk, MaDungMotLanService.XAC_THUC_EMAIL, hanXacThuc, null)));
    }
}
