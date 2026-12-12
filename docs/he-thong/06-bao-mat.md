# 6. Bảo mật

Chương này nói: cái gì cần bảo vệ, bị đe doạ thế nào, đã chặn bằng gì (kèm file code), ai làm được gì, dữ liệu giữa các tổ chức được tách ra sao và **bằng chứng**, rủi ro còn lại viết thẳng có mức độ, và làm gì khi bị xâm nhập. Mọi câu về code đã lần tới file; chỗ không kiểm được từ repo ghi **(cần xác nhận)**; lệnh chưa chạy thử ghi *(cần thử một lần)*.

## 6.1 Tài sản cần bảo vệ

| Tài sản | Ở đâu | Nếu lộ/mất thì sao |
|---|---|---|
| Dữ liệu của từng tổ chức (hợp đồng, CCCD người thuê, hoá đơn, thanh toán, ảnh giấy tờ) | Postgres container `ardo-prod-postgres-1`; ảnh ở volume attachments | Lộ thông tin cá nhân; lộ giữa khách hàng là sự cố nặng nhất của SaaS đa tổ chức |
| Tài khoản và mật khẩu | bảng `TAI_KHOAN` (băm PBKDF2-HMAC-SHA256, 150.000 vòng, muối 16 byte: `auth/PasswordHasher.java`) | Chiếm tài khoản, đặc biệt Chủ và QTHT |
| Khoá bí mật `JWT_SECRET`, `ANH_LINK_SECRET`, `ARDO_EMAIL_API_KEY`, `APP_DB_PASSWORD`, `ARDO_TURNSTILE_SECRET` | `/opt/miniapart/.env.prod` (quyền 600, không trong git) | Giả mạo token/link ảnh, gửi thư mạo danh, đọc DB |
| Số tài khoản ngân hàng nhận tiền của toà | `TOA_NHA.ma_ngan_hang`, `tk_ngan_hang` (sinh QR) | Đổi sang tài khoản kẻ gian thì tiền thuê chảy sai chỗ |
| Nhật ký thao tác | `NHAT_KY_THAO_TAC` (chỉ thêm, trigger `trg_nhat_ky_bat_bien` chặn UPDATE/DELETE, migration V53) | Mất khả năng truy vết |
| Sao lưu | `/var/backups/ardo/` (prod), `/opt/backup/` (demo) | Chứa toàn bộ dữ liệu; lộ bản sao lưu = lộ tất cả |
| Máy chủ | VM GCP `miniapart`, IP tĩnh 34.87.183.201 | Chiếm VM = chiếm mọi thứ ở trên |
| Tên miền, DNS, tài khoản Resend/GCP/GitHub | Tenten, Resend, Google Cloud, GitHub `nthieuu205z/lumor-app` (riêng tư) | Chiếm tên miền hoặc nhà gửi thư |

## 6.2 Đe doạ → biện pháp

