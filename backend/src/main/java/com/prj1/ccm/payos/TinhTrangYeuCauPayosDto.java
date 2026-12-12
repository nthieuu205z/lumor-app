package com.prj1.ccm.payos;

import java.time.Instant;

public record TinhTrangYeuCauPayosDto(
        String trangThai,
        String soTien,
        String daNhan,
        String hoaDonTrangThai,
        String conNo,
        Instant hetHanLuc
) {
}
