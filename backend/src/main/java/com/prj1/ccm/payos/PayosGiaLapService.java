package com.prj1.ccm.payos;

import com.prj1.ccm.demo.DemoGuard;
import com.prj1.ccm.demo.HopCatService;
import com.prj1.ccm.dongho.DongHoNghiepVu;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.sql.init.dependency.DependsOnDatabaseInitialization;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Timestamp;
import java.time.Clock;
import java.util.List;
import java.util.function.Supplier;

/** Bộ phát hành/xác nhận nội bộ. Không dùng PayosClient hoặc tạo payload webhook. */
@Service
@DependsOnDatabaseInitialization
@ConditionalOnProperty(name = "lumor.demo.thanh-toan-gia-lap", havingValue = "true")
public class PayosGiaLapService {
    private static final String TIEN_TO = "lumor-demo-";
    static final String DAU_GIA_LAP_SQL = "payment_link_id = ('" + TIEN_TO + "' || order_code)";

    public record Don(long orderCode, String soTien, String phamVi, String trangThai) {}

    private final ObjectProvider<HopCatService> hopCat;
    private final JdbcTemplate jdbc;
    private final PayosRepository repo;
    private final PayosXuLyService xuLy;
    private final Clock gioThat;

    PayosGiaLapService(Environment env, ObjectProvider<HopCatService> hopCat, JdbcTemplate jdbc,
                       PayosRepository repo, PayosXuLyService xuLy, PayosMaHoaKhoa maHoa, Clock clock) {
        if (!env.getProperty("lumor.demo.bat", Boolean.class, false)) {
            throw new IllegalStateException("Thanh toán giả lập chỉ được bật cùng lumor.demo.bat.");
        }
        DemoGuard.kiemTraMoiTruong(env, jdbc);
        if (maHoa.sanSang() || Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM CAU_HINH_PAYOS)", Boolean.class))) {
            throw new IllegalStateException("Thanh toán giả lập không được bật cùng cấu hình payOS thật.");
        }
        this.hopCat = hopCat;
        this.jdbc = jdbc;
        this.repo = repo;
        this.xuLy = xuLy;
        this.gioThat = DongHoNghiepVu.gioThat(clock);
    }

    boolean bat(long toChucId) {
        return hopCat.getObject().laHopCat(toChucId);
    }

    static String dau(long orderCode) {
        return TIEN_TO + orderCode;
    }

    static boolean laDonGiaLap(PayosRepository.YeuCau y) {
        return dau(y.orderCode()).equals(y.paymentLinkId());
    }

    PayosClient.LinkMoi taoLink(long orderCode) {
        return new PayosClient.LinkMoi(dau(orderCode), "", "LUMOR-DEMO:" + orderCode, null, null);
    }

    @Transactional
    <T> T luuDon(Supplier<T> luu) {
        // Không cho trang điều khiển thấy đơn trước khi các dòng phân bổ được lưu.
        return luu.get();
    }

    public List<Don> danhSach(long toChucId) {
        kiemTraHopCat(toChucId);
        return jdbc.query("""
                SELECT order_code, so_tien, trang_thai,
                  CASE WHEN hop_dong_id IS NOT NULL THEN 'Cọc hợp đồng #' || hop_dong_id
                       ELSE 'Hoá đơn ' || (SELECT string_agg(hd.ma_hoa_don, ', ' ORDER BY hd.id)
                         FROM YEU_CAU_PAYOS_HOA_DON l JOIN HOA_DON hd ON hd.id = l.hoa_don_id
                         WHERE l.yeu_cau_id = y.id AND l.to_chuc_id = y.to_chuc_id) END AS pham_vi
                FROM YEU_CAU_THANH_TOAN_PAYOS y
                WHERE to_chuc_id = ? AND trang_thai = 'CHO' AND het_han_luc > ? AND
                """ + DAU_GIA_LAP_SQL + " ORDER BY order_code DESC",
                (rs, i) -> new Don(rs.getLong(1), rs.getBigDecimal(2).toPlainString(), rs.getString("pham_vi"), rs.getString(3)),
                toChucId, Timestamp.from(gioThat.instant()));
    }

    @Transactional
    public String xacNhan(long toChucId, long orderCode) {
        hopCat.getObject().khoaDieuKhien();
        kiemTraHopCat(toChucId);
        var y = repo.khoaYeuCau(toChucId, orderCode).filter(PayosGiaLapService::laDonGiaLap)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (repo.daCoGiaoDich(toChucId, dau(orderCode))) return y.trangThai();
        if (!"CHO".equals(y.trangThai()) || !y.hetHanLuc().isAfter(gioThat.instant())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Đơn giả lập không còn chờ xác nhận.");
        }
        xuLy.ghiGiaLap(y);
        return repo.timYeuCau(y.id()).orElseThrow().trangThai();
    }

    private void kiemTraHopCat(long toChucId) {
        if (!bat(toChucId)) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }
}
