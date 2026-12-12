package com.prj1.ccm.thanhvien;

import com.prj1.ccm.auth.DangNhapResponse;
import com.prj1.ccm.auth.MaDungMotLanService;
import com.prj1.ccm.auth.NguoiDungRepository;
import com.prj1.ccm.auth.TaiKhoanService;
import com.prj1.ccm.auth.XacThucService;
import com.prj1.ccm.dongho.DongHoNghiepVu;
import com.prj1.ccm.email.MauThu;
import com.prj1.ccm.email.ThuBatDongBo;
import com.prj1.ccm.nguoidung.NguoiDung;
import com.prj1.ccm.nguoidung.VaiTro;
import com.prj1.ccm.nguoithue.NhatKyThaoTacRepository;
import com.prj1.ccm.thamgia.MaThamGiaService;
import com.prj1.ccm.toanha.PhanQuyenToaService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/** Thành viên của tổ chức: danh sách, mời bằng email, duyệt/khoá/đổi toà, lời mời phía người được mời (spec §4.2, §4.3). */
@Service
public class ThanhVienService {
    private static final Duration HAN_MOI = Duration.ofDays(7);
    private static final Duration HAN_CAP_LAI = Duration.ofHours(72);
    private static final Set<String> TRANG_THAI = Set.of("HOAT_DONG", "BI_KHOA", "CHO_NHAN", "CHO_DUYET");

    public record Dong(Long id, String hoTen, String emailChe, String vaiTro, List<Long> toaNhaIds, String trangThai,
                       String nguoiMoi, boolean laChinhMinh) {
    }

    private final JdbcTemplate jdbc;
    private final PhanQuyenToaService phanQuyen;
    private final NhatKyThaoTacRepository nhatKy;
    private final MaDungMotLanService maMotLan;
    private final MauThu mauThu;
    private final ThuBatDongBo thu;
    private final XacThucService xacThuc;
    private final NguoiDungRepository nguoiDungRepo;
    private final Clock clock;

    public ThanhVienService(JdbcTemplate jdbc, PhanQuyenToaService phanQuyen, NhatKyThaoTacRepository nhatKy,
                            MaDungMotLanService maMotLan, MauThu mauThu, ThuBatDongBo thu, XacThucService xacThuc,
                            NguoiDungRepository nguoiDungRepo, Clock clock) {
        this.jdbc = jdbc;
        this.phanQuyen = phanQuyen;
        this.nhatKy = nhatKy;
        this.maMotLan = maMotLan;
        this.mauThu = mauThu;
        this.thu = thu;
        this.xacThuc = xacThuc;
        this.nguoiDungRepo = nguoiDungRepo;
        this.clock = DongHoNghiepVu.gioThat(clock);
    }

    public static String cheEmail(String email) {
        if (email == null) return null;
        int a = email.indexOf('@');
        return a <= 0 ? "***" : email.charAt(0) + "***" + email.substring(a);
    }

    private static void chiChu(NguoiDung nd) {
        if (nd == null || nd.vaiTro() != VaiTro.CHU) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    }

    // ---- dùng chung với mã tham gia ----

