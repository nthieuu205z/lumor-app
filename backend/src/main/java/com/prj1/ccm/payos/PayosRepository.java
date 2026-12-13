package com.prj1.ccm.payos;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;

/** SQL của ba bảng payOS và vài truy vấn hoá đơn chỉ-đọc dùng riêng cho gói này. */
@Repository
class PayosRepository {
    record CauHinh(long toChucId, byte[] clientIdMh, byte[] apiKeyMh, byte[] checksumKeyMh, String cuoi4Client, String cuoi4Api,
                   String cuoi4Checksum, String maWebhook, String tenTkNhan, String cuoi4TkNhan, Instant kiemTraLuc,
                   Instant webhookXacNhanLuc) {
    }

    /** {@code hoaDonId} xor {@code hopDongId} (CHECK V73): yêu cầu cọc chỉ có hopDongId. */
    record YeuCau(long id, long orderCode, long toChucId, Long hoaDonId, BigDecimal soTien, String paymentLinkId, String qrCode,
                  String checkoutUrl, String tenTkNhan, String cuoi4TkNhan, String trangThai, Instant hetHanLuc, long nguoiTaoId, Long hopDongId) {
    }

    record HopDongCoc(long id, long toChucId, long toaNhaId, String trangThai, BigDecimal tienCoc, BigDecimal soDu,
                      boolean canDoiChieu, boolean daChuyenCoc) {
    }

    record HoaDon(long id, long toChucId, long toaNhaId, String maHoaDon, String soPhong, String trangThai, BigDecimal tongTien,
                  BigDecimal daThu, long hopDongId, LocalDate hanThanhToan) {
    }

    /** Một dòng nối yêu cầu ↔ hoá đơn: phần server tính lúc tạo QR và phần tiền về đã chia cho hoá đơn đó. */
    record LienKet(long hoaDonId, BigDecimal soTienPhanBo, BigDecimal daPhanBo) {
    }

    record ChiTietPhanBo(long hoaDonId, BigDecimal soTienYeuCau, BigDecimal soTienDaGhi, Long thanhToanId,
                               String maBienLai, String trangThai, String lyDo) {
    }

    record HoaDonChiTietThongTin(long id, String maHoaDon, Integer thang, Integer nam, String trangThai,
                                 BigDecimal tongTien, BigDecimal daThu, BigDecimal soTienDuThu) {
    }

    record BienLaiXacMinh(long thanhToanId, String maBienLai, String maHoaDon, BigDecimal soTien) {
    }

    private static final String COT_YEU_CAU = "id, order_code, to_chuc_id, hoa_don_id, so_tien, payment_link_id, chuoi_emv, checkout_url, "
            + "ten_tk_nhan, cuoi4_tk_nhan, trang_thai, het_han_luc, nguoi_tao_id, hop_dong_id";
    private static final String TU_HOA_DON = """
            SELECT hd.id, hd.to_chuc_id, p.toa_nha_id, hd.ma_hoa_don, p.so_phong, hd.trang_thai, hd.tong_tien, hd.da_thu,
                   hd.hop_dong_id, hd.han_thanh_toan
            FROM HOA_DON hd JOIN HOP_DONG h ON h.id = hd.hop_dong_id JOIN PHONG p ON p.id = h.phong_id
            """;

    private final JdbcTemplate jdbc;

    PayosRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    private static Instant luc(java.sql.ResultSet rs, String cot) throws java.sql.SQLException {
        OffsetDateTime t = rs.getObject(cot, OffsetDateTime.class);
        return t == null ? null : t.toInstant();
    }

    private static final RowMapper<CauHinh> CAU_HINH = (rs, i) -> new CauHinh(rs.getLong("to_chuc_id"), rs.getBytes("client_id_mh"),
            rs.getBytes("api_key_mh"), rs.getBytes("checksum_key_mh"), rs.getString("cuoi4_client"), rs.getString("cuoi4_api"),
            rs.getString("cuoi4_checksum"), rs.getString("ma_webhook"), rs.getString("ten_tk_nhan"), rs.getString("cuoi4_tk_nhan"),
            luc(rs, "kiem_tra_luc"), luc(rs, "webhook_xac_nhan_luc"));

