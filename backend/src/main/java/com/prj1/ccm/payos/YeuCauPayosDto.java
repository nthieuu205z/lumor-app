package com.prj1.ccm.payos;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;

/** Trả về khi tạo / dùng lại yêu cầu: đủ để vẽ QR (qrCode là chuỗi EMV) và đếm ngược. Tiền là chuỗi thập phân. */
public record YeuCauPayosDto(
        Long id,
        String trangThai,
        String soTien,
        String qrCode,
        String checkoutUrl,
        Instant hetHanLuc,
        String tenTkNhan,
        String cuoi4TkNhan,
        /** Số hoá đơn (tháng) QR này trả; 1 = QR một hoá đơn như cũ. */
        int soHoaDon,
        @JsonInclude(JsonInclude.Include.NON_NULL) Boolean giaLap,
        @JsonInclude(JsonInclude.Include.NON_NULL) Long orderCode
) {
}
