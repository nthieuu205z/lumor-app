package com.prj1.ccm.payos;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Base64;

/** AES-256-GCM cho khoá payOS của từng tổ chức; AAD = id tổ chức nên bản mã không chép sang tổ chức khác được. */
@Component
public class PayosMaHoaKhoa {
    private static final int IV = 12;
    private static final SecureRandom NGAU_NHIEN = new SecureRandom();
    private final SecretKeySpec khoaChu;

    /** Để trống = payOS tắt. Có giá trị mà không phải base64 của đúng 32 byte = từ chối khởi động. */
    public PayosMaHoaKhoa(@Value("${app.payos.master-key:}") String khoaChu) {
        if (khoaChu == null || khoaChu.isBlank()) {
            this.khoaChu = null;
            return;
        }
        byte[] b;
        try {
            b = Base64.getDecoder().decode(khoaChu.trim());
        } catch (IllegalArgumentException e) {
            throw new IllegalStateException("ARDO_PAYOS_MASTER_KEY phải là base64 của đúng 32 byte (openssl rand -base64 32).");
        }
        if (b.length != 32) {
            throw new IllegalStateException("ARDO_PAYOS_MASTER_KEY phải là base64 của đúng 32 byte (openssl rand -base64 32).");
        }
        this.khoaChu = new SecretKeySpec(b, "AES");
    }

    public boolean sanSang() {
        return khoaChu != null;
    }

    public byte[] maHoa(String ro, long toChucId) {
        try {
            byte[] iv = new byte[IV];
            NGAU_NHIEN.nextBytes(iv);
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, batBuoc(), new GCMParameterSpec(128, iv));
            c.updateAAD(aad(toChucId));
            byte[] ct = c.doFinal(ro.getBytes(StandardCharsets.UTF_8));
            return ByteBuffer.allocate(IV + ct.length).put(iv).put(ct).array();
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Không mã hoá được khoá payOS", e);
        }
    }

    public String giaiMa(byte[] maHoa, long toChucId) {
        try {
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, batBuoc(), new GCMParameterSpec(128, maHoa, 0, IV));
            c.updateAAD(aad(toChucId));
            return new String(c.doFinal(maHoa, IV, maHoa.length - IV), StandardCharsets.UTF_8);
        } catch (GeneralSecurityException | IllegalArgumentException e) {
            throw new IllegalStateException("Không giải mã được khoá payOS (sai khoá chủ hoặc sai tổ chức)");
        }
    }

    private SecretKeySpec batBuoc() {
        if (khoaChu == null) throw new IllegalStateException("ARDO_PAYOS_MASTER_KEY chưa được đặt");
        return khoaChu;
    }

    private static byte[] aad(long toChucId) {
        return Long.toString(toChucId).getBytes(StandardCharsets.UTF_8);
    }
}
