package com.prj1.ccm.thanhvien;

import com.prj1.ccm.auth.SauXacThucEmail;
import com.prj1.ccm.dongho.DongHoNghiepVu;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.sql.Timestamp;
import java.time.Clock;

/** Spec §4.3: email vừa xác thực có mã tham gia ràng buộc còn hạn -> thành viên CHO_NHAN, mã đánh dấu đã dùng. */
@Component
class NhanLoiMoiSauXacThuc implements SauXacThucEmail {
    private final JdbcTemplate jdbc;
    private final ThanhVienService thanhVien;
    private final Clock clock;

    NhanLoiMoiSauXacThuc(JdbcTemplate jdbc, ThanhVienService thanhVien, Clock clock) {
        this.jdbc = jdbc;
        this.thanhVien = thanhVien;
        this.clock = DongHoNghiepVu.gioThat(clock);
    }

    @Override
    public void sauXacThuc(long taiKhoanId, String email) {
        record Ma(long id, long toChucId, String vaiTro, Long toaNhaId, Long nguoiThueId, long taoBoiId) {
        }
        for (Ma m : jdbc.query("""
                SELECT m.id, m.to_chuc_id, m.vai_tro, m.toa_nha_id, m.nguoi_thue_id, m.tao_boi_id
                FROM MA_THAM_GIA m JOIN TO_CHUC tc ON tc.id = m.to_chuc_id
                WHERE lower(m.email_rang_buoc) = ? AND m.thu_hoi_luc IS NULL AND m.het_han > ? AND m.so_lan_da_dung < m.so_lan_toi_da
                  AND tc.trang_thai = 'HOAT_DONG' ORDER BY m.id FOR UPDATE OF m
                """, (rs, n) -> new Ma(rs.getLong(1), rs.getLong(2), rs.getString(3), rs.getObject(4, Long.class), rs.getObject(5, Long.class), rs.getLong(6)),
                email.toLowerCase(), Timestamp.from(clock.instant()))) {
            jdbc.update("UPDATE MA_THAM_GIA SET so_lan_da_dung = so_lan_da_dung + 1 WHERE id = ?", m.id());
            boolean trung = thanhVien.daLaThanhVien(taiKhoanId, m.toChucId()) || (m.nguoiThueId() != null && thanhVien.hoSoDaCoNguoiNhan(m.nguoiThueId()));
            if (!trung) thanhVien.taoThanhVien(taiKhoanId, m.toChucId(), m.vaiTro(), m.toaNhaId(), m.nguoiThueId(), "CHO_NHAN", m.id(), m.taoBoiId());
        }
    }
}
