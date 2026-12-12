package com.prj1.ccm.thamgia;

import com.prj1.ccm.auth.DangChon;
import com.prj1.ccm.auth.DangNhapResponse;
import com.prj1.ccm.auth.NguoiDungRepository;
import com.prj1.ccm.auth.TaiKhoan;
import com.prj1.ccm.auth.XacThucService;
import com.prj1.ccm.dongho.DongHoNghiepVu;
import com.prj1.ccm.email.MauThu;
import com.prj1.ccm.nguoidung.NguoiDung;
import com.prj1.ccm.nguoidung.VaiTro;
import com.prj1.ccm.nguoithue.NhatKyThaoTacRepository;
import com.prj1.ccm.thanhvien.ThanhVienService;
import org.springframework.dao.DuplicateKeyException;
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
import java.util.ArrayDeque;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Mã tham gia (spec §4.1): sinh, liệt kê, thu hồi, xem trước, nhập mã. */
@Service
public class MaThamGiaService {
    private static final String BANG_CHU = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // Crockford base32
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final int SAI_TOI_DA = 10;
    private static final Duration CUA_SO_SAI = Duration.ofHours(1);
    private static final String KHONG_DUNG_DUOC = "Mã tham gia không dùng được";

    public record Moi(String ma, String hash, String cuoi) {
    }

    public record YeuCauTao(String vaiTro, Long toaNhaId, Long nguoiThueId, Integer soLanToiDa, Integer hanNgay, Boolean canDuyet, String ghiChu) {
    }

    public record DaTao(long id, String ma, String lienKet, Instant hetHan) {
    }

    public record Dong(long id, String maCuoi, String vaiTro, Long toaNhaId, String tenToa, Long nguoiThueId, String tenNguoiThue,
                       int soLanDaDung, int soLanToiDa, Instant hetHan, String trangThai, String nguoiTao, boolean canDuyet, String ghiChu) {
    }

    public record XemTruoc(String tenToChuc, String vaiTro, String tenToa, String phong, String hoTenChe, boolean canDuyet) {
    }

    public record KetQuaThamGia(String trangThai, String token, DangChon dangChon) {
    }

    private record MaHopLe(long id, long toChucId, String tenToChuc, String vaiTro, Long toaNhaId, Long nguoiThueId, boolean canDuyet, long taoBoiId) {
    }

    private final JdbcTemplate jdbc;
    private final Clock clock;
    private final ThanhVienService thanhVien;
    private final NhatKyThaoTacRepository nhatKy;
    private final MauThu mauThu;
    private final XacThucService xacThuc;
    private final NguoiDungRepository nguoiDungRepo;
    /** shortcut: bộ nhớ trong tiến trình, chỉ đúng với 1 instance backend; chuyển sang bảng DB/Redis khi chạy >= 2 instance. */
    private final Map<Long, ArrayDeque<Instant>> lanSai = new ConcurrentHashMap<>();

    public MaThamGiaService(JdbcTemplate jdbc, Clock clock, ThanhVienService thanhVien, NhatKyThaoTacRepository nhatKy, MauThu mauThu,
                            XacThucService xacThuc, NguoiDungRepository nguoiDungRepo) {
        this.jdbc = jdbc;
        this.clock = DongHoNghiepVu.gioThat(clock);
        this.thanhVien = thanhVien;
        this.nhatKy = nhatKy;
        this.mauThu = mauThu;
        this.xacThuc = xacThuc;
        this.nguoiDungRepo = nguoiDungRepo;
    }

    /** In hoa, bỏ '-' và khoảng trắng, O→0, I/L→1. Không phải 10 ký tự Crockford -> "" (không bao giờ khớp). */
    public static String chuanHoa(String ma) {
        if (ma == null || ma.length() > 40) return "";
        String s = ma.toUpperCase(Locale.ROOT).replaceAll("[\\s-]", "").replace('O', '0').replace('I', '1').replace('L', '1');
        return s.length() == 10 && s.chars().allMatch(c -> BANG_CHU.indexOf(c) >= 0) ? s : "";
    }

