package com.prj1.ccm.billing;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.prj1.ccm.billing.calc.BacTinhTien;
import com.prj1.ccm.billing.calc.DongChiTiet;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ThongTinDongHoaDon(
        String tenKhoan,
        String chiSoDau,
        String chiSoCuoi,
        String soLuong,
        String donGia,
        String thanhTien,
        String loaiKhoan,
        Long dichVuId,
        String dienGiai,
        Long anhCongToId,
        String anhCongToUrl,
        List<ThongTinBacHoaDon> cacBac,
        String lyDo
) {
    private static final Pattern NGAY_TIEN_PHONG = Pattern.compile("(?:Tien phong|Tiền phòng) \\(([0-9]+)/([0-9]+) (?:ngay|ngày)\\)");

    public ThongTinDongHoaDon {
        // Hoá đơn đã phát hành giữ nguyên snapshot; chỉ chuẩn hoá tên và diễn giải khi đọc.
        if ("TIEN_PHONG".equals(loaiKhoan)) {
            var ngay = NGAY_TIEN_PHONG.matcher(tenKhoan);
            String tyLe = ngay.matches() ? (soLuong == null ? ngay.group(1) : new BigDecimal(soLuong).stripTrailingZeros().toPlainString())
                    + "/" + ngay.group(2) + " ngày" : null;
            if (tyLe != null) tenKhoan = "Tiền phòng (" + tyLe + ")";
            else if ("Tien phong".equals(tenKhoan)) tenKhoan = "Tiền phòng";
            dienGiai = donGia == null ? tyLe : NumberFormat.getNumberInstance(Locale.forLanguageTag("vi-VN"))
                    .format(new BigDecimal(donGia)) + " ₫/tháng" + (tyLe == null ? "" : " × " + tyLe);
        } else if ("LAM_TRON".equals(loaiKhoan) || "DICH_VU".equals(loaiKhoan)) {
            String nhan = switch (tenKhoan) {
                case "Lam tron" -> "LAM_TRON".equals(loaiKhoan) ? "Làm tròn" : tenKhoan;
                case "Tien dien" -> "DICH_VU".equals(loaiKhoan) ? "Tiền điện" : tenKhoan;
                case "Tien nuoc" -> "DICH_VU".equals(loaiKhoan) ? "Tiền nước" : tenKhoan;
                default -> tenKhoan;
            };
            if (dienGiai != null && !nhan.equals(tenKhoan)
                    && (dienGiai.equals(tenKhoan) || dienGiai.startsWith(tenKhoan + " = "))) {
                dienGiai = nhan + dienGiai.substring(tenKhoan.length());
            }
            tenKhoan = nhan;
            if (dienGiai != null && !cacBac.isEmpty() && dienGiai.endsWith("; xem chi tiet tung bac")) {
                dienGiai = dienGiai.replace("; xem chi tiet tung bac", "; xem chi tiết từng bậc");
            }
        }
    }

    public ThongTinDongHoaDon(
            String tenKhoan,
            String chiSoDau,
            String chiSoCuoi,
            String soLuong,
            String donGia,
            String thanhTien,
            String loaiKhoan
    ) {
        this(tenKhoan, chiSoDau, chiSoCuoi, soLuong, donGia, thanhTien, loaiKhoan,
                null, null, null, null, List.of(), null);
    }

    static ThongTinDongHoaDon tu(DongChiTiet dong) {
        return new ThongTinDongHoaDon(
                dong.tenKhoan(),
                dong.chiSoDau() == null ? null : dong.chiSoDau().toPlainString(),
                dong.chiSoCuoi() == null ? null : dong.chiSoCuoi().toPlainString(),
                dong.soLuong() == null ? null : dong.soLuong().toPlainString(),
                dong.donGia() == null ? null : dong.donGia().giaTri().toPlainString(),
                dong.thanhTien().giaTri().toPlainString(),
                dong.loaiKhoan().name(),
                dong.dichVuId(),
                dienGiai(dong),
                null,
                null,
                dong.cacBac().stream().map(ThongTinBacHoaDon::tu).toList(),
                null
        );
    }

    static ThongTinDongHoaDon tu(DongHoaDonDuLieu dong, String lienKet) {
        return new ThongTinDongHoaDon(
                dong.tenKhoan(),
                toPlain(dong.chiSoDau()),
                toPlain(dong.chiSoCuoi()),
                toPlain(dong.soLuong()),
                toPlain(dong.donGia()),
                toPlain(dong.thanhTien()),
                dong.loaiKhoan(),
                dong.dichVuId(),
                dong.dienGiai() == null ? dienGiai(dong) : dong.dienGiai(),
                dong.anhCongToId(),
                lienKet,
                dong.cacBac().stream().map(ThongTinBacHoaDon::tu).toList(),
                dong.lyDo()
        );
    }

    private static String dienGiai(DongChiTiet dong) {
        if (dong.loaiKhoan().name().equals("LAM_TRON")) {
            return "Làm tròn = " + dong.thanhTien().giaTri().toPlainString();
        }
        if (dong.chiSoDau() != null && dong.chiSoCuoi() != null && dong.donGia() != null) {
            return "(" + dong.chiSoCuoi().toPlainString() + " - " + dong.chiSoDau().toPlainString()
                    + ") x " + dong.donGia().giaTri().toPlainString() + " = "
                    + dong.thanhTien().giaTri().toPlainString();
        }
        if (dong.chiSoDau() != null && dong.chiSoCuoi() != null && !dong.cacBac().isEmpty()) {
            return "(" + dong.chiSoCuoi().toPlainString() + " - " + dong.chiSoDau().toPlainString()
                    + ") = " + dong.soLuong().toPlainString() + "; xem chi tiết từng bậc";
        }
        if (dong.soLuong() != null && dong.donGia() != null) {
            return dong.soLuong().toPlainString() + " x " + dong.donGia().giaTri().toPlainString()
                    + " = " + dong.thanhTien().giaTri().toPlainString();
        }
        return dong.tenKhoan();
    }

    private static String dienGiai(DongHoaDonDuLieu dong) {
        if (dong.thanhTien() == null) return dong.tenKhoan();
        if (dong.tenKhoan().contains("(") && dong.soLuong() != null && dong.donGia() != null) {
            return dong.tenKhoan() + ": " + dong.soLuong().toPlainString() + " x "
                    + dong.donGia().toPlainString() + " = " + dong.thanhTien().toPlainString();
        }
        if (dong.chiSoDau() != null && dong.chiSoCuoi() != null && dong.donGia() != null) {
            return "(" + dong.chiSoCuoi().toPlainString() + " - " + dong.chiSoDau().toPlainString()
                    + ") x " + dong.donGia().toPlainString() + " = " + dong.thanhTien().toPlainString();
        }
        if (dong.soLuong() != null && dong.donGia() != null) {
            return dong.soLuong().toPlainString() + " x " + dong.donGia().toPlainString()
                    + " = " + dong.thanhTien().toPlainString();
        }
        return dong.tenKhoan() + " = " + dong.thanhTien().toPlainString();
    }

    private static String toPlain(BigDecimal value) {
        return value == null ? null : value.toPlainString();
    }
}
