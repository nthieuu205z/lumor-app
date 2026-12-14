package com.prj1.ccm.hopdong;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.sql.Date;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
class HopDongRepository {
    private final JdbcTemplate jdbcTemplate;

    HopDongRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public Long insert(HopDong hopDong) {
        return insert(hopDong, null, BigDecimal.ZERO);
    }

    Long insert(HopDong hopDong, Long giaHanTuId, BigDecimal cocChuyenSang) {
        return jdbcTemplate.queryForObject(
                """
                        INSERT INTO HOP_DONG (
                            phong_id, nguoi_thue_id, ngay_bat_dau, ngay_ket_thuc, gia_thue, tien_coc, so_ngay_bao_truoc, trang_thai,
                            hop_dong_nguon_id, tien_coc_chuyen_sang
                        )
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        RETURNING id
                        """,
                Long.class,
                hopDong.phongId(),
                hopDong.nguoiThueId(),
                Date.valueOf(hopDong.ngayBatDau()),
                Date.valueOf(hopDong.ngayKetThuc()),
                hopDong.giaThue(),
                hopDong.tienCoc(),
                hopDong.soNgayBaoTruoc(),
                hopDong.trangThai().name(),
                giaHanTuId,
                cocChuyenSang
        );
    }

    public void insertDichVuApDung(List<HopDongDichVu> dichVuApDung) {
        jdbcTemplate.batchUpdate(
                """
                        INSERT INTO HOP_DONG_DICH_VU (hop_dong_id, dich_vu_id, don_gia_ap_dung)
                        VALUES (?, ?, ?)
                        """,
                dichVuApDung,
                dichVuApDung.size(),
                (preparedStatement, item) -> {
                    preparedStatement.setLong(1, item.hopDongId());
                    preparedStatement.setLong(2, item.dichVuId());
                    preparedStatement.setBigDecimal(3, item.donGiaApDung());
                }
        );
    }