    private static final RowMapper<YeuCau> YEU_CAU = (rs, i) -> new YeuCau(rs.getLong("id"), rs.getLong("order_code"),
            rs.getLong("to_chuc_id"), rs.getObject("hoa_don_id", Long.class), rs.getBigDecimal("so_tien"), rs.getString("payment_link_id"),
            rs.getString("chuoi_emv"), rs.getString("checkout_url"), rs.getString("ten_tk_nhan"), rs.getString("cuoi4_tk_nhan"),
            rs.getString("trang_thai"), luc(rs, "het_han_luc"), rs.getLong("nguoi_tao_id"), rs.getObject("hop_dong_id", Long.class));

    private static final RowMapper<HoaDon> HOA_DON = (rs, i) -> new HoaDon(rs.getLong(1), rs.getLong(2), rs.getLong(3),
            rs.getString(4), rs.getString(5), rs.getString(6), rs.getBigDecimal(7), rs.getBigDecimal(8), rs.getLong(9),
            rs.getObject(10, LocalDate.class));

    // ---- cấu hình
    Optional<CauHinh> timCauHinh(long toChucId) {
        return jdbc.query("SELECT * FROM CAU_HINH_PAYOS WHERE to_chuc_id = ?", CAU_HINH, toChucId).stream().findFirst();
    }

    Optional<CauHinh> timTheoMaWebhook(String ma) {
        return jdbc.query("SELECT * FROM CAU_HINH_PAYOS WHERE ma_webhook = ?", CAU_HINH, ma).stream().findFirst();
    }

    /** Khoá mới => phải kiểm tra lại: xoá kết quả kiểm tra cũ. Ném DuplicateKeyException nếu client id thuộc tổ chức khác. */
    void luuCauHinh(long toChucId, byte[] clientMh, byte[] apiMh, byte[] checksumMh, String clientBam, String cuoi4Client,
                    String cuoi4Api, String cuoi4Checksum, String maWebhookMoi, long nguoiId) {
        jdbc.update("""
                INSERT INTO CAU_HINH_PAYOS(to_chuc_id, client_id_mh, api_key_mh, checksum_key_mh, client_id_bam, cuoi4_client, cuoi4_api,
                                           cuoi4_checksum, ma_webhook, cap_nhat_boi)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT (to_chuc_id) DO UPDATE SET client_id_mh = EXCLUDED.client_id_mh, api_key_mh = EXCLUDED.api_key_mh,
                    checksum_key_mh = EXCLUDED.checksum_key_mh, client_id_bam = EXCLUDED.client_id_bam,
                    cuoi4_client = EXCLUDED.cuoi4_client, cuoi4_api = EXCLUDED.cuoi4_api, cuoi4_checksum = EXCLUDED.cuoi4_checksum,
                    ten_tk_nhan = NULL, cuoi4_tk_nhan = NULL, kiem_tra_luc = NULL, webhook_xac_nhan_luc = NULL,
                    cap_nhat_boi = EXCLUDED.cap_nhat_boi, cap_nhat_luc = now()
                """, toChucId, clientMh, apiMh, checksumMh, clientBam, cuoi4Client, cuoi4Api, cuoi4Checksum, maWebhookMoi, nguoiId);
    }

    void datKetQuaKiemTra(long toChucId, String tenTk, String cuoi4Tk) {
        jdbc.update("UPDATE CAU_HINH_PAYOS SET ten_tk_nhan = ?, cuoi4_tk_nhan = ?, kiem_tra_luc = now() WHERE to_chuc_id = ?", tenTk, cuoi4Tk, toChucId);
    }

    void datWebhookXacNhan(long toChucId) {
        jdbc.update("UPDATE CAU_HINH_PAYOS SET webhook_xac_nhan_luc = now() WHERE to_chuc_id = ?", toChucId);
    }

    void xoaCauHinh(long toChucId) {
        jdbc.update("DELETE FROM CAU_HINH_PAYOS WHERE to_chuc_id = ?", toChucId);
    }

    // ---- hoá đơn
    Optional<HoaDon> timHoaDonCuaNguoiThue(long hoaDonId, long nguoiThueId) {
        return jdbc.query(TU_HOA_DON + " WHERE hd.id = ? AND h.nguoi_thue_id = ?", HOA_DON, hoaDonId, nguoiThueId).stream().findFirst();
    }

    Optional<HoaDon> timHoaDonTrongToa(long toaNhaId, long kyId, long hoaDonId) {
        return jdbc.query(TU_HOA_DON + " WHERE hd.id = ? AND hd.ky_id = ? AND p.toa_nha_id = ?", HOA_DON, hoaDonId, kyId, toaNhaId)
                .stream().findFirst();
    }

