package com.prj1.ccm.demo;

import com.prj1.ccm.auth.PasswordHasher;
import com.prj1.ccm.billing.PresentationDemoSeeder;
import com.prj1.ccm.dongho.DongHoNghiepVu;
import com.prj1.ccm.dongho.DongHoToChucRepository;
import com.prj1.ccm.thongbao.NhacTienService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@ConditionalOnProperty(name = "lumor.demo.bat", havingValue = "true")
public class HopCatService {
    static final String MAU_MA_HOP_CAT = "^hop-cat-[1-9]$";
    private static final Logger LOG = LoggerFactory.getLogger(HopCatService.class);
    private static final long KHOA_DIEU_KHIEN = 72620261212L;

    public record HopCat(String ma, String ten, Long toChucId, LocalDate homNay, int soNgayLech, String tienToSdt) {
    }

    private record CauHinhHopCat(String ma, String ten, String tienToSdt) {
    }

    private final List<CauHinhHopCat> danhSachCauHinh;
    private final String matKhau;
    private final JdbcTemplate jdbc;
    private final DongHoNghiepVu dongHo;
    private final DongHoToChucRepository dongHoRepo;
    private final NhacTienService nhacTienService;
    private final XoaToChucRepository xoaToChuc;
    private final PresentationDemoSeeder seeder;
    private final PasswordHasher hasher;
    private final TransactionTemplate tx;

    public HopCatService(
            @Value("${lumor.demo.ten-hop-cat:Hiếu,Đức,Bạn 3,Bạn 4,Thuyết trình}") String tenHopCat,
            @Value("${lumor.demo.mat-khau:}") String matKhau,
            JdbcTemplate jdbc,
            DongHoNghiepVu dongHo,
            DongHoToChucRepository dongHoRepo,
            NhacTienService nhacTienService,
            XoaToChucRepository xoaToChuc,
            PresentationDemoSeeder seeder,
            PasswordHasher hasher,
            PlatformTransactionManager txManager
    ) {
        List<String> tenDs = Arrays.stream(tenHopCat.split(","))
                .map(String::trim)
                .filter(s -> !s.isBlank())
                .toList();
        if (tenDs.isEmpty() || tenDs.size() > 9) {
            throw new IllegalStateException("Số lượng hộp cát (lumor.demo.ten-hop-cat) phải từ 1 đến 9.");
        }
        List<CauHinhHopCat> cfg = new ArrayList<>(tenDs.size());
        for (int i = 0; i < tenDs.size(); i++) {
            int so = i + 1;
            cfg.add(new CauHinhHopCat("hop-cat-" + so, tenDs.get(i), "098" + so));
        }
        this.danhSachCauHinh = List.copyOf(cfg);
        this.matKhau = matKhau;
        this.jdbc = jdbc;
        this.dongHo = dongHo;
        this.dongHoRepo = dongHoRepo;
        this.nhacTienService = nhacTienService;
        this.xoaToChuc = xoaToChuc;
        this.seeder = seeder;
        this.hasher = hasher;
        this.tx = new TransactionTemplate(txManager);
    }

    public void napThieuKhiKhoiDong() {
        kiemTraMatKhau();
        String hash = null;
        for (CauHinhHopCat c : danhSachCauHinh) {
            if (timToChucId(c.ma()) == null) {
                if (hash == null) {
                    hash = hasher.hash(matKhau);
                }
                LOG.info("Đang nạp hộp cát {} ({}) với tiền tố SĐT {}…", c.ma(), c.ten(), c.tienToSdt());
                seeder.napToChuc(c.ma(), c.ten(), c.tienToSdt(), hash);
            }
        }
    }

    public List<HopCat> danhSach() {
        Map<String, Long> toChucIds = new HashMap<>();
        jdbc.query("SELECT id, ma FROM TO_CHUC WHERE ma ~ ?", rs -> {
            toChucIds.put(rs.getString("ma"), rs.getLong("id"));
        }, MAU_MA_HOP_CAT);
        List<HopCat> kq = new ArrayList<>(danhSachCauHinh.size());
        for (CauHinhHopCat c : danhSachCauHinh) {
            Long id = toChucIds.get(c.ma());
            kq.add(new HopCat(
                    c.ma(),
                    c.ten(),
                    id,
                    dongHo.homNay(id),
                    dongHo.soNgayLech(id),
                    c.tienToSdt()
            ));
        }
        return kq;
    }

