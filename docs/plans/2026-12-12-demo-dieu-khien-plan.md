# Bản demo điều khiển thời gian — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

Trạng thái: **chờ Chủ tịch duyệt** (viết 12/12/2026 trên `main` = `1662c63`).

**Goal:** Bản demo `demo.lumor.id.vn` có 5 hộp cát (mỗi hộp = một tổ chức mẫu), mỗi hộp có đồng hồ nghiệp vụ tua tới được và nút khôi phục riêng; trang điều khiển + Postgres chỉ mở trong tailnet; prod không đổi.

**Architecture:** Một bean `Clock` duy nhất đổi thành `DongHoNghiepVu` (giờ thật + số ngày lệch của tổ chức đang thao tác, đọc từ ThreadLocal do `AuthInterceptor` đặt). 13 lớp auth/bảo mật bóc lấy giờ thật bằng `DongHoNghiepVu.gioThat(clock)` ngay trong constructor. Cờ `lumor.demo.bat` tắt thì không tua/nạp được → độ lệch luôn 0 → prod chạy y như cũ. Điều khiển hộp cát là một controller chỉ trả lời trên cổng riêng 8081, cổng đó chỉ được `tailscale serve` đưa ra tailnet.

**Tech Stack:** Spring Boot 4.1.1 / Java 24, Postgres 17 + Flyway, ArchUnit 1.4.1 (đã có), JUnit 5 + Testcontainers; React 19 + Vite 8 + Vitest 4; Docker Compose; Caddy; Tailscale.

**Spec:** [docs/specs/2026-12-12-demo-dieu-khien.md](../specs/2026-12-12-demo-dieu-khien.md) (AC1–AC9, đã duyệt 12/12/2026).

**Mã mẫu đã chạy thật:** [docs/plans/demo-dieu-khien-ma-mau/](demo-dieu-khien-ma-mau/) — `DongHoNghiepVu` + test, test quét lấy giờ trực tiếp + hai danh sách cho phép.

---

## Cần có trước

- `main` ở `1662c63` hoặc mới hơn; nhánh tích hợp `feat/demo-dieu-khien` tách từ đó (controller tạo, báo một dòng trước).
- Docker Desktop chạy (Testcontainers). Máy dev Windows: lệnh Gradle chạy trong container như mục "Lệnh kiểm chuẩn".
- Lô 5 (deploy): SSH `root@miniapart` qua Tailscale chạy được; Chủ tịch duyệt plan này (mở cổng ra tailnet = việc bảo mật, theo luật dừng §3).

## Kiểm lại với code thật (lần kiểm 12/12/2026 trên `1662c63`)

Trước mỗi lô, chạy lại đúng dòng lệnh trong ngoặc và so với số ở đây; lệch thì ghi ruling trước khi code.

| Điều | Số đo hôm nay | Lệnh kiểm |
|---|---|---|
| Bean `Clock` | 1: `auth/AuthClockConfig.authClock()` = `Clock.system(Asia/Ho_Chi_Minh)` | `grep -rn "@Bean" -A2 backend/src/main/java \| grep -B1 Clock` |
| Lớp inject `Clock` | 38 (danh sách dưới) | `grep -rlE "(private\|final) .*\bClock\b" backend/src/main/java \| wc -l` |
| Test thay `Clock` bằng `@Primary Clock.fixed` | ≥5 lớp (`GiaoDichCocIntegrationTest`, `HoaDonChiTietIntegrationTest`, `HoaDonHangLoatIntegrationTest`, `MaQrChuyenKhoanIntegrationTest`, `ThanhToanIntegrationTest`…) | `grep -rn "@Primary" backend/src/test/java` |
| Java tự lấy giờ (bytecode) | 17 chỗ: 13 nghiệp vụ, 4 giữ (bảng phân loại dưới) | `QuetLayGioTrucTiepTest.javaKhongTuGoiNowKhongThamSo` |
| SQL lấy giờ DB trong Java | 14 chỗ: 2 nghiệp vụ, 12 giữ | `QuetLayGioTrucTiepTest.sqlTrongJavaKhongDungGioCuaDb` |
| `DEFAULT CURRENT_DATE/now()` trong migration | 44 chỗ / 21 file; 9 cột nghiệp vụ mà INSERT đang bỏ trống (bảng dưới) | `grep -rciE "current_date\|current_timestamp\|now\(\)" backend/src/main/resources/db/migration` |
| Frontend `new Date()`/`Date.now()` (không tính test) | 33 dòng: 25 nghiệp vụ, 8 giữ | `grep -rnE "new Date\(\)\|Date\.now\(\)" frontend/src --include=*.ts --include=*.tsx \| grep -v "\.test\." \| wc -l` |
| Migration cuối | `V68__anh_phong.sql` | `ls backend/src/main/resources/db/migration \| sort -V \| tail -1` |
| Việc định kỳ | `thongbao/NhacTienScheduler.xuLy()` → `NhacTienService.xuLy()` → `xuLy(LocalDate)` chạy mọi tổ chức một ngày; `auth/DonDepDangKyBoDo` (03:15, giờ thật) | `grep -rn "@Scheduled" backend/src/main/java` |
| `clock.withZone(...)` | 2 chỗ nghiệp vụ (`NhacTienService:53`, `ThongBaoService:370`) → `DongHoNghiepVu.withZone` phải giữ độ lệch (đã có test) | `grep -rn "withZone" backend/src/main/java` |
| Tổ chức hiện tại của request | `AuthInterceptor.preHandle` có `nguoiDung.toChucId()` (đặt MDC `toChuc`), xoá ở `afterCompletion` | đọc file |
| Bộ nạp mẫu | `billing/PresentationDemoSeeder`: chế độ `ardo.nap-to-chuc-mau` nạp tổ chức `mau-lumor`, SĐT nhân viên `099900xxxx`, người thuê `09991xxxxx` (`phone(n)`), dải kiểm `SDT_MAU`; `NapToChucMauIntegrationTest` | đọc file dòng 41–139, 366 |
| `ThoBatchDemoSeeder` | chỉ chạy với profile `presentation-demo` + `app.presentation-demo.enabled`, dùng SĐT cố định `0999000031/32` → **không dùng cho hộp cát, không sửa** | `sed -n 20,30p …/suachua/ThoBatchDemoSeeder.java` |
| Nhật ký append-only | trigger `trg_nhat_ky_bat_bien` (V53) chỉ cho superuser xoá `NHAT_KY_THAO_TAC`; app chạy `miniapart_app` (không superuser) | `sed -n 64,80p …/V53__audit_append_only.sql` |
| Dọn tài khoản mẫu V2 | `config/KhoiTaoProd` chỉ chạy ở profile prod/production | đọc file |
| Bảng | 58 bảng; 6 có `to_chuc_id` trực tiếp + `MA_THAM_GIA` | `grep -hoiE "CREATE TABLE (IF NOT EXISTS )?[A-Za-z_]+" …/migration/*.sql \| sort -u \| wc -l` |
| Danh mục endpoint | `DanhMucEndpointTest` chỉ quét handler có đường dẫn bắt đầu `/api/` (`EndpointDanhMuc.handlerThat`) | đọc file |
| Caddy | `demo.{$SITE_ADDRESS}` đang 301 về prod | `deploy/Caddyfile` |
| RAM đã đặt | prod backend 720m + pg 192m + nginx 32m + Caddy 64m (+ backup 128m khi chạy cron) | `docker-compose.production.yml`, `deploy/docker-compose.edge.yml` |

**38 lớp inject `Clock`, chia hai nhóm (em đặt, nhóm A là danh sách đóng):**