    /** Hoá đơn quyết toán (không kỳ) của đúng hợp đồng này. */
    Optional<HoaDon> timHoaDonQuyetToan(long hopDongId, long hoaDonId) {
        return jdbc.query(TU_HOA_DON + " WHERE hd.id = ? AND hd.hop_dong_id = ? AND hd.ky_id IS NULL", HOA_DON, hoaDonId, hopDongId).stream().findFirst();
    }

    private static final String TU_HOP_DONG_COC = """
            SELECT h.id, t.to_chuc_id, p.toa_nha_id, h.trang_thai, h.tien_coc, c.so_du, c.can_doi_chieu, c.da_chuyen_coc
            FROM HOP_DONG h JOIN PHONG p ON p.id = h.phong_id JOIN TOA_NHA t ON t.id = p.toa_nha_id
            JOIN HOP_DONG_SO_DU_COC c ON c.id = h.id
            """;
    private static final RowMapper<HopDongCoc> HOP_DONG_COC = (rs, i) -> new HopDongCoc(
            rs.getLong(1), rs.getLong(2), rs.getLong(3), rs.getString(4), rs.getBigDecimal(5), rs.getBigDecimal(6),
            rs.getBoolean(7), rs.getBoolean(8));

    Optional<HopDongCoc> timHopDongCoc(long hopDongId) {
        return jdbc.query(TU_HOP_DONG_COC + " WHERE h.id = ?", HOP_DONG_COC, hopDongId).stream().findFirst();
    }

    Optional<HopDongCoc> timHopDongCocCuaNguoiThue(long hopDongId, long nguoiThueId) {
        return jdbc.query(TU_HOP_DONG_COC + " WHERE h.id = ? AND h.nguoi_thue_id = ?",
                HOP_DONG_COC, hopDongId, nguoiThueId).stream().findFirst();
    }

    private static String dauHoi(int n) {
        return String.join(",", java.util.Collections.nCopies(n, "?"));
    }

    /** Hoá đơn của chính người thuê, cũ nhất trước (hạn rồi id). Thiếu hoá đơn nào thì danh sách ngắn hơn {@code ids}. */
    List<HoaDon> timHoaDonCuaNguoiThue(List<Long> ids, long nguoiThueId) {
        var tham = new java.util.ArrayList<Object>(ids);
        tham.add(nguoiThueId);
        return jdbc.query(TU_HOA_DON + " WHERE hd.id IN (" + dauHoi(ids.size()) + ") AND h.nguoi_thue_id = ? ORDER BY hd.han_thanh_toan, hd.id",
                HOA_DON, tham.toArray());
    }

    List<HoaDon> timHoaDonTrongToa(long toaNhaId, List<Long> ids) {
        var tham = new java.util.ArrayList<Object>(ids);
        tham.add(toaNhaId);
        return jdbc.query(TU_HOA_DON + " WHERE hd.id IN (" + dauHoi(ids.size()) + ") AND p.toa_nha_id = ? ORDER BY hd.han_thanh_toan, hd.id",
                HOA_DON, tham.toArray());
    }

    /** Khoá các hoá đơn theo id tăng dần (mọi luồng cùng thứ tự → không deadlock) trước khi ghi thu. */
    void khoaHoaDon(List<Long> ids) {
        var sapXep = ids.stream().sorted().toList();
        jdbc.queryForList("SELECT id FROM HOA_DON WHERE id IN (" + dauHoi(sapXep.size()) + ") ORDER BY id FOR UPDATE", Long.class, sapXep.toArray());
    }

    Optional<HoaDon> timHoaDon(long hoaDonId) {
        return jdbc.query(TU_HOA_DON + " WHERE hd.id = ?", HOA_DON, hoaDonId).stream().findFirst();
    }

