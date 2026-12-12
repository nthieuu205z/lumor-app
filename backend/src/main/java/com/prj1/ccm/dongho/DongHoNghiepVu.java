package com.prj1.ccm.dongho;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;

/**
 * Đồng hồ nghiệp vụ = giờ thật + số ngày lệch của tổ chức đang thao tác (spec demo điều khiển, 12/12/2026).
 * Tổ chức hiện tại nằm trong ThreadLocal: AuthInterceptor đặt cho request, việc định kỳ bọc bằng {@link #trongToChuc}.
 * Cờ demo tắt thì không nạp/tua được nên độ lệch luôn 0 — hành vi y như {@code Clock.system(...)}.
 */
public final class DongHoNghiepVu extends Clock {
    /** Trần tua: 10 năm, khớp trần khoảng ngày của dashboard/báo cáo. */
    static final int SO_NGAY_LECH_TOI_DA = 3650;
    private static final ThreadLocal<Long> TO_CHUC = new ThreadLocal<>();

    private final Clock gioThat;
    private final boolean batDemo;
    /** Dùng chung giữa các bản withZone(): đổi múi giờ không được làm mất độ lệch. */
    private final Map<Long, Integer> soNgayLech;

    public DongHoNghiepVu(Clock gioThat, boolean batDemo) {
        this(gioThat, batDemo, new ConcurrentHashMap<>());
    }

    private DongHoNghiepVu(Clock gioThat, boolean batDemo, Map<Long, Integer> soNgayLech) {
        this.gioThat = gioThat;
        this.batDemo = batDemo;
        this.soNgayLech = soNgayLech;
    }

    @Override
    public ZoneId getZone() {
        return gioThat.getZone();
    }

    @Override
    public Clock withZone(ZoneId zone) {
        return new DongHoNghiepVu(gioThat.withZone(zone), batDemo, soNgayLech);
    }

    @Override
    public Instant instant() {
        return gioThat.instant().plus(Duration.ofDays(soNgayLech(TO_CHUC.get())));
    }

    /**
     * Giờ thật cho auth/bảo mật (JWT, OTP, rate limit, link ký, mã mời): gọi một lần trong constructor.
     * Clock khác (Clock.fixed do test @Primary thay vào) trả nguyên, nên test cũ không đổi hành vi.
     */
    public static Clock gioThat(Clock clock) {
        return clock instanceof DongHoNghiepVu d ? d.gioThat : clock;
    }

    public int soNgayLech(Long toChucId) {
        return toChucId == null ? 0 : soNgayLech.getOrDefault(toChucId, 0);
    }

    public LocalDate homNay(Long toChucId) {
        return LocalDate.now(gioThat).plusDays(soNgayLech(toChucId));
    }

    /** Chỉ tua tới (AC5): ngày đích phải sau "hôm nay" hiện tại của tổ chức. Trả về số ngày lệch mới để lưu DB. */
    public int tuaToi(Long toChucId, LocalDate ngay) {
        canDemo();
        long moi = ChronoUnit.DAYS.between(LocalDate.now(gioThat), ngay);
        if (moi > SO_NGAY_LECH_TOI_DA) throw new IllegalArgumentException("Không tua quá " + SO_NGAY_LECH_TOI_DA + " ngày.");
        // compute: kiểm rồi ghi nguyên tử, hai luồng tua cùng lúc thì ngày xa hơn thắng.
        soNgayLech.compute(toChucId, (k, cu) -> {
            if (moi <= (cu == null ? 0 : cu)) throw new IllegalArgumentException("Chỉ tua tới; muốn lùi thì bấm Khôi phục.");
            return (int) moi;
        });
        return (int) moi;
    }

    /** Nạp độ lệch đã lưu trong DB lúc khởi động. */
    public void nap(Long toChucId, int soNgay) {
        canDemo();
        if (soNgay < 0 || soNgay > SO_NGAY_LECH_TOI_DA) throw new IllegalArgumentException("Độ lệch không hợp lệ: " + soNgay);
        soNgayLech.put(toChucId, soNgay);
    }

    public void khoiPhuc(Long toChucId) {
        soNgayLech.remove(toChucId);
    }

    public static void datToChuc(Long toChucId) {
        TO_CHUC.set(toChucId);
    }

    public static void xoaToChuc() {
        TO_CHUC.remove();
    }

    /** Chạy một việc theo đồng hồ của một tổ chức (việc định kỳ, nạp mẫu); trả lại tổ chức cũ của luồng kể cả khi lỗi. */
    public static <T> T trongToChuc(Long toChucId, Supplier<T> viec) {
        Long cu = TO_CHUC.get();
        TO_CHUC.set(toChucId);
        try {
            return viec.get();
        } finally {
            if (cu == null) TO_CHUC.remove();
            else TO_CHUC.set(cu);
        }
    }

    private void canDemo() {
        if (!batDemo) throw new IllegalStateException("Tua thời gian chỉ có khi bật cờ demo.");
    }
}