    public BigDecimal layTongThuCoc(Long hopDongId) {
        BigDecimal tong = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(so_tien), 0.00) FROM GIAO_DICH_COC WHERE hop_dong_id = ? AND loai = 'THU_COC'",
                BigDecimal.class,
                hopDongId
        );
        return tong != null ? tong : BigDecimal.ZERO;
    }

    boolean canDoiChieuCoc(Long id) {
        return Boolean.TRUE.equals(jdbcTemplate.queryForObject(
                "SELECT can_doi_chieu FROM HOP_DONG_SO_DU_COC WHERE id = ?", Boolean.class, id));
    }

    boolean daChuyenCoc(Long id) {
        return Boolean.TRUE.equals(jdbcTemplate.queryForObject(
                "SELECT da_chuyen_coc FROM HOP_DONG_SO_DU_COC WHERE id = ?", Boolean.class, id));
    }

    BigDecimal soDuCoc(Long id) {
        return jdbcTemplate.queryForObject("SELECT so_du FROM HOP_DONG_SO_DU_COC WHERE id = ?", BigDecimal.class, id);
    }

    void khoa(Long id) {
        jdbcTemplate.queryForList("SELECT id FROM HOP_DONG WHERE id = ? FOR UPDATE", Long.class, id);
    }

    public Optional<HopDong> findById(Long id) {
        return jdbcTemplate.query(
                        """
                                SELECT id, phong_id, nguoi_thue_id, ngay_bat_dau, ngay_ket_thuc, gia_thue, tien_coc, so_ngay_bao_truoc, trang_thai
                                FROM HOP_DONG
                                WHERE id = ?
                                """,
                        (resultSet, rowNum) -> mapHopDong(resultSet),
                        id
                )
                .stream()
                .findFirst();
    }

    public List<HopDongView> findByToaNhaId(Long toaNhaId, TrangThaiHopDong trangThai) {
        String sql = """
                SELECT hd.id, hd.phong_id, p.toa_nha_id, p.so_phong, hd.nguoi_thue_id, nt.ho_ten,
                       hd.ngay_bat_dau, hd.ngay_ket_thuc, hd.gia_thue, hd.tien_coc, hd.so_ngay_bao_truoc, hd.trang_thai
                FROM HOP_DONG hd
                JOIN PHONG p ON p.id = hd.phong_id
                JOIN NGUOI_THUE nt ON nt.id = hd.nguoi_thue_id
                WHERE p.toa_nha_id = ?
                """;
        if (trangThai != null) {
            sql += " AND hd.trang_thai = ?";
            return jdbcTemplate.query(
                    sql + " ORDER BY hd.ngay_ket_thuc DESC, hd.id DESC",
                    (resultSet, rowNum) -> mapHopDongView(resultSet),
                    toaNhaId,
                    trangThai.name()
            );
        }
        return jdbcTemplate.query(
                sql + " ORDER BY hd.ngay_ket_thuc DESC, hd.id DESC",
                (resultSet, rowNum) -> mapHopDongView(resultSet),
                toaNhaId
        );
    }

    public Optional<HopDongView> findViewById(Long id) {
        return jdbcTemplate.query(
                        """
                                SELECT hd.id, hd.phong_id, p.toa_nha_id, p.so_phong, hd.nguoi_thue_id, nt.ho_ten,
                                       hd.ngay_bat_dau, hd.ngay_ket_thuc, hd.gia_thue, hd.tien_coc, hd.so_ngay_bao_truoc, hd.trang_thai
                                FROM HOP_DONG hd
                                JOIN PHONG p ON p.id = hd.phong_id
                                JOIN NGUOI_THUE nt ON nt.id = hd.nguoi_thue_id
                                WHERE hd.id = ?
                                """,
                        (resultSet, rowNum) -> mapHopDongView(resultSet),
                        id
                )
                .stream()
                .findFirst();
    }

    public List<HopDongView> findByNguoiThueId(Long nguoiThueId) {
        return jdbcTemplate.query(
                """
                        SELECT hd.id, hd.phong_id, p.toa_nha_id, p.so_phong, hd.nguoi_thue_id, nt.ho_ten,
                               hd.ngay_bat_dau, hd.ngay_ket_thuc, hd.gia_thue, hd.tien_coc, hd.so_ngay_bao_truoc, hd.trang_thai
                        FROM HOP_DONG hd
                        JOIN PHONG p ON p.id = hd.phong_id
                        JOIN NGUOI_THUE nt ON nt.id = hd.nguoi_thue_id
                        WHERE hd.nguoi_thue_id = ?
                        ORDER BY hd.ngay_ket_thuc DESC, hd.id DESC
                        """,
                (resultSet, rowNum) -> mapHopDongView(resultSet),
                nguoiThueId
        );
    }

    public List<ThongTinHopDongDichVu> findDichVuApDungByHopDongId(Long hopDongId) {
        return jdbcTemplate.query(
                """
                        SELECT dv.id, dv.ten, hddv.don_gia_ap_dung, dv.che_do_gia
                        FROM HOP_DONG_DICH_VU hddv
                        JOIN DICH_VU dv ON dv.id = hddv.dich_vu_id
                        WHERE hddv.hop_dong_id = ?
                        ORDER BY hddv.dich_vu_id
                        """,
                (resultSet, rowNum) -> ThongTinHopDongDichVu.tao(
                        resultSet.getLong("id"),
                        resultSet.getString("ten"),
                        resultSet.getBigDecimal("don_gia_ap_dung"),
                        resultSet.getString("che_do_gia")
                ),
                hopDongId
        );
    }

    public record BienBanBanGiaoRecord(
            Long id,
            Long hopDongId,
            Long phongId,
            String loaiBienBan,
            BigDecimal tongTienKhauTru
    ) {}

    public Optional<BienBanBanGiaoRecord> timBienBanBanGiao(Long bienBanId) {
        if (bienBanId == null) return Optional.empty();
        return jdbcTemplate.query(
                "SELECT id, hop_dong_id, phong_id, loai_bien_ban, tong_tien_khau_tru FROM BIEN_BAN_BAN_GIAO_TAI_SAN WHERE id = ?",
                (rs, rowNum) -> new BienBanBanGiaoRecord(
                        rs.getLong("id"),
                        rs.getLong("hop_dong_id"),
                        rs.getLong("phong_id"),
                        rs.getString("loai_bien_ban"),
                        rs.getBigDecimal("tong_tien_khau_tru")
                ),
                bienBanId
        ).stream().findFirst();
    }

    public Optional<BienBanBanGiaoRecord> timBienBanTraPhongCuaHopDong(Long hopDongId, Long phongId) {
        if (hopDongId == null || phongId == null) return Optional.empty();
        return jdbcTemplate.query(
                "SELECT id, hop_dong_id, phong_id, loai_bien_ban, tong_tien_khau_tru FROM BIEN_BAN_BAN_GIAO_TAI_SAN WHERE hop_dong_id = ? AND phong_id = ? AND loai_bien_ban = 'TRA_PHONG' ORDER BY id DESC LIMIT 1",
                (rs, rowNum) -> new BienBanBanGiaoRecord(
                        rs.getLong("id"),
                        rs.getLong("hop_dong_id"),
                        rs.getLong("phong_id"),
                        rs.getString("loai_bien_ban"),
                        rs.getBigDecimal("tong_tien_khau_tru")
                ),
                hopDongId, phongId
        ).stream().findFirst();
    }

    public boolean kiemTraBienBanThuocHopDong(Long bienBanId, Long hopDongId) {
        if (bienBanId == null || hopDongId == null) return false;
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM BIEN_BAN_BAN_GIAO_TAI_SAN WHERE id = ? AND hop_dong_id = ?",
                Integer.class, bienBanId, hopDongId
        );
        return count != null && count > 0;
    }

    public List<HopDongDichVu> findDichVuApDungDeGiaHan(Long hopDongId) {
        return jdbcTemplate.query(
                """
                        SELECT hop_dong_id, dich_vu_id, don_gia_ap_dung
                        FROM HOP_DONG_DICH_VU
                        WHERE hop_dong_id = ?
                        ORDER BY dich_vu_id
                        """,
                (resultSet, rowNum) -> new HopDongDichVu(
                        resultSet.getLong("hop_dong_id"),
                        resultSet.getLong("dich_vu_id"),
                        resultSet.getBigDecimal("don_gia_ap_dung")
                ),
                hopDongId
        );
    }

    public void updateTrangThai(Long hopDongId, TrangThaiHopDong trangThai) {
        jdbcTemplate.update(
                """
                        UPDATE HOP_DONG
                        SET trang_thai = ?
                        WHERE id = ?
                        """,
                trangThai.name(),
                hopDongId
        );
    }

    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    public Optional<HopDongXungDot> findXungDotTheoPhongVaKhoangNgay(Long phongId, LocalDate ngayBatDau, LocalDate ngayKetThuc) {
        return jdbcTemplate.query(
                        """
                                SELECT hd.id, hd.phong_id, p.so_phong, hd.ngay_ket_thuc
                                FROM HOP_DONG hd
                                JOIN PHONG p ON p.id = hd.phong_id
                                WHERE hd.phong_id = ?
                                  AND hd.trang_thai <> 'DA_THANH_LY'
                                  AND daterange(hd.ngay_bat_dau, hd.ngay_ket_thuc, '[]')
                                      && daterange(?, ?, '[]')
                                ORDER BY hd.ngay_ket_thuc ASC, hd.id ASC
                                LIMIT 1
                                """,
                        (resultSet, rowNum) -> new HopDongXungDot(
                                resultSet.getLong("id"),
                                resultSet.getLong("phong_id"),
                                resultSet.getString("so_phong"),
                                resultSet.getObject("ngay_ket_thuc", LocalDate.class)
                        ),
                        phongId,
                        Date.valueOf(ngayBatDau),
                        Date.valueOf(ngayKetThuc)
                )
                .stream()
                .findFirst();
    }

    private HopDong mapHopDong(ResultSet resultSet) throws SQLException {
        return new HopDong(
                resultSet.getLong("id"),
                resultSet.getLong("phong_id"),
                resultSet.getLong("nguoi_thue_id"),
                resultSet.getObject("ngay_bat_dau", LocalDate.class),
                resultSet.getObject("ngay_ket_thuc", LocalDate.class),
                resultSet.getBigDecimal("gia_thue"),
                resultSet.getBigDecimal("tien_coc"),
                resultSet.getInt("so_ngay_bao_truoc"),
                TrangThaiHopDong.valueOf(resultSet.getString("trang_thai"))
        );
    }

    private HopDongView mapHopDongView(ResultSet resultSet) throws SQLException {
        HopDong hopDong = new HopDong(
                resultSet.getLong("id"),
                resultSet.getLong("phong_id"),
                resultSet.getLong("nguoi_thue_id"),
                resultSet.getObject("ngay_bat_dau", LocalDate.class),
                resultSet.getObject("ngay_ket_thuc", LocalDate.class),
                resultSet.getBigDecimal("gia_thue"),
                resultSet.getBigDecimal("tien_coc"),
                resultSet.getInt("so_ngay_bao_truoc"),
                TrangThaiHopDong.valueOf(resultSet.getString("trang_thai"))
        );
        return new HopDongView(
                hopDong,
                resultSet.getLong("toa_nha_id"),
                resultSet.getString("so_phong"),
                resultSet.getString("ho_ten")
        );
    }

    record HopDongView(
            HopDong hopDong,
            Long toaNhaId,
            String soPhong,
            String hoTenNguoiThue
    ) {
    }

    record HopDongXungDot(
            Long id,
            Long phongId,
            String soPhong,
            LocalDate ngayKetThuc
    ) {
    }
}
