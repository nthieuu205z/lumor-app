package com.prj1.ccm.billing;

import com.prj1.ccm.billing.calc.TrangThaiHoaDon;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.sql.Date;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

@Repository
class ThanhToanRepository {
    private static final ZoneId ZONE_VN = ZoneId.of("Asia/Ho_Chi_Minh");
    private final JdbcTemplate jdbcTemplate;

    ThanhToanRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    Optional<HoaDonThanhToan> timHoaDon(
            Long toaNhaId,
            Long kyId,
            Long hoaDonId,
            boolean khoa
    ) {
        String sql = """
                SELECT hd.id, hd.hop_dong_id, hd.tong_tien, hd.trang_thai, hd.han_thanh_toan
                FROM HOA_DON hd
                JOIN HOP_DONG hop_dong ON hop_dong.id = hd.hop_dong_id
                JOIN PHONG p ON p.id = hop_dong.phong_id
                WHERE hd.id = ?
                  AND p.toa_nha_id = ?
                """;
        sql = sql.replace("WHERE hd.id = ?", "WHERE hd.id = ?" + (kyId == null ? " AND hd.ky_id IS NULL" : " AND hd.ky_id = ?"));
        if (khoa) {
            sql += " FOR UPDATE OF hd";
        }
        return jdbcTemplate.query(
                        sql,
                        (resultSet, rowNum) -> new HoaDonThanhToan(
                                resultSet.getLong("id"),
                                resultSet.getLong("hop_dong_id"),
                                resultSet.getBigDecimal("tong_tien"),
                                TrangThaiHoaDon.valueOf(resultSet.getString("trang_thai")),
                                resultSet.getObject("han_thanh_toan", LocalDate.class)
                        ),
                        kyId == null ? new Object[] {hoaDonId, toaNhaId} : new Object[] {hoaDonId, kyId, toaNhaId}
                )
                .stream()
                .findFirst();
    }

    Optional<HoaDonThanhToan> timHoaDonTheoId(Long hoaDonId, boolean khoa) {
        return jdbcTemplate.query(
                        "SELECT id, hop_dong_id, tong_tien, trang_thai, han_thanh_toan FROM HOA_DON WHERE id = ?" + (khoa ? " FOR UPDATE" : ""),
                        (rs, row) -> new HoaDonThanhToan(rs.getLong("id"), rs.getLong("hop_dong_id"), rs.getBigDecimal("tong_tien"),
                                TrangThaiHoaDon.valueOf(rs.getString("trang_thai")), rs.getObject("han_thanh_toan", LocalDate.class)),
                        hoaDonId)
                .stream()
                .findFirst();
    }

    Optional<Long> timToaNhaCuaHopDong(Long hopDongId) {
        return jdbcTemplate.queryForList(
                        "SELECT p.toa_nha_id FROM HOP_DONG h JOIN PHONG p ON p.id = h.phong_id WHERE h.id = ?",
                        Long.class,
                        hopDongId
                )
                .stream()
                .findFirst();
    }

    Optional<HoaDonThanhToan> timHoaDonQuyetToan(Long hopDongId, Long hoaDonId, boolean khoa) {
        String sql = "SELECT id, hop_dong_id, tong_tien, trang_thai, han_thanh_toan FROM HOA_DON WHERE id = ? AND hop_dong_id = ? AND ky_id IS NULL" + (khoa ? " FOR UPDATE" : "");
        return jdbcTemplate.query(sql, (rs, row) -> new HoaDonThanhToan(rs.getLong("id"), rs.getLong("hop_dong_id"), rs.getBigDecimal("tong_tien"), TrangThaiHoaDon.valueOf(rs.getString("trang_thai")), rs.getObject("han_thanh_toan", LocalDate.class)), hoaDonId, hopDongId).stream().findFirst();
    }