    // ---- yêu cầu thanh toán
    /** Yêu cầu CHO còn hạn cùng người tạo, cùng số tiền và đúng cùng tập hoá đơn ({@code ids} đã sắp tăng dần). */
    Optional<YeuCau> timDungLai(List<Long> ids, long nguoiTaoId, BigDecimal soTien) {
        String tap = ids.stream().map(String::valueOf).collect(java.util.stream.Collectors.joining(",", "{", "}"));
        return jdbc.query("SELECT " + COT_YEU_CAU + """
                 FROM YEU_CAU_THANH_TOAN_PAYOS y WHERE nguoi_tao_id = ? AND trang_thai = 'CHO' AND so_tien = ?
                   AND het_han_luc >= now() + interval '2 minutes'
                   AND (SELECT array_agg(l.hoa_don_id ORDER BY l.hoa_don_id) FROM YEU_CAU_PAYOS_HOA_DON l WHERE l.yeu_cau_id = y.id) = ?::bigint[]
                 ORDER BY id DESC LIMIT 1
                """, YEU_CAU, nguoiTaoId, soTien, tap).stream().findFirst();
    }

    /** Yêu cầu cọc CHO còn hạn của cùng hợp đồng và cùng số tiền. */
    Optional<YeuCau> timDungLaiCoc(long hopDongId, BigDecimal soTien) {
        return jdbc.query("SELECT " + COT_YEU_CAU + """
                 FROM YEU_CAU_THANH_TOAN_PAYOS WHERE hop_dong_id = ? AND trang_thai = 'CHO' AND so_tien = ?
                   AND het_han_luc >= now() + interval '2 minutes' ORDER BY id DESC LIMIT 1
                """, YEU_CAU, hopDongId, soTien).stream().findFirst();
    }

    void themLienKet(long yeuCauId, long toChucId, long hoaDonId, BigDecimal soTienPhanBo) {
        jdbc.update("INSERT INTO YEU_CAU_PAYOS_HOA_DON(yeu_cau_id, to_chuc_id, hoa_don_id, so_tien_phan_bo) VALUES (?, ?, ?, ?)",
                yeuCauId, toChucId, hoaDonId, soTienPhanBo);
    }

    /** Hoá đơn của yêu cầu, cũ nhất trước: thứ tự chia tiền khi tiền về. */
    List<LienKet> lienKet(long yeuCauId) {
        return jdbc.query("""
                SELECT l.hoa_don_id, l.so_tien_phan_bo, l.da_phan_bo FROM YEU_CAU_PAYOS_HOA_DON l JOIN HOA_DON hd ON hd.id = l.hoa_don_id
                WHERE l.yeu_cau_id = ? ORDER BY hd.han_thanh_toan, hd.id
                """, (rs, i) -> new LienKet(rs.getLong(1), rs.getBigDecimal(2), rs.getBigDecimal(3)), yeuCauId);
    }

    void congDaPhanBo(long yeuCauId, long hoaDonId, BigDecimal them) {
        jdbc.update("UPDATE YEU_CAU_PAYOS_HOA_DON SET da_phan_bo = da_phan_bo + ? WHERE yeu_cau_id = ? AND hoa_don_id = ?", them, yeuCauId, hoaDonId);
    }

    long layOrderCodeMoi() {
        return jdbc.queryForObject("SELECT nextval('seq_payos_order_code')", Long.class);
    }

    YeuCau themYeuCau(long orderCode, long toChucId, Long hoaDonId, Long hopDongId, BigDecimal soTien, String paymentLinkId, String qrCode,
                      String checkoutUrl, String tenTk, String cuoi4Tk, Instant hetHan, long nguoiTaoId) {
        return jdbc.queryForObject("""
                INSERT INTO YEU_CAU_THANH_TOAN_PAYOS(order_code, to_chuc_id, hoa_don_id, so_tien, payment_link_id, chuoi_emv, checkout_url,
                    ten_tk_nhan, cuoi4_tk_nhan, het_han_luc, nguoi_tao_id, doi_soat_luc, hop_dong_id)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, now(), ?)
                RETURNING """ + " " + COT_YEU_CAU, YEU_CAU, orderCode, toChucId, hoaDonId, soTien, paymentLinkId, qrCode, checkoutUrl,
                tenTk, cuoi4Tk, java.sql.Timestamp.from(hetHan), nguoiTaoId, hopDongId);
    }

    Optional<YeuCau> timYeuCau(long id) {
        return jdbc.query("SELECT " + COT_YEU_CAU + " FROM YEU_CAU_THANH_TOAN_PAYOS WHERE id = ?", YEU_CAU, id).stream().findFirst();
    }

    void khoaHopDong(long hopDongId) {
        jdbc.queryForList("SELECT id FROM HOP_DONG WHERE id = ? FOR UPDATE", Long.class, hopDongId);
    }