- **A — giờ thật (13):** `auth/JwtTokenService`, `auth/MaDungMotLanService`, `auth/TaiKhoanService`, `auth/XacThucService`, `auth/AuthInterceptor`, `auth/DonDepDangKyBoDo`, `config/RateLimitFilter`, `nguoithue/AnhDinhKemService` (link ảnh ký hạn 15'), `billing/MaQrChuyenKhoanService` (link QR ký hạn), `thamgia/MaThamGiaService` (hạn mã tham gia), `thanhvien/ThanhVienService` (hạn lời mời), `thanhvien/NhanLoiMoiSauXacThuc`, `nentang/NenTangService` (QTHT, ngoài mọi tổ chức).
- **B — nghiệp vụ (25):** còn lại, gồm cả `PresentationDemoSeeder`, `TinhHoaDonRepository`, `NguoiOCungService`. Không sửa gì: inject `Clock` như cũ là nhận `DongHoNghiepVu`.

**17 chỗ Java tự lấy giờ** — xem từng dòng kèm lý do trong [java.txt](demo-dieu-khien-ma-mau/backend/src/test/resources/gio-truc-tiep/java.txt): nghiệp vụ 13 (`HopDongHoSoDto` 1, `HopDongHoSoRepository` 3, `HopDongPdfService` 1, `HopDongPhuLucRepository` 2, `NguoiOCung` 1, `NguoiOCungRepository` 1, `NguoiOCungService` 2 × `Clock.systemDefaultZone`, `TaiSanRepository` 1, `KyThanhToanService` 1); giữ 4 (`AuthClockConfig` nguồn giờ thật; `BaoGiaSuaChuaRepository`/`ThanhToanThoRepository` `currentTimeMillis` chỉ là số dự phòng khi sequence null; `ThoBatchDemoSeeder` seeder cũ).

**14 chỗ SQL** — [sql.txt](demo-dieu-khien-ma-mau/backend/src/test/resources/gio-truc-tiep/sql.txt): nghiệp vụ 2 (`DiemDoDungChungRepository` `thoi_diem_ghi`, `PublicPortalRepository:200` giá hiệu lực `<= CURRENT_DATE`); giữ 12 (audit `cap_nhat_luc`/`thoi_diem_cap_nhat`, nhật ký append-only, `chon_luc` của auth). Lý do giữ audit: đó là "máy ghi lúc nào", dùng để điều tra; tua thời gian mà đổi audit thì mất dấu vết thật.

**9 cột `DEFAULT` giờ DB mà INSERT đang bỏ trống — phải truyền giá trị từ đồng hồ (Lô 2):**

| Bảng.cột | Default | INSERT ở |
|---|---|---|
| `THANH_TOAN.ma_bien_lai` | `'TT-'||TO_CHAR(CURRENT_DATE,'YYYYMMDD')||'-'||LPAD(NEXTVAL('seq_thanh_toan_ma_bien_lai')…,8,'0')` | `ThanhToanRepository:113,134` |
| `THANH_TOAN.thoi_diem_tao` | `CURRENT_TIMESTAMP` | như trên |
| `GIAO_DICH_COC.ma_bien_lai` | `'COC-'||…CURRENT_DATE…seq_giao_dich_coc_ma_bien_lai` | `GiaoDichCocRepository:111` |
| `YEU_CAU_SUA_CHUA.ma_yeu_cau` | `'SC-'||TO_CHAR(CURRENT_DATE,'YYYYMM')||'-'||LPAD(nextval('yeu_cau_sua_chua_ma_seq')…,4,'0')` | `YeuCauSuaChuaRepository:27` |
| `CHI_SO_DUNG_CHUNG.thoi_diem_ghi` | `CURRENT_TIMESTAMP` | `DiemDoDungChungRepository:164` (+ upsert dòng 178) |
| `TAI_SAN_PHONG.ngay_lap` | `CURRENT_DATE` | `TaiSanRepository:49` |
| `BAO_DA_CHUYEN.bao_luc` | `CURRENT_TIMESTAMP` | `CongThanhToanRepository:61` |
| `DIEM_DO_DUNG_CHUNG.ngay_lap_dat` | `CURRENT_DATE` | kiểm INSERT trong `DiemDoDungChungRepository` |
| `TOA_NHA.pccc_ngay_kiem_tra_tiep` | `CURRENT_DATE` | kiểm INSERT toà mới trong `toanha/` |

Cột `tao_luc`/`thoi_diem_tao` còn lại: audit, giữ giờ thật (cùng lý do trên). Hai dòng cuối bảng: coder kiểm INSERT thật; nếu INSERT đã truyền giá trị thì bỏ dòng đó, ghi ruling.

**33 dòng frontend:** nghiệp vụ 25 — `CanTra:26`, `ChiPhiBaoTriBaoCao:306`, `ChuDashboard:108,109,392,406,431`, `ChuKyThang:35,40`, `financeApi:56`, `HomNay:51`, `HopDongQuanLy:193`, `HoSoToa360:40`, `khoangThoiGianBaoCao:10`, `ManagementShared:52` (`today()`), `QuanLyDashboard:232`, `QuanLyLichHen:46,48,97`, `QuanLyTaiSanPhong:83`, `roleNavigation:30` (hằng số tính lúc nạp module → phải thành hàm), `SuCoQuanLy:37`, `ThongBao:391`, `ThoTongQuan:39`, `TuanThuVanHanh:44`. Giữ 8 — `design/layout/Screen:47,91` (hạn JWT), `ChuongThongBao:10` ("x phút trước" so với `tao_luc` giờ thật), `ThongBao:398` (id ngẫu nhiên), `ThuTien:50` (giờ:phút; lệch nguyên ngày nên giống), `congKhai/ChiTietPhong:15,150,181` (trang công khai, không có tổ chức → giờ thật).

## Lệnh kiểm chuẩn

Backend (chạy từ thư mục gốc worktree, bash; `<wt>` = đường dẫn worktree dạng `C:/...`):

```bash
docker run --rm -v "<wt>":/repo -w /repo/backend -v /var/run/docker.sock:/var/run/docker.sock -e TESTCONTAINERS_HOST_OVERRIDE=host.docker.internal -v gradle-cache-plan:/root/.gradle eclipse-temurin:24-jdk-noble sh ./gradlew test --tests '<lớp test>'
```

Full suite: bỏ `--tests`. Chạy nền ghi log rồi poll, không im lặng quá 7 phút; đếm kết quả: `grep -ho 'tests="[0-9]*" skipped="[0-9]*" failures="[0-9]*" errors="[0-9]*"' backend/build/test-results/test/TEST-*.xml`.

Frontend: `cd frontend && npm ci && npx vitest run <file>`; build: `npm run build`.

**Mã mẫu (lần chạy 12/12/2026, worktree tạm tách từ `1662c63`):**

```bash
docker run --rm -v "C:/Users/nthie/AppData/Local/hermes/profiles/bot-nthieuu/cache/scratch/wt-plan-demo":/repo -w /repo/backend -v /var/run/docker.sock:/var/run/docker.sock -e TESTCONTAINERS_HOST_OVERRIDE=host.docker.internal -v gradle-cache-plan:/root/.gradle eclipse-temurin:24-jdk-noble sh ./gradlew test --tests 'com.prj1.ccm.dongho.DongHoNghiepVuTest' --tests 'com.prj1.ccm.architecture.QuetLayGioTrucTiepTest'
```

Kết quả: **BUILD SUCCESSFUL — `DongHoNghiepVuTest` 9/9, `QuetLayGioTrucTiepTest` 3/3 (12 test, 0 fail)**. Gỡ thử guard: xem bảng ở cuối file. Chưa chạy: full suite với `DongHoNghiepVu` làm bean (đó là Task 1.1).

---

## Chia lô

| Lô | Nhánh con (merge vào `feat/demo-dieu-khien`) | Task | Chờ | Song song được với |
|---|---|---|---|---|
| 1 Đồng hồ nền | `demo/lo1-dong-ho` | 1.1–1.3 | — | Lô 3, Task 5.1 |
| 2 Giờ nghiệp vụ backend | `demo/lo2-gio-nghiep-vu` | 2.1–2.3 | Lô 1 merge | Lô 3, Lô 4 (4.1–4.3) |
| 3 Frontend lấy ngày từ server | `demo/lo3-frontend` | 3.1–3.2 | hợp đồng `ThongTinMe.soNgayLech` (cố định ở dưới) — **không chờ code** | mọi lô |
| 4 Hộp cát + điều khiển | `demo/lo4-hop-cat` | 4.1–4.5 | Lô 1 merge; 4.4 chờ thêm Task 2.3 merge | Lô 2, Lô 3 |
| 5 Deploy | `demo/lo5-deploy` | 5.1–5.5 | 5.1 không chờ; 5.2+ chờ mọi lô merge + Chủ tịch duyệt plan | — |

Mỗi lô chạy song song: một git worktree + nhánh riêng, Testcontainers tự lấy cổng ngẫu nhiên nên không đụng nhau; frontend dev server (nếu cần) mỗi worktree một cổng.

**File khai báo dùng chung — chỉ lô được ghi mới được sửa:**

| File | Lô ghi | Quy tắc |
|---|---|---|
| `V69__dong_ho_to_chuc.sql` | Lô 1 | số đã gán |
| `V70__xoa_to_chuc.sql` | Lô 4 | số đã gán. Trước khi tạo, `ls … \| sort -V \| tail -1`: nhóm đã lấy V69/V70 thì dời lên số trống kế tiếp, báo controller |
| `backend/src/test/resources/gio-truc-tiep/{java,sql}.txt` | Lô 1 tạo; Lô 2 **chỉ xoá dòng**; lô khác không thêm dòng | test đỏ "thừa"/"mới" bắt sai |
| `frontend/src/gio-truc-tiep.txt` | Lô 3 | |
| `backend/src/test/resources/tach-to-chuc/endpoints.txt`, `bodies.txt` | **không lô nào** | không thêm endpoint `/api/*` mới: `soNgayLech` đi trong `GET /api/auth/me` sẵn có; API điều khiển nằm ở `/dieu-khien/**` (ngoài `/api`, không dùng token người dùng). Lô nào buộc phải thêm `/api/*` thì thêm dòng ở hai file này trong cùng commit |
| `backend/src/main/resources/application.yml` | Lô 1 thêm khối `lumor.demo.bat`; Lô 4 thêm các khoá `lumor.demo.*` khác ngay dưới | gộp: giữ cả hai |
| `AuthInterceptor`, `AuthController` | Lô 1 | |
| `NhacTienService`, `NhacTienRepository` | Lô 2 | Lô 4 chỉ gọi `xuLyToChuc` |
| `PresentationDemoSeeder`, `KhoiTaoProd` | Lô 4 | |

**Hợp đồng chung (Interfaces giữa các lô):**

- `com.prj1.ccm.dongho.DongHoNghiepVu extends Clock` — đúng như [mã mẫu](demo-dieu-khien-ma-mau/backend/src/main/java/com/prj1/ccm/dongho/DongHoNghiepVu.java): `DongHoNghiepVu(Clock gioThat, boolean batDemo)`, `static Clock gioThat(Clock)`, `int soNgayLech(Long toChucId)`, `LocalDate homNay(Long toChucId)`, `int tuaToi(Long toChucId, LocalDate ngay)`, `void nap(Long toChucId, int soNgay)`, `void khoiPhuc(Long toChucId)`, `static void datToChuc(Long)`, `static void xoaToChuc()`, `static <T> T trongToChuc(Long, Supplier<T>)`, hằng `SO_NGAY_LECH_TOI_DA = 3650`.
- `GET /api/auth/me` → `ThongTinMe` thêm trường `int soNgayLech` (0 khi chưa chọn tổ chức hoặc cờ demo tắt). Frontend: `soNgayLech: number`.
- `NhacTienService.KetQuaXuLy xuLyToChuc(Long toChucId)` (Lô 2.3).
- `PresentationDemoSeeder.Long napToChuc(String ma, String ten, String tienToSdt, String matKhauHash)` (Lô 4.2).
- Hàm DB `xoa_to_chuc(p_to_chuc_id BIGINT) RETURNS VOID` (Lô 4.1).
- Cấu hình: `lumor.demo.bat` (env `LUMOR_DEMO_BAT`, mặc định `false`), `lumor.demo.cong-dieu-khien` (`LUMOR_DEMO_CONG_DIEU_KHIEN`, 8081), `lumor.demo.ten-hop-cat` (`LUMOR_DEMO_TEN_HOP_CAT`, mặc định `Hiếu,Đức,Bạn 3,Bạn 4,Thuyết trình`; số tên = số hộp cát, tối đa 9), `lumor.demo.mat-khau` (`LUMOR_DEMO_MAT_KHAU`, 12–128 ký tự, chỉ ở `.env.demo` trên VM).
- Hộp cát thứ k (1..9): mã tổ chức `hop-cat-k`, tiền tố SĐT `098k` (nhân viên `098k00xxxx`, người thuê `098k1xxxxx`). `mau-lumor` trên prod giữ tiền tố `0999`.

## Review Focus

1. **Request nối tiếp trên cùng luồng Tomcat**: ThreadLocal tổ chức còn sót từ request trước (preHandle trả `false` thì `afterCompletion` không chạy) → request public sau đó mang ngày của hộp cát khác. Test: Task 1.3 `AuthInterceptorDongHoTest.tokenSaiKhongDeLaiToChuc`.
2. **Ngày quá hạn tính theo hạn cuối tháng sau khi tua qua tháng** (vừa có commit sửa hạn thanh toán cuối tháng): tua 12/12 → 10/01 phải ra quá hạn đúng ở hoá đơn tháng 12. Test: Task 2.3 `NhacTienTheoToChucIntegrationTest.tuaQuaThangSinhNhacDungHoaDon`.
3. **Khôi phục lúc người khác đang đăng nhập cùng hộp cát**: token cũ trỏ `NGUOI_DUNG` đã xoá → phải 401 sạch, không 500. Test: Task 4.4 `HopCatDieuKhienIntegrationTest.tokenCuSauKhoiPhucBi401`.
4. **Bấm tua hai lần liên tiếp / hai tab** cùng hộp cát: lần sau ngày nhỏ hơn hoặc bằng phải 400, không làm lệch DB với bộ nhớ. Test: Task 4.4 `tuaLuiHoacBangBi400_DbKhongDoi`.
5. **Bộ lọc dashboard "Tất cả"/khoảng ngày (commit mới của nhóm) dùng "hôm nay" phía client**: sau tua, khoảng mặc định phải kết thúc ở ngày nghiệp vụ. Test: Task 3.2 `khoangThoiGianBaoCao.test.ts` ca "theo soNgayLech".

---

## Lô 1 — Đồng hồ nền (`demo/lo1-dong-ho`)

### Task 1.1: Bean `DongHoNghiepVu` + test quét lấy giờ trực tiếp

**Files:**
- Create: `backend/src/main/java/com/prj1/ccm/dongho/DongHoNghiepVu.java` (chép [mã mẫu](demo-dieu-khien-ma-mau/backend/src/main/java/com/prj1/ccm/dongho/DongHoNghiepVu.java))
- Create: `backend/src/main/java/com/prj1/ccm/dongho/DongHoConfig.java`
- Delete: `backend/src/main/java/com/prj1/ccm/auth/AuthClockConfig.java`
- Modify: `backend/src/main/resources/application.yml` (thêm `lumor.demo.bat: ${LUMOR_DEMO_BAT:false}`)
- Test: `backend/src/test/java/com/prj1/ccm/dongho/DongHoNghiepVuTest.java`, `backend/src/test/java/com/prj1/ccm/architecture/QuetLayGioTrucTiepTest.java`, `backend/src/test/resources/gio-truc-tiep/java.txt`, `sql.txt` (chép mã mẫu)

**Interfaces:** Produces bean kiểu `DongHoNghiepVu` (cũng là `Clock`): `@Bean DongHoNghiepVu dongHo(@Value("${lumor.demo.bat:false}") boolean batDemo)` trả `new DongHoNghiepVu(Clock.system(ZoneId.of("Asia/Ho_Chi_Minh")), batDemo)`.

- [ ] **Step 1:** Chép 2 test + 2 file danh sách từ mã mẫu. Chạy `--tests 'com.prj1.ccm.dongho.DongHoNghiepVuTest'` → FAIL biên dịch (`DongHoNghiepVu` chưa có).
- [ ] **Step 2:** Chép `DongHoNghiepVu.java`. Chạy lại → PASS 9/9.
- [ ] **Step 3:** Tạo `DongHoConfig`, xoá `AuthClockConfig`. Trong `java.txt` đổi dòng `com.prj1.ccm.auth.AuthClockConfig java.time.Clock.system` thành `com.prj1.ccm.dongho.DongHoConfig java.time.Clock.system`; trong `QuetLayGioTrucTiepTest.boQuetThatSuNhinThayChoGoi` đổi chuỗi neo tương ứng.
- [ ] **Step 4:** `--tests 'com.prj1.ccm.architecture.QuetLayGioTrucTiepTest'` → PASS 3/3.
- [ ] **Step 5:** Full suite. Expected: số test = baseline của `feat/demo-dieu-khien` + 12, 0 fail (cờ tắt → mọi `Clock` vẫn ra giờ thật; test `@Primary Clock.fixed` vẫn thắng vì bean mới không `@Primary`).
- [ ] **Step 6:** Commit `feat(dong-ho): đồng hồ nghiệp vụ theo tổ chức + test chặn lấy giờ trực tiếp`.

AC: nền cho AC1–AC5, AC8 (cờ tắt = như cũ).

### Task 1.2: 13 lớp auth/bảo mật giữ giờ thật

**Files:**
- Modify: 13 lớp nhóm A (danh sách ở "Kiểm lại với code thật"): constructor gán `this.clock = DongHoNghiepVu.gioThat(clock);`
- Create: `backend/src/test/java/com/prj1/ccm/dongho/GioThatChoAuthTest.java`
- Create: `backend/src/test/java/com/prj1/ccm/dongho/TuaKhongDoiAuthIntegrationTest.java`

**Interfaces:** Consumes `DongHoNghiepVu.gioThat(Clock)`.

- [ ] **Step 1: test đọc nguồn (chưa chạy, em viết lúc lập plan):**

```java
class GioThatChoAuthTest {
    static final List<String> NHOM_A = List.of("auth/JwtTokenService", "auth/MaDungMotLanService", "auth/TaiKhoanService",
            "auth/XacThucService", "auth/AuthInterceptor", "auth/DonDepDangKyBoDo", "config/RateLimitFilter",
            "nguoithue/AnhDinhKemService", "billing/MaQrChuyenKhoanService", "thamgia/MaThamGiaService",
            "thanhvien/ThanhVienService", "thanhvien/NhanLoiMoiSauXacThuc", "nentang/NenTangService");

    @Test void nhomA_boDoLechTrongConstructor_conLaiKhong() throws IOException {
        Path goc = Path.of("src/main/java/com/prj1/ccm");
        try (var tep = Files.walk(goc)) {
            for (Path p : tep.filter(f -> f.toString().endsWith(".java")).toList()) {
                String ten = goc.relativize(p).toString().replace('\\', '/').replace(".java", "");
                boolean boLech = Files.readString(p).contains("DongHoNghiepVu.gioThat(");
                assertThat(boLech).as(ten).isEqualTo(NHOM_A.contains(ten));
            }
        }
    }
}
```

- [ ] **Step 2:** Chạy → FAIL (13 lớp chưa bóc). Sửa 13 constructor → PASS.
- [ ] **Step 3: `TuaKhongDoiAuthIntegrationTest`** (SpringBootTest + Testcontainers, `lumor.demo.bat=true`, KHÔNG thay `Clock`): tạo tổ chức + QL bằng SQL như `HaiToChucFixture`, đăng nhập lấy token, gọi `dongHo.tuaToi(toChuc, homNayThat.plusDays(30))` rồi `DongHoToChucRepository.luu`. Ca test:
  - `tokenCuVanDung_sauKhiTua`: `GET /api/auth/me` bằng token → 200, `soNgayLech == 30`.
  - `jwtHetHanTheoGioThat`: claim `exp` của token đăng nhập SAU khi tua ≈ `Instant.now() + app.auth thời hạn` (lệch < 60 s).
  - `khoaDangNhapTheoGioThat`: nhập sai mật khẩu đủ số lần → `khoa_den` trong DB nằm trong `[now, now + 1 giờ]` giờ thật.
  - `maDungMotLanHetHanTheoGioThat`: tạo mã OTP qua `MaDungMotLanService` → hạn trong DB < `now + 1 ngày` giờ thật.
- [ ] **Step 4:** Chạy `--tests 'com.prj1.ccm.dongho.*'` → PASS. Commit.

AC4.

### Task 1.3: Tổ chức hiện tại vào đồng hồ, lưu độ lệch, `/api/auth/me` trả `soNgayLech`

**Files:**
- Create: `backend/src/main/resources/db/migration/V69__dong_ho_to_chuc.sql`
- Create: `backend/src/main/java/com/prj1/ccm/dongho/DongHoToChucRepository.java`, `NapDongHoKhiKhoiDong.java`
- Modify: `auth/AuthInterceptor.java` (preHandle: ngay trước `return true` của nhánh có tổ chức gọi `DongHoNghiepVu.datToChuc(nguoiDung.toChucId())`; ĐẦU preHandle gọi `DongHoNghiepVu.xoaToChuc()`; `afterCompletion` gọi `xoaToChuc()`), `auth/AuthController.java` + record `ThongTinMe` (thêm `int soNgayLech`)
- Test: `backend/src/test/java/com/prj1/ccm/dongho/AuthInterceptorDongHoTest.java`, `DongHoToChucIntegrationTest.java`

V69:

```sql
CREATE TABLE DONG_HO_TO_CHUC (
    to_chuc_id BIGINT PRIMARY KEY REFERENCES TO_CHUC(id) ON DELETE CASCADE,
    so_ngay_lech INTEGER NOT NULL CHECK (so_ngay_lech BETWEEN 0 AND 3650),
    cap_nhat_luc TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

**Interfaces:** `DongHoToChucRepository.void luu(Long toChucId, int soNgayLech)` (upsert), `Map<Long,Integer> tatCa()`. `NapDongHoKhiKhoiDong implements ApplicationRunner`, `@ConditionalOnProperty(name="lumor.demo.bat", havingValue="true")`: `tatCa().forEach(dongHo::nap)`.

- [ ] **Step 1:** Test `AuthInterceptorDongHoTest` (MockMvc/unit với mock repo như các test interceptor sẵn có): `tokenHopLe_datToChuc_vaAfterCompletionXoa`; `tokenSaiKhongDeLaiToChuc` (đặt sẵn `datToChuc(99)`, gọi preHandle với token sai → sau đó `LocalDate.now(dongHo)` = giờ thật); `tokenChuaChonToChuc_khongCoDoLech`.
- [ ] **Step 2:** `DongHoToChucIntegrationTest`: `luuRoiKhoiDongLai_napLaiDungDoLech` (luu 13 → gọi runner → `homNay` = thật + 13); `xoaToChuc_xoaLuonDongHo` (DELETE TO_CHUC → hàng DONG_HO_TO_CHUC mất); `meTraSoNgayLech` (`GET /api/auth/me` → `soNgayLech` 13 cho tổ chức đã tua, 0 cho tổ chức khác).
- [ ] **Step 3:** Chạy thấy FAIL → làm → PASS. Full suite xanh (`DanhMucEndpointTest` không đổi vì không thêm endpoint). Commit.

AC1 (nền), AC3 (đồng hồ theo tổ chức), AC5 (độ lệch nằm trong DB, xoá cùng tổ chức).

---

## Lô 2 — Giờ nghiệp vụ backend (`demo/lo2-gio-nghiep-vu`)

Cần có trước: Lô 1 đã merge vào `feat/demo-dieu-khien`.

### Task 2.1: 13 chỗ Java tự lấy giờ → đồng hồ

**Files:** 9 file trong bảng "17 chỗ Java" (trừ 4 dòng giữ); `java.txt` xoá 13 dòng `[NGHIỆP VỤ]`.

- [ ] **Step 1:** Xoá 13 dòng `[NGHIỆP VỤ]` khỏi `java.txt`. Chạy `QuetLayGioTrucTiepTest` → FAIL (13 chỗ "mới").
- [ ] **Step 2:** Sửa từng chỗ: repository/DTO không có `Clock` thì nhận ngày từ service gọi nó (service đã có `Clock`) — không inject `Clock` vào record/DTO. `NguoiOCungService`: constructor phụ và fallback `clock == null` → bỏ, bắt buộc truyền `Clock` (grep người gọi constructor phụ trong test, sửa theo). `KyThanhToanService:168` `Instant.now()` → `Instant.now(clock)`.
- [ ] **Step 3:** `QuetLayGioTrucTiepTest` PASS 3/3 với `java.txt` còn 4 dòng. Full suite xanh. Commit.

AC1.

### Task 2.2: SQL + cột DEFAULT theo ngày nghiệp vụ

**Files:** `DiemDoDungChungRepository`, `PublicPortalRepository`, `ThanhToanRepository`, `GiaoDichCocRepository`, `YeuCauSuaChuaRepository`, `TaiSanRepository`, `CongThanhToanRepository` (+ hai dòng cần kiểm của bảng 9 cột); `sql.txt` xoá 2 dòng `[NGHIỆP VỤ]`.
- Test: `backend/src/test/java/com/prj1/ccm/dongho/NgayNghiepVuIntegrationTest.java`

Cách làm mã biên lai: INSERT truyền tường minh, giữ đúng định dạng và sequence cũ, vd `ma_bien_lai = 'TT-' || TO_CHAR(?::date, 'YYYYMMDD') || '-' || LPAD(NEXTVAL('seq_thanh_toan_ma_bien_lai')::TEXT, 8, '0')` với `? = LocalDate.now(clock)`; `thoi_diem_tao = ?` với `LocalDateTime.now(clock)`. `PublicPortalRepository:200`: `<= ?` truyền `LocalDate.now(clock)` (trang công khai không có tổ chức → giờ thật, đúng spec).

- [ ] **Step 1:** Test (`lumor.demo.bat=true`, hai tổ chức A/B có hợp đồng hiệu lực, tua A tới `homNayThat + 13`), mỗi ca gọi API thật bằng token QL của A:
  - `thuTien_bienLaiVaThoiDiemTheoNgayNghiepVu`: `ma_bien_lai` chứa `yyyyMMdd` của ngày A; `thoi_diem_tao::date` = ngày A.
  - `thuCoc_yeuCauSuaChua_taiSan_chiSoDungChung_baoDaChuyen`: mỗi cột trong bảng 9 cột = ngày A.
  - `toChucB_vanNgayThat`: cùng thao tác bằng token B → ngày thật.
  - `taoHoaDonThang_theoKyCuaNgayNghiepVu`: tạo hoá đơn hàng loạt cho kỳ chứa ngày A → thành công, `HOA_DON.ngay_lap` (hoặc cột ngày lập thực tế) = ngày A.
- [ ] **Step 2:** FAIL → sửa → PASS. Xoá 2 dòng trong `sql.txt`, `QuetLayGioTrucTiepTest` PASS. Full suite. Commit.

AC1 ("hoá đơn/thanh toán mới không mang ngày thật").

### Task 2.3: Nhắc tiền chạy từng tổ chức với ngày của nó

**Files:** `thongbao/NhacTienService.java`, `thongbao/NhacTienRepository.java`; Test: `backend/src/test/java/com/prj1/ccm/thongbao/NhacTienTheoToChucIntegrationTest.java`

**Interfaces:** Produces `KetQuaXuLy xuLyToChuc(Long toChucId)` = `DongHoNghiepVu.trongToChuc(id, () -> xuLy(id, LocalDate.now(clock.withZone(ZONE_KINH_DOANH))))`; `xuLy()` (scheduler) = lặp `SELECT id FROM TO_CHUC WHERE trang_thai='HOAT_DONG' ORDER BY id`, cộng dồn kết quả từng tổ chức, lỗi một tổ chức không chặn tổ chức sau; `NhacTienRepository.timHoaDonDenMoc(LocalDate, Long toChucId)` lọc `HOA_DON.to_chuc_id`. Giữ `xuLy(LocalDate)` (mọi tổ chức) vì `NhacTienIntegrationTest` gọi nó qua reflection.

- [ ] **Step 1:** Test: `tuaToChucA_chiSinhNhacChoA` (hai tổ chức cùng hoá đơn hạn D, tua A tới D+5, gọi `xuLy()` → `NHAC_TIEN_MOC` chỉ có hoá đơn của A); `tuaQuaThangSinhNhacDungHoaDon` (hoá đơn kỳ tháng 12 hạn cuối tháng, tua 12/12 → 10/01 → hoá đơn đó quá hạn và có nhắc); `xuLyToChuc_chiChamToChucDo`; `tatDemo_hanhViNhuCu` (cờ tắt, `xuLy()` ra cùng số với `xuLy(LocalDate.now)`).
- [ ] **Step 2:** FAIL → làm → PASS; `NhacTienIntegrationTest` vẫn xanh. Commit.

AC2.

---

## Lô 3 — Frontend lấy ngày từ server (`demo/lo3-frontend`)

Song song từ đầu: chỉ dựa hợp đồng `ThongTinMe.soNgayLech: number`.

### Task 3.1: `dongHo.ts` + nạp từ `/api/auth/me` + test quét

**Files:**
- Create: `frontend/src/dongHo.ts`, `frontend/src/dongHo.test.ts`, `frontend/src/gio-truc-tiep.txt`
- Modify: `frontend/src/api.ts` (`ThongTinMe` thêm `soNgayLech: number`; `fetchPhien` gọi `datSoNgayLech(me.soNgayLech ?? 0)` trước khi trả), `frontend/src/phienMau.ts` (thêm `soNgayLech: 0`)

**Interfaces:** `export function datSoNgayLech(n: number): void`, `export function bayGio(): Date` (= `new Date(Date.now() + n * 86_400_000)`), `export function homNayIso(): string` (YYYY-MM-DD theo `Asia/Ho_Chi_Minh` của `bayGio()`).

- [ ] **Step 1:** `dongHo.test.ts` (chưa chạy): `bayGio` lệch đúng `n` ngày (dùng `vi.useFakeTimers` + `vi.setSystemTime('2026-12-12T03:00:00Z')`, `datSoNgayLech(13)` → `homNayIso() === '2026-12-25'`); `fetchPhien` nạp `soNgayLech` (mock `fetch`); và quét:

```ts
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
const GOC = join(__dirname)
const tep = (d: string): string[] => readdirSync(d).flatMap(f => statSync(join(d, f)).isDirectory() ? tep(join(d, f)) : [join(d, f)])
it('không chỗ mới tự lấy giờ (so với gio-truc-tiep.txt)', () => {
  const that = tep(GOC).filter(f => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.endsWith('dongHo.ts'))
    .flatMap(f => readFileSync(f, 'utf8').split('\n').flatMap(d => (d.match(/new Date\(\)|Date\.now\(\)/g) ?? []).map(m => `${relative(GOC, f).replaceAll('\\', '/')} ${m}`))).sort()
  const choPhep = readFileSync(join(GOC, 'gio-truc-tiep.txt'), 'utf8').split('\n').map(d => d.split('#')[0].trim()).filter(Boolean).sort()
  expect(that).toEqual(choPhep)
})
```

`gio-truc-tiep.txt` lúc đầu = cả 33 dòng hiện có (mỗi lần xuất hiện một dòng, dòng giữ ghi `# [GIỮ] lý do`).
- [ ] **Step 2:** `npx vitest run src/dongHo.test.ts` FAIL → làm → PASS. Commit.

### Task 3.2: 25 chỗ nghiệp vụ → `bayGio()`/`homNayIso()`

**Files:** 18 file trong danh sách "33 dòng frontend" (nhóm nghiệp vụ); `gio-truc-tiep.txt` còn đúng 8 dòng `[GIỮ]`.

- [ ] **Step 1:** Xoá 25 dòng nghiệp vụ khỏi `gio-truc-tiep.txt` → test quét FAIL.
- [ ] **Step 2:** Đổi `new Date()` → `bayGio()`, `Date.now()` → `bayGio().getTime()`; `ManagementShared.today()` → `homNayIso()`; `roleNavigation.ts:30` hằng `THANG` thành hàm/tính lúc dựng menu (nạp module xảy ra trước `/me`). Thêm vào test sẵn có của `khoangThoiGianBaoCao.test.ts`, `ChuDashboard.test.tsx`, `CanTra.test.tsx` một ca `datSoNgayLech(13)` → khoảng/ngày trễ tính theo 25/12.
- [ ] **Step 3:** `npx vitest run` toàn bộ → PASS; `npm run build` → OK. Commit.

AC1 ("không màn nào còn hiện 12/12").

---

## Lô 4 — Hộp cát + điều khiển (`demo/lo4-hop-cat`)

Cần có trước: Lô 1 merge. Task 4.4 cần Task 2.3 merge (rebase nhánh lô 4 lên `feat/demo-dieu-khien` trước khi làm 4.4).

### Task 4.1: Xoá đúng một tổ chức (`V70__xoa_to_chuc.sql`)

**Files:** Create `backend/src/main/resources/db/migration/V70__xoa_to_chuc.sql`, `backend/src/main/java/com/prj1/ccm/demo/XoaToChucRepository.java`; Test `backend/src/test/java/com/prj1/ccm/demo/XoaToChucIntegrationTest.java`

Hàm `xoa_to_chuc(p_to_chuc_id BIGINT) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public`: từ chối (RAISE) nếu `TO_CHUC.ma` không khớp `hop-cat-%` và khác `mau-lumor`; xoá theo thứ tự khoá ngoại mọi hàng thuộc tổ chức (đi từ `TOA_NHA`/`NGUOI_THUE`/`NGUOI_DUNG`/`HOA_DON`/`NHAT_KY_THAO_TAC`/`MA_THAM_GIA`/`PHAN_QUYEN_TOA` có `to_chuc_id`, xuống các bảng con; bảng có `ON DELETE CASCADE` để FK tự dọn), `TAI_KHOAN` chỉ xoá khi không còn thành viên ở tổ chức khác, cuối cùng `TO_CHUC`. Cuối migration: `REVOKE ALL ON FUNCTION xoa_to_chuc(BIGINT) FROM PUBLIC;` — app không gọi được trừ khi deploy demo cấp quyền (Task 5.1). Vì sao hàm DB chứ không SQL trong Java: xoá `NHAT_KY_THAO_TAC` cần superuser (trigger V53), mà app công khai không được chạy superuser; hàm `SECURITY DEFINER` (chủ = `miniapart`) chỉ mở đúng việc này, và trên prod người vận hành gọi được bằng psql để làm mới `mau-lumor`.

**Interfaces:** `XoaToChucRepository.void xoa(Long toChucId)` = `jdbc.queryForObject("SELECT xoa_to_chuc(?)", Object.class, id)`.

- [ ] **Step 1:** Test (Testcontainers, user test là superuser):
  - `xoaA_khongDungB_vaSachA`: nạp B (`napToChuc("hop-cat-2", …, "0982", …)` — hoặc fixture SQL nếu 4.2 chưa xong), chụp `băm(t)` cho MỌI bảng `public` trừ `flyway_schema_history` bằng `SELECT md5(coalesce(string_agg(x::text, ',' ORDER BY x::text), '')) FROM <t> x`; nạp A (`hop-cat-1`, `0981`), gọi `xoa(A)`; băm từng bảng phải bằng bản chụp. (Bằng nhau = A sạch hết VÀ B không mất/đổi hàng nào; bảng mới thêm sau này tự lọt vào phép so.)
  - `tuChoiToChucThat`: tổ chức `ma='cong-ty-that'` → lỗi, không xoá gì.
  - `appKhongCoQuyenGoi`: nối bằng role không superuser chưa được GRANT → `permission denied for function`.
- [ ] **Step 2:** FAIL → viết hàm → PASS. Commit.

Spec "lệnh xoá đúng một tổ chức"; nền cho AC3/AC5.

### Task 4.2: Bộ nạp mẫu nhận mã, tên, tiền tố SĐT

**Files:** Modify `billing/PresentationDemoSeeder.java`; Test: `billing/NapToChucMauIntegrationTest.java` (sẵn có, phải xanh nguyên), Create `backend/src/test/java/com/prj1/ccm/demo/NapHopCatIntegrationTest.java`

**Interfaces:** `public Long napToChuc(String ma, String ten, String tienToSdt, String matKhauHash)` — kiểm `tienToSdt` khớp `0\d{3}`, kiểm dải `tienTo00%`/`tienTo1%` trống (thay `SDT_MAU` cố định), INSERT `TO_CHUC`, gọi `sinh(LocalDate.now(clock), hash, false)`. `phone(n)` → `tienTo + "1%05d"`; SĐT nhân viên `"0999000011"` → `tienTo + "000011"` (giữ phần đuôi). `napToChucMau()` gọi `napToChuc(MA_TO_CHUC_MAU, TEN_TO_CHUC_MAU, "0999", …)`. `KichHoat` thêm `|| lumor.demo.bat`; `run()`: `if (!napToChucMau && demoBat) return;` (không rơi vào nhánh demo cũ đòi DB `miniapart_demo_*`).

- [ ] **Step 1:** `NapHopCatIntegrationTest`: `haiHopCat_khongTrungSdt` (nạp `0981` và `0982` → mọi SĐT trong `TAI_KHOAN` của hai tổ chức rời nhau, đều khớp tiền tố của mình); `dangNhapDuocBangSdtHopCat` (POST `/api/auth/login` SĐT QL `0981000020` + mật khẩu → 200); `tienToSaiBiTuChoi` (`"099"`, `"0a81"`).
- [ ] **Step 2:** FAIL → làm → PASS; `NapToChucMauIntegrationTest` + `PresentationDemoSeederIntegrationTest` xanh. Commit.

AC9.

### Task 4.3: Guard demo (AC8) + dọn tài khoản mẫu V2 trên demo

**Files:** Create `backend/src/main/java/com/prj1/ccm/demo/DemoGuard.java`; Modify `dongho/DongHoConfig.java`, `config/KhoiTaoProd.java`; Test `backend/src/test/java/com/prj1/ccm/demo/DemoGuardTest.java` (unit, kiểu `ProductionConfigurationGuardTest`: `MockEnvironment` + mock `JdbcTemplate`)

- `DongHoConfig.dongHo(...)`: cờ bật mà profile `prod`/`production` đang chạy → ném `IllegalStateException` ngay khi tạo bean (trước khi Tomcat mở cổng).
- `DemoGuard implements ApplicationRunner`, `@Order(Ordered.HIGHEST_PRECEDENCE)`, chạy khi cờ bật: `SELECT count(*) FROM TO_CHUC WHERE ma <> 'demo' AND ma NOT LIKE 'hop-cat-%'` > 0 → ném (DB có tổ chức thật).
- `KhoiTaoProd`: điều kiện chạy thành `prod/production` **hoặc** `lumor.demo.bat=true` (DB demo mới tinh cũng phải xoá 5 tài khoản mẫu V2 có mật khẩu công khai, nhất là QTHT).

- [ ] **Step 1:** Test: `coDemo_profileProduction_tuChoiKhoiDong`; `coDemo_dbCoToChucThat_tuChoi`; `coDemo_chiHopCatVaDemo_choQua`; `tatCo_khongKiemGi`; thêm vào `KhoiTaoProdTest` ca `coDemo_dbTrinhNguyen_xoaTaiKhoanMauV2`.
- [ ] **Step 2:** FAIL → làm → PASS. Commit.

AC8 (phần backend; phần "prod y như trước" nghiệm thu ở 5.3).

### Task 4.4: Dịch vụ hộp cát + API điều khiển trên cổng riêng

**Files:** Create trong `backend/src/main/java/com/prj1/ccm/demo/`: `HopCatService.java`, `NapHopCatKhiKhoiDong.java`, `DieuKhienController.java`, `CongDieuKhienConfig.java`; Modify `application.yml` (khoá `lumor.demo.*`); Test `backend/src/test/java/com/prj1/ccm/demo/HopCatDieuKhienIntegrationTest.java`

Tất cả bean trong gói `demo` có `@ConditionalOnProperty(name="lumor.demo.bat", havingValue="true")`.

**Interfaces:**
- `record HopCat(String ma, String ten, Long toChucId, LocalDate homNay, int soNgayLech, String tienToSdt)`.
- `HopCatService`: `List<HopCat> danhSach()`; `HopCat tuaToi(String ma, LocalDate ngay)` (gọi `dongHo.tuaToi`, rồi `DongHoToChucRepository.luu`; lưu lỗi → trả độ lệch cũ vào bộ nhớ bằng `nap`/`khoiPhuc`, ném tiếp); `NhacTienService.KetQuaXuLy chayDinhKy(String ma)` (= `xuLyToChuc`); `HopCat khoiPhuc(String ma)` (một transaction + `pg_advisory_xact_lock(72620261212)`: `xoaToChuc.xoa(id)` → `dongHo.khoiPhuc(id)` → `seeder.napToChuc(ma, ten, tienTo, hash)`; chạy ngoài mọi `trongToChuc` nên nạp theo giờ thật). Mã không tồn tại → `ResponseStatusException(404)`.
- `NapHopCatKhiKhoiDong` (ApplicationRunner, chạy sau `DemoGuard`/`KhoiTaoProd`): hộp cát `hop-cat-k` nào chưa có thì nạp; mật khẩu `lumor.demo.mat-khau` sai độ dài → không khởi động.
- `DieuKhienController` (không qua `AuthInterceptor` vì ngoài `/api/**`): `GET /dieu-khien` (trang, Task 4.5), `GET /dieu-khien/api/hop-cat`, `POST /dieu-khien/api/hop-cat/{ma}/tua` thân `{"ngay":"2026-12-25"}`, `POST …/{ma}/chay-dinh-ky`, `POST …/{ma}/khoi-phuc`. Lỗi tua (`IllegalArgumentException`) → 400 kèm thông điệp. **Không có endpoint lùi ngày** (AC5).
- `CongDieuKhienConfig`: `WebServerFactoryCustomizer<TomcatServletWebServerFactory>` thêm connector cổng `lumor.demo.cong-dieu-khien` + `OncePerRequestFilter` thứ tự cao nhất: đường dẫn `/dieu-khien…` mà `request.getLocalPort() != cong` → 404; cổng điều khiển mà đường dẫn khác `/dieu-khien…` → 404.

- [ ] **Step 1:** Test (Testcontainers, `lumor.demo.bat=true`, `ten-hop-cat=Hiếu,Đức`, `server.port=0`, cổng điều khiển = cổng trống lấy lúc test; gọi HTTP thật bằng `RestClient` vào hai cổng):
  - `khoiDong_napHaiHopCat`: `GET /dieu-khien/api/hop-cat` (cổng điều khiển) → 2 hộp, `soNgayLech=0`, `homNay` = ngày thật.
  - `congCongKhai_404`: `GET`/`POST` `/dieu-khien/api/hop-cat…` qua cổng app → 404, kể cả kèm token QL hợp lệ (AC6 "kể cả khi có tài khoản").
  - `congDieuKhien_khongPhucVuApi`: `GET /api/health` qua cổng điều khiển → 404.
  - `hieuTua_ducKhongDoi` (AC3): tua `hop-cat-1` tới thật+10 → `/api/auth/me` bằng token Hiếu `soNgayLech=10`, token Đức `0`; băm bảng (helper của 4.1) phần dữ liệu của Đức không đổi.
  - `tuaLuiHoacBangBi400_DbKhongDoi` (AC5): sau tua +10, tua về +5 và +10 → 400; `DONG_HO_TO_CHUC` vẫn 10.
  - `khoiPhuc_veMauVaNgayThat` (AC3/AC5): tạo một thanh toán trong hộp Hiếu, khôi phục → tổ chức `hop-cat-1` mới, số `THANH_TOAN` của nó = số ngay sau nạp, `soNgayLech=0`; token Đức vẫn 200 ở `/api/auth/me`.
  - `tokenCuSauKhoiPhucBi401`: token Hiếu cũ → 401 (không 500).
  - `chayDinhKy_chiHopCatDo` (AC2): hoá đơn quá hạn ở cả hai hộp sau khi tua cả hai; chạy định kỳ cho `hop-cat-1` → `NHAC_TIEN_MOC` chỉ tăng ở hộp 1.
- [ ] **Step 2:** FAIL → làm → PASS. Full suite (cờ tắt ở mọi test khác → không bean `demo` nào lên, `DanhMucEndpointTest` không đổi). Commit.

AC2, AC3, AC5, AC6 (backend).

### Task 4.5: Trang điều khiển + ảnh nghiệm thu 1440 và 390

**Files:** Create `backend/src/main/resources/dieu-khien/index.html` (một file HTML + JS thuần, KHÔNG đặt trong `static/` để không bị phục vụ công khai; controller đọc classpath và trả `text/html`), `scripts/demo-dieu-khien/chup.cjs`; Modify `DieuKhienController` (`GET /dieu-khien`).

Trang: danh sách hộp cát (tên, mã, ngày hiện tại, số ngày đã tua, tiền tố SĐT); mỗi hộp: ô chọn ngày (`min` = ngày hiện tại + 1) + nút "Tua tới ngày này", nút "Chạy việc định kỳ ngay", nút "Khôi phục" (hỏi xác nhận, báo đang nạp ~vài chục giây). Đủ trạng thái: đang tải / lỗi tải / đang tua / lỗi 400 hiện thông điệp / thành công cập nhật ngày. Chữ tiếng Việt, nút nền đặc (chính đen, phụ xám nhạt), không emoji, font hệ thống (trang nội bộ, không kéo font của frontend).

- [ ] **Step 1:** Thêm vào `HopCatDieuKhienIntegrationTest` ca `trangDieuKhien_chiCongRieng`: `GET /dieu-khien` cổng điều khiển → 200 `text/html` chứa `Khôi phục`; cổng app → 404.
- [ ] **Step 2:** Chụp ảnh từ stack demo local (Task 5.1 có compose): `chup.cjs` dùng Playwright, mở `http://host.docker.internal:18081/dieu-khien` ở 1440×900 và 390×844, chụp trạng thái danh sách + sau khi tua một hộp; lệnh (chưa chạy):

```bash
docker run --rm -v "<wt>":/w --add-host=host.docker.internal:host-gateway mcr.microsoft.com/playwright:v1.57.0-noble sh -c "cd /tmp && npm i playwright@1.57.0 >/dev/null && NODE_PATH=/tmp/node_modules node /w/scripts/demo-dieu-khien/chup.cjs /w/docs/plans/demo-dieu-khien-anh"
```

Expected: 4 file PNG trong `docs/plans/demo-dieu-khien-anh/` (`1440-danh-sach.png`, `1440-sau-tua.png`, `390-danh-sach.png`, `390-sau-tua.png`). Controller tự mở ảnh bằng vision: không chữ bị cắt/đè, nút không tràn ở 390.
- [ ] **Step 3:** Commit (gồm ảnh).

AC6 ("có trang, chọn được hộp cát, thấy ngày hiện tại").

---

## Lô 5 — Deploy (`demo/lo5-deploy`)

### Task 5.1: Compose demo, Caddy, user DB chỉ đọc (làm và test trên máy, không đụng VM)

**Files:**
- Create: `docker-compose.demo-dieu-khien.yml` (dùng kèm `docker-compose.yml`; project `lumor-demo`): postgres `POSTGRES_DB=lumor_demo`, `ports: ["127.0.0.1:15432:5432"]`, `mem_limit` 160m, `shared_buffers=48MB`, healthcheck theo DB mới; backend `SPRING_PROFILES_ACTIVE=demo`, datasource/flyway URL `lumor_demo`, `LUMOR_DEMO_BAT=true`, `LUMOR_DEMO_MAT_KHAU`, `LUMOR_DEMO_TEN_HOP_CAT`, `ARDO_EMAIL_PROVIDER=log`, `ARDO_PUBLIC_URL=https://demo.${SITE_ADDRESS}`, `JAVA_TOOL_OPTIONS="-Xmx320m -XX:+UseSerialGC"`, `mem_limit` 520m, `ports: ["127.0.0.1:18081:8081"]` (CHỈ cổng điều khiển; cổng 8080 không publish); frontend `ports: !reset []`, `mem_limit` 32m, mạng `edge` alias `lumor-demo-web`; volume riêng (không dùng lại volume `miniapart-prj1demo_*`).
- Create: `.env.demo.example` (tên biến, không giá trị thật).
- Create: `deploy/demo/user-chi-doc.sql`: role `lumor_doc` (LOGIN, không mật khẩu trong file), `GRANT CONNECT`, `USAGE ON SCHEMA public`, rồi khối `DO` cấp `SELECT(cột)` cho mọi cột `public` trừ cột khớp `(?i)(mat_khau|hash|token|bi_mat|chu_ky)`; tạo schema `xem` + view `xem.<bảng>` (chỉ cột được phép) cho các bảng có cột bị giấu, để DBeaver mở `SELECT *` được; `GRANT EXECUTE ON FUNCTION xoa_to_chuc(BIGINT) TO miniapart_app`. File chạy lại được nhiều lần (sau mỗi lần deploy có migration mới).
- Modify: `deploy/Caddyfile`: thay khối `demo.{$SITE_ADDRESS} { redir … }` bằng:

```
demo.{$SITE_ADDRESS} {
	import chung
	respond /dieu-khien* 404
	import web lumor-demo-web
}
```

- Test: `backend/src/test/java/com/prj1/ccm/demo/UserChiDocIntegrationTest.java` (Testcontainers; chạy `user-chi-doc.sql` bằng `jdbc.execute(Files.readString(...))`, đặt mật khẩu tạm cho `lumor_doc`, nối bằng `lumor_doc`).

- [ ] **Step 1:** Test: `doc_toChucVaHoaDon_duoc`; `xemTaiKhoan_khongCoCotMatKhau` (`SELECT * FROM xem.tai_khoan` chạy được, không có cột `mat_khau_hash`); `cotMatKhau_biTuChoi` (`SELECT mat_khau_hash FROM tai_khoan` → `permission denied`); `ghiXoa_biTuChoi` (INSERT/UPDATE/DELETE/TRUNCATE trên `to_chuc` → `permission denied`); `chayLaiScript_khongLoi`.
- [ ] **Step 2:** FAIL → làm → PASS.
- [ ] **Step 3: chạy stack demo trên máy:** `docker compose -p lumor-demo-local --env-file .env.demo.local -f docker-compose.yml -f docker-compose.demo-dieu-khien.yml up -d --build` (`.env.demo.local` tự tạo ở scratch, mật khẩu ngẫu nhiên, không commit). Expected: `curl -s 127.0.0.1:18081/dieu-khien/api/hop-cat` → 5 hộp; đăng nhập web demo bằng SĐT `0981000020` được; Task 4.5 Step 2 chụp ảnh ở bước này. Dọn: `docker compose -p lumor-demo-local … down -v` (chỉ project local này).
- [ ] **Step 4:** Commit.

AC7 (quyền), AC6 (Caddy 404), AC9 (mật khẩu chỉ ở `.env.demo` trên VM).

### Task 5.2: Đo RAM VM — cổng dừng tốn tiền

Chạy trên `miniapart` (chỉ đọc):

```bash
ssh root@miniapart 'free -m; swapon --show; docker stats --no-stream --format "table {{.Name}}\t{{.MemUsage}}\t{{.MemPerc}}"; docker compose ls'
```

Quyết định (con số em đặt): demo xin tối đa 160 + 520 + 32 = **712 MiB** `mem_limit`. Đi tiếp khi `available` (cột của `free -m`) ≥ **900 MiB** và swap đang dùng < 100 MiB. Thiếu → **DỪNG**, báo Chủ tịch con số tách từng phần (prod đang dùng bao nhiêu, demo cần bao nhiêu và vì sao) kèm hai đường: nâng `e2-medium` (tốn tiền/tháng, giá chưa tra — tra trang giá GCP lúc báo) hoặc giảm 5 → 2 hộp cát và `-Xmx256m`. Ghi số đo vào ledger.

### Task 5.3: Bật demo trên VM

Chỉ chạy sau 5.2 đạt và `feat/demo-dieu-khien` đã merge vào `main` (merge vào main = việc controller báo trước). Lệnh (trên VM, `cd /opt/miniapart`):

```bash
git fetch --all && git checkout main && git pull --ff-only
ss -tlnp > /root/ss-truoc-demo.txt                                    # cổng mở trước
umask 077; test -f .env.demo || { cp .env.demo.example .env.demo; echo "LUMOR_DEMO_MAT_KHAU=$(openssl rand -base64 18)" >> .env.demo; }   # sửa SITE_ADDRESS trong file; KHÔNG cat file ra màn hình
DEMO="docker compose -p lumor-demo --env-file .env.demo -f docker-compose.yml -f docker-compose.demo-dieu-khien.yml"
$DEMO up -d --build && $DEMO ps
docker exec lumor-demo-postgres-1 psql -U miniapart -d lumor_demo -v ON_ERROR_STOP=1 -f - < deploy/demo/user-chi-doc.sql
openssl rand -base64 18 > /root/lumor-doc.pw && chmod 600 /root/lumor-doc.pw
echo "ALTER ROLE lumor_doc PASSWORD :'pw';" | docker exec -i lumor-demo-postgres-1 psql -U miniapart -d lumor_demo -v pw="$(cat /root/lumor-doc.pw)"
docker exec ardo-edge-caddy-1 caddy reload --config /etc/caddy/Caddyfile   # Caddyfile mới đã đến qua git pull (mount :ro)
tailscale serve --bg --http 8081 http://127.0.0.1:18081
tailscale serve --bg --tcp 5432 tcp://127.0.0.1:15432
tailscale serve status
```

File vận hành AC9 (chỉ trên VM, `chmod 600`): `/root/lumor-demo-tai-khoan.txt` = bảng SĐT theo hộp cát (query `TAI_KHOAN ⨝ NGUOI_DUNG ⨝ TO_CHUC WHERE ma LIKE 'hop-cat-%'`, cột SĐT + vai + hộp cát) + một dòng trỏ tới biến `LUMOR_DEMO_MAT_KHAU` trong `.env.demo` và `/root/lumor-doc.pw`. Không in mật khẩu ra chat/log.

Nghiệm thu (ghi từng kết quả vào ledger ngay sau lệnh):

| Kiểm | Lệnh | Mong đợi | AC |
|---|---|---|---|
| Từ internet, API điều khiển | `curl -s -o /dev/null -w '%{http_code}\n' https://demo.lumor.id.vn/dieu-khien/api/hop-cat` (máy không trong tailnet, hoặc `tailscale down` tạm trên máy dev) | `404` | AC6 |
| Từ internet, app demo | `curl -sI https://demo.lumor.id.vn/ \| head -1` | `200` | — |
| Từ internet, cổng thô | `nc -vz -w5 34.87.183.201 18081; nc -vz -w5 34.87.183.201 5432; nc -vz -w5 34.87.183.201 15432` | cả ba refused/timeout | AC6, AC7 |
| Từ tailnet, trang | mở `http://miniapart:8081/dieu-khien` (MagicDNS) hoặc `http://100.70.215.75:8081/dieu-khien` | thấy 5 hộp cát, ngày hôm nay | AC6 |
| Từ tailnet, tua + app | tua `hop-cat-1` tới ngày 25 → đăng nhập web demo bằng QL hộp 1 → dashboard/hoá đơn theo 25; QL hộp 2 vẫn ngày thật | như AC1/AC3 | AC1, AC3 |
| Từ tailnet, DB | `psql "host=miniapart port=5432 dbname=lumor_demo user=lumor_doc" -c "select ma from to_chuc order by ma"` (mật khẩu đọc trên VM) | 5 dòng `hop-cat-*`; `\dn` không có DB prod; `insert` → permission denied | AC7 |
| Prod không đổi | `ss -tlnp \| diff /root/ss-truoc-demo.txt -` | chỉ thêm `127.0.0.1:18081`, `127.0.0.1:15432` và cổng của tailscaled | AC8 |
| Prod không đổi | `docker inspect ardo-prod-backend-1 --format '{{range .Config.Env}}{{println .}}{{end}}' \| grep -c LUMOR_DEMO`; `curl -sI https://lumor.id.vn/ \| head -1` | `0`; `200` | AC8 |
| RAM sau khi bật | `free -m; docker stats --no-stream` | không container nào `OOM`/restart; swap dùng < 200 MiB | — |

Đường lui: `$DEMO down` (giữ volume), `tailscale serve reset`, `git checkout` Caddyfile bản cũ + `caddy reload`.

### Task 5.4: Bước tay của Chủ tịch — Share máy `miniapart` (AC7, "Không làm: mời vào cả tailnet")

Gửi Chủ tịch đúng công thức này khi 5.3 xong (chưa bấm thử — nhãn theo giao diện Tailscale admin, em kiểm lại lúc gửi):

1. Mở https://login.tailscale.com/admin/machines
2. Tìm dòng `miniapart` → bấm nút `…` cuối dòng → **Share…**
3. Ô email: dán email Tailscale của một bạn → **Share** (mỗi bạn một lần; bạn đó nhận email, bấm **Accept**).
4. Báo em tên + email đã share để em ghi vào file vận hành.

Sau khi bạn Accept, em kiểm từ máy của bạn (hoặc nhờ bạn chạy) `curl -s http://100.70.215.75:8081/dieu-khien/api/hop-cat` → JSON; DBeaver nối `100.70.215.75:5432`, user `lumor_doc`. Máy được share có thể không phân giải tên `miniapart` → hướng dẫn dùng IP. Nếu ACL tailnet chặn người được share vào các cổng này thì đó là việc của Task 5.5 (sửa ACL cần Chủ tịch duyệt).

### Task 5.5: Tài liệu vận hành

**Files:** Modify `deploy/README-ardo.md` (bảng đầu: dòng demo mới `lumor-demo`; mục "Tổ chức mẫu thay demo riêng" → mục demo hộp cát: lệnh `$DEMO`, đường lui, chạy lại `user-chi-doc.sql` sau deploy có migration), `docs/he-thong/05-so-tay-van-hanh.md` (mục mới: tua/khôi phục, thêm/bớt hộp cát qua `LUMOR_DEMO_TEN_HOP_CAT`, file vận hành tài khoản, Share máy), `docs/he-thong/06-bao-mat.md` (cổng điều khiển + Postgres chỉ qua tailnet, user chỉ đọc theo cột, hàm `xoa_to_chuc` chỉ cấp quyền ở demo). Rebuild `docs/he-thong/index.html` theo lệnh `node scripts/docs-build.mjs` nếu dự án vẫn dùng.

- [ ] Commit `docs(demo): vận hành bản demo điều khiển thời gian`.

---

## Bảng AC → task → bằng chứng

| AC | Task | Test / bước nghiệm thu |
|---|---|---|
| AC1 | 1.3, 2.1, 2.2, 3.1, 3.2 | `NgayNghiepVuIntegrationTest` (4 ca), `QuetLayGioTrucTiepTest`, `dongHo.test.ts` + 3 test màn; 5.3 hàng "tua + app" |
| AC2 | 2.3, 4.4 | `NhacTienTheoToChucIntegrationTest` (4 ca), `HopCatDieuKhienIntegrationTest.chayDinhKy_chiHopCatDo` |
| AC3 | 1.3, 4.1, 4.4 | `hieuTua_ducKhongDoi`, `khoiPhuc_veMauVaNgayThat`, `XoaToChucIntegrationTest.xoaA_khongDungB_vaSachA` |
| AC4 | 1.2 | `TuaKhongDoiAuthIntegrationTest` (4 ca), `GioThatChoAuthTest`, `DongHoNghiepVuTest.gioThat_boDoLech_choAuth_vaGiuNguyenClockKhac` |
| AC5 | 4.4, 4.5 | `tuaLuiHoacBangBi400_DbKhongDoi`, `DongHoNghiepVuTest.chiTuaToi_…`, không có endpoint lùi |
| AC6 | 4.4, 4.5, 5.1, 5.3 | `congCongKhai_404`, `trangDieuKhien_chiCongRieng`, ảnh 1440/390, curl 404 từ internet, mở từ tailnet |
| AC7 | 5.1, 5.3, 5.4 | `UserChiDocIntegrationTest` (5 ca), psql từ tailnet, `nc` từ internet |
| AC8 | 1.1, 4.3, 5.3 | `DemoGuardTest` (4 ca), full suite với cờ tắt, diff `ss -tlnp`, env prod không có `LUMOR_DEMO` |
| AC9 | 4.2, 5.3 | `NapHopCatIntegrationTest` (3 ca), file `/root/lumor-demo-tai-khoan.txt` chmod 600 |

## Quyết định em tự đặt (Chủ tịch bác nếu sai)

1. **Một bean `Clock` là đồng hồ nghiệp vụ; auth tự bóc giờ thật** (`DongHoNghiepVu.gioThat(clock)` trong 13 constructor) thay vì hai bean + `@Qualifier`. Lý do: các test tích hợp đang thay `Clock` bằng `@Primary Clock.fixed`; thêm bean `@Primary` thứ hai sẽ vỡ chúng, còn `@Qualifier` làm auth bỏ qua đồng hồ cố định của test. Cách này giữ nguyên mọi test cũ, 25 lớp nghiệp vụ không sửa dòng nào.
2. **Độ lệch tính bằng số ngày nguyên**, giữ giờ trong ngày thật; trần 3650 ngày (khớp trần 10 năm của bộ lọc dashboard).
3. **Tua bằng ô chọn ngày** (không có nút "+1 tháng"); bằng hoặc trước ngày hiện tại → 400.
4. **API/trang điều khiển ở `/dieu-khien/**` trên cổng 8081 riêng**, ngoài `/api` → không thêm dòng vào `endpoints.txt`/`bodies.txt` (bộ quét tách tổ chức chỉ dành cho API dùng token người dùng). Ba lớp chặn: Caddy `respond 404`, backend lọc theo cổng, cổng chỉ publish `127.0.0.1` rồi `tailscale serve`. Trang điều khiển **không có đăng nhập** — ai vào được tailnet/máy được share là dùng được.
5. **`tailscale serve --http 8081`** (không `--https`): lưu lượng trong tailnet đã mã hoá WireGuard; HTTPS của Tailscale cần bật cert và tên máy lên log chứng chỉ công khai.
6. **Một mật khẩu chung cho mọi tài khoản hộp cát** (`LUMOR_DEMO_MAT_KHAU`), SĐT khác nhau theo tiền tố `098k`. Không chống được việc cố ý đăng nhập hộp của người khác; đủ cho "không giẫm nhau" do nhầm.
7. **Khôi phục = xoá tổ chức rồi nạp lại**, nên `toChucId` của hộp cát đổi và người đang đăng nhập hộp đó bị văng (phải đăng nhập lại). Người ở hộp khác không bị ảnh hưởng (đúng AC3).
8. **Xoá tổ chức là hàm DB `SECURITY DEFINER`** (V70), chỉ nhận `hop-cat-%`/`mau-lumor`, quyền gọi chỉ cấp ở DB demo — app công khai vẫn chạy user không superuser.
9. **`frontend` lấy độ lệch từ `GET /api/auth/me`** (thêm trường `soNgayLech`), không thêm endpoint. Sau khi tua, người dùng tải lại trang (F5) mới thấy ngày mới; trang điều khiển ghi nhắc này.
10. **Audit (`tao_luc`, `cap_nhat_luc`, nhật ký thao tác) giữ giờ thật**; chỉ cột người dùng nhìn như ngày nghiệp vụ (mã biên lai, ngày lập, thời điểm ghi chỉ số…) theo đồng hồ.
11. **Bản demo mới là project `lumor-demo` với DB/volume mới**; không đụng volume cũ `miniapart-prj1demo_*` còn trên VM. `ThoBatchDemoSeeder` không dùng.
12. **Trang điều khiển là một file HTML thuần trong backend** (không qua React/Vite, không font tự host): trang nội bộ cho 5 người, ít code nhất.
13. **Mặc định 5 hộp cát** với tên `Hiếu,Đức,Bạn 3,Bạn 4,Thuyết trình` — đổi bằng `LUMOR_DEMO_TEN_HOP_CAT` trong `.env.demo` rồi `$DEMO up -d backend` (hộp thiếu tự nạp; hộp bỏ khỏi danh sách không tự xoá).

## Rủi ro

- **RAM e2-small 2 GB**: tổng `mem_limit` prod + edge + demo ≈ 1720 MiB, sát ngưỡng 1740 MiB của README §3.6. Task 5.2 là cổng dừng; thiếu thì cần Chủ tịch duyệt chi nâng máy.
- **Trùng số migration** với nhóm (Đức đang đẩy code lên `main`): V69/V70 có thể bị chiếm trước khi merge → đổi số lúc rebase, test lại.
- **Bỏ sót chỗ lấy giờ ngoài 3 bộ quét**: SQL trong file `.sql` của `scripts/`, giá trị DEFAULT ở migration mới, thư viện bên thứ ba. Test quét chỉ khoá Java bytecode, SQL trong `.java` và frontend `src/`.
- **Seeder chạy service thật** (`contracts.tao`, `payments`…) nên mọi đổi ở Lô 2 (truyền ngày tường minh) có thể làm `PresentationDemoSeederIntegrationTest`/`NapToChucMauIntegrationTest` đổi số — chạy cả hai sau mỗi task Lô 2.
- **Ảnh đính kèm**: khôi phục xoá hàng `ANH_DINH_KEM` nhưng file trên volume `private_attachments` còn lại (rác dần). `shortcut: file ảnh của hộp cát cũ không bị xoá khỏi đĩa, nâng khi volume demo > 1 GB`.
- **Người được Share máy**: hành vi ACL/MagicDNS với người ngoài tailnet chưa thử trên tailnet này; Task 5.4 kiểm thật từ máy một bạn.
- **SĐT `098k…` là đầu số thật**: chỉ nằm trong DB demo, demo không gửi SMS (email `log`), nhưng nếu sau này demo bật gửi tin thì phải đổi dải.
- **`KhoiTaoProd` chạy cả ở demo**: điều kiện "DB trinh nguyên" vẫn bảo vệ DB có dữ liệu; test 4.3 khoá hành vi.

## Gỡ thử guard của mã mẫu (12/12/2026)

Mỗi dòng: sửa đúng một chỗ trong worktree tạm, chạy lại lệnh mã mẫu ở trên (`--offline`), khôi phục file. Script: `mut.py` trong scratch (không commit).

| # | Guard bị gỡ | Kết quả |
|---|---|---|
| M1 | `tuaToi` bỏ `canDemo()` (cờ tắt vẫn tua được) | đỏ — `tatDemo_…` |
| M2 | `nap` bỏ `canDemo()` | đỏ — `tatDemo_…` |
| M3 | chỉ tua tới: `<=` thành `<` | đỏ — `chiTuaToi_…` |
| M4 | bỏ trần 3650 ngày | đỏ — `tuaQuaTran_…` |
| M5 | `withZone` trả `gioThat.withZone` (mất độ lệch) | đỏ — `withZone_vanGiuDoLech` |
| M6 | `trongToChuc` không trả tổ chức cũ của luồng | lần đầu **xanh** → thêm hộp Đức có độ lệch riêng + ca lồng nhau vào `trongToChuc_traLaiToChucCuCuaLuong_keCaKhiLoi` → đỏ |
| M7 | `gioThat(clock)` không bóc độ lệch | đỏ — `gioThat_boDoLech_choAuth_…` |
| M8 | `nap` bỏ kiểm 0..3650 | đỏ — `nap_doLechHopLe_…` |
| M9 | `instant()` bỏ độ lệch | đỏ — 3 test |
| M10 | regex SQL bỏ lookbehind (bắt nhầm Java `.now()`) | đỏ — 2 test quét |
| M11 | quét bỏ `new java.util.Date()` | đỏ — `boQuetThatSuNhinThayChoGoi` |
| M12 | quét bỏ điều kiện "0 tham số" (bắt nhầm `now(clock)`) | đỏ — 2 test quét |
| M13 | `java.txt` thiếu một dòng (= có chỗ gọi mới) | đỏ — `javaKhongTuGoiNowKhongThamSo` |
| M14 | `sql.txt` thừa một dòng (= sửa xong quên xoá) | đỏ — `sqlTrongJavaKhongDungGioCuaDb` |

Sau khi sửa M6: chạy lại nguyên văn lệnh mã mẫu → BUILD SUCCESSFUL, 9 + 3 = 12 test, 0 fail; bản trong `demo-dieu-khien-ma-mau/` trùng byte với bản đã chạy (`cmp`).

---

**Phạm vi đề xuất duyệt:** Lô 1–4 trọn và Task 5.1 (code + test, không đụng VM); Task 5.2–5.5 chạy sau khi Chủ tịch xem kết quả 5.1 (ảnh trang điều khiển) và số RAM.
