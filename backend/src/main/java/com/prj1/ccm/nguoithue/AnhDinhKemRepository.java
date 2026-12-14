package com.prj1.ccm.nguoithue;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;

@Repository
class AnhDinhKemRepository {
    private final JdbcTemplate jdbcTemplate;

    AnhDinhKemRepository(JdbcTemplate jdbcTemplate) { this.jdbcTemplate = jdbcTemplate; }

    Long insert(AnhDinhKem anh) {
        return jdbcTemplate.queryForObject("""
                INSERT INTO ANH_DINH_KEM(doi_tuong_loai, doi_tuong_id, khoa_luu_tru, ghi_chu, loai_noi_dung, kich_thuoc)
                VALUES (?, ?, ?, ?, ?, ?) RETURNING id
                """, Long.class, anh.doiTuongLoai(), anh.doiTuongId(), anh.khoaLuuTru(), anh.ghiChu(), anh.loaiNoiDung(), anh.kichThuoc());
    }

    Optional<AnhDinhKem> findNguoiThueById(Long id) {
        return jdbcTemplate.query("""
                SELECT id, doi_tuong_loai, doi_tuong_id, khoa_luu_tru, ghi_chu, loai_noi_dung, kich_thuoc
                FROM ANH_DINH_KEM WHERE id = ? AND doi_tuong_loai = 'NGUOI_THUE'
                """, (resultSet, rowNum) -> mapAnh(resultSet), id).stream().findFirst();
    }

    Optional<AnhDinhKem> findById(Long id) {
        return jdbcTemplate.query("""
                SELECT id, doi_tuong_loai, doi_tuong_id, khoa_luu_tru, ghi_chu, loai_noi_dung, kich_thuoc
                FROM ANH_DINH_KEM
                WHERE id = ?
                """, (resultSet, rowNum) -> mapAnh(resultSet), id).stream().findFirst();
    }

    List<Long> idAnhTheoDoiTuong(String doiTuongLoai, Long doiTuongId) {
        return jdbcTemplate.queryForList("SELECT id FROM ANH_DINH_KEM WHERE doi_tuong_loai = ? AND doi_tuong_id = ? ORDER BY id", Long.class, doiTuongLoai, doiTuongId);
    }

    boolean existsByDoiTuong(String doiTuongLoai, Long doiTuongId) {
        Integer dem = jdbcTemplate.queryForObject("""
                SELECT COUNT(*)
                FROM ANH_DINH_KEM
                WHERE doi_tuong_loai = ? AND doi_tuong_id = ?
                """, Integer.class, doiTuongLoai, doiTuongId);
        return dem != null && dem > 0;
    }

    Optional<Long> findIdMoiNhatByDoiTuong(String doiTuongLoai, Long doiTuongId) {
        return jdbcTemplate.query("""
                SELECT id
                FROM ANH_DINH_KEM
                WHERE doi_tuong_loai = ? AND doi_tuong_id = ?
                ORDER BY id DESC
                LIMIT 1
                """, (resultSet, rowNum) -> resultSet.getLong("id"), doiTuongLoai, doiTuongId).stream().findFirst();
    }


    // --- Ảnh phòng đăng công khai (S5) ---
    /** Khoá dòng phòng rồi đếm: hai lần tải song song không vượt giới hạn ảnh. */
    int demAnhPhongCoKhoa(Long phongId) {
        jdbcTemplate.queryForObject("SELECT id FROM PHONG WHERE id = ? FOR UPDATE", Long.class, phongId);
        return jdbcTemplate.queryForObject("SELECT COUNT(*) FROM ANH_DINH_KEM WHERE doi_tuong_loai = 'PHONG' AND doi_tuong_id = ?", Integer.class, phongId);
    }

    Long insertAnhPhong(AnhDinhKem anh) {
        return jdbcTemplate.queryForObject("""
                INSERT INTO ANH_DINH_KEM(doi_tuong_loai, doi_tuong_id, khoa_luu_tru, ghi_chu, loai_noi_dung, kich_thuoc, thu_tu)
                VALUES ('PHONG', ?, ?, NULL, ?, ?, (SELECT COALESCE(MAX(thu_tu), 0) + 1 FROM ANH_DINH_KEM WHERE doi_tuong_loai = 'PHONG' AND doi_tuong_id = ?))
                RETURNING id
                """, Long.class, anh.doiTuongId(), anh.khoaLuuTru(), anh.loaiNoiDung(), anh.kichThuoc(), anh.doiTuongId());
    }

    List<Long> idAnhPhong(Long phongId) {
        return jdbcTemplate.queryForList("SELECT id FROM ANH_DINH_KEM WHERE doi_tuong_loai = 'PHONG' AND doi_tuong_id = ? ORDER BY thu_tu, id", Long.class, phongId);
    }

    Optional<AnhDinhKem> findAnhPhong(Long phongId, Long anhId) {
        return jdbcTemplate.query("""
                SELECT id, doi_tuong_loai, doi_tuong_id, khoa_luu_tru, ghi_chu, loai_noi_dung, kich_thuoc
                FROM ANH_DINH_KEM WHERE id = ? AND doi_tuong_loai = 'PHONG' AND doi_tuong_id = ?
                """, (resultSet, rowNum) -> mapAnh(resultSet), anhId, phongId).stream().findFirst();
    }

    /** Chỉ ảnh PHONG của toà đang đăng thuộc tổ chức hoạt động; còn lại coi như không tồn tại. */
    Optional<AnhDinhKem> findAnhPhongCongKhai(Long anhId) {
        return jdbcTemplate.query("""
                SELECT a.id, a.doi_tuong_loai, a.doi_tuong_id, a.khoa_luu_tru, a.ghi_chu, a.loai_noi_dung, a.kich_thuoc
                FROM ANH_DINH_KEM a
                JOIN PHONG p ON p.id = a.doi_tuong_id
                JOIN TOA_NHA t ON t.id = p.toa_nha_id
                JOIN TO_CHUC tc ON tc.id = t.to_chuc_id
                WHERE a.id = ? AND a.doi_tuong_loai = 'PHONG' AND t.dang_cong_khai AND tc.trang_thai = 'HOAT_DONG'
                """, (resultSet, rowNum) -> mapAnh(resultSet), anhId).stream().findFirst();
    }

    void xoa(Long anhId) { jdbcTemplate.update("DELETE FROM ANH_DINH_KEM WHERE id = ?", anhId); }

    void datThuTu(Long anhId, int thuTu) { jdbcTemplate.update("UPDATE ANH_DINH_KEM SET thu_tu = ? WHERE id = ?", thuTu, anhId); }

    private AnhDinhKem mapAnh(ResultSet resultSet) throws SQLException {
        return new AnhDinhKem(resultSet.getLong("id"), resultSet.getString("doi_tuong_loai"), resultSet.getLong("doi_tuong_id"), resultSet.getString("khoa_luu_tru"), resultSet.getString("ghi_chu"), resultSet.getString("loai_noi_dung"), resultSet.getLong("kich_thuoc"));
    }
}
