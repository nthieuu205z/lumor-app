package com.prj1.ccm.payos;

import com.prj1.ccm.nguoidung.NguoiDung;
import com.prj1.ccm.nguoidung.VaiTro;
import com.prj1.ccm.toanha.PhanQuyenToaService;
import com.prj1.ccm.toanha.ToaNha;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Set;

/** Tra cứu chỉ-đọc danh sách & chi tiết đơn thanh toán payOS cho Chủ và Quản lý theo đúng phạm vi toà nhà. */
@Service
public class DonThanhToanService {
    private static final Set<String> TRANG_THAI_HOP_LE = Set.of(
            "CHO", "DA_NHAN", "DA_NHAN_MOT_PHAN", "CAN_XU_LY", "HET_HAN", "HUY"
    );
    private static final String NGUON_DON = """
            FROM YEU_CAU_THANH_TOAN_PAYOS y
            LEFT JOIN HOA_DON hd ON hd.id = y.hoa_don_id AND hd.to_chuc_id = y.to_chuc_id
            JOIN HOP_DONG h ON h.id = COALESCE(y.hop_dong_id, hd.hop_dong_id)
            JOIN NGUOI_THUE nt ON nt.id = h.nguoi_thue_id AND nt.to_chuc_id = y.to_chuc_id
            JOIN PHONG p ON p.id = h.phong_id
            JOIN TOA_NHA tn ON tn.id = p.toa_nha_id AND tn.to_chuc_id = y.to_chuc_id
            JOIN NGUOI_DUNG nd ON nd.id = y.nguoi_tao_id AND nd.to_chuc_id = y.to_chuc_id
            """;

    public record TongDemDto(long cho, long daNhan, long daNhanMotPhan, long canXuLy, long hetHan, long huy, long tong) {
    }

    public record DonThanhToanTomTatDto(
            long id,
            long orderCode,
            String tenKhach,
            String soPhong,
            long toaNhaId,
            String tenToaNha,
            String nguoiTaoTen,
            String nguoiTaoVaiTro,
            String soTienYeuCau,
            String soTienDaNhan,
            String trangThai,
            int soHoaDon,
            Instant taoLuc,
            boolean giaLap
    ) {
    }

    public record DanhSachDonThanhToanDto(
            TongDemDto tongDem,
            List<DonThanhToanTomTatDto> cacDon,
            long tongSo,
            int trang,
            int kichThuoc,
            int tongTrang
    ) {
    }

    public record HoaDonTrongDonDto(
            long hoaDonId,
            String maHoaDon,
            Integer thang,
            Integer nam,
            String trangThaiHoaDon,
            String soTienDuThu,
            String soTienDaGhi,
            String trangThaiPhanBo,
            String lyDo,
            Long thanhToanId,
            String maBienLai
    ) {
    }

    public record ChiTietDonThanhToanDto(
            long id,
            long orderCode,
            String trangThai,
            String tenKhach,
            String soPhong,
            long toaNhaId,
            String tenToaNha,
            String nguoiTaoTen,
            String nguoiTaoVaiTro,
            String soTienYeuCau,
            String soTienNganHangBaoNhan,
            String soTienDaGhiThu,
            String soTienVaoSoDu,
            Long hopDongCocId,
            String soTienGhiSoCoc,
            boolean coChiTietPhanBoXacMinh,
            String lyDoCanXuLy,
            Instant taoLuc,
            Instant hetHanLuc,
            List<HoaDonTrongDonDto> hoaDon,
            boolean giaLap
    ) {
    }

    private final JdbcTemplate jdbc;
    private final PhanQuyenToaService phanQuyenToa;
    private final PayosRepository payosRepo;

    DonThanhToanService(JdbcTemplate jdbc, PhanQuyenToaService phanQuyenToa, PayosRepository payosRepo) {
        this.jdbc = jdbc;
        this.phanQuyenToa = phanQuyenToa;
        this.payosRepo = payosRepo;
    }

