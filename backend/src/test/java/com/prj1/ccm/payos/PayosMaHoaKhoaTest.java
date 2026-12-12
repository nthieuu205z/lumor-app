package com.prj1.ccm.payos;

import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PayosMaHoaKhoaTest {
    private static final String KHOA_CHU = Base64.getEncoder().encodeToString(new byte[32]);
    private final PayosMaHoaKhoa maHoa = new PayosMaHoaKhoa(KHOA_CHU);

    @Test
    void giaiMaDung_haiLanMaHoaRaHaiBanMaKhac_vaKhongChuaBanRo() {
        byte[] a = maHoa.maHoa("checksum-key-rat-bi-mat", 7), b = maHoa.maHoa("checksum-key-rat-bi-mat", 7);
        assertThat(maHoa.giaiMa(a, 7)).isEqualTo("checksum-key-rat-bi-mat");
        assertThat(a).isNotEqualTo(b);
        assertThat(new String(a, java.nio.charset.StandardCharsets.ISO_8859_1)).doesNotContain("rat-bi-mat");
    }

    @Test
    void aadToChucKhac_hoacBanMaBiSua_hoacKhoaChuKhac_thiLoi() {
        byte[] a = maHoa.maHoa("x-secret", 7);
        assertThatThrownBy(() -> maHoa.giaiMa(a, 8)).isInstanceOf(IllegalStateException.class);
        byte[] sua = Arrays.copyOf(a, a.length);
        sua[sua.length - 1] ^= 1;
        assertThatThrownBy(() -> maHoa.giaiMa(sua, 7)).isInstanceOf(IllegalStateException.class);
        byte[] khac = new byte[32];
        khac[0] = 1;
        assertThatThrownBy(() -> new PayosMaHoaKhoa(Base64.getEncoder().encodeToString(khac)).giaiMa(a, 7)).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void khoaChu_trong_thiTat_saiDinhDang_thiTuChoiKhoiDong() {
        assertThat(new PayosMaHoaKhoa("").sanSang()).isFalse();
        assertThat(new PayosMaHoaKhoa(null).sanSang()).isFalse();
        assertThat(maHoa.sanSang()).isTrue();
        assertThatThrownBy(() -> new PayosMaHoaKhoa("khong-phai-base64!!")).isInstanceOf(IllegalStateException.class).hasMessageContaining("ARDO_PAYOS_MASTER_KEY");
        assertThatThrownBy(() -> new PayosMaHoaKhoa(Base64.getEncoder().encodeToString(new byte[16]))).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new PayosMaHoaKhoa("").maHoa("x", 1)).isInstanceOf(IllegalStateException.class);
    }
}
