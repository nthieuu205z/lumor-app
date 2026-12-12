package com.prj1.ccm.portal;

/** Dữ liệu chuyển khoản của toà người thuê đang ở; chỉ gồm trường cần để chuyển tiền/QR. */
public record ThongTinThanhToanCong(
        Long toaNhaId,
        String tenToaNha,
        String maNganHang,
        String tenNganHang,
        String soTaiKhoan,
        String chuTaiKhoan,
        String noiDungMau,
        /** true = tổ chức đã bật payOS (có khoá + máy chủ có khoá chủ); false = chỉ VietQR tĩnh + "Báo đã chuyển". */
        boolean payosBat
) {
    public ThongTinThanhToanCong(Long toaNhaId, String tenToaNha, String maNganHang, String tenNganHang, String soTaiKhoan,
                                 String chuTaiKhoan, String noiDungMau) {
        this(toaNhaId, tenToaNha, maNganHang, tenNganHang, soTaiKhoan, chuTaiKhoan, noiDungMau, false);
    }
}