| Đe doạ | Biện pháp đã có | Code / cấu hình |
|---|---|---|
| Đọc/ghi dữ liệu tổ chức khác (đoán id) | Ba tầng chặn (mục 6.4), 404 không lộ "có tồn tại", test tự động 2976 request | `toanha/PhanQuyenToaService.java`, `TachToChucIntegrationTest` |
| Chiếm quyền sau khi bị khoá/đổi vai | `AuthInterceptor` đọc DB mỗi request, so số phiên bản (`phien_ban_token`, `tkv`, `ndv`); khoá/đổi toà/đổi mật khẩu tăng số này nên token cũ chết ngay | `auth/AuthInterceptor.java`, `docs/adr/0001-phien-dang-nhap-va-thu-hoi-quyen.md` |
| Đoán mật khẩu | Khoá 15 phút sau 5 lần sai trong 15 phút (theo định danh); giới hạn 20 lần/phút/IP ở đăng nhập; so sánh hash giả khi không có tài khoản để thời gian như nhau | `auth/XacThucService.java`, `config/RateLimitFilter.java` |
| Dò xem email nào đã có tài khoản | Đăng ký, quên mật khẩu, mời bằng email đều **luôn trả 202** cùng thân; test đo chênh thời gian trung vị 1,21 ms (< 20 ms) | `TaiKhoanEmailIntegrationTest.quenMatKhau_coVaKhongCoEmail_chenhTrungVi_duoi20ms` |
| Chiếm tài khoản bằng cách đăng ký trước email người khác | Mật khẩu chỉ đặt **sau** khi bấm link trong thư (không ở form đăng ký) | `auth/TaiKhoanService.java` |
| Đoán link xác thực / đặt lại / mã tham gia | Token 32 byte ngẫu nhiên (link) hoặc 50 bit `SecureRandom` (mã tham gia, Crockford base32); DB chỉ giữ sha256; dùng một lần; tạo mã mới thì mã cũ hết hiệu lực; sai quá 10 lần/giờ/tài khoản hoặc 30 lần/giờ/IP → 429 | `auth/MaDungMotLanService.java`, `thamgia/MaThamGiaService.java` |
| Lộ link qua log, Referer, lịch sử | Token đặt sau dấu `#` nên không tới máy chủ; Caddy cắt `?...` khỏi log; ba trang có link trả `Referrer-Policy: no-referrer` | `deploy/Caddyfile` |
| Spam đăng ký/đặt lịch/mời | Rate limit theo IP/email/tài khoản/tổ chức (bảng bên dưới); captcha Cloudflare Turnstile khi có `ARDO_TURNSTILE_SECRET` | `config/RateLimitFilter.java`, `config/TurnstileVerifier.java` |
| Nghe lén đường truyền | HTTPS tự cấp bởi Caddy (Let's Encrypt), HSTS 1 năm; `www` chuyển 301 về tên chính | `deploy/Caddyfile` |
| Cấu hình prod yếu | Guard từ chối khởi động nếu: `JWT_SECRET`/`ANH_LINK_SECRET` ngắn hơn 32 ký tự hoặc còn giá trị dev; thiếu khoá email hoặc `provider=log` không có cờ; `ARDO_PUBLIC_URL` không phải https; còn tài khoản mẫu V2 hoạt động; DB user là superuser | `config/ProductionConfigurationGuard.java` |
| Tài khoản mẫu có mật khẩu công khai trong repo | Guard chặn prod chạy với chúng; `KhoiTaoProd` xoá dữ liệu mẫu ở DB prod trinh nguyên | `config/KhoiTaoProd.java` |
| Tải tệp độc hại / lộ vị trí qua ảnh | Ảnh phòng được vẽ lại bằng `ImageIO` (bỏ EXIF, GPS), cạnh dài ≤ 1600 px, ≤ 8 ảnh; tệp PCCC kiểm loại theo nội dung (PDF/PNG…); tên file không chứa đường dẫn; giới hạn 5 MB/tệp, 30 MB/request | `nguoithue/AnhDinhKemService.java`, `antoan/PcccService.java`, `application.yml` |
| Lộ ảnh giấy tờ người thuê | Ảnh dùng link ký có hạn (mặc định 900 giây, `app.anh.link-ttl-seconds`), ký bằng `ANH_LINK_SECRET`; ảnh người thuê không phục vụ qua `/api/public/anh` (404) | `nguoithue/AnhDinhKemService.java` |
| Sửa/xoá dấu vết | Nhật ký chỉ thêm (trigger DB). Thanh toán không sửa, chỉ có bút toán đối ứng dòng âm | V53, `billing/ThanhToanService.java` |
| Hai người cùng sửa một hồ sơ hợp đồng | Khoá lạc quan `expectedRevision`; ghi ký/chốt dùng cập nhật có điều kiện | `hopdong/HopDongService.java` |
| Gian lận tiền do vai thấp | Huỷ/thay hoá đơn đã phát hành chỉ Chủ; Quản lý đối ứng trong 24 giờ; sửa chỉ số kỳ đã chốt chỉ Chủ và bắt buộc lý do | `billing/HuyHoaDonNhapService.java`, `ThanhToanService.java`, `toanha/ChiSoDichVuService.java` |
| Lạm dụng API tổng quát (tiêm SQL) | Truy vấn dùng tham số (`JdbcTemplate`, câu lệnh có `?`); khoá JSON hợp đồng theo danh sách cố định | `grep` toàn repo (chưa chạy công cụ quét tự động) |
| Quá tải/OOM | Giới hạn RAM từng container; `restart: unless-stopped` | `docker-compose*.yml` |

Rate limit hiện có (bộ nhớ trong tiến trình, `RateLimitFilter.java`):

| Nhóm | Route | Giới hạn |
|---|---|---|
| login | `POST /api/auth/login` | 20/phút/IP |
| dang-ky | `POST /api/auth/dang-ky` | 5/giờ/IP + 3/giờ/email, có captcha |
| quen-mat-khau | `POST /api/auth/quen-mat-khau` | 5/giờ/IP + 3/giờ/email, cách nhau ≥ 60 giây |
| xac-thuc-xem | `POST /api/auth/xac-thuc-email/xem` | 30/phút/IP |
| to-chuc | `POST /api/to-chuc` | 3/giờ/tài khoản |
| dat-lich-hen | `POST /api/public/dat-lich-hen` | 10/giờ/IP, có captcha |
| tham-gia | `POST /api/tham-gia/**` | 30/giờ/IP (và 10 lần sai/giờ/tài khoản trong service) |
| thanh-vien-moi | `POST /api/thanh-vien/moi` | 30/giờ/tổ chức |

Vượt giới hạn: 429 + `Retry-After`. `X-Forwarded-For` chỉ được tin khi request đến từ proxy nội bộ.

## 6.3 Quyền theo vai

Nguồn: các hàm kiểm vai trò trong service/controller (`kiemTraVaiTro`, `kiemTraQuyen…`, `layToaNhaNeuNhanVienDuocXem`) và `dinhTuyen.ts` cho phía màn hình. Giao diện chỉ ẩn nút; **quyền thật nằm ở backend**.

Quy ước ô: **ghi** = xem và thay đổi; **xem**; **của mình** = chỉ dữ liệu liên quan tới chính người đó; **—** = 403. Chủ/Quản lý còn phải qua cổng "toà thuộc tổ chức đang chọn" và Quản lý còn phải được giao toà (`PHAN_QUYEN_TOA`).

| Nhóm chức năng | QTHT | Chủ | Quản lý | Thợ | Khách thuê |
|---|---|---|---|---|---|
| Danh sách tổ chức, khoá/mở khoá, số liệu nền tảng | ghi | — | — | — | — |
| Dữ liệu nghiệp vụ của tổ chức (toà, hợp đồng, tiền) | — (chặn mọi toà) | ghi | ghi trong toà được giao | — | của mình |
| Tạo toà | — | ghi | — | — | — |
| Sửa thông tin toà, cấu hình Bên A, mẫu hợp đồng | — | ghi | ghi (toà được giao) | — | — |
| Phòng, tài sản, biên bản bàn giao | — | ghi | ghi | — | xem (phòng mình) |
| Đăng phòng công khai (ảnh, mô tả) | — | ghi | ghi | — | — |
| Dịch vụ và bảng giá | — | ghi | xem | — | — |
| Mở/chốt kỳ, ghi chỉ số | — | ghi | ghi | — | xem tiêu thụ của mình |
| Sửa chỉ số kỳ đã chốt | — | ghi | — | — | — |
| Hồ sơ người thuê, cư trú | — | ghi | ghi | — | — |
| Hợp đồng (tạo, cọc, ký, kích hoạt, thanh lý) | — | ghi | ghi | — | xem hợp đồng của mình; đề xuất người ở cùng |
| Hoá đơn: tạo nháp, phát hành, huỷ nháp | — | ghi | ghi | — | xem hoá đơn của mình |
| Hoá đơn: huỷ/thay thế đã phát hành | — | ghi | — | — | — |
| Ghi thu, QR | — | ghi | ghi | — | xem QR, báo đã chuyển |
| Bút toán đối ứng | — | ghi (không giới hạn giờ) | ghi trong 24 giờ | — | — |
| Sự cố: tạo | — | ghi | ghi | — | ghi (có hợp đồng hiệu lực) |
| Sự cố: tiếp nhận, phân công, duyệt báo giá, chi phí, trả thợ, huỷ | — | ghi | ghi | — | — |
| Sự cố: làm việc, khảo sát, báo giá, báo xong | — | — | — | việc được giao | — |
| Sự cố: xác nhận đóng | — | ghi | ghi | — | người tạo yêu cầu |
| An toàn PCCC | — | ghi | xem | — | — |
| Thành viên, mã tham gia, mời | — | ghi | chỉ phần Khách thuê trong toà được giao | — | — |
| Báo cáo (tổng quan, công nợ, tiêu thụ, chi phí bảo trì), xuất Excel | — | xem | — (chỉ dashboard riêng) | — | — |
| Nhật ký thao tác | nhật ký nền tảng | của tổ chức | — | — | — |
| Lịch hẹn xem phòng | — | ghi | ghi | — | — |
| Thông báo chung gửi cư dân | — | ghi | ghi | — | — |
| Thông báo cá nhân | — | xem | xem | xem | xem |

(*) `YeuCauSuaChuaService.kiemTraQuyenDong` không có nhánh `CHU`. Có thể là sơ suất; xem 6.9.

Cổng phụ khác: tài khoản chưa chọn tổ chức chỉ gọi được nhóm mức tài khoản (`/api/auth/me`, `chuyen-to-chuc`, `/api/tai-khoan/**`, `POST /api/to-chuc`, `/api/tham-gia/**`); mọi endpoint nghiệp vụ trả 403 `CHUA_CHON_TO_CHUC`. Tổ chức bị khoá: 403 `TO_CHUC_BI_KHOA`.

## 6.4 Tách dữ liệu giữa các tổ chức

Nguyên tắc: mọi dữ liệu nghiệp vụ thuộc đúng một tổ chức; truy cập chéo trả **404** (không lộ "có tồn tại"); cùng tổ chức nhưng không được giao toà trả **403**.

```mermaid
%% svg: bm-tach-to-chuc
flowchart LR
  R[Request + JWT] --> A[AuthInterceptor]
  A --> S[Service: kiểm toà / tổ chức]
  S --> D[DB: FK kép, trigger]
  A -. 401/403 .-> X[Chặn]
  S -. 404/403 .-> X
  D -. 23514 .-> X
```

Cơ chế (theo `docs/saas/02-spec.md` §5 và đã đối chiếu code):

1. **Danh tính hai mức.** `TAI_KHOAN` là người; `NGUOI_DUNG` là **thành viên** (một tài khoản trong một tổ chức, mang vai). Token mang `tk`, `nd`, `to_chuc_id`, `vai`; `AuthInterceptor` đọc lại DB mỗi request và so khớp (lệch → 401). Vì mọi cột `nguoi_dung_id` trỏ thành viên, danh sách "của tôi" (việc của thợ, thông báo, hoá đơn của khách) tự giới hạn theo tổ chức đang chọn: người thuộc hai tổ chức không thấy dữ liệu tổ chức kia khi đang ở tổ chức này.
2. **Tầng 2 (service):** `PhanQuyenToaService.layToaNhaNeuNguoiDungDuocXem` gọi `kiemTraToaThuocToChuc` (khác tổ chức → 404), rồi kiểm `PHAN_QUYEN_TOA` (không có → 403). Mọi service đi qua hàm này. QTHT bị chặn ở đây (403).
3. **Tầng 3 (đối tượng gốc không có toà):** `kiemTraCungToChuc(nguoiDung, toChucIdCuaDoiTuong)` cho hồ sơ người thuê, thợ, thành viên, mã tham gia, ảnh hồ sơ, **bút toán đối ứng** (lỗ H19, xem dưới). Truy vấn gốc còn lọc theo `to_chuc_id`.
4. **Tầng 1 (DB):** cột `to_chuc_id` ở bảng gốc (TOA_NHA, NGUOI_DUNG, NGUOI_THUE, MA_THAM_GIA, PHAN_QUYEN_TOA, HOA_DON, NHAT_KY_THAO_TAC); khoá ngoại kép `(id, to_chuc_id)` khiến **DB từ chối** gán toà tổ chức này cho thành viên tổ chức khác; trigger kiểm liên kết chéo (hợp đồng, người ở cùng, yêu cầu sửa chữa) và cấm đổi `to_chuc_id`, `tai_khoan_id`. Mã hoá đơn duy nhất theo tổ chức.

**Bằng chứng.** `TachToChucIntegrationTest` (Testcontainers, `HaiToChucFixture` dựng hai tổ chức đầy đủ dữ liệu, mọi chuỗi của tổ chức A mang dấu `ORG_A_MARKER`):

- Lấy **mọi** handler từ `RequestMappingHandlerMapping` (186 handler nghiệp vụ), gọi bằng 8 danh tính × 2 chiều = **2976 request** lên id của tổ chức kia, với thân yêu cầu hợp lệ (`tach-to-chuc/bodies.txt`, kể cả multipart). Danh tính gồm Chủ/Quản lý/Thợ/Khách thuê chỉ thuộc B và bốn tài khoản **thuộc hai tổ chức** đang chọn B.
- Khẳng định: không có 2xx trên id tổ chức kia; không phản hồi nào chứa marker; **97/97 endpoint ghi bị chặn ở tầng quyền** (403/404, không dừng ở 400/409); checksum dữ liệu A không đổi sau cả lượt.
- `DanhMucEndpointTest`: thêm endpoint mà không khai báo trong `endpoints.txt` làm test **đỏ**, nên không ai thêm API quên kiểm tách tổ chức.
- Kiểm có răng: đổi cặp quét thành cùng tổ chức thì test đỏ; thêm một `@GetMapping` chưa khai báo thì test đỏ.
- Từ S2: token không có thành viên gọi mọi handler nghiệp vụ → 403 `CHUA_CHON_TO_CHUC`.

**Lỗ H19 (đã vá).** `POST /api/thanh-toan/{thanhToanId}/doi-ung` chỉ kiểm quyền toà với Quản lý; Chủ không có dòng `PHAN_QUYEN_TOA` nên Chủ tổ chức B lập được bút toán đối ứng (201) lên thanh toán của tổ chức A (quét phát hiện 3 phản hồi 2xx). Vá ở `ThanhToanService.ghiNhanDoiUng`: thêm `kiemTraCungToChuc` theo `hoa_don.to_chuc_id`. Test riêng `h19_chuToChucKhacKhongLapDuocButToanDoiUng` (404, không thêm dòng `THANH_TOAN`). Chi tiết: `docs/saas/shots/s3/BAO-CAO.md`. Các lỗ H1–H18 trước đó cũng đã vá ở lô S1 (`docs/saas/01-ra-soat-tach-du-lieu.md`).

**Giới hạn của bằng chứng (nói thẳng):** quét đo "không 2xx, không lộ marker" trên endpoint **đọc**; không đo được mọi cách lộ gián tiếp (ví dụ phân biệt 404/403 theo thời gian). Số tổ chức thử là hai; hành vi với 3+ tổ chức chưa có test riêng (cùng cơ chế). Nhật ký có dòng `to_chuc_id` rỗng chỉ cho thao tác nền tảng.

## 6.5 Mật khẩu, token, link dùng một lần

| Thứ | Cách xử lý |
|---|---|
| Mật khẩu | 8–128 ký tự; lưu `TAI_KHOAN.mat_khau_hash`, PBKDF2WithHmacSHA256, 150.000 vòng, muối ngẫu nhiên 16 byte, khoá 256 bit. Tài khoản `CHO_XAC_THUC` chưa có mật khẩu |
| Khoá đăng nhập | 5 lần sai/15 phút → khoá 15 phút, theo định danh. Cột `so_lan_sai`, `khoa_den` ở `TAI_KHOAN` |
| Access token (JWT HS256) | Ký bằng `JWT_SECRET` (≥ 32 ký tự ở prod), sống 30 phút (`app.auth.token-ttl-seconds`), **không có refresh token**. Mang `tk`, `tkv`, `nd`, `ndv`, `to_chuc_id`, `vai`. Lưu ở `localStorage` khoá `miniapart.auth.token` (tên kỹ thuật cũ, giữ cố ý) |
| Thu hồi | Tăng `phien_ban_token` (tài khoản: đặt lại mật khẩu; thành viên: khoá, đổi vai, đổi toà) → token cũ 401 ngay ở request kế tiếp |
| Link xác thực email | 24 giờ; link đặt lại mật khẩu 30 phút; cấp lại cho tài khoản cũ 72 giờ; mời email 7 ngày; mã tham gia mặc định 7 ngày, tối đa 30. Đều cấu hình được (`app.lien-ket.*`) |
| Lưu link/mã | Chỉ lưu sha256 của token (`MA_DUNG_MOT_LAN.ma_hash`, `MA_THAM_GIA.ma_hash`); dùng một lần; mã mới thay mã cũ cùng mục đích |
| Mã tham gia | Hiển thị đúng một lần lúc tạo; sau đó chỉ thấy 4 ký tự cuối. Mã quản lý luôn cần Chủ duyệt; mã khách thuê gắn đúng một hồ sơ, dùng một lần; thu hồi được |
| Link ảnh | Ký bằng `ANH_LINK_SECRET`, hết hạn sau 900 giây (`app.anh.link-ttl-seconds`) |

## 6.6 Giao thức web: HTTPS, HSTS, Referrer-Policy, log

Cấu hình thật ở `deploy/Caddyfile` (một Caddy duy nhất, container `ardo-edge-caddy-1`, cổng 80/443) và `frontend/nginx.conf`:

| Mục | Giá trị | Nơi đặt |
|---|---|---|
| HTTPS | Tự cấp và gia hạn Let's Encrypt cho `lumor.id.vn`, `demo.lumor.id.vn`, `www.lumor.id.vn` | Caddy |
| HSTS | `Strict-Transport-Security: max-age=31536000` (1 năm), không `includeSubDomains`, không preload | Caddy, mọi trang |
| Referrer-Policy | `no-referrer` cho `/xac-thuc-email`, `/dat-lai-mat-khau`, `/tham-gia` (ghi đè nginx); các trang khác `same-origin` | Caddy `header_down`; nginx `add_header` |
| `X-Content-Type-Options` | `nosniff` | nginx (frontend) và Caddy |
| `X-Frame-Options` | `DENY` (cùng `frame-ancestors 'none'`) | Caddy `(chung)` |
| `Permissions-Policy` | `camera=(self), microphone=(), geolocation=()` (camera giữ cho ô chọn ảnh `capture`) | Caddy |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`. Mọi tài nguyên cùng gốc (font tự host, QR là `data:` SVG, ảnh chụp là `blob:`); `'unsafe-inline'` chỉ cho style vì app dùng thuộc tính `style`. Đã chạy thử bản build qua Caddy: `/`, `/tim-phong`, `/dang-nhap` 0 vi phạm. Chưa thử trang sau đăng nhập; nếu bật Turnstile cần thêm `https://challenges.cloudflare.com` vào `script-src`/`frame-src` | Caddy |
| Log truy cập | `request>uri regexp \?.* ""` cắt query string khỏi log Caddy; link nằm sau `#` nên không tới máy chủ | Caddy |
| Log lỗi gửi thư | Ghi lỗi, **không** ghi link/token | `email/` |
| Postgres | Không mở cổng ra ngoài (`ports: !reset []` ở compose prod); chỉ nối trong mạng docker | `docker-compose.production.yml` |
| Quyền DB | Prod bị guard chặn nếu user là superuser | `ProductionConfigurationGuard.java` |

CSP vẫn cho phép style nội tuyến nên chưa chặn được chèn CSS; chặn script chèn thì có (rủi ro R7).

## 6.7 Quản lý bí mật

- Mọi bí mật prod nằm ở `/opt/miniapart/.env.prod`, quyền **600**, và `.env.prod` có trong `.gitignore` (cùng `.env`, `.env.local`, `.env.server`). Mẫu tên biến: `.env.server.example` (không có giá trị thật). Demo: `/opt/miniapart/.env.server`.
- Biến bí mật: `JWT_SECRET`, `ANH_LINK_SECRET`, `ARDO_EMAIL_API_KEY`, `APP_DB_PASSWORD`, `ARDO_TURNSTILE_SECRET` (tuỳ chọn), `ARDO_QTHT_EMAIL` (không bí mật nhưng định danh QTHT đầu tiên), `DEMO_PASSWORD` (demo).
- Quy tắc: không dán khoá vào chat/commit/ảnh chụp; nhập khoá trên server bằng `read -rs` (không hiện ký tự, không vào lịch sử shell); chỉ xem tên biến khi gỡ lỗi.
- Link kích hoạt QTHT đầu tiên chỉ in **một lần** vào log backend; sau khi dùng, nên xoay vòng log hoặc coi link đã đốt (dùng lại → 400).
- Kênh vào máy chủ: OpenSSH bằng khoá qua mạng Tailscale `ssh root@miniapart` (Tailscale SSH đã tắt 11/12/2026) hoặc nút SSH trên Google Cloud Console. Đã kiểm 08/12/2026: `sshd` nghe ở cổng 22 trên mọi địa chỉ, **chỉ nhận khoá** (`passwordauthentication no`, `permitrootlogin without-password`). Từ Internet nối thẳng `34.87.183.201:22` **được** (đã thử 08/12/2026), tức Firewall GCP đang mở cổng 22.

## 6.8 Sao lưu

Nguồn: `deploy/backup.sh`, `deploy/restore-check.sh`, và sự thật vận hành đã kiểm ngày 29/11/2026.

| | Prod | Demo |
|---|---|---|
| Lịch | `/etc/cron.d/ardo-backup`, 02:00 hằng ngày | `/etc/cron.d/miniapart-backup`, 03:15 |
| Nơi lưu | `/var/backups/ardo/miniapart-<thời điểm UTC>` (DB `database.dump` + `attachments.tar.gz` + `SHA256SUMS`) | `/opt/backup/db-YYYY-MM-DD.sql.gz` |
| Giữ | 14 bản mới nhất | 7 ngày |
| Log | `/var/log/ardo-backup.log` | prod có log; demo không ghi log (đã kiểm 08/12/2026) |

`backup.sh` đặt `umask 077` (chỉ chủ sở hữu đọc), tạo bản ở thư mục tạm `.pending-…` rồi đổi tên, nên không bao giờ có bản dở dang mang tên đầy đủ. `restore-check.sh` kiểm `sha256sum`, khôi phục vào **DB mới** `miniapart_restore_<thời điểm>` (không đụng DB đang chạy) và từ chối tệp nén có đường dẫn tuyệt đối hoặc `..`. Quy trình khôi phục đầy đủ: [Sổ tay vận hành](05-so-tay-van-hanh.md).

Điểm yếu thẳng thắn: **sao lưu nằm cùng ổ đĩa với VM** (xem R2). Mã hoá sao lưu: **chưa có** (chỉ quyền thư mục).

## 6.9 Rủi ro còn lại

Mức: **Cao** = có thể mất dữ liệu/lộ lớn, nên làm sớm; **Trung bình** = cần theo dõi, làm khi có dịp; **Thấp** = chấp nhận được giai đoạn dự án đại học.

| # | Rủi ro | Mức | Việc cần làm |
|---|---|---|---|
| R1 | Cổng SSH 22 đang mở ra Internet (đã thử 08/12/2026); sshd chỉ nhận khoá nên không dò mật khẩu được, nhưng vẫn lộ dịch vụ cho máy quét | Thấp | Kiểm Firewall GCP; nếu mở `0.0.0.0/0`, thu hẹp về IAP (dải `35.235.240.0/20`) hoặc đóng hẳn và chỉ dùng Tailscale. Tắt đăng nhập bằng mật khẩu SSH, chỉ dùng khoá |
| R2 | Sao lưu cùng ổ đĩa với VM (`/var/backups/ardo`); mất VM hoặc đĩa là mất cả dữ liệu lẫn bản sao | **Cao** | Chép bản sao ra ngoài (Cloud Storage khác vùng hoặc máy khác) và/hoặc bật snapshot đĩa GCP; thử khôi phục một lần *(cần thử một lần)* |
| R3 | Một VM duy nhất (e2-medium, 4 GB RAM, swap 2 GB), không dự phòng; hỏng là dừng dịch vụ | Trung bình | Chấp nhận ở giai đoạn này; có sao lưu ngoài (R2) và tài liệu dựng lại ở sổ tay. Theo dõi ngưỡng nâng e2-medium |
| R4 | Chủ chỉ thấy toà có dòng `PHAN_QUYEN_TOA` (`ToaNhaRepository.findAllVisibleByNguoiDung`). Toà do Chủ tạo tự được gán, nhưng dòng bị mất thì Chủ mất quyền thấy toà đó và không có màn tự gán lại | Trung bình | Báo cáo S8 gặp trường hợp demo; thêm công cụ/ lệnh gán lại, hoặc cho CHU thấy mọi toà trong tổ chức (đổi thiết kế) |
| R5 | Hợp đồng đã chốt trước đổi tên thương hiệu còn chữ Ardo/MiniApart (hồ sơ chốt giữ ảnh chụp điều khoản). Mẫu mới đã dùng Lumor | Thấp | Chấp nhận (không sửa văn bản đã chốt); phụ lục nếu cần đổi tên bên cho thuê |
| R6 | Chủ và Quản lý vẫn sửa được thông tin toà gồm mã ngân hàng/số tài khoản nhận tiền và cấu hình Bên A (đổi tài khoản nhận QR); **mỗi lần sửa đã ghi `NHAT_KY_THAO_TAC`** (`CAP_NHAT_TOA_NHA`, `CAP_NHAT_CAU_HINH_BEN_A`) kèm giá trị trước/sau. Còn lại: Quản lý vẫn có quyền đổi, chỉ có dấu vết, không có chặn | Thấp | Nếu muốn chặn hẳn, giới hạn trường ngân hàng cho Chủ |
| R7 | Token ở `localStorage`; một lỗ XSS (chèn mã) sẽ đánh cắp được token 30 phút | Trung bình | CSP chặn script ngoài/nội tuyến đã bật ở Caddy; React escape mặc định; cân nhắc cookie `HttpOnly` |
| R9 | Rate limit nằm trong bộ nhớ một tiến trình (`shortcut:` ghi trong code): mất khi khởi động lại, không đúng nếu chạy ≥ 2 backend; IP lấy từ chuỗi `X-Forwarded-For` qua Caddy và nginx | Thấp | Đủ cho 1 instance; chuyển Redis/bảng DB khi mở rộng |
| R10 | Captcha Turnstile mặc định **tắt**; prod chỉ bật khi `.env.prod` có `ARDO_TURNSTILE_SECRET` — đã kiểm 08/12/2026: **chưa đặt**, captcha đang tắt. Khi tắt, đăng ký và đặt lịch chỉ có rate limit | Thấp | Bật khi thấy spam |
| R11 | Không có xác thực hai bước (2FA), kể cả với QTHT và Chủ; mật khẩu là hàng rào duy nhất ngoài khoá 5 lần | Trung bình | Ưu tiên cho QTHT; hoặc đặt mật khẩu dài và dùng trình quản lý mật khẩu |
| R12 | Sao lưu và ảnh tải lên chưa mã hoá lúc nghỉ; ảnh nằm trong volume Docker trên cùng VM | Thấp | Mã hoá tệp sao lưu trước khi chép ra ngoài |
| R15 | Tài khoản tổ chức mẫu (SĐT `099900…`/`09991…`) dùng chung một mật khẩu `ARDO_MAU_MAT_KHAU` trên trang thật; tài khoản chỉ là thành viên tổ chức mẫu (không QTHT) nên không với tới tổ chức khác, nhưng ai biết mật khẩu có thể sửa/xoá dữ liệu mẫu và gửi thông báo trong tổ chức đó. Với bản demo cũ: tài khoản demo dùng chung một mật khẩu `DEMO_PASSWORD` cho 5 vai; demo công khai trên Internet. Dữ liệu chỉ là dữ liệu mẫu, nhưng thư đăng ký ở demo gửi thật qua Resend | Thấp | Đổi mật khẩu demo định kỳ; không dùng dữ liệu thật ở demo |
| R16 | Quét tách tổ chức chưa phủ: mọi cách lộ gián tiếp ở endpoint đọc, và nhiều hơn hai tổ chức (S3 "Chưa làm") | Thấp | Mở rộng `HaiToChucFixture` khi thêm tính năng đọc nhạy cảm |
| R17 | Cảnh báo "Chưa làm" khác trong báo cáo lô (`docs/saas/shots/*/BAO-CAO.md`): QTHT nhiều thành viên chưa xử lý (S4); `/thiet-lap` không tự chặn người không phải Chủ ở giao diện (backend vẫn chặn) (S4); "Cấp link đặt lại mật khẩu" hiện cho mọi thành viên, API không báo trước (S8); khoá tổ chức bỏ trống lý do thì nút không báo lỗi (S8); chưa thử 429 thật trên stack (S4); chưa kiểm trên VM: Let's Encrypt/DNS, `!reset`/`mem_limit` của `docker compose` bản trên VM (S7, đã lên chạy thực tế ngày 29/11 nên phần lớn đã được xác nhận bởi lần chạy thật) | Thấp | Đọc lại từng báo cáo khi rà soát quý |
| R18 | Một nhà gửi thư (Resend) và tên miền ở Tenten: mất quyền một trong hai là mất đăng ký/quên mật khẩu hoặc mất trang | Trung bình | Bật 2FA ở Tenten, Resend, GCP, GitHub; lưu mã khôi phục ngoài máy |

## 6.10 Khi bị xâm nhập

Các bước dưới đây là kế hoạch, **chưa chạy thử**. Lệnh Docker lấy từ sổ tay; lệnh SQL và đổi khoá *(cần thử một lần)* trên bản demo trước.

Triệu chứng nghi ngờ: đăng nhập từ IP lạ trong nhật ký, tổ chức báo "tiền nhận vào tài khoản lạ" (xem R6), thư đặt lại mật khẩu không do người dùng yêu cầu, bản ghi lạ ở `NHAT_KY_THAO_TAC`, tải CPU bất thường, tệp lạ trên VM.

1. **Giữ bình tĩnh, giữ bằng chứng.** Chưa xoá gì. Sao chép log: `docker logs ardo-prod-backend-1 > /root/su-co-backend.log`, log Caddy, `/var/log/ardo-backup.log`. Tạo thêm một bản sao lưu ngay (`backup.sh once`) để có ảnh chụp trạng thái *(cần thử một lần)*.
2. **Cô lập tổ chức/tài khoản bị ảnh hưởng.** QTHT khoá tổ chức ở `/nen-tang` (có hiệu lực ngay request kế tiếp); Chủ khoá thành viên ở `/thanh-vien` (tăng số phiên bản, đăng xuất ngay).
3. **Nếu nghi lộ khoá hoặc chiếm VM:** xoay toàn bộ bí mật, trong `/opt/miniapart/.env.prod` (giữ quyền 600): `JWT_SECRET` mới (≥ 32 ký tự; đổi là **mọi token hết hiệu lực**, mọi người phải đăng nhập lại), `ANH_LINK_SECRET`, `APP_DB_PASSWORD` (đổi cả trong Postgres bằng `ALTER ROLE`), `ARDO_EMAIL_API_KEY` (tạo khoá mới trên Resend, thu hồi khoá cũ), `ARDO_TURNSTILE_SECRET`. Khởi động lại: `docker compose --env-file .env.prod -f docker-compose.yml -f docker-compose.production.yml up -d` *(cần thử một lần)*.
4. **Chiếm VM:** coi toàn bộ VM là không tin cậy; dựng VM mới từ sổ tay, khôi phục từ bản sao lưu **sạch** (tốt nhất bản ngoài VM, R2), đổi mọi khoá như bước 3, đổi khoá SSH/Tailscale, rà tài khoản GCP/GitHub/Resend/Tenten (xoá khoá và phiên lạ, bật 2FA).
5. **Điều tra phạm vi.** Truy vấn `NHAT_KY_THAO_TAC` (chỉ thêm, không sửa được) theo thời gian nghi ngờ; kiểm `THANH_TOAN` loại `DOI_UNG`, thay đổi `TOA_NHA.tk_ngan_hang`, thành viên/mã tham gia mới, tổ chức tạo bất thường (`/nen-tang`). Kiểm `docker ps`, crontab, `authorized_keys`.
6. **Khôi phục dữ liệu hỏng** nếu cần: `restore-check.sh` vào DB mới, đối chiếu rồi mới chuyển (sổ tay chương 5).
7. **Báo người dùng bị ảnh hưởng** (đổi mật khẩu; kiểm hoá đơn/tài khoản nhận tiền). Nếu lộ dữ liệu cá nhân (CCCD…), cân nhắc nghĩa vụ thông báo theo luật bảo vệ dữ liệu cá nhân hiện hành **(cần xác nhận với người am hiểu pháp lý)**.
8. **Ghi lại** thời gian, nguyên nhân, việc đã làm, và vá nguyên nhân gốc (thêm mục vào 6.9).

## 6.11 Checklist định kỳ

Hằng tuần (5 phút):

- [ ] `docker ps` thấy đủ 7 container (3 prod/demo mỗi bên + Caddy), không restart liên tục.
- [ ] `/var/log/ardo-backup.log` có dòng `Backup complete` của đêm qua; thư mục `/var/backups/ardo/` có bản mới.
- [ ] Log backend không có chuỗi lỗi lặp lại về đăng nhập hoặc 5xx.

Hằng tháng (30 phút):

- [ ] Chạy `restore-check.sh` trên bản mới nhất (vào DB tạm, đối chiếu số hoá đơn/người thuê/nhật ký) *(cần thử một lần)*.
- [ ] Chép một bản sao lưu ra ngoài VM (R2) nếu chưa tự động.
- [ ] Kiểm firewall GCP: chỉ mở 80/443 (và SSH đúng nguồn). Cập nhật gói hệ điều hành và image Docker.
- [ ] Xem `/nen-tang`: tổ chức/tài khoản mới bất thường.
- [ ] Đo RAM (`docker stats --no-stream`); tổng > ~1740 MiB, OOM hoặc swap dùng liên tục thì nâng e2-medium.
- [ ] Hạn chứng chỉ HTTPS (Caddy tự gia hạn; kiểm `https://lumor.id.vn` mở được).

Hằng quý:

- [ ] Xoay `DEMO_PASSWORD`; rà tài khoản QTHT/Chủ còn dùng.
- [ ] Rà lại bảng 6.9 (đóng mục đã xong, thêm mục mới); đọc `BAO-CAO.md` các lô mới.
- [ ] Rà phụ thuộc có lỗ hổng đã biết (`gradle`, `npm audit`) *(cần thử một lần)*.
- [ ] Kiểm 2FA bật ở GCP, GitHub, Resend, Tenten; còn mã khôi phục.
- [ ] Chạy lại `TachToChucIntegrationTest` sau mỗi đợt thêm endpoint (lệnh test ở [README](README.md)).

Khi thêm tính năng: endpoint mới phải khai báo trong `src/test/resources/tach-to-chuc/endpoints.txt` (nếu không `DanhMucEndpointTest` đỏ) và có kiểm quyền toà/tổ chức ở service.
