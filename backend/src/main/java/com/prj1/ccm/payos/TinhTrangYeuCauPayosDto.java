package com.prj1.ccm.payos;

import java.time.Instant;
import java.util.List;

public record TinhTrangYeuCauPayosDto(
        String trangThai,
        String soTien,
        String daNhan,
        String hoaDonTrangThai,
        String conNo,
        Instant hetHanLuc,
        Long orderCode,
        String lyDoCanXuLy,
        String soTienVaoSoDu,
        boolean coChiTietPhanBoXacMinh,
        List<HoaDonKetQua> hoaDon,
        List<BienLaiNgan> bienLai,
        boolean giaLap
) {
    public record HoaDonKetQua(
            Long hoaDonId,
            String maHoaDon,
            Integer thang,
            Integer nam,
            String trangThaiHoaDon,
            String soTienYeuCau,
            String soTienDaGhi,
            String conNo,
            Long thanhToanId,
            String maBienLai
    ) {
    }

    public record BienLaiNgan(
            Long thanhToanId,
            String maBienLai,
            String maHoaDon,
            String soTien
    ) {
    }
}
