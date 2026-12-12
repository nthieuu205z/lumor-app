package com.prj1.ccm.payos;

import java.time.Instant;

/** Không bao giờ mang khoá: chỉ 4 ký tự cuối. {@code webhookUrl} để Chủ tự khai ở my.payos.vn khi kiểm tra tự động không xác nhận được. */
public record CauHinhPayosDto(
        boolean daCauHinh,
        String cuoi4Client,
        String cuoi4Api,
        String cuoi4Checksum,
        String tenTkNhan,
        String cuoi4TkNhan,
        Instant kiemTraLuc,
        Instant webhookXacNhanLuc,
        boolean mayChuSanSang,
        String webhookUrl
) {
}
