package com.prj1.ccm.portal;

/** Toà người thuê đang ở và cờ payOS; khách chỉ trả qua QR payOS nên không còn số tài khoản / nội dung chuyển khoản. */
public record ThongTinThanhToanCong(
        Long toaNhaId,
        String tenToaNha,
        /** true = tổ chức đã bật payOS (có khoá + máy chủ có khoá chủ); false = khách thanh toán trực tiếp cho quản lý. */
        boolean payosBat
) {
}