    /** Người tạo mã/lời mời phải là CHU, hoặc QL chỉ với NGUOI_THUE có hồ sơ ở toà được giao (spec §4.1). Toà/hồ sơ khác tổ chức -> 404. */
    public void kiemTraPhamVi(NguoiDung nd, String vaiTro, Long toaNhaId, Long nguoiThueId) {
        if (nd == null || (nd.vaiTro() != VaiTro.CHU && nd.vaiTro() != VaiTro.QUAN_LY)) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        if (vaiTro == null || !Set.of("QUAN_LY", "THO", "NGUOI_THUE").contains(vaiTro)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vai trò không hợp lệ");
        if (nd.vaiTro() == VaiTro.QUAN_LY && !vaiTro.equals("NGUOI_THUE")) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        if (vaiTro.equals("QUAN_LY") != (toaNhaId != null) || vaiTro.equals("NGUOI_THUE") != (nguoiThueId != null)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Toà nhà / hồ sơ người thuê không khớp với vai trò");
        }
        if (toaNhaId != null) phanQuyen.kiemTraCungToChuc(nd, toChucCua("TOA_NHA", toaNhaId));
        if (nguoiThueId != null) {
            phanQuyen.kiemTraCungToChuc(nd, toChucCua("NGUOI_THUE", nguoiThueId));
            if (nd.vaiTro() == VaiTro.QUAN_LY && !hoSoTrongToaDuocGiao(nd.id(), nguoiThueId)) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
    }

    private Long toChucCua(String bang, long id) {
        return jdbc.query("SELECT to_chuc_id FROM " + bang + " WHERE id = ?", (rs, n) -> rs.getLong(1), id).stream().findFirst().orElse(null);
    }

    private boolean hoSoTrongToaDuocGiao(long nguoiDungId, long nguoiThueId) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM HOP_DONG hd JOIN PHONG p ON p.id = hd.phong_id
                               JOIN PHAN_QUYEN_TOA pq ON pq.toa_nha_id = p.toa_nha_id AND pq.nguoi_dung_id = ?
                               WHERE hd.nguoi_thue_id = ?
                                  OR EXISTS (SELECT 1 FROM NGUOI_O_CUNG noc WHERE noc.hop_dong_id = hd.id AND noc.nguoi_thue_id = ?))
                """, Boolean.class, nguoiDungId, nguoiThueId, nguoiThueId));
    }

    public boolean hoSoDaCoNguoiNhan(long nguoiThueId) {
        return Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM NGUOI_DUNG WHERE nguoi_thue_id = ?)", Boolean.class, nguoiThueId));
    }

    public boolean daLaThanhVien(long taiKhoanId, long toChucId) {
        return Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM NGUOI_DUNG WHERE tai_khoan_id = ? AND to_chuc_id = ?)",
                Boolean.class, taiKhoanId, toChucId));
    }

    /** Tạo thành viên (thông tin hiển thị chép từ tài khoản) + quyền toà nếu có; trả id. Người gọi đã kiểm trùng. */
    public long taoThanhVien(long taiKhoanId, long toChucId, String vaiTro, Long toaNhaId, Long nguoiThueId,
                             String trangThai, Long maThamGiaId, Long moiBoiId) {
        long id = jdbc.queryForObject("""
                INSERT INTO NGUOI_DUNG(tai_khoan_id, to_chuc_id, ho_ten, so_dien_thoai, vai_tro, trang_thai, nguoi_thue_id, ma_tham_gia_id, moi_boi_id)
                SELECT id, ?, ho_ten, so_dien_thoai, ?, ?, ?, ?, ? FROM TAI_KHOAN WHERE id = ? RETURNING id
                """, Long.class, toChucId, vaiTro, trangThai, nguoiThueId, maThamGiaId, moiBoiId, taiKhoanId);
        if (toaNhaId != null) jdbc.update("INSERT INTO PHAN_QUYEN_TOA(nguoi_dung_id, toa_nha_id) VALUES (?, ?)", id, toaNhaId);
        return id;
    }

    // ---- danh sách ----

    /** Lời mời chưa nhận hiện cùng một dạng (không id, không họ tên) dù email đã có tài khoản hay chưa (spec §4.3, E7). */
    @Transactional(readOnly = true)
    public List<Dong> danhSach(NguoiDung nd, String trangThai) {
        chiChu(nd);
        if (trangThai != null && !TRANG_THAI.contains(trangThai)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Trạng thái không hợp lệ");
        List<Object[]> hang = new ArrayList<>(); // {thoiGian, Dong}
        jdbc.query("""
                SELECT nd.id, nd.ho_ten, tk.email, nd.vai_tro, nd.trang_thai, moi.ho_ten AS nguoi_moi, nd.tham_gia_luc,
                       COALESCE((SELECT array_agg(pq.toa_nha_id ORDER BY pq.toa_nha_id) FROM PHAN_QUYEN_TOA pq WHERE pq.nguoi_dung_id = nd.id), '{}') AS toa
                FROM NGUOI_DUNG nd JOIN TAI_KHOAN tk ON tk.id = nd.tai_khoan_id LEFT JOIN NGUOI_DUNG moi ON moi.id = nd.moi_boi_id
                WHERE nd.to_chuc_id = ?
                """, rs -> {
            boolean choNhan = rs.getString("trang_thai").equals("CHO_NHAN");
            Dong d = new Dong(choNhan ? null : rs.getLong("id"), choNhan ? null : rs.getString("ho_ten"), cheEmail(rs.getString("email")),
                    rs.getString("vai_tro"), idList(rs.getArray("toa")), rs.getString("trang_thai"), rs.getString("nguoi_moi"),
                    rs.getLong("id") == nd.id());
            hang.add(new Object[]{rs.getTimestamp("tham_gia_luc"), d});
        }, nd.toChucId());
        jdbc.query("""
                SELECT m.email_rang_buoc, m.vai_tro, m.toa_nha_id, moi.ho_ten AS nguoi_moi, m.tao_luc
                FROM MA_THAM_GIA m JOIN NGUOI_DUNG moi ON moi.id = m.tao_boi_id
                WHERE m.to_chuc_id = ? AND m.email_rang_buoc IS NOT NULL AND m.thu_hoi_luc IS NULL AND m.het_han > ? AND m.so_lan_da_dung < m.so_lan_toi_da
                """, rs -> {
            long toa = rs.getLong("toa_nha_id");
            List<Long> toaIds = rs.wasNull() ? List.of() : List.of(toa);
            hang.add(new Object[]{rs.getTimestamp("tao_luc"), new Dong(null, null, cheEmail(rs.getString("email_rang_buoc")), rs.getString("vai_tro"),
                    toaIds, "CHO_NHAN", rs.getString("nguoi_moi"), false)});
        }, nd.toChucId(), Timestamp.from(clock.instant()));
        return hang.stream().sorted(Comparator.comparing(h -> (Timestamp) h[0])).map(h -> (Dong) h[1])
                .filter(d -> trangThai == null || d.trangThai().equals(trangThai)).toList();
    }

    private static List<Long> idList(java.sql.Array a) throws java.sql.SQLException {
        return java.util.Arrays.stream((Object[]) a.getArray()).map(o -> ((Number) o).longValue()).toList();
    }

    // ---- mời bằng email ----

    /** Luôn trả bình thường (người gọi trả 202 cùng thân) dù email có tài khoản hay không; mọi kiểm tra trước đó không phụ thuộc email. */
    @Transactional
    public void moi(NguoiDung nd, String emailTho, String vaiTro, Long toaNhaId, Long nguoiThueId) {
        kiemTraPhamVi(nd, vaiTro, toaNhaId, nguoiThueId);
        String email = TaiKhoanService.chuanHoaEmail(emailTho);
        if (nguoiThueId != null && hoSoDaCoNguoiNhan(nguoiThueId)) return;
        var tk = jdbc.query("SELECT id, trang_thai FROM TAI_KHOAN WHERE lower(email) = ?", (rs, n) -> new Object[]{rs.getLong(1), rs.getString(2)}, email)
                .stream().findFirst().orElse(null);
        String nguoiMoi = nd.hoTen();
        String tenToChuc = nguoiDungRepo.tenToChuc(nd.toChucId());
        String vai = VaiTro.valueOf(vaiTro).tenHienThi();
        if (tk != null && tk[1].equals("HOAT_DONG")) {
            if (daLaThanhVien((Long) tk[0], nd.toChucId())) return;
            taoThanhVien((Long) tk[0], nd.toChucId(), vaiTro, toaNhaId, nguoiThueId, "CHO_NHAN", null, nd.id());
            thu.gui(mauThu.moiDaCoTaiKhoan(email, nguoiMoi, vai, tenToChuc));
        } else {
            MaThamGiaService.Moi ma = MaThamGiaService.sinhMa();
            jdbc.update("""
                    INSERT INTO MA_THAM_GIA(to_chuc_id, ma_hash, ma_cuoi, vai_tro, toa_nha_id, nguoi_thue_id, email_rang_buoc, can_duyet, so_lan_toi_da, het_han, tao_boi_id)
                    VALUES (?, ?, ?, ?, ?, ?, ?, FALSE, 1, ?, ?)
                    """, nd.toChucId(), ma.hash(), ma.cuoi(), vaiTro, toaNhaId, nguoiThueId, email,
                    Timestamp.from(clock.instant().plus(HAN_MOI)), nd.id());
            thu.gui(mauThu.moiChuaCoTaiKhoan(email, nguoiMoi, vai, tenToChuc));
        }
        nhatKy.ghi(nd.id(), "MOI_THANH_VIEN", "TO_CHUC:" + nd.toChucId(), null, "vaiTro=" + vaiTro);
    }

    // ---- thao tác trên thành viên (CHU) ----

    private record Hang(long id, Long toChucId, String vaiTro, String trangThai, long taiKhoanId, Long nguoiThueId) {
    }

    private Hang lay(NguoiDung nd, long id) {
        chiChu(nd);
        Hang h = jdbc.query("SELECT id, to_chuc_id, vai_tro, trang_thai, tai_khoan_id, nguoi_thue_id FROM NGUOI_DUNG WHERE id = ? FOR UPDATE",
                (rs, n) -> new Hang(rs.getLong(1), rs.getObject(2, Long.class), rs.getString(3), rs.getString(4), rs.getLong(5), rs.getObject(6, Long.class)), id)
                .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        phanQuyen.kiemTraCungToChuc(nd, h.toChucId());
        return h;
    }

    private void xoa(long id) {
        jdbc.update("DELETE FROM PHAN_QUYEN_TOA WHERE nguoi_dung_id = ?", id);
        jdbc.update("DELETE FROM NGUOI_DUNG WHERE id = ?", id);
    }

    @Transactional
    public void duyet(NguoiDung nd, long id) {
        Hang h = lay(nd, id);
        if (!h.trangThai().equals("CHO_DUYET")) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        jdbc.update("UPDATE NGUOI_DUNG SET trang_thai = 'HOAT_DONG' WHERE id = ?", id);
        nhatKy.ghi(nd.id(), "DUYET_THANH_VIEN", "NGUOI_DUNG:" + id, "CHO_DUYET", "HOAT_DONG");
    }

    @Transactional
    public void tuChoi(NguoiDung nd, long id) {
        Hang h = lay(nd, id);
        if (!h.trangThai().equals("CHO_DUYET")) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        xoa(id);
        nhatKy.ghi(nd.id(), "TU_CHOI_THANH_VIEN", "NGUOI_DUNG:" + id, "CHO_DUYET", null);
    }

    /** Chỉ thành viên QUAN_LY có quyền toà; đổi toà tăng phiên bản token (spec §1.4). */
    @Transactional
    public void doiToa(NguoiDung nd, long id, List<Long> toaNhaIds) {
        Hang h = lay(nd, id);
        if (!h.vaiTro().equals("QUAN_LY") || toaNhaIds == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ đổi toà cho quản lý");
        Set<Long> moi = new LinkedHashSet<>(toaNhaIds);
        if (moi.contains(null)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        for (Long toa : moi) phanQuyen.kiemTraCungToChuc(nd, toChucCua("TOA_NHA", toa));
        List<Long> cu = jdbc.queryForList("SELECT toa_nha_id FROM PHAN_QUYEN_TOA WHERE nguoi_dung_id = ? ORDER BY 1", Long.class, id);
        jdbc.update("DELETE FROM PHAN_QUYEN_TOA WHERE nguoi_dung_id = ?", id);
        for (Long toa : moi) jdbc.update("INSERT INTO PHAN_QUYEN_TOA(nguoi_dung_id, toa_nha_id) VALUES (?, ?)", id, toa);
        jdbc.update("UPDATE NGUOI_DUNG SET phien_ban_token = phien_ban_token + 1 WHERE id = ?", id);
        nhatKy.ghi(nd.id(), "DOI_TOA_THANH_VIEN", "NGUOI_DUNG:" + id, "toaNhaIds=" + cu, "toaNhaIds=" + moi);
    }

    @Transactional
    public void khoa(NguoiDung nd, long id, boolean khoa) {
        Hang h = lay(nd, id);
        if (khoa && h.id() == nd.id()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể khoá chính mình");
        String tu = khoa ? "HOAT_DONG" : "BI_KHOA", den = khoa ? "BI_KHOA" : "HOAT_DONG";
        if (!h.trangThai().equals(tu)) throw new ResponseStatusException(HttpStatus.CONFLICT, "Trạng thái hiện tại không cho phép");
        jdbc.update("UPDATE NGUOI_DUNG SET trang_thai = ?, phien_ban_token = phien_ban_token + 1 WHERE id = ?", den, id);
        nhatKy.ghi(nd.id(), "KHOA_THANH_VIEN", "NGUOI_DUNG:" + id, tu, den);
    }

    /** Chỉ tài khoản cũ không email mà mọi thành viên đều ở tổ chức người cấp (spec §3); CHU, hoặc QL với người thuê ở toà được giao. */
    @Transactional
    public String capLaiMatKhau(NguoiDung nd, long id) {
        if (nd == null || (nd.vaiTro() != VaiTro.CHU && nd.vaiTro() != VaiTro.QUAN_LY)) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        Hang h = jdbc.query("SELECT id, to_chuc_id, vai_tro, trang_thai, tai_khoan_id, nguoi_thue_id FROM NGUOI_DUNG WHERE id = ?",
                (rs, n) -> new Hang(rs.getLong(1), rs.getObject(2, Long.class), rs.getString(3), rs.getString(4), rs.getLong(5), rs.getObject(6, Long.class)), id)
                .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        phanQuyen.kiemTraCungToChuc(nd, h.toChucId());
        if (nd.vaiTro() == VaiTro.QUAN_LY && (h.nguoiThueId() == null || !hoSoTrongToaDuocGiao(nd.id(), h.nguoiThueId()))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        boolean duDieuKien = Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT (tk.email IS NULL AND tk.trang_thai = 'HOAT_DONG'
                        AND NOT EXISTS (SELECT 1 FROM NGUOI_DUNG o WHERE o.tai_khoan_id = tk.id AND o.to_chuc_id IS DISTINCT FROM ?))
                FROM TAI_KHOAN tk WHERE tk.id = ?
                """, Boolean.class, nd.toChucId(), h.taiKhoanId()));
        if (!duDieuKien) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        String token = maMotLan.tao(h.taiKhoanId(), MaDungMotLanService.DAT_LAI_MAT_KHAU, HAN_CAP_LAI, nd.id());
        nhatKy.ghi(nd.id(), "CAP_LAI_MAT_KHAU", "NGUOI_DUNG:" + id, null, null);
        return mauThu.lienKet("/dat-lai-mat-khau", token);
    }

    // ---- phía người được mời ----

    private void layLoiMoi(long taiKhoanId, long id) {
        Boolean ok = jdbc.query("""
                SELECT TRUE FROM NGUOI_DUNG nd JOIN TO_CHUC tc ON tc.id = nd.to_chuc_id
                WHERE nd.id = ? AND nd.tai_khoan_id = ? AND nd.trang_thai = 'CHO_NHAN' AND tc.trang_thai = 'HOAT_DONG' FOR UPDATE OF nd
                """, (rs, n) -> rs.getBoolean(1), id, taiKhoanId).stream().findFirst().orElse(null);
        if (ok == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }

    @Transactional
    public DangNhapResponse nhanLoiMoi(long taiKhoanId, long id) {
        layLoiMoi(taiKhoanId, id);
        jdbc.update("UPDATE NGUOI_DUNG SET trang_thai = 'HOAT_DONG' WHERE id = ?", id);
        nhatKy.ghi(id, "NHAN_LOI_MOI", "NGUOI_DUNG:" + id, "CHO_NHAN", "HOAT_DONG");
        return xacThuc.phanHoi(nguoiDungRepo.findThanhVienChoXacThuc(id).orElseThrow());
    }

    @Transactional
    public void tuChoiLoiMoi(long taiKhoanId, long id) {
        layLoiMoi(taiKhoanId, id);
        xoa(id);
    }
}
