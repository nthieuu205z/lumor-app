package com.prj1.ccm.payos;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;

import java.math.BigDecimal;
import java.time.Instant;

/** Hỏi payOS bù cho webhook lạc (AC6). Không giữ transaction trong lúc gọi mạng. */
@Service
public class PayosDoiSoatService {
    private static final Logger LOG = LoggerFactory.getLogger(PayosDoiSoatService.class);
    private static final int PHUT_GIUA_HAI_LAN = 5;

    private final PayosRepository repo;
    private final PayosMaHoaKhoa maHoa;
    private final CauHinhPayosService cauHinh;
    private final PayosClient client;
    private final PayosXuLyService xuLy;

    PayosDoiSoatService(PayosRepository repo, PayosMaHoaKhoa maHoa, CauHinhPayosService cauHinh, PayosClient client, PayosXuLyService xuLy) {
        this.repo = repo;
        this.maHoa = maHoa;
        this.cauHinh = cauHinh;
        this.client = client;
        this.xuLy = xuLy;
    }

    /** Mọi yêu cầu CHO trong 24 giờ qua chưa hỏi trong 5 phút. */
    public int doiSoatDenHan() {
        int n = 0;
        for (Long id : repo.canDoiSoat(PHUT_GIUA_HAI_LAN)) {
            if (repo.giaoQuyenDoiSoat(id, PHUT_GIUA_HAI_LAN * 60)) {
                doiSoatMot(id);
                n++;
            }
        }
        return n;
    }

    /** Người gọi đã giành quyền hỏi (đã đặt doi_soat_luc). Lỗi một yêu cầu không làm hỏng yêu cầu khác. */
    void doiSoatMot(long yeuCauId) {
        try {
            var yc = repo.timYeuCau(yeuCauId).orElse(null);
            var ch = yc == null || PayosGiaLapService.laDonGiaLap(yc) || !maHoa.sanSang() ? null : repo.timCauHinh(yc.toChucId()).orElse(null);
            if (ch == null || !"CHO".equals(yc.trangThai())) return;
            JsonNode d = client.hoiTrangThai(cauHinh.khoa(ch), yc.orderCode());
            JsonNode cacGiaoDich = d.path("transactions");
            int soTach = 0;
            for (JsonNode t : cacGiaoDich) {
                BigDecimal amount = t.path("amount").decimalValue();
                if (amount.signum() <= 0) continue;
                xuLy.ghiTuDoiSoat(yc.toChucId(), new PayosXuLyService.GiaoDich(yc.orderCode(), yc.paymentLinkId(), amount,
                        t.path("reference").asString(""), t.path("transactionDateTime").asString(null), t));
                soTach++;
            }
            BigDecimal daTra = d.path("amountPaid").decimalValue();
            if (soTach == 0 && daTra.signum() > 0) {
                xuLy.canXuLyKhongTachDuoc(yc.id(), daTra);
                return;
            }
            var sau = repo.timYeuCau(yc.id()).orElseThrow();
            if ("CHO".equals(sau.trangThai()) && daTra.signum() == 0) {
                String trangThaiPayos = d.path("status").asString("");
                // Giờ thật: hạn QR theo payOS, không theo đồng hồ nghiệp vụ.
                if ("CANCELLED".equalsIgnoreCase(trangThaiPayos)) repo.datTrangThai(sau.id(), "HUY");
                else if ("EXPIRED".equalsIgnoreCase(trangThaiPayos) || sau.hetHanLuc().isBefore(Instant.now())) repo.datTrangThai(sau.id(), "HET_HAN");
            }
        } catch (PayosClient.PayosLoi e) {
            LOG.warn("payOS doi soat yeu_cau={} HTTP {}", yeuCauId, e.httpStatus());
        } catch (RuntimeException e) {
            LOG.error("payOS doi soat yeu_cau={} loi {}", yeuCauId, e.getClass().getSimpleName());
        }
    }
}
