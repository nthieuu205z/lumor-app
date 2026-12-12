package com.prj1.ccm.dongho;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.HashMap;
import java.util.Map;

@Repository
public class DongHoToChucRepository {
    private final JdbcTemplate jdbc;

    public DongHoToChucRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void luu(Long toChucId, int soNgayLech) {
        jdbc.update("""
                INSERT INTO DONG_HO_TO_CHUC(to_chuc_id, so_ngay_lech)
                VALUES (?, ?)
                ON CONFLICT (to_chuc_id) DO UPDATE
                SET so_ngay_lech = EXCLUDED.so_ngay_lech,
                    cap_nhat_luc = DEFAULT
                """, toChucId, soNgayLech);
    }

    public Map<Long, Integer> tatCa() {
        Map<Long, Integer> ketQua = new HashMap<>();
        jdbc.query("SELECT to_chuc_id, so_ngay_lech FROM DONG_HO_TO_CHUC", rs -> {
            ketQua.put(rs.getLong("to_chuc_id"), rs.getInt("so_ngay_lech"));
        });
        return ketQua;
    }
}
