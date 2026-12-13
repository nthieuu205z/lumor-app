package com.prj1.ccm.billing;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Date;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
class GiaoDichCocRepository {
    private final JdbcTemplate jdbcTemplate;

    GiaoDichCocRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    Optional<HopDongTrongPhamVi> timHopDong(Long hopDongId) {
        return jdbcTemplate.query(
                        """
                                SELECT hd.id AS hop_dong_id, p.toa_nha_id, hd.tien_coc, hd.trang_thai
                                FROM HOP_DONG hd
                                JOIN PHONG p ON p.id = hd.phong_id
                                WHERE hd.id = ?
                                """,
                        (resultSet, rowNum) -> mapHopDongTrongPhamVi(resultSet),
                        hopDongId
                )
                .stream()
                .findFirst();
    }

    Optional<HopDongTrongPhamVi> timHopDongVaKhoa(Long hopDongId) {
        return jdbcTemplate.query(
                        """
                                SELECT hd.id AS hop_dong_id, p.toa_nha_id, hd.tien_coc, hd.trang_thai
                                FROM HOP_DONG hd
                                JOIN PHONG p ON p.id = hd.phong_id
                                WHERE hd.id = ?
                                FOR UPDATE OF hd
                                """,
                        (resultSet, rowNum) -> mapHopDongTrongPhamVi(resultSet),
                        hopDongId
                )
                .stream()
                .findFirst();
    }

    java.math.BigDecimal tongThuCoc(Long hopDongId) {
        return jdbcTemplate.queryForObject(
                """
                        WITH RECURSIVE hop_dong_ke_thua(id, phong_id, nguoi_thue_id, ngay_bat_dau) AS (
                            SELECT id, phong_id, nguoi_thue_id, ngay_bat_dau FROM HOP_DONG WHERE id = ?
                            UNION ALL
                            SELECT truoc.id, truoc.phong_id, truoc.nguoi_thue_id, truoc.ngay_bat_dau
                            FROM HOP_DONG truoc
                            JOIN hop_dong_ke_thua sau ON truoc.phong_id = sau.phong_id
                                AND truoc.nguoi_thue_id = sau.nguoi_thue_id
                                AND truoc.ngay_ket_thuc = sau.ngay_bat_dau - 1
                        )
                        SELECT COALESCE(SUM(g.so_tien), CAST(0.00 AS NUMERIC(15,2)))
                        FROM GIAO_DICH_COC g
                        WHERE g.hop_dong_id IN (SELECT id FROM hop_dong_ke_thua) AND g.loai = 'THU_COC'
                        """,
                java.math.BigDecimal.class,
                hopDongId
        );
    }

    java.math.BigDecimal tongCongNo(Long hopDongId) {
        return jdbcTemplate.queryForObject(
                """
                        SELECT COALESCE(SUM(tong_tien - da_thu), 0.00)
                        FROM HOA_DON
                        WHERE hop_dong_id = ?
                          AND ky_id IS NOT NULL
                          AND trang_thai NOT IN ('NHAP', 'DA_HUY')
                          AND tong_tien - da_thu > 0.00
                        """,
                java.math.BigDecimal.class,
                hopDongId
        );
    }

    List<HoaDonCongNo> layHoaDonCongNo(Long hopDongId) {
        return jdbcTemplate.query(
                """
                        SELECT id, tong_tien, da_thu
                        FROM HOA_DON
                        WHERE hop_dong_id = ?
                          AND ky_id IS NOT NULL
                          AND trang_thai NOT IN ('NHAP', 'DA_HUY')
                          AND tong_tien - da_thu > 0.00
                        ORDER BY id
                        FOR UPDATE
                        """,
                (resultSet, rowNum) -> new HoaDonCongNo(
                        resultSet.getLong("id"),
                        resultSet.getBigDecimal("tong_tien"),
                        resultSet.getBigDecimal("da_thu")
                ),
                hopDongId
        );
    }

    java.math.BigDecimal tongTienHoaDon(Long hoaDonId) {
        return jdbcTemplate.queryForObject("SELECT tong_tien FROM HOA_DON WHERE id = ?", java.math.BigDecimal.class, hoaDonId);
    }