    public HopCat tuaToi(String ma, LocalDate ngay) {
        if (ngay == null) {
            throw new IllegalArgumentException("Vui lòng chọn ngày muốn tua tới.");
        }
        CauHinhHopCat cfg = timCauHinh(ma);
        Long toChucId = timToChucIdHoac404(ma);
        // Cùng khoá với khôi phục: tua song song / tua lúc khôi phục không làm DB lệch bộ nhớ.
        int moi = tx.execute(status -> {
            khoaDieuKhien();
            int cu = dongHo.soNgayLech(toChucId);
            int ngayMoi = dongHo.tuaToi(toChucId, ngay);
            try {
                dongHoRepo.luu(toChucId, ngayMoi);
            } catch (RuntimeException ex) {
                if (cu > 0) dongHo.nap(toChucId, cu);
                else dongHo.khoiPhuc(toChucId);
                throw ex;
            }
            return ngayMoi;
        });
        return new HopCat(cfg.ma(), cfg.ten(), toChucId, dongHo.homNay(toChucId), moi, cfg.tienToSdt());
    }

    public NhacTienService.KetQuaXuLy chayDinhKy(String ma) {
        timCauHinh(ma);
        Long toChucId = timToChucIdHoac404(ma);
        return nhacTienService.xuLyToChuc(toChucId);
    }

    public HopCat khoiPhuc(String ma) {
        CauHinhHopCat cfg = timCauHinh(ma);
        kiemTraMatKhau();
        String hash = hasher.hash(matKhau);
        Long moiId = tx.execute(status -> {
            khoaDieuKhien();
            Long cuId = timToChucId(cfg.ma());
            int cuLech = cuId == null ? 0 : dongHo.soNgayLech(cuId);
            if (cuId != null) {
                xoaToChuc.xoa(cuId);
                dongHo.khoiPhuc(cuId);
            }
            try {
                return seeder.napToChuc(cfg.ma(), cfg.ten(), cfg.tienToSdt(), hash);
            } catch (RuntimeException ex) {
                if (cuId != null && cuLech > 0) {
                    dongHo.nap(cuId, cuLech);
                }
                throw ex;
            }
        });
        return new HopCat(cfg.ma(), cfg.ten(), moiId, dongHo.homNay(moiId), 0, cfg.tienToSdt());
    }

    private void kiemTraMatKhau() {
        if (matKhau == null || matKhau.length() < 12 || matKhau.length() > 128) {
            throw new IllegalStateException("Mật khẩu hộp cát (lumor.demo.mat-khau / LUMOR_DEMO_MAT_KHAU) phải dài 12–128 ký tự.");
        }
    }

    private CauHinhHopCat timCauHinh(String ma) {
        return danhSachCauHinh.stream()
                .filter(c -> c.ma().equals(ma))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy hộp cát: " + ma));
    }

    private Long timToChucId(String ma) {
        List<Long> ids = jdbc.queryForList("SELECT id FROM TO_CHUC WHERE ma = ?", Long.class, ma);
        return ids.isEmpty() ? null : ids.getFirst();
    }

    /** Phải gọi trong transaction, trước khi lấy các khoá dòng của thao tác điều khiển. */
    public void khoaDieuKhien() {
        jdbc.queryForObject("SELECT pg_advisory_xact_lock(" + KHOA_DIEU_KHIEN + ")", Object.class);
    }

    public boolean laHopCat(long toChucId) {
        return jdbc.queryForList("SELECT ma FROM TO_CHUC WHERE id = ? AND ma ~ ?", String.class, toChucId, MAU_MA_HOP_CAT)
                .stream().anyMatch(ma -> danhSachCauHinh.stream().anyMatch(c -> c.ma().equals(ma)));
    }

    public Long timToChucIdHoac404(String ma) {
        timCauHinh(ma);
        Long id = timToChucId(ma);
        if (id == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tổ chức hộp cát chưa được nạp: " + ma);
        }
        return id;
    }
}
