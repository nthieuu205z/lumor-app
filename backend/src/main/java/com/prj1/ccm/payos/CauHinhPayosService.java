package com.prj1.ccm.payos;

import com.prj1.ccm.nguoidung.NguoiDung;
import com.prj1.ccm.nguoidung.VaiTro;
import com.prj1.ccm.nguoithue.NhatKyThaoTacRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;
import java.util.regex.Pattern;

/** Cấu hình khoá payOS của một tổ chức (chỉ Chủ). Khoá chỉ giải mã ở {@link #khoa} ngay trước khi gọi payOS. */
@Service
public class CauHinhPayosService {
    private static final Logger LOG = LoggerFactory.getLogger(CauHinhPayosService.class);
    private static final Pattern KHOA = Pattern.compile("[A-Za-z0-9-]{8,128}");
    private static final SecureRandom NGAU_NHIEN = new SecureRandom();
    static final String CHUA_CAU_HINH = "PAYOS_CHUA_CAU_HINH";

    private final PayosRepository repo;
    private final PayosMaHoaKhoa maHoa;
    private final PayosClient client;
    private final NhatKyThaoTacRepository nhatKy;
    private final String publicUrl;

    CauHinhPayosService(PayosRepository repo, PayosMaHoaKhoa maHoa, PayosClient client, NhatKyThaoTacRepository nhatKy,
                        @Value("${app.lien-ket.public-url}") String publicUrl) {
        this.repo = repo;
        this.maHoa = maHoa;
        this.client = client;
        this.nhatKy = nhatKy;
        this.publicUrl = publicUrl.endsWith("/") ? publicUrl.substring(0, publicUrl.length() - 1) : publicUrl;
    }

    public record YeuCauLuuCauHinh(String clientId, String apiKey, String checksumKey) {
        @Override
        public String toString() {
            return "YeuCauLuuCauHinh[***]";
        }
    }

    @Transactional(readOnly = true)
    public CauHinhPayosDto lay(NguoiDung nguoiDung) {
        return dto(repo.timCauHinh(chu(nguoiDung)).orElse(null));
    }

    @Transactional
    public CauHinhPayosDto luu(NguoiDung nguoiDung, YeuCauLuuCauHinh y) {
        long toChuc = chu(nguoiDung);
        if (!maHoa.sanSang()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Máy chủ chưa bật thanh toán tự động (thiếu ARDO_PAYOS_MASTER_KEY).");
        }
        String clientId = sach(y == null ? null : y.clientId()), apiKey = sach(y == null ? null : y.apiKey()),
                checksum = sach(y == null ? null : y.checksumKey());
        if (!KHOA.matcher(clientId).matches() || !KHOA.matcher(apiKey).matches() || !KHOA.matcher(checksum).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Client ID, API Key và Checksum Key không đúng định dạng.");
        }
        var cu = repo.timCauHinh(toChuc);
        try {
            repo.luuCauHinh(toChuc, maHoa.maHoa(clientId, toChuc), maHoa.maHoa(apiKey, toChuc), maHoa.maHoa(checksum, toChuc),
                    bam(clientId), cuoi4(clientId), cuoi4(apiKey), cuoi4(checksum),
                    cu.map(PayosRepository.CauHinh::maWebhook).orElseGet(CauHinhPayosService::maWebhookMoi), nguoiDung.id());
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Client ID này đang được tổ chức khác sử dụng.");
        }
        nhatKy.ghi(nguoiDung.id(), "CAU_HINH_PAYOS_LUU", "TO_CHUC:" + toChuc,
                cu.map(c -> tomTat(c.cuoi4Client(), c.cuoi4Api(), c.cuoi4Checksum())).orElse("CHUA_CO"),
                tomTat(cuoi4(clientId), cuoi4(apiKey), cuoi4(checksum)));
        return dto(repo.timCauHinh(toChuc).orElseThrow());
    }