    Long taoHoaDonQuyetToan(Long hopDongId, String maHoaDon, LocalDate ngay, LocalDate han, java.math.BigDecimal soTien) {
        return jdbcTemplate.queryForObject("INSERT INTO HOA_DON(ma_hoa_don, ky_id, hop_dong_id, ngay_phat_hanh, han_thanh_toan, tong_tien, da_thu, trang_thai) VALUES (?, NULL, ?, ?, ?, ?, 0.00, 'DA_PHAT_HANH') RETURNING id", Long.class, maHoaDon, hopDongId, Date.valueOf(ngay), Date.valueOf(han), soTien);
    }

    GiaoDichCocDaGhi ghi(GiaoDichCocMoi giaoDichMoi) {
        return jdbcTemplate.queryForObject(
                """
                        INSERT INTO GIAO_DICH_COC(hop_dong_id, loai, so_tien, ngay, nguoi_thu_id, ma_bien_lai, ly_do)
                        VALUES (?, ?, ?, ?, ?, 'COC-' || TO_CHAR(?::date, 'YYYYMMDD') || '-' || LPAD(NEXTVAL('seq_giao_dich_coc_ma_bien_lai')::TEXT, 8, '0'), ?)
                        RETURNING id, hop_dong_id, loai, so_tien, ngay, nguoi_thu_id, ma_bien_lai, ly_do
                        """,
                (resultSet, rowNum) -> mapGiaoDich(resultSet),
                giaoDichMoi.hopDongId(),
                giaoDichMoi.loai().name(),
                giaoDichMoi.soTien(),
                Date.valueOf(giaoDichMoi.ngay()),
                giaoDichMoi.nguoiThuId(),
                Date.valueOf(giaoDichMoi.ngayBienLai()),
                giaoDichMoi.lyDo()
        );
    }

    List<GiaoDichCocDaGhi> timTheoHopDong(Long hopDongId) {
        return jdbcTemplate.query(
                """
                        SELECT id, hop_dong_id, loai, so_tien, ngay, nguoi_thu_id, ma_bien_lai, ly_do
                        FROM GIAO_DICH_COC
                        WHERE hop_dong_id = ?
                        ORDER BY ngay, id
                        """,
                (resultSet, rowNum) -> mapGiaoDich(resultSet),
                hopDongId
        );
    }

    private HopDongTrongPhamVi mapHopDongTrongPhamVi(ResultSet resultSet) throws SQLException {
        return new HopDongTrongPhamVi(
                resultSet.getLong("hop_dong_id"),
                resultSet.getLong("toa_nha_id"),
                resultSet.getBigDecimal("tien_coc"),
                resultSet.getString("trang_thai")
        );
    }

    private GiaoDichCocDaGhi mapGiaoDich(ResultSet resultSet) throws SQLException {
        return new GiaoDichCocDaGhi(
                resultSet.getLong("id"),
                resultSet.getLong("hop_dong_id"),
                LoaiGiaoDichCoc.valueOf(resultSet.getString("loai")),
                resultSet.getBigDecimal("so_tien"),
                resultSet.getObject("ngay", LocalDate.class),
                resultSet.getObject("nguoi_thu_id", Long.class),
                resultSet.getString("ma_bien_lai"),
                resultSet.getString("ly_do")
        );
    }

    record HopDongTrongPhamVi(Long hopDongId, Long toaNhaId, java.math.BigDecimal tienCoc, String trangThai) {
    }

    record GiaoDichCocMoi(
            Long hopDongId,
            LoaiGiaoDichCoc loai,
            java.math.BigDecimal soTien,
            LocalDate ngay,
            Long nguoiThuId,
            String lyDo,
            LocalDate ngayBienLai
    ) {
    }

    record GiaoDichCocDaGhi(
            Long id,
            Long hopDongId,
            LoaiGiaoDichCoc loai,
            java.math.BigDecimal soTien,
            LocalDate ngay,
            Long nguoiThuId,
            String maBienLai,
            String lyDo
    ) {
    }

    record HoaDonCongNo(Long hoaDonId, java.math.BigDecimal tongTien, java.math.BigDecimal daThu) {
    }
}
