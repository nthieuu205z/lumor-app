package com.prj1.ccm.toanha;

import java.math.RoundingMode;

public record ThongTinToaNha(
        Long id,
        String maToa,
        String ten,
        String diaChi,
        int soTang,
        int ngayChotSo,
        int soNgayHanTt,
        String maNganHang,
        String tkNganHang,
        String nguongThatThoat,
        boolean batBuocAnhCongTo,
        /** Tổ chức đã bật payOS chưa: màn thu tiền biết trước, không phải bấm mới biết. */
        boolean payosBat
) {
    public static ThongTinToaNha tuToaNha(ToaNha toaNha) {
        return tuToaNha(toaNha, false);
    }

    public static ThongTinToaNha tuToaNha(ToaNha toaNha, boolean payosBat) {
        return new ThongTinToaNha(
                toaNha.id(),
                toaNha.maToa(),
                toaNha.ten(),
                toaNha.diaChi(),
                toaNha.soTang(),
                toaNha.ngayChotSo(),
                toaNha.soNgayHanTt(),
                toaNha.maNganHang(),
                toaNha.tkNganHang(),
                toaNha.nguongThatThoat().setScale(2, RoundingMode.UNNECESSARY).toPlainString(),
                toaNha.batBuocAnhCongTo(),
                payosBat
        );
    }
}