    /** Mã mới: 10 ký tự từ SecureRandom (50 bit); {@code ma} dạng XXXXX-XXXXX. */
    public static Moi sinhMa() {
        StringBuilder sb = new StringBuilder(10);
        for (int i = 0; i < 10; i++) sb.append(BANG_CHU.charAt(RANDOM.nextInt(32)));
        String s = sb.toString();
        return new Moi(s.substring(0, 5) + "-" + s.substring(5), sha256(s), s.substring(6));
    }

    static String sha256(String s) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    // ---- tạo / liệt kê / thu hồi ----

    @Transactional
    public DaTao tao(NguoiDung nd, YeuCauTao y) {
        if (y == null || y.vaiTro() == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thiếu vai trò");
        thanhVien.kiemTraPhamVi(nd, y.vaiTro(), y.toaNhaId(), y.nguoiThueId());
        boolean nt = y.vaiTro().equals("NGUOI_THUE");
        int soLan = nt ? 1 : y.soLanToiDa() == null ? 1 : y.soLanToiDa();
        int ngay = y.hanNgay() == null ? 7 : y.hanNgay();
        if (soLan < 1 || soLan > 50 || (nt && y.soLanToiDa() != null && y.soLanToiDa() != 1) || ngay < 1 || ngay > 30
                || (y.ghiChu() != null && y.ghiChu().length() > 100)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Số lần hoặc hạn dùng không hợp lệ");
        }
        // QUAN_LY luôn cần Chủ duyệt (E8); THO mặc định không; NGUOI_THUE không
        boolean canDuyet = y.vaiTro().equals("QUAN_LY") || (y.vaiTro().equals("THO") && Boolean.TRUE.equals(y.canDuyet()));
        Instant hetHan = clock.instant().plus(Duration.ofDays(ngay));
        for (int lan = 0; ; lan++) {
            Moi ma = sinhMa();
            try {
                long id = jdbc.queryForObject("""
                        INSERT INTO MA_THAM_GIA(to_chuc_id, ma_hash, ma_cuoi, vai_tro, toa_nha_id, nguoi_thue_id, can_duyet, so_lan_toi_da, het_han, ghi_chu, tao_boi_id)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id
                        """, Long.class, nd.toChucId(), ma.hash(), ma.cuoi(), y.vaiTro(), y.toaNhaId(), y.nguoiThueId(), canDuyet, soLan,
                        Timestamp.from(hetHan), y.ghiChu(), nd.id());
                nhatKy.ghi(nd.id(), "TAO_MA_THAM_GIA", "MA_THAM_GIA:" + id, null, "vaiTro=" + y.vaiTro() + ";maCuoi=" + ma.cuoi());
                return new DaTao(id, ma.ma(), mauThu.lienKet("/tham-gia", ma.ma()), hetHan);
            } catch (DuplicateKeyException e) {
                if (lan >= 3) throw e;
            }
        }
    }

    @Transactional(readOnly = true)
    public List<Dong> danhSach(NguoiDung nd) {
        if (nd == null || (nd.vaiTro() != VaiTro.CHU && nd.vaiTro() != VaiTro.QUAN_LY)) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        Timestamp now = Timestamp.from(clock.instant());
        // mã có email_rang_buoc (mời bằng email) ẩn ở đây: hiện ở danh sách thành viên cùng dạng với lời mời cho tài khoản có sẵn (E7)
        return jdbc.query("""
                SELECT m.id, m.ma_cuoi, m.vai_tro, m.toa_nha_id, t.ten AS ten_toa, m.nguoi_thue_id, nt.ho_ten AS ten_nt, m.so_lan_da_dung, m.so_lan_toi_da,
                       m.het_han, m.thu_hoi_luc, m.can_duyet, m.ghi_chu, tao.ho_ten AS nguoi_tao
                FROM MA_THAM_GIA m JOIN NGUOI_DUNG tao ON tao.id = m.tao_boi_id
                LEFT JOIN TOA_NHA t ON t.id = m.toa_nha_id LEFT JOIN NGUOI_THUE nt ON nt.id = m.nguoi_thue_id
                WHERE m.to_chuc_id = ? AND m.email_rang_buoc IS NULL AND (? = 'CHU' OR m.tao_boi_id = ?)
                ORDER BY m.id DESC
                """, (rs, n) -> {
            Instant het = rs.getTimestamp("het_han").toInstant();
            int da = rs.getInt("so_lan_da_dung"), toiDa = rs.getInt("so_lan_toi_da");
            String tt = rs.getTimestamp("thu_hoi_luc") != null ? "DA_THU_HOI" : het.isBefore(now.toInstant()) ? "HET_HAN" : da >= toiDa ? "DUNG_HET" : "CON_DUNG";
            return new Dong(rs.getLong("id"), rs.getString("ma_cuoi"), rs.getString("vai_tro"), rs.getObject("toa_nha_id", Long.class), rs.getString("ten_toa"),
                    rs.getObject("nguoi_thue_id", Long.class), rs.getString("ten_nt"), da, toiDa, het, tt, rs.getString("nguoi_tao"),
                    rs.getBoolean("can_duyet"), rs.getString("ghi_chu"));
        }, nd.toChucId(), nd.vaiTro().name(), nd.id());
    }

    @Transactional
    public void thuHoi(NguoiDung nd, long id) {
        if (nd == null || (nd.vaiTro() != VaiTro.CHU && nd.vaiTro() != VaiTro.QUAN_LY)) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        int n = jdbc.update("""
                UPDATE MA_THAM_GIA SET thu_hoi_luc = COALESCE(thu_hoi_luc, ?)
                WHERE id = ? AND to_chuc_id = ? AND email_rang_buoc IS NULL AND (? = 'CHU' OR tao_boi_id = ?)
                """, Timestamp.from(clock.instant()), id, nd.toChucId(), nd.vaiTro().name(), nd.id());
        if (n == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        nhatKy.ghi(nd.id(), "THU_HOI_MA_THAM_GIA", "MA_THAM_GIA:" + id, null, null);
    }

    // ---- phía người nhập mã ----

    private void kiemTraGioiHanDoan(long taiKhoanId) {
        ArrayDeque<Instant> d = lanSai.computeIfAbsent(taiKhoanId, k -> new ArrayDeque<>());
        synchronized (d) {
            Instant moc = clock.instant().minus(CUA_SO_SAI);
            while (!d.isEmpty() && d.peekFirst().isBefore(moc)) d.pollFirst();
            if (d.size() >= SAI_TOI_DA) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Thử lại sau");
        }
    }

    private ResponseStatusException khongDungDuoc(long taiKhoanId) {
        ArrayDeque<Instant> d = lanSai.computeIfAbsent(taiKhoanId, k -> new ArrayDeque<>());
        synchronized (d) {
            d.addLast(clock.instant()); // chỉ lần trả 404 mới trừ; bộ nhớ nên không bị rollback theo transaction
        }
        return new ResponseStatusException(HttpStatus.NOT_FOUND, KHONG_DUNG_DUOC);
    }

    /** Mã còn dùng được cho tài khoản này; mọi lý do không dùng được -> cùng một 404. {@code khoa}: khoá hàng mã cho tới hết transaction. */
    private MaHopLe tim(TaiKhoan tk, String maTho, boolean khoa) {
        kiemTraGioiHanDoan(tk.id());
        String ma = chuanHoa(maTho);
        MaHopLe m = ma.isEmpty() ? null : jdbc.query("""
                SELECT m.id, m.to_chuc_id, tc.ten, m.vai_tro, m.toa_nha_id, m.nguoi_thue_id, m.can_duyet, m.tao_boi_id
                FROM MA_THAM_GIA m JOIN TO_CHUC tc ON tc.id = m.to_chuc_id
                WHERE m.ma_hash = ? AND m.thu_hoi_luc IS NULL AND m.het_han > ? AND m.so_lan_da_dung < m.so_lan_toi_da AND tc.trang_thai = 'HOAT_DONG'
                  AND (m.email_rang_buoc IS NULL OR lower(m.email_rang_buoc) = ?)
                """ + (khoa ? " FOR UPDATE OF m" : ""),
                (rs, n) -> new MaHopLe(rs.getLong(1), rs.getLong(2), rs.getString(3), rs.getString(4), rs.getObject(5, Long.class),
                        rs.getObject(6, Long.class), rs.getBoolean(7), rs.getLong(8)),
                sha256(ma), Timestamp.from(clock.instant()), tk.email() == null ? "" : tk.email().toLowerCase(Locale.ROOT)).stream().findFirst().orElse(null);
        if (m == null) throw khongDungDuoc(tk.id());
        return m;
    }

    @Transactional(readOnly = true)
    public XemTruoc xem(TaiKhoan tk, String ma) {
        MaHopLe m = tim(tk, ma, false);
        String tenToa = m.toaNhaId() == null ? null : jdbc.queryForObject("SELECT ten FROM TOA_NHA WHERE id = ?", String.class, m.toaNhaId());
        String phong = null, hoTenChe = null;
        if (m.nguoiThueId() != null) {
            hoTenChe = cheTen(jdbc.queryForObject("SELECT ho_ten FROM NGUOI_THUE WHERE id = ?", String.class, m.nguoiThueId()));
            var p = jdbc.query("""
                    SELECT p.so_phong, t.ten FROM HOP_DONG hd JOIN PHONG p ON p.id = hd.phong_id JOIN TOA_NHA t ON t.id = p.toa_nha_id
                    WHERE hd.nguoi_thue_id = ? OR EXISTS (SELECT 1 FROM NGUOI_O_CUNG noc WHERE noc.hop_dong_id = hd.id AND noc.nguoi_thue_id = ?)
                    ORDER BY hd.ngay_bat_dau DESC LIMIT 1
                    """, (rs, n) -> new String[]{rs.getString(1), rs.getString(2)}, m.nguoiThueId(), m.nguoiThueId()).stream().findFirst().orElse(null);
            if (p != null) {
                phong = p[0];
                tenToa = p[1];
            }
        }
        return new XemTruoc(m.tenToChuc(), m.vaiTro(), tenToa, phong, hoTenChe, m.canDuyet());
    }

    /** "Nguyễn Văn An" -> "N*** V** A*": người nhập tự nhận ra mình mà không lộ tên đầy đủ. */
    static String cheTen(String ten) {
        StringBuilder sb = new StringBuilder();
        for (String w : ten.trim().split("\\s+")) {
            if (!sb.isEmpty()) sb.append(' ');
            sb.append(w.charAt(0)).append("*".repeat(Math.min(w.length() - 1, 3)));
        }
        return sb.toString();
    }

    /** Một transaction, khoá hàng mã: hai request cùng lúc với mã dùng một lần chỉ một request tạo được thành viên. */
    @Transactional
    public KetQuaThamGia thamGia(TaiKhoan tk, String ma) {
        MaHopLe m = tim(tk, ma, true);
        if (thanhVien.daLaThanhVien(tk.id(), m.toChucId())) throw new ResponseStatusException(HttpStatus.CONFLICT, "Bạn đã ở tổ chức này");
        if (m.nguoiThueId() != null && thanhVien.hoSoDaCoNguoiNhan(m.nguoiThueId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Hồ sơ này đã có người nhận, hỏi quản lý");
        }
        String trangThai = m.canDuyet() ? "CHO_DUYET" : "HOAT_DONG";
        long id = thanhVien.taoThanhVien(tk.id(), m.toChucId(), m.vaiTro(), m.toaNhaId(), m.nguoiThueId(), trangThai, m.id(), m.taoBoiId());
        jdbc.update("UPDATE MA_THAM_GIA SET so_lan_da_dung = so_lan_da_dung + 1 WHERE id = ?", m.id());
        // người làm = người tạo mã: hàng nhật ký append-only không được trỏ vào thành viên có thể bị từ chối (xoá) sau này
        nhatKy.ghi(m.taoBoiId(), "THAM_GIA_TO_CHUC", "NGUOI_DUNG:" + id, null, "taiKhoan=" + tk.id() + ";trangThai=" + trangThai);
        if (trangThai.equals("CHO_DUYET")) return new KetQuaThamGia(trangThai, null, null);
        DangNhapResponse dn = xacThuc.phanHoi(nguoiDungRepo.findThanhVienChoXacThuc(id).orElseThrow());
        return new KetQuaThamGia(trangThai, dn.token(), dn.dangChon());
    }
}
