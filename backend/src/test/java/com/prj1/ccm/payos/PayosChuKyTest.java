package com.prj1.ccm.payos;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import static org.assertj.core.api.Assertions.assertThat;

class PayosChuKyTest {
    private static final String KHOA_MAU = "1a54716c8f0efb2744fb28b6e38b25da7f67a925d98bc1c18bd8faaecadd7675";
    private static final String DATA_MAU = """
            {"orderCode":123,"amount":3000,"description":"VQRIO123","accountNumber":"12345678","reference":"TF230204212323",
             "transactionDateTime":"2023-02-04 18:25:00","currency":"VND","paymentLinkId":"124c33293c43417ab7879e14c8d9eb18",
             "code":"00","desc":"Thành công","counterAccountBankId":"","counterAccountBankName":"","counterAccountName":"",
             "counterAccountNumber":"","virtualAccountName":"","virtualAccountNumber":""}""";
    private static final String CHU_KY_MAU = "412e915d2871504ed31be63c8f62a149a4410d34c4c42affc9006ef9917eaa03";
    private final JsonMapper json = JsonMapper.builder().build();

    @Test
    void webhook_khopVectorMauPhpCuaPayos() {
        JsonNode data = json.readTree(DATA_MAU);
        assertThat(PayosChuKy.webhook(KHOA_MAU, data)).isEqualTo(CHU_KY_MAU);
        assertThat(PayosChuKy.webhookHopLe(KHOA_MAU, data, CHU_KY_MAU)).isTrue();
        assertThat(PayosChuKy.webhookHopLe(KHOA_MAU, data, CHU_KY_MAU.toUpperCase())).isTrue();
    }

    @Test
    void webhook_doiMotKyTuAmount_hoacSaiKhoa_thiSai() {
        JsonNode sua = json.readTree(DATA_MAU.replace("\"amount\":3000", "\"amount\":3001"));
        assertThat(PayosChuKy.webhookHopLe(KHOA_MAU, sua, CHU_KY_MAU)).isFalse();
        assertThat(PayosChuKy.webhookHopLe(KHOA_MAU.replace('1', '2'), json.readTree(DATA_MAU), CHU_KY_MAU)).isFalse();
        assertThat(PayosChuKy.webhookHopLe(KHOA_MAU, json.readTree(DATA_MAU), null)).isFalse();
        assertThat(PayosChuKy.webhookHopLe(KHOA_MAU, null, CHU_KY_MAU)).isFalse();
    }

    @Test
    void taoLink_khopVectorCuaSpec() {
        assertThat(PayosChuKy.taoLink(KHOA_MAU, 2000, "https://lumor.id.vn/hoa-don-cua-toi", "TT100001", 100001, "https://lumor.id.vn/hoa-don-cua-toi"))
                .isEqualTo("1770471d9f095359199ee8677b718fca53561c3793f72c745acae3a4314d8de0");
        assertThat(PayosChuKy.taoLink(KHOA_MAU, 2001, "https://lumor.id.vn/hoa-don-cua-toi", "TT100001", 100001, "https://lumor.id.vn/hoa-don-cua-toi"))
                .isNotEqualTo("1770471d9f095359199ee8677b718fca53561c3793f72c745acae3a4314d8de0");
    }
}