    public DanhSachDonThanhToanDto danhSach(
            NguoiDung nguoiDung,
            String q,
            String trangThai,
            Long toaNhaId,
            LocalDate tuNgay,
            LocalDate denNgay,
            int trang,
            int kichThuoc
    ) {
        kiemTraVaiTroNhanVien(nguoiDung);
        int page = Math.max(0, trang);
        int size = Math.min(100, Math.max(1, kichThuoc));
        String tt = chuanHoaTrangThai(trangThai);
        List<Long> toaIds = phamViToaIds(nguoiDung, toaNhaId);
        if (toaIds.isEmpty()) {
            return new DanhSachDonThanhToanDto(new TongDemDto(0, 0, 0, 0, 0, 0, 0), List.of(), 0, page, size, 0);
        }

        // Điều kiện chung (tổ chức + toà + ngày tạo theo giờ VN) cho tổng đếm và lọc danh sách
        StringBuilder whereChung = new StringBuilder(" WHERE y.to_chuc_id = ? AND p.toa_nha_id IN (")
                .append(dauHoi(toaIds.size())).append(")");
        var argsChung = new ArrayList<Object>();
        argsChung.add(nguoiDung.toChucId());
        argsChung.addAll(toaIds);
        if (tuNgay != null) {
            whereChung.append(" AND (y.tao_luc AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= ?");
            argsChung.add(java.sql.Date.valueOf(tuNgay));
        }
        if (denNgay != null) {
            whereChung.append(" AND (y.tao_luc AT TIME ZONE 'Asia/Ho_Chi_Minh')::date <= ?");
            argsChung.add(java.sql.Date.valueOf(denNgay));
        }

        String tuKhoa = q == null ? "" : q.trim();
        if (tuKhoa.startsWith("#")) tuKhoa = tuKhoa.substring(1).trim();
        StringBuilder whereLoc = new StringBuilder(whereChung);
        var argsLoc = new ArrayList<Object>(argsChung);
        if (!tuKhoa.isEmpty()) {
            String pat = "%" + tuKhoa + "%";
            whereLoc.append(" AND (CAST(y.order_code AS TEXT) ILIKE ? OR nt.ho_ten ILIKE ? OR p.so_phong ILIKE ?)");
            argsLoc.add(pat);
            argsLoc.add(pat);
            argsLoc.add(pat);
        }
        if (tt != null) {
            whereLoc.append(" AND y.trang_thai = ?");
            argsLoc.add(tt);
        }


        TongDemDto tongDem = jdbc.queryForObject("""
                SELECT
                    COUNT(*) FILTER (WHERE y.trang_thai = 'CHO'),
                    COUNT(*) FILTER (WHERE y.trang_thai = 'DA_NHAN'),
                    COUNT(*) FILTER (WHERE y.trang_thai = 'DA_NHAN_MOT_PHAN'),
                    COUNT(*) FILTER (WHERE y.trang_thai = 'CAN_XU_LY'),
                    COUNT(*) FILTER (WHERE y.trang_thai = 'HET_HAN'),
                    COUNT(*) FILTER (WHERE y.trang_thai = 'HUY'),
                    COUNT(*)
                """ + NGUON_DON + whereChung, (rs, i) -> new TongDemDto(
                rs.getLong(1), rs.getLong(2), rs.getLong(3), rs.getLong(4), rs.getLong(5), rs.getLong(6), rs.getLong(7)
        ), argsChung.toArray());

        Long tongSoObj = jdbc.queryForObject("SELECT COUNT(*) " + NGUON_DON + whereLoc, Long.class, argsLoc.toArray());
        long tongSo = tongSoObj == null ? 0 : tongSoObj;
        int tongTrang = (int) ((tongSo + size - 1) / size);

        var argsPage = new ArrayList<Object>(argsLoc);
        argsPage.add(size);
        argsPage.add((long) page * size);

        List<DonThanhToanTomTatDto> cacDon = jdbc.query("""
                SELECT y.id, y.order_code, nt.ho_ten, p.so_phong, tn.id, tn.ten,
                       nd.ho_ten, nd.vai_tro, y.so_tien,
                       COALESCE((SELECT SUM(g.so_tien) FROM PAYOS_GIAO_DICH g WHERE g.yeu_cau_id = y.id AND g.to_chuc_id = y.to_chuc_id AND g.ket_qua IN ('DA_GHI', 'CAN_XU_LY')), 0),
                       y.trang_thai,
                       CASE WHEN y.hop_dong_id IS NOT NULL THEN 0 ELSE
                           GREATEST(1, (SELECT COUNT(*) FROM YEU_CAU_PAYOS_HOA_DON l WHERE l.yeu_cau_id = y.id AND l.to_chuc_id = y.to_chuc_id)) END,
                       y.tao_luc,
                """ + PayosGiaLapService.DAU_GIA_LAP_SQL + " " + NGUON_DON + whereLoc + " ORDER BY y.tao_luc DESC, y.id DESC LIMIT ? OFFSET ?", (rs, i) -> new DonThanhToanTomTatDto(
                rs.getLong(1),
                rs.getLong(2),
                rs.getString(3),
                rs.getString(4),
                rs.getLong(5),
                rs.getString(6),
                rs.getString(7),
                rs.getString(8),
                rs.getBigDecimal(9).setScale(2).toPlainString(),
                rs.getBigDecimal(10).setScale(2).toPlainString(),
                rs.getString(11),
                rs.getInt(12),
                rs.getObject(13, OffsetDateTime.class).toInstant(), rs.getBoolean(14)
        ), argsPage.toArray());

        return new DanhSachDonThanhToanDto(tongDem, cacDon, tongSo, page, size, tongTrang);
    }

