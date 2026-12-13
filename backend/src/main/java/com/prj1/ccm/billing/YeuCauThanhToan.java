package com.prj1.ccm.billing;

import java.math.BigDecimal;
import java.time.LocalDate;

/** {@code lyDo}: bắt buộc (≥ 10 ký tự) khi ghi tay CHUYEN_KHOAN; tiền mặt không cần. */
public record YeuCauThanhToan(
        BigDecimal soTien,
        HinhThucThanhToan hinhThuc,
        LocalDate ngayThu,
        Boolean xacNhanThuThem,
        String lyDo
) {
    public YeuCauThanhToan(BigDecimal soTien, HinhThucThanhToan hinhThuc, LocalDate ngayThu, Boolean xacNhanThuThem) {
        this(soTien, hinhThuc, ngayThu, xacNhanThuThem, null);
    }
}