    Optional<ThanhToanCanDoiUng> timThanhToanCanDoiUng(Long thanhToanId, boolean khoaHoaDon) {
        String sql = """
                SELECT tt.id AS thanh_toan_id, tt.loai, tt.thoi_diem_tao,
                       hd.id AS hoa_don_id, hd.tong_tien, hd.trang_thai, hd.han_thanh_toan,
                       p.toa_nha_id, hd.to_chuc_id
                FROM THANH_TOAN tt
                JOIN HOA_DON hd ON hd.id = tt.hoa_don_id
                JOIN HOP_DONG hop_dong ON hop_dong.id = hd.hop_dong_id
                JOIN PHONG p ON p.id = hop_dong.phong_id
                WHERE tt.id = ?
                """;
        if (khoaHoaDon) {
            sql += " FOR UPDATE OF hd";
        }
        return jdbcTemplate.query(
                        sql,
                        (resultSet, rowNum) -> new ThanhToanCanDoiUng(
                                resultSet.getLong("thanh_toan_id"),
                                resultSet.getString("loai"),
                                resultSet.getObject("thoi_diem_tao", LocalDateTime.class),
                                resultSet.getLong("hoa_don_id"),
                                resultSet.getLong("toa_nha_id"),
                                resultSet.getBigDecimal("tong_tien"),
                                TrangThaiHoaDon.valueOf(resultSet.getString("trang_thai")),
                                resultSet.getObject("han_thanh_toan", LocalDate.class),
                                resultSet.getLong("to_chuc_id")
                        ),
                        thanhToanId
                )
                .stream()
                .findFirst();
    }

    List<BigDecimal> layCacSoTien(Long hoaDonId) {
        return jdbcTemplate.queryForList(
                "SELECT so_tien FROM THANH_TOAN WHERE hoa_don_id = ? ORDER BY id",
                BigDecimal.class,
                hoaDonId
        );
    }

    ThanhToanDaGhi ghiNhan(ThanhToanMoi thanhToan) {
        Date ngayBienLai = Date.valueOf(LocalDate.ofInstant(thanhToan.thoiDiemTao(), ZONE_VN));
        Timestamp taoLuc = Timestamp.from(thanhToan.thoiDiemTao());
        return jdbcTemplate.queryForObject(
                """
                        INSERT INTO THANH_TOAN (
                            hoa_don_id, so_tien, loai, hinh_thuc, ngay_thu, nguoi_thu_id, ma_bien_lai, thoi_diem_tao
                        )
                        VALUES (?, ?, 'THU', ?, ?, ?, 'TT-' || TO_CHAR(?::date, 'YYYYMMDD') || '-' || LPAD(NEXTVAL('seq_thanh_toan_ma_bien_lai')::TEXT, 8, '0'), ?)
                        RETURNING id, ma_bien_lai
                        """,
                (resultSet, rowNum) -> new ThanhToanDaGhi(
                        resultSet.getLong("id"),
                        resultSet.getString("ma_bien_lai")
                ),
                thanhToan.hoaDonId(),
                thanhToan.soTien(),
                thanhToan.hinhThuc().name(),
                Date.valueOf(thanhToan.ngayThu()),
                thanhToan.nguoiThuId(),
                ngayBienLai,
                taoLuc
        );
    }

    ThanhToanDaGhi ghiNhanDoiUng(ThanhToanDoiUngMoi thanhToan) {
        Date ngayBienLai = Date.valueOf(LocalDate.ofInstant(thanhToan.thoiDiemTao(), ZONE_VN));
        Timestamp taoLuc = Timestamp.from(thanhToan.thoiDiemTao());
        return jdbcTemplate.queryForObject(
                """
                        INSERT INTO THANH_TOAN (hoa_don_id, so_tien, loai, dieu_chinh_cho_id, ly_do, nguoi_thu_id, ma_bien_lai, thoi_diem_tao)
                        VALUES (?, ?, 'DOI_UNG', ?, ?, ?, 'TT-' || TO_CHAR(?::date, 'YYYYMMDD') || '-' || LPAD(NEXTVAL('seq_thanh_toan_ma_bien_lai')::TEXT, 8, '0'), ?)
                        RETURNING id, ma_bien_lai
                        """,
                (resultSet, rowNum) -> new ThanhToanDaGhi(
                        resultSet.getLong("id"),
                        resultSet.getString("ma_bien_lai")
                ),
                thanhToan.hoaDonId(),
                thanhToan.soTien(),
                thanhToan.dieuChinhChoId(),
                thanhToan.lyDo(),
                thanhToan.nguoiThuId(),
                ngayBienLai,
                taoLuc
        );
    }