    /** Khoá hợp đồng trước yêu cầu cọc, cùng thứ tự với thanh lý. */
    Optional<YeuCau> khoaYeuCau(long toChucId, long orderCode) {
        jdbc.queryForList("""
                SELECT h.id FROM HOP_DONG h JOIN YEU_CAU_THANH_TOAN_PAYOS y ON y.hop_dong_id = h.id
                WHERE y.to_chuc_id = ? AND y.order_code = ? FOR UPDATE OF h
                """, Long.class, toChucId, orderCode);
        return jdbc.query("SELECT " + COT_YEU_CAU + " FROM YEU_CAU_THANH_TOAN_PAYOS WHERE to_chuc_id = ? AND order_code = ? FOR UPDATE",
                YEU_CAU, toChucId, orderCode).stream().findFirst();
    }

    void datTrangThai(long id, String trangThai) {
        jdbc.update("UPDATE YEU_CAU_THANH_TOAN_PAYOS SET trang_thai = ? WHERE id = ?", trangThai, id);
    }

    void datLyDoCanXuLy(long id, String lyDo) {
        jdbc.update("UPDATE YEU_CAU_THANH_TOAN_PAYOS SET ly_do_can_xu_ly = ? WHERE id = ?", lyDo, id);
    }

    String lyDoCanXuLy(long id) {
        return jdbc.query("SELECT ly_do_can_xu_ly FROM YEU_CAU_THANH_TOAN_PAYOS WHERE id = ?", (rs, i) -> rs.getString(1), id)
                .stream().filter(java.util.Objects::nonNull).findFirst().orElse(null);
    }

    List<HoaDonChiTietThongTin> hoaDonTrongYeuCau(long yeuCauId) {
        return jdbc.query("""
                SELECT hd.id, hd.ma_hoa_don, ky.thang, ky.nam, hd.trang_thai, hd.tong_tien, hd.da_thu, l.so_tien_phan_bo
                FROM YEU_CAU_THANH_TOAN_PAYOS y
                JOIN HOA_DON goc ON goc.id = y.hoa_don_id AND goc.to_chuc_id = y.to_chuc_id
                JOIN YEU_CAU_PAYOS_HOA_DON l ON l.yeu_cau_id = y.id AND l.to_chuc_id = y.to_chuc_id
                JOIN HOA_DON hd ON hd.id = l.hoa_don_id AND hd.to_chuc_id = y.to_chuc_id AND hd.hop_dong_id = goc.hop_dong_id
                LEFT JOIN KY_THANH_TOAN ky ON ky.id = hd.ky_id
                WHERE l.yeu_cau_id = ?
                ORDER BY hd.han_thanh_toan, hd.id
                """, (rs, i) -> new HoaDonChiTietThongTin(
                rs.getLong(1),
                rs.getString(2),
                rs.getObject(3, Integer.class),
                rs.getObject(4, Integer.class),
                rs.getString(5),
                rs.getBigDecimal(6),
                rs.getBigDecimal(7),
                rs.getBigDecimal(8)
        ), yeuCauId);
    }

    List<ChiTietPhanBo> chiTietPhanBo(long yeuCauId) {
        return jdbc.query("""
                SELECT ct.hoa_don_id, ct.so_tien_yeu_cau, ct.so_tien_da_ghi, tt.id, tt.ma_bien_lai, ct.trang_thai, ct.ly_do
                FROM YEU_CAU_PAYOS_CHI_TIET ct
                JOIN YEU_CAU_THANH_TOAN_PAYOS y ON y.id = ct.yeu_cau_id AND y.to_chuc_id = ct.to_chuc_id
                JOIN HOA_DON goc ON goc.id = y.hoa_don_id AND goc.to_chuc_id = y.to_chuc_id
                JOIN HOA_DON hd ON hd.id = ct.hoa_don_id AND hd.to_chuc_id = y.to_chuc_id AND hd.hop_dong_id = goc.hop_dong_id
                LEFT JOIN THANH_TOAN tt ON tt.id = ct.thanh_toan_id AND tt.hoa_don_id = hd.id
                WHERE ct.yeu_cau_id = ?
                ORDER BY ct.id
                """, (rs, i) -> new ChiTietPhanBo(
                rs.getLong(1),
                rs.getBigDecimal(2),
                rs.getBigDecimal(3),
                rs.getObject(4, Long.class),
                rs.getString(5),
                rs.getString(6),
                rs.getString(7)
        ), yeuCauId);
    }

