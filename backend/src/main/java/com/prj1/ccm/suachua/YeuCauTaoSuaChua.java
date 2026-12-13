package com.prj1.ccm.suachua;

record YeuCauTaoSuaChua(Long phongId, String hangMuc, String moTa, MucDo mucDo, Long thoId) {
    YeuCauTaoSuaChua(Long phongId, String hangMuc, String moTa, MucDo mucDo) {
        this(phongId, hangMuc, moTa, mucDo, null);
    }
}
