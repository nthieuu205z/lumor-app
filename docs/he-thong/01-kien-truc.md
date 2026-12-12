# 1. Kiến trúc

Lumor là web quản lý nhà cho thuê nhiều tổ chức (SaaS). Một VM Google Cloud chạy cả bản thật (prod) lẫn bản demo, bằng Docker.

## 1.1 Thành phần

| Thành phần | Là gì | Chạy ở đâu | Làm gì |
|---|---|---|---|
| Caddy | Web server/proxy | Container `ardo-edge-caddy-1` (project `ardo-edge`), cổng 80/443 | Nhận mọi request từ internet, tự cấp HTTPS (Let's Encrypt), chuyển tới nginx của prod hoặc demo. `www.` → 301 về tên gốc |
| nginx (frontend) | Web server tĩnh | `ardo-prod-frontend-1`, `miniapart-prj1demo-frontend-1` | Phát file React đã build; chuyển `/api/*` sang backend; mọi đường dẫn khác trả `index.html` (SPA) |
| Backend | Spring Boot (Java), REST API | `ardo-prod-backend-1`, `miniapart-prj1demo-backend-1`, cổng 8080 trong mạng docker | Toàn bộ nghiệp vụ, xác thực, gửi mail, tính hoá đơn |
| Postgres 17 | CSDL | `ardo-prod-postgres-1`, `miniapart-prj1demo-postgres-1` | Lưu dữ liệu. Prod: DB `miniapart`. Demo: DB `miniapart_demo_prj1` |
| Thư mục ảnh | Volume docker | Gắn vào backend tại `/var/lib/miniapart/private-attachments` | Ảnh đính kèm (giấy tờ, chỉ số công tơ, sự cố, phòng…) |
| Resend | Dịch vụ gửi mail bên ngoài | Internet | Backend gọi API để gửi thư xác thực, đặt lại mật khẩu… |
| Container `backup` | Postgres image + `deploy/backup.sh` | Chỉ chạy khi gọi (`run --rm backup once`) | Sao lưu DB + ảnh ([Sổ tay vận hành](05-so-tay-van-hanh.md)) |

Tên kỹ thuật còn `ardo` / `ARDO_*` / `miniapart` (biến môi trường, project docker, khoá `sessionStorage` `ardo.maThamGia`, class CSS `.ardo`, DB `miniapart`) được giữ cố ý để không phá server và không làm người dùng bị đăng xuất. Tên thương hiệu hiện tại là **Lumor**.

## 1.2 Đường đi của một request

```mermaid
%% svg: kt-request
flowchart LR
  B[Trình duyệt] --> C[Caddy 80/443]
  C -->|prod-web| FP[nginx prod]
  C -->|demo-web| FD[nginx demo]
  FP -->|/api/| BP[backend prod] --> PP[(Postgres miniapart)]
  FD -->|/api/| BD[backend demo] --> PD[(Postgres demo)]
  BP -.-> R[Resend]
```

1. Trình duyệt vào `https://lumor.id.vn` (prod) hoặc `https://demo.lumor.id.vn` (demo). DNS trỏ cả hai về IP tĩnh của VM.
2. Caddy (`deploy/Caddyfile`) chọn nginx theo tên miền: `prod-web` hoặc `demo-web` (bí danh trên mạng docker `ardo_edge`). Caddy không log phần `?...` của URL, thêm `Strict-Transport-Security`, và với `/xac-thuc-email`, `/dat-lai-mat-khau`, `/tham-gia` thì thêm `Referrer-Policy: no-referrer` (link có mã một lần).
3. nginx (`frontend/nginx.conf`): `/api/` → `http://backend:8080`; còn lại trả file tĩnh hoặc `index.html`. Giới hạn upload `client_max_body_size 30m`.
4. Backend xử lý, đọc/ghi Postgres bằng user `miniapart_app` (không phải superuser). Flyway dùng user `miniapart` để chạy migration.
5. Prod và demo **không dùng chung** DB, ảnh, khoá, env file. Chỉ chung mạng `ardo_edge` và máy.

Giờ trong hệ thống: backend dùng múi giờ `Asia/Ho_Chi_Minh` cho đồng hồ (`auth/AuthClockConfig.java`); cột thời điểm trong DB là `TIMESTAMPTZ` (xem [Dữ liệu](03-du-lieu.md)).

## 1.3 Ba project docker trên VM

| Project | Tên | File compose | Env file | Container |
|---|---|---|---|---|
| `ardo-prod` | Bản thật `lumor.id.vn` | `docker-compose.yml` + `docker-compose.production.yml` | `/opt/miniapart/.env.prod` (chmod 600) | `ardo-prod-{backend,frontend,postgres}-1` |
| `miniapart-prj1demo` | Demo `demo.lumor.id.vn` (giữ tên cũ để giữ DB và ảnh) | `docker-compose.demo.yml` + `docker-compose.server.yml` | `/opt/miniapart/.env.server` | `miniapart-prj1demo-{backend,frontend,postgres}-1` |
| `ardo-edge` | Caddy dùng chung | `deploy/docker-compose.edge.yml` | `.env.server` (chỉ lấy `SITE_ADDRESS`) | `ardo-edge-caddy-1` |

Code trên VM: `/opt/miniapart`, nhánh `main`, lấy từ repo riêng tư `github.com/nthieuu205z/lumor-app` (remote `lumor` trên VM, đọc bằng deploy key chỉ-đọc `/root/.ssh/lumor_app_deploy`, khai báo host `github-lumor` trong `/root/.ssh/config`). Repo cũ `nthieuu205z/MiniApart` (công khai) giữ nguyên, không còn dùng để deploy. VM: GCP `miniapart`, vùng asia-southeast1, e2-medium (4 GB RAM + swap 2 GB, nâng 12/12/2026). Chi tiết vận hành: [Sổ tay vận hành](05-so-tay-van-hanh.md).

Khác biệt prod/demo: prod chạy profile `production` (có guard cấu hình), DB trống + 1 QTHT; demo chạy profile `presentation-demo` và nạp dữ liệu mẫu.

## 1.4 Backend (Spring Boot)

Code: `backend/src/main/java/com/prj1/ccm/<module>`. Package gốc `com.prj1.ccm`, điểm vào `MiniApartApplication.java`. Cấu hình: `backend/src/main/resources/application.yml`. Cổng `SERVER_PORT` mặc định 8080. Upload tối đa 5 MB/file, 30 MB/request.

| Module | Làm gì | File chính |
|---|---|---|
| `auth` | Đăng ký, đăng nhập, JWT, chọn tổ chức, xác thực email, quên mật khẩu, khoá đăng nhập sai | `AuthController`, `JwtTokenService`, `AuthInterceptor`, `XacThucService`, `TaiKhoanService` |
| `tochuc` | Tạo tổ chức mới (người dùng thử miễn phí) | `ToChucController`, `ToChucService` |
| `nentang` | Quản trị nền tảng (QTHT): xem/khoá/mở khoá tổ chức, số liệu; tạo QTHT đầu tiên | `NenTangController`, `NenTangService`, `KhoiTaoQtht` |
| `thamgia` | Mã tham gia do tổ chức phát (mời quản lý, thợ, người thuê) | `MaThamGiaController`, `MaThamGiaService` |
| `thanhvien` | Thành viên của tổ chức: duyệt, từ chối, khoá, gán toà, cấp lại mật khẩu | `ThanhVienController`, `ThanhVienService` |
| `nguoidung` | Mô hình thành viên và vai trò (QTHT, CHU, QUAN_LY, THO, NGUOI_THUE) | `NguoiDung`, `VaiTro` |
| `toanha` | Toà, phòng, dịch vụ, bảng giá, kỳ thanh toán, ghi chỉ số, mẫu hợp đồng, phân quyền toà | `ToaNhaController`, `DanhMucPhongService`, `KyThanhToanService`, `PhanQuyenToaService` |
| `hopdong` | Hợp đồng, phụ lục, hồ sơ, người ở cùng, thanh lý, PDF | `HopDongController`, `HopDongService`, `HopDongPdfService` |
| `nguoithue` | Hồ sơ người thuê, ảnh đính kèm, nhật ký thao tác, ghi chú liên hệ | `NguoiThueService`, `AnhDinhKemService`, `NhatKyThaoTacController` |
| `billing` | Tính hoá đơn, phát hành, thanh toán, cọc, khoản phát sinh, QR chuyển khoản | `TinhHoaDonService`, `PhatHanhHoaDonService`, `ThanhToanService`, `billing/calc/*` (máy tính tiền thuần) |
| `suachua` | Yêu cầu sửa chữa, báo giá, thợ, thanh toán thợ | `YeuCauSuaChuaService`, `ThoSuaChuaController`, `BaoGiaSuaChua` |
| `taisan` | Tài sản phòng, biên bản bàn giao | `TaiSanService`, `TaiSanController` |
| `antoan` | PCCC (hồ sơ, thiết bị, kiểm tra) | `PcccController`, `PcccService` |
| `thongbao` | Thông báo trong app, thông báo chung, nhắc tiền định kỳ, bảng việc vận hành | `ThongBaoService`, `NhacTienScheduler`, `BangViecVanHanhService` |
| `dashboard` | Màn "Hôm nay" của Chủ/Quản lý, cảnh báo tiêu thụ, điểm đo dùng chung | `DashboardChuService`, `DashboardQuanLyService`, `CanhBaoTieuThuController` |
| `report` | Báo cáo tổng quan, công nợ, tiêu thụ, chi phí bảo trì, xuất Excel | `TongQuanBaoCaoService`, `BaoCaoExcelController`, `XlsxBaoCao` |
| `portal` | Cổng người thuê (hoá đơn, báo đã chuyển) | `CongNguoiThueController`, `CongThanhToanService` |
| `publicportal` | API công khai: tìm phòng, đặt lịch xem phòng; quản lý lịch hẹn | `PublicPortalController`, `LichHenQuanLyController` |
| `email` | Gửi mail: Resend, Brevo, hoặc ghi log | `EmailConfig`, `ResendEmail`, `BrevoEmail`, `HopThuDev`, `MauThu` |
| `config` | Guard prod, rate limit, Turnstile, nâng cấp Flyway | `ProductionConfigurationGuard`, `RateLimitFilter`, `FlywayUpgradeStrategy`, `KhoiTaoProd` |
| `health` | `GET /api/health` (kiểm DB bằng `SELECT 1`) | `HealthController` |

Từ khi gộp demo vào prod, dữ liệu mẫu là một tổ chức (`mau-lumor`) do `billing/PresentationDemoSeeder` nạp một lần bằng `ARDO_NAP_TO_CHUC_MAU=true` + `ARDO_MAU_MAT_KHAU` ([Sổ tay 5.14](05-so-tay-van-hanh.md)); `demo.lumor.id.vn` chỉ còn 301 về `lumor.id.vn`. Bản demo cũ do `billing/PresentationDemoSeeder`, `suachua/PresentationDemoRepairs`, `suachua/ThoBatchDemoSeeder`, `toanha/DemoDataSeeder` nạp khi profile `presentation-demo` bật.

## 1.5 Frontend (React + Vite + TypeScript)

Code: `frontend/src`. Build ra file tĩnh, nginx phát (`frontend/Dockerfile`, `frontend/nginx.conf`).

- **Định tuyến tự viết**, không dùng thư viện router. Hai bảng:
  - `frontend/src/congKhai/tuyen.ts`: đường dẫn công khai và tài khoản (`/`, `/tim-phong`, `/phong-trong/:id`, `/dang-nhap`, `/dang-ky`, `/xac-thuc-email`, `/quen-mat-khau`, `/dat-lai-mat-khau`, `/tham-gia`, `/bat-dau`, `/thiet-lap`).
  - `frontend/src/dinhTuyen.ts`: màn trong app theo vai trò (ví dụ `/hom-nay`, `/hoa-don`, `/toa-nha/:id`, `/nen-tang`, `/viec-cua-toi`, `/hoa-don-cua-toi`). Mỗi dòng ghi vai trò được vào; sai vai trò → màn "không có quyền". Màn đầu theo vai: `TRANG_DAU`.
  - `frontend/src/App.tsx` ghép hai bảng, đọc `window.location.pathname`, chọn màn.
- **Session/token**: token JWT lưu ở `localStorage` khoá `miniapart.auth.token` (`frontend/src/authSession.ts`). Gặp 401 từ `/api/auth/me` thì xoá token (`App.tsx`). Mã tham gia đang chờ lưu ở `sessionStorage` khoá `ardo.maThamGia` (`frontend/src/taiKhoan/phien.ts`); mã đọc từ `#ma=…` trên URL rồi xoá khỏi thanh địa chỉ ngay.
- **Gọi API**: `fetch('/api/...')` cùng origin, header `Authorization: Bearer <token>`. Hàm gọi nằm ở `frontend/src/api.ts`, `financeApi.ts`, `frontend/src/taiKhoan/apiTaiKhoan.ts`. Không cần CORS vì cùng domain.
- **Sau đăng nhập** (`diemDenSauDangNhap` trong `taiKhoan/phien.ts`): có mã chờ → `/tham-gia`; chưa chọn tổ chức → `/bat-dau`; còn lại → trang đầu theo vai.
- Test: `npx vitest run` trong `frontend/` (81 file / 756 test xanh ngày 29/11/2026).

## 1.6 Xác thực: JWT và chọn tổ chức

Một **tài khoản** (`TAI_KHOAN`, toàn cục, đăng nhập bằng email hoặc SĐT) có thể là **thành viên** (`NGUOI_DUNG`) của nhiều tổ chức. Phải chọn tổ chức đang làm việc.

1. `POST /api/auth/login` kiểm mật khẩu. Token gắn thành viên chọn gần nhất (cột `NGUOI_DUNG.chon_luc`, ghi ở `XacThucService.phanHoi`). Tài khoản chưa có thành viên hoạt động nào thì token chỉ có tài khoản (`createTokenTaiKhoan`) và chỉ gọi được nhóm API mức tài khoản; API nghiệp vụ trả 403 `CHUA_CHON_TO_CHUC`.
2. Frontend gọi `GET /api/tai-khoan/to-chuc` lấy danh sách tổ chức; người dùng chọn → `POST /api/auth/chuyen-to-chuc` → token mới có thêm `nd` (thành viên), `to_chuc_id`, `vai`.
3. Mỗi request `AuthInterceptor` đọc token, kiểm chữ ký, hạn và **phiên bản** (`tkv` của tài khoản, `ndv` của thành viên so với DB). Đổi mật khẩu/khoá làm tăng phiên bản → token cũ vô hiệu.
4. Token HS256 tự viết (`auth/JwtTokenService.java`), ký bằng `JWT_SECRET`, sống `JWT_TTL_SECONDS` giây (mặc định 1800 = 30 phút). Chưa thấy cơ chế refresh trong frontend nên hết hạn là phải đăng nhập lại *(cần xác nhận)*.
5. Tổ chức bị khoá (`TO_CHUC.trang_thai = BI_KHOA`) → frontend hiện màn `ToChucBiKhoa`.
6. `RateLimitFilter` giới hạn số lần gọi (đăng nhập, gửi mail…); `TurnstileVerifier` kiểm Cloudflare Turnstile nếu có `ARDO_TURNSTILE_SECRET`. Chi tiết quyền: [Bảo mật](06-bao-mat.md).

## 1.7 Email

- `email/EmailConfig.java` chọn nhà cung cấp theo `ARDO_EMAIL_PROVIDER`: `resend`, `brevo` hoặc `log` (ghi vào log, không gửi). Giá trị khác → backend không khởi động.
- Prod: `resend`, người gửi `Lumor <no-reply@lumor.id.vn>`, khoá `ARDO_EMAIL_API_KEY` chỉ nằm trong `.env.prod`. Đã gửi thật thành công ngày 29/11/2026.
- Guard prod (`config/ProductionConfigurationGuard.java`): thiếu khoá khi provider là resend/brevo → backend không khởi động; `log` chỉ chạy khi `ARDO_CHO_PHEP_EMAIL_LOG=true`.
- Mail gửi ngoài request, sau khi giao dịch DB commit (`ThuBatDongBo`): một luồng, **không thử lại, mất thư nếu backend tắt giữa chừng** (shortcut ghi trong code). Link trong mail dùng `ARDO_PUBLIC_URL`; hạn link xác thực 24 giờ, đặt lại mật khẩu 30 phút (`application.yml`, mục `lien-ket`).
- Mẫu thư: `email/MauThu.java`.

## 1.8 Nơi lưu ảnh

- File ảnh nằm trong volume docker gắn vào `/var/lib/miniapart/private-attachments` (biến `ANH_STORAGE_ROOT`). Mỗi project docker có volume riêng (demo: `miniapart-prj1demo_demo_attachments`).
- DB chỉ giữ metadata (bảng `ANH_DINH_KEM`: đối tượng gắn ảnh, khoá lưu trữ, thứ tự). Loại đối tượng: `NGUOI_THUE`, `CHI_SO_DICH_VU`, `YEU_CAU_SUA_CHUA`, `THONG_BAO_CHUNG`, `PHONG`.
- Ảnh **riêng tư**: không phục vụ trực tiếp. Frontend xin link ký sẵn `GET /api/anh/{id}/lien-ket`, link sống `app.anh.link-ttl-seconds` = 900 giây (15 phút), ký bằng `ANH_LINK_SECRET`. Code: `nguoithue/AnhDinhKemService.java`.
- Sao lưu ảnh nằm trong cùng bản sao lưu với DB ([Dữ liệu](03-du-lieu.md), mục 3.9).

## 1.9 Cấu hình (biến môi trường)

Nguồn: `application.yml`, `docker-compose*.yml`, `.env.server.example`. Giá trị thật chỉ nằm trên VM (`.env.prod`, `.env.server`), không commit.

| Tên | Dùng làm gì | Bắt buộc? |
|---|---|---|
| `JWT_SECRET` | Khoá ký token đăng nhập. Mỗi môi trường một khoá riêng | Có (prod/demo). Dev có mặc định yếu, tuyệt đối không dùng thật |
| `JWT_TTL_SECONDS` | Hạn token (mặc định 1800) | Không |
| `ANH_LINK_SECRET` | Khoá ký link xem ảnh | Có |
| `ANH_STORAGE_ROOT` | Thư mục lưu ảnh trong container | Không (compose đã đặt) |
| `POSTGRES_PASSWORD` | Mật khẩu user `miniapart` (chủ DB, chạy Flyway) — prod | Có (prod) |
| `APP_DB_PASSWORD` | Mật khẩu user `miniapart_app` (backend dùng) — prod | Có (prod) |
| `DB_PASSWORD` | Mật khẩu DB của demo | Có (demo) |
| `SPRING_DATASOURCE_URL/USERNAME/PASSWORD`, `SPRING_FLYWAY_*` | Kết nối DB; compose tự đặt | Không (compose đặt) |
| `SPRING_PROFILES_ACTIVE` | `production` (prod), `presentation-demo` (demo), `local` (dev) | Compose đặt |
| `ARDO_PUBLIC_URL` | Gốc URL để dựng link trong mail | Có (prod). Demo tự đặt `https://demo.<SITE_ADDRESS>` |
| `ARDO_EMAIL_PROVIDER` | `resend` / `brevo` / `log` | Có (mặc định `log`) |
| `ARDO_EMAIL_API_KEY` | Khoá API nhà gửi mail | Có khi provider là resend/brevo |
| `ARDO_EMAIL_FROM` | Tên + địa chỉ người gửi | Nên đặt; mặc định `Lumor <no-reply@localhost>` |
| `ARDO_CHO_PHEP_EMAIL_LOG` | `true` cho phép chạy prod với provider `log` (tạm, chưa có khoá) | Không (mặc định `false`) |
| `ARDO_QTHT_EMAIL` | Email QTHT đầu tiên; backend in link kích hoạt một lần vào log | Chỉ lần đầu |
| `ARDO_TURNSTILE_SECRET` | Khoá chống bot Cloudflare Turnstile | Không (trống = tắt) |
| `METER_ANOMALY_WARNING_THRESHOLD` | Ngưỡng cảnh báo tiêu thụ bất thường (mặc định 1.50) | Không |
| `SITE_ADDRESS` | Tên miền gốc cho Caddy (`lumor.id.vn`) | Có |
| `BACKUP_DIR` | Thư mục sao lưu trên VM (`/var/backups/ardo`) | Có khi dùng backup |
| `DEMO_PASSWORD` | Mật khẩu các tài khoản demo | Có (demo) |
| `DEMO_REFERENCE_DATE` | Ngày dữ liệu mẫu demo (`YYYY-MM-DD`); lệch → backend demo không lên | Có với DB demo đã có |
| `EDGE_NETWORK`, `EDGE_HTTP_PORT`, `EDGE_HTTPS_PORT` | Mạng/cổng của Caddy (mặc định `ardo_edge`, 80, 443) | Không |

## 1.10 Đọc code ở đâu

| Muốn biết | Mở |
|---|---|
| Một API làm gì | `backend/.../<module>/*Controller.java` → `*Service.java` → `*Repository.java` (SQL viết tay bằng JDBC) |
| Cách tính hoá đơn | `billing/calc/` (không đụng DB) và `billing/TinhHoaDonService.java` |
| Bảng/cột | `backend/src/main/resources/db/migration/V*.sql` ([Dữ liệu](03-du-lieu.md)) |
| Màn nào ứng với đường dẫn nào | `frontend/src/dinhTuyen.ts`, `frontend/src/congKhai/tuyen.ts` |
| Hàm gọi API | `frontend/src/api.ts`, `financeApi.ts`, `taiKhoan/apiTaiKhoan.ts` |
| Quyết định thiết kế SaaS | `docs/saas/02-spec.md`, `03-plan-thi-cong.md`, `01-ra-soat-tach-du-lieu.md` |
| Test tách tổ chức | `backend/src/test/.../TachToChucIntegrationTest.java`, `HaiToChucFixture.java`, `EndpointDanhMuc.java` |
| Cách deploy | `deploy/README-ardo.md`, `deploy/Caddyfile`, `docker-compose*.yml` |

Test backend: 839 test (7 bỏ qua) xanh; lệnh trong [Sổ tay vận hành](05-so-tay-van-hanh.md).
