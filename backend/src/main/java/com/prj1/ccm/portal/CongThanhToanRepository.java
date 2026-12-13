package com.prj1.ccm.portal;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
class CongThanhToanRepository {
    private final JdbcTemplate jdbcTemplate;

    CongThanhToanRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    record ToaCuaNguoiThue(Long toaNhaId, String tenToaNha) {
    }

    /** Toà của hợp đồng HIEU_LUC mới nhất của người thuê. */
    Optional<ToaCuaNguoiThue> findTheoNguoiThue(Long nguoiThueId) {
        return jdbcTemplate.query(
                """
                        SELECT tn.id, tn.ten
                        FROM HOP_DONG hd
                        JOIN PHONG p ON p.id = hd.phong_id
                        JOIN TOA_NHA tn ON tn.id = p.toa_nha_id
                        WHERE hd.nguoi_thue_id = ? AND hd.trang_thai = 'HIEU_LUC'
                        ORDER BY hd.ngay_bat_dau DESC, hd.id DESC
                        LIMIT 1
                        """,
                (rs, i) -> new ToaCuaNguoiThue(rs.getLong("id"), rs.getString("ten")),
                nguoiThueId).stream().findFirst();
    }
}