    public ChiTietDonThanhToanDto chiTiet(NguoiDung nguoiDung, long orderCode) {
        kiemTraVaiTroNhanVien(nguoiDung);
        var row = jdbc.query("""
                SELECT y.id, y.order_code, y.trang_thai, nt.ho_ten, p.so_phong, tn.id, tn.ten,
                       nd.ho_ten, nd.vai_tro, y.so_tien,
                       COALESCE((SELECT SUM(g.so_tien) FROM PAYOS_GIAO_DICH g WHERE g.yeu_cau_id = y.id AND g.to_chuc_id = y.to_chuc_id AND g.ket_qua IN ('DA_GHI', 'CAN_XU_LY')), 0),
                       y.ly_do_can_xu_ly, y.tao_luc, y.het_han_luc, y.hop_dong_id,
                """ + PayosGiaLapService.DAU_GIA_LAP_SQL + " " + NGUON_DON + """
                WHERE y.order_code = ? AND y.to_chuc_id = ?
                """, (rs, i) -> new Object[]{
                rs.getLong(1), rs.getLong(2), rs.getString(3), rs.getString(4), rs.getString(5), rs.getLong(6),
                rs.getString(7), rs.getString(8), rs.getString(9), rs.getBigDecimal(10), rs.getBigDecimal(11),
                rs.getString(12), rs.getObject(13, OffsetDateTime.class).toInstant(), rs.getObject(14, OffsetDateTime.class).toInstant(), rs.getObject(15, Long.class), rs.getBoolean(16)
        }, orderCode, nguoiDung.toChucId()).stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));

        long yeuCauId = (Long) row[0];
        long toaNhaId = (Long) row[5];
        phanQuyenToa.layToaNhaNeuNhanVienDuocXem(nguoiDung, toaNhaId);

        var hoaDonList = payosRepo.hoaDonTrongYeuCau(yeuCauId);
        var chiTietList = payosRepo.chiTietPhanBo(yeuCauId);
        boolean coChiTietXacMinh = !chiTietList.isEmpty();
        Long hopDongCocId = (Long) row[14];

        var daGhiTheoHd = new HashMap<Long, BigDecimal>();
        var chiTietCuoiTheoHd = new HashMap<Long, PayosRepository.ChiTietPhanBo>();
        BigDecimal tongDaGhi = BigDecimal.ZERO;
        for (var ct : chiTietList) {
            chiTietCuoiTheoHd.put(ct.hoaDonId(), ct);
            if ("DA_GHI".equals(ct.trangThai())) {
                daGhiTheoHd.merge(ct.hoaDonId(), ct.soTienDaGhi(), BigDecimal::add);
                tongDaGhi = tongDaGhi.add(ct.soTienDaGhi());
            }
        }

        var hoaDonDto = new ArrayList<HoaDonTrongDonDto>();
        for (var h : hoaDonList) {
            var ct = chiTietCuoiTheoHd.get(h.id());
            BigDecimal daGhi = coChiTietXacMinh ? daGhiTheoHd.getOrDefault(h.id(), BigDecimal.ZERO) : null;
            hoaDonDto.add(new HoaDonTrongDonDto(
                    h.id(),
                    h.maHoaDon(),
                    h.thang(),
                    h.nam(),
                    h.trangThai(),
                    h.soTienDuThu().setScale(2).toPlainString(),
                    daGhi == null ? null : daGhi.setScale(2).toPlainString(),
                    ct == null ? null : ct.trangThai(),
                    ct == null ? null : ct.lyDo(),
                    ct == null ? null : ct.thanhToanId(),
                    ct == null ? null : ct.maBienLai()
            ));
        }

        return new ChiTietDonThanhToanDto(
                yeuCauId,
                (Long) row[1],
                (String) row[2],
                (String) row[3],
                (String) row[4],
                toaNhaId,
                (String) row[6],
                (String) row[7],
                (String) row[8],
                ((BigDecimal) row[9]).setScale(2).toPlainString(),
                ((BigDecimal) row[10]).setScale(2).toPlainString(),
                coChiTietXacMinh ? tongDaGhi.setScale(2).toPlainString() : null,
                PayosRepository.tongVaoSoDu(chiTietList),
                hopDongCocId,
                hopDongCocId == null ? null : payosRepo.daNhan(yeuCauId).setScale(2).toPlainString(),
                coChiTietXacMinh,
                (String) row[11],
                (Instant) row[12],
                (Instant) row[13],
                hoaDonDto,
                (Boolean) row[15]
        );
    }

    private void kiemTraVaiTroNhanVien(NguoiDung nguoiDung) {
        if (nguoiDung == null || (nguoiDung.vaiTro() != VaiTro.CHU && nguoiDung.vaiTro() != VaiTro.QUAN_LY)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
    }

    private List<Long> phamViToaIds(NguoiDung nguoiDung, Long toaNhaId) {
        if (toaNhaId != null) {
            phanQuyenToa.layToaNhaNeuNhanVienDuocXem(nguoiDung, toaNhaId);
            return List.of(toaNhaId);
        }
        return phanQuyenToa.danhSachToaNhaNguoiDungDuocXem(nguoiDung).stream().map(ToaNha::id).toList();
    }

    private static String chuanHoaTrangThai(String trangThai) {
        if (trangThai == null || trangThai.isBlank()) return null;
        String chuan = trangThai.trim();
        if (!TRANG_THAI_HOP_LE.contains(chuan)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Trạng thái không hợp lệ.");
        }
        return chuan;
    }

    private static String dauHoi(int n) {
        return String.join(",", java.util.Collections.nCopies(n, "?"));
    }
}