    /** Không giữ transaction trong lúc gọi payOS: webhook mẫu quay về đúng lúc này và cần ghi cùng dòng. */
    public CauHinhPayosDto kiemTra(NguoiDung nguoiDung) {
        long toChuc = chu(nguoiDung);
        var ch = repo.timCauHinh(toChuc).filter(c -> maHoa.sanSang())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, CHUA_CAU_HINH));
        String ketQua;
        try {
            JsonNode d = client.xacNhanWebhook(khoa(ch), publicUrl + "/api/payos/webhook/" + ch.maWebhook());
            String soTk = d.path("accountNumber").asString("");
            repo.datKetQuaKiemTra(toChuc, d.path("accountName").asString(null), soTk.isEmpty() ? null : cuoi4(soTk));
        } catch (PayosClient.PayosLoi e) {
            LOG.warn("payOS kiem-tra to_chuc={} HTTP {}", toChuc, e.httpStatus());
            nhatKy.ghi(nguoiDung.id(), "CAU_HINH_PAYOS_KIEM_TRA", "TO_CHUC:" + toChuc, null, "LOI_" + e.httpStatus());
            if (e.httpStatus() == 401) throw new ResponseStatusException(HttpStatus.CONFLICT, "Sai client id / api key.");
            if (e.httpStatus() == 400) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "payOS không nhận được địa chỉ webhook của Lumor. Kiểm tra địa chỉ công khai của hệ thống.");
            }
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Không kết nối được payOS. Thử lại sau.");
        }
        var sau = repo.timCauHinh(toChuc).orElseThrow();
        ketQua = sau.webhookXacNhanLuc() != null ? "DA_KET_NOI" : "WEBHOOK_CHUA_XAC_NHAN";
        nhatKy.ghi(nguoiDung.id(), "CAU_HINH_PAYOS_KIEM_TRA", "TO_CHUC:" + toChuc, null, ketQua);
        return dto(sau);
    }

    @Transactional
    public void xoa(NguoiDung nguoiDung) {
        long toChuc = chu(nguoiDung);
        var cu = repo.timCauHinh(toChuc);
        if (cu.isEmpty()) return;
        repo.huyChoCuaToChuc(toChuc);
        repo.xoaCauHinh(toChuc);
        nhatKy.ghi(nguoiDung.id(), "CAU_HINH_PAYOS_XOA", "TO_CHUC:" + toChuc,
                tomTat(cu.get().cuoi4Client(), cu.get().cuoi4Api(), cu.get().cuoi4Checksum()), "DA_XOA");
    }

    /** Giải mã khoá của chính tổ chức sở hữu cấu hình (AAD = id tổ chức). */
    PayosClient.Khoa khoa(PayosRepository.CauHinh ch) {
        return new PayosClient.Khoa(maHoa.giaiMa(ch.clientIdMh(), ch.toChucId()), maHoa.giaiMa(ch.apiKeyMh(), ch.toChucId()),
                maHoa.giaiMa(ch.checksumKeyMh(), ch.toChucId()));
    }

    private long chu(NguoiDung nguoiDung) {
        if (nguoiDung == null || nguoiDung.vaiTro() != VaiTro.CHU || nguoiDung.toChucId() == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        return nguoiDung.toChucId();
    }

    private CauHinhPayosDto dto(PayosRepository.CauHinh c) {
        if (c == null) return new CauHinhPayosDto(false, null, null, null, null, null, null, null, maHoa.sanSang(), null);
        return new CauHinhPayosDto(true, c.cuoi4Client(), c.cuoi4Api(), c.cuoi4Checksum(), c.tenTkNhan(), c.cuoi4TkNhan(),
                c.kiemTraLuc(), c.webhookXacNhanLuc(), maHoa.sanSang(), publicUrl + "/api/payos/webhook/" + c.maWebhook());
    }

    private static String sach(String s) {
        return s == null ? "" : s.trim();
    }

    private static String cuoi4(String s) {
        return s.length() <= 4 ? s : s.substring(s.length() - 4);
    }

    private static String tomTat(String client, String api, String checksum) {
        return "client=••••" + client + " api=••••" + api + " checksum=••••" + checksum;
    }

    private static String bam(String clientId) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(clientId.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    static String maWebhookMoi() {
        byte[] b = new byte[32];
        NGAU_NHIEN.nextBytes(b);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }
}