    void ghiNhanQuyetToan(Long hoaDonId, BigDecimal soTien, Long nguoiThucHienId, Instant thoiDiemTao) {
        Date ngayBienLai = Date.valueOf(LocalDate.ofInstant(thoiDiemTao, ZONE_VN));
        Timestamp taoLuc = Timestamp.from(thoiDiemTao);
        jdbcTemplate.update(
                """
                        INSERT INTO THANH_TOAN (hoa_don_id, so_tien, loai, nguoi_thu_id, ma_bien_lai, thoi_diem_tao)
                        VALUES (?, ?, 'QUYET_TOAN', ?, 'TT-' || TO_CHAR(?::date, 'YYYYMMDD') || '-' || LPAD(NEXTVAL('seq_thanh_toan_ma_bien_lai')::TEXT, 8, '0'), ?)
                        """,
                hoaDonId,
                soTien,
                nguoiThucHienId,
                ngayBienLai,
                taoLuc
        );
    }

    boolean coThanhToanQuyetToan(Long hoaDonId) {
        return Boolean.TRUE.equals(jdbcTemplate.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM THANH_TOAN WHERE hoa_don_id = ? AND loai = 'QUYET_TOAN')",
                Boolean.class,
                hoaDonId
        ));
    }

    void capNhatDaThu(Long hoaDonId, BigDecimal daThu) {
        int soDongCapNhat = jdbcTemplate.update(
                "UPDATE HOA_DON SET da_thu = ? WHERE id = ?",
                daThu,
                hoaDonId
        );
        if (soDongCapNhat != 1) {
            throw new IllegalStateException("Khong cap nhat duoc so tien da thu cua hoa don");
        }
    }

    void capNhatTrangThai(Long hoaDonId, TrangThaiHoaDon trangThai) {
        int soDongCapNhat = jdbcTemplate.update(
                "UPDATE HOA_DON SET trang_thai = ? WHERE id = ?",
                trangThai.name(),
                hoaDonId
        );
        if (soDongCapNhat != 1) {
            throw new IllegalStateException("Khong cap nhat duoc trang thai hoa don");
        }
    }

    void taoSoDuKhaDung(Long hopDongId, Long nguonHoaDonId, BigDecimal soTien, LocalDate ngayPhatSinh) {
        jdbcTemplate.update(
                """
                        INSERT INTO SO_DU_KHA_DUNG (hop_dong_id, so_tien, nguon_hoa_don_id, ngay_phat_sinh)
                        VALUES (?, ?, ?, ?)
                        """,
                hopDongId,
                soTien,
                nguonHoaDonId,
                java.sql.Date.valueOf(ngayPhatSinh)
        );
    }

    record HoaDonThanhToan(
            Long hoaDonId,
            Long hopDongId,
            BigDecimal tongTien,
            TrangThaiHoaDon trangThaiLuu,
            LocalDate hanThanhToan
    ) {
    }

    record ThanhToanMoi(
            Long hoaDonId,
            BigDecimal soTien,
            HinhThucThanhToan hinhThuc,
            LocalDate ngayThu,
            Long nguoiThuId,
            Instant thoiDiemTao
    ) {
    }

    record ThanhToanDaGhi(Long thanhToanId, String maBienLai) {
    }

    record ThanhToanDoiUngMoi(
            Long hoaDonId,
            BigDecimal soTien,
            Long dieuChinhChoId,
            String lyDo,
            Long nguoiThuId,
            Instant thoiDiemTao
    ) {
    }

    record ThanhToanCanDoiUng(
            Long thanhToanId,
            String loai,
            LocalDateTime thoiDiemTao,
            Long hoaDonId,
            Long toaNhaId,
            BigDecimal tongTien,
            TrangThaiHoaDon trangThaiLuu,
            LocalDate hanThanhToan,
            Long toChucId
    ) {
    }
}