    static String tongVaoSoDu(List<ChiTietPhanBo> chiTiet) {
        if (chiTiet.isEmpty()) return null;
        return chiTiet.stream().filter(ct -> "DA_GHI".equals(ct.trangThai()))
                .map(ct -> ct.soTienYeuCau().subtract(ct.soTienDaGhi()))
                .reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2).toPlainString();
    }

    List<BienLaiXacMinh> bienLaiTuChiTiet(long yeuCauId) {
        return jdbc.query("""
                SELECT tt.id, tt.ma_bien_lai, hd.ma_hoa_don, tt.so_tien
                FROM YEU_CAU_PAYOS_CHI_TIET ct
                JOIN YEU_CAU_THANH_TOAN_PAYOS y ON y.id = ct.yeu_cau_id AND y.to_chuc_id = ct.to_chuc_id
                JOIN HOA_DON goc ON goc.id = y.hoa_don_id AND goc.to_chuc_id = y.to_chuc_id
                JOIN HOA_DON hd ON hd.id = ct.hoa_don_id AND hd.to_chuc_id = y.to_chuc_id AND hd.hop_dong_id = goc.hop_dong_id
                JOIN THANH_TOAN tt ON tt.id = ct.thanh_toan_id AND tt.hoa_don_id = hd.id
                WHERE ct.yeu_cau_id = ? AND ct.trang_thai = 'DA_GHI'
                ORDER BY ct.id
                """, (rs, i) -> new BienLaiXacMinh(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getBigDecimal(4)), yeuCauId);
    }

    /** Chỉ dùng cho đơn cũ V69/V72 có đúng 1 hoá đơn và FK trực tiếp PAYOS_GIAO_DICH.thanh_toan_id. */
    List<BienLaiXacMinh> bienLaiDonCuMotHoaDon(long yeuCauId) {
        return jdbc.query("""
                SELECT tt.id, tt.ma_bien_lai, hd.ma_hoa_don, tt.so_tien
                FROM PAYOS_GIAO_DICH g
                JOIN YEU_CAU_THANH_TOAN_PAYOS y ON y.id = g.yeu_cau_id AND y.to_chuc_id = g.to_chuc_id
                JOIN THANH_TOAN tt ON tt.id = g.thanh_toan_id
                JOIN HOA_DON hd ON hd.id = tt.hoa_don_id AND hd.id = y.hoa_don_id AND hd.to_chuc_id = y.to_chuc_id
                WHERE g.yeu_cau_id = ? AND g.ket_qua = 'DA_GHI' AND g.thanh_toan_id IS NOT NULL
                ORDER BY g.id
                """, (rs, i) -> new BienLaiXacMinh(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getBigDecimal(4)), yeuCauId);
    }

    void themChiTietPhanBo(long yeuCauId, Long giaoDichId, long hoaDonId, long toChucId, BigDecimal soTienYeuCau,
                           BigDecimal soTienDaGhi, Long thanhToanId, String trangThai, String lyDo) {
        jdbc.update("""
                INSERT INTO YEU_CAU_PAYOS_CHI_TIET(yeu_cau_id, giao_dich_id, hoa_don_id, to_chuc_id, so_tien_yeu_cau, so_tien_da_ghi, thanh_toan_id, trang_thai, ly_do)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, yeuCauId, giaoDichId, hoaDonId, toChucId, soTienYeuCau, soTienDaGhi, thanhToanId, trangThai, lyDo);
    }

    private static final String TRA_DON_HUY = " RETURNING to_chuc_id, order_code, (" + PayosGiaLapService.DAU_GIA_LAP_SQL + ")";
    private static final RowMapper<long[]> DON_HUY = (rs, i) -> rs.getBoolean(3) ? null : new long[]{rs.getLong(1), rs.getLong(2)};

    /** Chuyển yêu cầu CHO của hoá đơn sang HUY; chỉ trả đơn thật để gọi payOS huỷ sau commit. */
    List<long[]> huyChoCuaHoaDon(long hoaDonId) {
        return jdbc.query("UPDATE YEU_CAU_THANH_TOAN_PAYOS SET trang_thai = 'HUY' WHERE trang_thai = 'CHO' "
                + "AND id IN (SELECT yeu_cau_id FROM YEU_CAU_PAYOS_HOA_DON WHERE hoa_don_id = ?)" + TRA_DON_HUY, DON_HUY, hoaDonId)
                .stream().filter(java.util.Objects::nonNull).toList();
    }

    List<long[]> huyChoCuaHopDong(long hopDongId) {
        return jdbc.query("""
                UPDATE YEU_CAU_THANH_TOAN_PAYOS SET trang_thai = 'HUY'
                WHERE hop_dong_id = ? AND trang_thai IN ('CHO', 'DA_NHAN_MOT_PHAN')
                """ + TRA_DON_HUY, DON_HUY, hopDongId).stream().filter(java.util.Objects::nonNull).toList();
    }

    void huyChoCuaToChuc(long toChucId) {
        jdbc.update("UPDATE YEU_CAU_THANH_TOAN_PAYOS SET trang_thai = 'HUY' WHERE to_chuc_id = ? AND trang_thai = 'CHO'", toChucId);
    }

    List<Long> canDoiSoat(int phutChuaHoi) {
        return jdbc.queryForList("SELECT id FROM YEU_CAU_THANH_TOAN_PAYOS WHERE trang_thai = 'CHO' AND tao_luc > now() - interval '24 hours' "
                + "AND NOT (" + PayosGiaLapService.DAU_GIA_LAP_SQL + ") "
                + "AND (doi_soat_luc IS NULL OR doi_soat_luc < now() - make_interval(mins => ?)) ORDER BY id", Long.class, phutChuaHoi);
    }

    /** Giành quyền hỏi payOS (tránh nhiều người cùng hỏi): true nếu lần hỏi trước đã quá {@code giay}. */
    boolean giaoQuyenDoiSoat(long id, int giay) {
        return jdbc.update("UPDATE YEU_CAU_THANH_TOAN_PAYOS SET doi_soat_luc = now() WHERE id = ? AND trang_thai = 'CHO' "
                + "AND (doi_soat_luc IS NULL OR doi_soat_luc < now() - make_interval(secs => ?))", id, giay) == 1;
    }

    BigDecimal daNhan(long yeuCauId) {
        return jdbc.queryForObject("SELECT COALESCE(SUM(so_tien), 0) FROM PAYOS_GIAO_DICH WHERE yeu_cau_id = ? AND ket_qua = 'DA_GHI'",
                BigDecimal.class, yeuCauId);
    }

    // ---- giao dịch thô
    boolean daCoGiaoDich(long toChucId, String ma) {
        return Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM PAYOS_GIAO_DICH WHERE to_chuc_id = ? AND ma_giao_dich = ?)", Boolean.class, toChucId, ma));
    }

    Long themGiaoDich(long toChucId, String ma, Long yeuCauId, long orderCode, BigDecimal soTien, String thoiDiem, String nguon,
                      String ketQua, Long thanhToanId, String duLieuJson) {
        return jdbc.queryForList("INSERT INTO PAYOS_GIAO_DICH(to_chuc_id, ma_giao_dich, yeu_cau_id, order_code, so_tien, thoi_diem_ngan_hang, nguon, "
                + "ket_qua, thanh_toan_id, du_lieu) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb) ON CONFLICT (to_chuc_id, ma_giao_dich) DO NOTHING RETURNING id",
                Long.class, toChucId, ma, yeuCauId, orderCode, soTien, thoiDiem, nguon, ketQua, thanhToanId, duLieuJson)
                .stream().findFirst().orElse(null);
    }

    /** Giao dịch tiền cọc đã ghi GIAO_DICH_COC (không có THANH_TOAN). */
    void themGiaoDichCoc(long toChucId, String ma, long yeuCauId, long orderCode, BigDecimal soTien, String thoiDiem, String nguon, String duLieuJson) {
        jdbc.update("INSERT INTO PAYOS_GIAO_DICH(to_chuc_id, ma_giao_dich, yeu_cau_id, order_code, so_tien, thoi_diem_ngan_hang, nguon, "
                + "ket_qua, du_lieu) VALUES (?, ?, ?, ?, ?, ?, ?, 'DA_GHI', ?::jsonb) ON CONFLICT (to_chuc_id, ma_giao_dich) DO NOTHING",
                toChucId, ma, yeuCauId, orderCode, soTien, thoiDiem, nguon, duLieuJson);
    }
}
