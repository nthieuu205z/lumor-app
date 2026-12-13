package com.prj1.ccm.suachua;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record ThongTinYeuCauSuaChua(
        Long id,
        String maYeuCau,
        Long phongId,
        String toaNha,
        String soPhong,
        int tang,
        String hangMuc,
        String moTa,
        MucDo mucDo,
        String tenMucDo,
        TrangThaiYeuCau trangThai,
        String tenTrangThai,
        Long nguoiTiepNhanId,
        Instant tiepNhanLuc,
        Long nguoiXuLyId,
        @JsonInclude(JsonInclude.Include.NON_NULL) String tenNguoiXuLy,
        Instant phanCongLuc,
        Instant choXacNhanLuc,
        String lyDoHuy,
        String soDienThoaiLienHe,
        List<AnhYeuCau> anh,
        BigDecimal chiPhi,
        BenChiuChiPhi benChiuChiPhi,
        Instant taoLuc,
        @JsonInclude(JsonInclude.Include.NON_NULL) Boolean coTheHuy,
        @JsonInclude(JsonInclude.Include.NON_NULL) YeuCauSuaChuaRepository.LoiMoi loiMoi,
        @JsonInclude(JsonInclude.Include.NON_NULL) Boolean coTheDoiTho
) {
    static ThongTinYeuCauSuaChua tu(YeuCauSuaChuaRepository.YeuCauSuaChuaView view, List<Long> anhIds) {
        YeuCauSuaChua yeuCau = view.yeuCau();
        return tu(view, anhIds, yeuCau.trangThai(), false);
    }

    static ThongTinYeuCauSuaChua tu(
            YeuCauSuaChuaRepository.YeuCauSuaChuaView view,
            List<Long> anhIds,
            TrangThaiYeuCau trangThaiHienThi,
            boolean xemThongTinTho
    ) {
        return tu(view, anhIds, trangThaiHienThi, xemThongTinTho, null);
    }

    static ThongTinYeuCauSuaChua tu(YeuCauSuaChuaRepository.YeuCauSuaChuaView view, List<Long> anhIds,
                                   TrangThaiYeuCau trangThaiHienThi, boolean xemThongTinTho, Boolean coTheHuy) {
        YeuCauSuaChua yeuCau = view.yeuCau();
        return new ThongTinYeuCauSuaChua(
                yeuCau.id(),
                yeuCau.maYeuCau(),
                yeuCau.phongId(),
                view.toaNha(),
                view.soPhong(),
                view.tang(),
                yeuCau.hangMuc(),
                yeuCau.moTa(),
                yeuCau.mucDo(),
                yeuCau.mucDo().tenHienThi(),
                trangThaiHienThi,
                trangThaiHienThi.tenHienThi(),
                yeuCau.nguoiTiepNhanId(),
                yeuCau.tiepNhanLuc(),
                yeuCau.nguoiXuLyId(),
                xemThongTinTho ? view.tenNguoiXuLy() : null,
                yeuCau.phanCongLuc(),
                yeuCau.choXacNhanLuc(),
                yeuCau.lyDoHuy(),
                view.soDienThoaiLienHe(),
                anhIds.stream().map(AnhYeuCau::new).toList(),
                yeuCau.chiPhi(),
                yeuCau.benChiuChiPhi(),
                yeuCau.taoLuc(),
                coTheHuy,
                xemThongTinTho ? view.loiMoi() : null,
                xemThongTinTho ? view.coTheDoiTho() : null
        );
    }

    public record AnhYeuCau(Long id) {
    }
}
