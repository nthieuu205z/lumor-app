# 2. Luồng nghiệp vụ

Chương này mô tả từng việc người dùng làm, ai làm, đổi trạng thái nào, hệ thống chặn khi nào. Mọi quy tắc lấy từ code (đường dẫn ghi ở cuối mỗi luồng), không lấy từ tài liệu cũ. Vai trò là một trong năm: `QTHT` (quản trị nền tảng), `CHU` (Chủ), `QUAN_LY` (Quản lý), `THO` (Thợ), `NGUOI_THUE` (Khách thuê).

Quy ước chung:

- **Tiền** là VND, lưu `BigDecimal` hai chữ số thập phân (`MONEY_SCALE` trong `billing/ThanhToanService.java`). Không có số lẻ đồng trên giao diện.
- **Ngày giờ**: đồng hồ backend là `Asia/Ho_Chi_Minh` (`auth/AuthClockConfig.java`); các job `@Scheduled` cũng chạy theo múi giờ này. Cột thời điểm trong DB là `TIMESTAMPTZ`; ngày nghiệp vụ (ngày bắt đầu hợp đồng, hạn thanh toán) là `DATE`.
- **Mã lỗi**: chặn quyền → 403; đối tượng của tổ chức khác → 404 (không lộ là có tồn tại); sai trạng thái → 409; thân yêu cầu sai → 400; gọi quá nhanh → 429.
- **Tổ chức** (tenant) là đơn vị dữ liệu: mỗi khách hàng một tổ chức, mọi toà/phòng/hợp đồng thuộc đúng một tổ chức. Một **tài khoản** (một người, đăng nhập bằng email) có thể có nhiều **thành viên** (mỗi tổ chức một vai). Xem [Bảo mật](06-bao-mat.md) về cách tách.
- Tên kỹ thuật còn `ardo`/`ARDO_*` (biến môi trường, project docker, khoá `ardo.maThamGia`) được giữ cố ý để không phá server và không đăng xuất người dùng. Thương hiệu hiển thị là Lumor.

## 2.1 Bản đồ các luồng

| # | Luồng | Ai làm | Mục |
|---|---|---|---|
| 1 | Đăng ký, xác thực email, quên mật khẩu | Ai cũng làm được (khách vãng lai) | 2.2 |
| 2 | Tạo tổ chức + thiết lập ban đầu | Tài khoản mới → thành Chủ | 2.3 |
| 3 | Vào tổ chức: mã tham gia, mời email, duyệt, khoá, đổi toà, chuyển tổ chức | Chủ, Quản lý; người được mời | 2.4 |
| 4 | QTHT khoá tổ chức | QTHT | 2.5 |
| 5 | Đăng phòng công khai + khách đặt lịch xem | Chủ/Quản lý; khách vãng lai | 2.6 |
| 6 | Hợp đồng: tạo, cọc, ký, kích hoạt, người ở cùng | Chủ, Quản lý; Khách thuê (đề xuất người ở cùng) | 2.7 |
| 7 | Giá dịch vụ, ghi số điện nước, chốt kỳ | Chủ (giá); Chủ/Quản lý (số, kỳ) | 2.8 |
| 8 | Hoá đơn: tạo nháp, phát hành, huỷ, thay thế | Chủ, Quản lý (huỷ/thay thế đã phát hành: chỉ Chủ) | 2.9 |
| 9 | Thu tiền, đối ứng, QR chuyển khoản | Chủ, Quản lý; Khách thuê báo đã chuyển | 2.10 |
| 10 | Sửa chữa, bảo trì, thợ | Khách thuê báo; Quản lý/Chủ điều phối; Thợ làm | 2.11 |
| 11 | Trả phòng, thanh lý, quyết toán cọc | Chủ, Quản lý | 2.12 |
| 12 | Thông báo | Hệ thống tự gửi; Chủ/Quản lý gửi chung | 2.13 |

Hai sơ đồ dưới đây gom các luồng 1–4 và 6–10.

## 2.2 Đăng ký, xác thực email, quên mật khẩu

Người dùng: khách vãng lai. Màn: `/dang-ky`, `/xac-thuc-email`, `/quen-mat-khau`, `/dat-lai-mat-khau`, `/dang-nhap`.

Trạng thái tài khoản (`TAI_KHOAN.trang_thai`): `CHO_XAC_THUC` → `HOAT_DONG` ⇄ `BI_KHOA`.

Các bước đăng ký:

1. Khách nhập họ tên, email (SĐT không bắt buộc) ở `/dang-ky` → `POST /api/auth/dang-ky`. Backend **luôn trả 202** "Kiểm tra email", dù email đã có hay chưa, để không dò được ai đang dùng Lumor.
2. Email mới → tạo `TAI_KHOAN` ở `CHO_XAC_THUC` + mã một lần `XAC_THUC_EMAIL` (24 giờ) → gửi thư. Email đang chờ xác thực → gửi lại thư với mã mới. Email đã `HOAT_DONG` → thư "bạn đã có tài khoản".
3. Khách bấm link `https://lumor.id.vn/xac-thuc-email#ma=<token>`. Token nằm sau dấu `#` nên không vào log máy chủ. Trang gọi `POST /api/auth/xac-thuc-email/xem` để hiện email đã che, rồi `POST /api/auth/xac-thuc-email {ma, matKhau}`.
4. **Mật khẩu được đặt ở bước này**, không ở form đăng ký (8–128 ký tự). Kẻ đăng ký trước bằng email của người khác không có mật khẩu để dùng. Tài khoản thành `HOAT_DONG`, nhận luôn lời mời đang chờ gửi tới email này (mục 2.4), trả token.
5. Chưa thuộc tổ chức nào → màn **Bắt đầu** `/bat-dau` (mục 2.3, 2.4).

Quy tắc chặn:

| Chặn | Chi tiết | Code |
|---|---|---|
| Quá nhanh | Đăng ký 5/giờ/IP và 3/giờ/email; quên mật khẩu 5/giờ/IP, 3/giờ/email, cách nhau ≥ 60 giây; xem mã xác thực 30/phút/IP; đăng nhập 20/phút/IP → 429 + header `Retry-After` | `config/RateLimitFilter.java` |
| Captcha | Cloudflare Turnstile, chỉ bật khi có biến `ARDO_TURNSTILE_SECRET` (mặc định tắt) | `config/TurnstileVerifier.java` |
| Link hết hạn / dùng rồi | Mã sai, hết hạn, đã dùng đều trả 400 một câu chung | `auth/MaDungMotLanService.java` |
| Đăng nhập sai | Sai 5 lần trong 15 phút → khoá 15 phút, theo chuỗi định danh (`e:<email>` hoặc SĐT) | `auth/XacThucService.java` |
| Đăng ký bỏ dở | Job 03:15 hằng ngày xoá tài khoản `CHO_XAC_THUC` quá 7 ngày và chưa có thành viên | `auth/DonDepDangKyBoDo.java` |

Quên mật khẩu: `/quen-mat-khau` → `POST /api/auth/quen-mat-khau {email}` luôn 202; tài khoản `HOAT_DONG` có email đó nhận thư có link `/dat-lai-mat-khau#ma=...` (30 phút). `POST /api/auth/dat-lai-mat-khau {ma, matKhau}` đổi mật khẩu và tăng `phien_ban_token` của tài khoản → mọi phiên ở mọi tổ chức bị đăng xuất. Thời hạn đổi bằng biến `app.lien-ket.xac-thuc-gio` và `app.lien-ket.dat-lai-phut`.

Tài khoản cũ (có từ trước khi có email, chỉ còn ở demo): đăng nhập bằng SĐT; mật khẩu do Chủ cấp link (`POST /api/thanh-vien/{id}/cap-lai-mat-khau`, 72 giờ, chỉ khi tài khoản không có email và mọi thành viên của nó thuộc tổ chức người cấp).

Đăng nhập: `POST /api/auth/login {dinhDanh, matKhau}` → token JWT sống 30 phút (`app.auth.token-ttl-seconds`, mặc định 1800) + `dangChon` (thành viên/tổ chức đang chọn, hoặc `null`). Mỗi request, `AuthInterceptor` đọc lại DB so số phiên bản; khoá/đổi vai/đổi mật khẩu có hiệu lực ngay.

File code: `auth/AuthController.java`, `auth/TaiKhoanService.java`, `auth/XacThucService.java`, `auth/MaDungMotLanService.java`, `email/` (Resend), frontend `taiKhoan/` và `congKhai/tuyen.ts`.

## 2.3 Tạo tổ chức và thiết lập ban đầu

Người dùng: tài khoản vừa xác thực, chưa có tổ chức. Màn `/bat-dau` → `/thiet-lap`.

1. Ở `/bat-dau`, chọn "Tạo tổ chức của tôi", nhập tên → `POST /api/to-chuc {ten}` (tối đa 3 lần/giờ/tài khoản; tên 1–255 ký tự).
2. Backend tạo `TO_CHUC` (`HOAT_DONG`, mã `ma` = slug tên + hậu tố ngẫu nhiên) và một thành viên `CHU` `HOAT_DONG` cho tài khoản này, ghi nhật ký `TAO_TO_CHUC`, trả token đã chọn sẵn tổ chức.
3. Onboarding `/thiet-lap`: tạo **toà đầu tiên** (form toà cần tên, địa chỉ, ngày chốt số, hạn thanh toán; mã ngân hàng và số tài khoản để tạo QR thu tiền) → thêm phòng (có màn tạo hàng loạt: `POST /api/toa-nha/{id}/phong/hang-loat/xem-truoc` rồi `.../hang-loat`) → mời thành viên (sang `/thanh-vien`, bỏ qua được).
4. Chỉ Chủ tạo được toà (`toanha/DanhMucToaNhaService.java`). Khi Chủ tạo toà, backend tự thêm dòng `PHAN_QUYEN_TOA` cho Chủ đó. Chủ **chỉ thấy toà có dòng phân quyền** (xem mục rủi ro ở [Bảo mật](06-bao-mat.md)).
5. Không có gói hay giới hạn số toà/phòng ở giai đoạn này.

Trang `/thiet-lap` không tự chặn người không phải Chủ ở giao diện; backend vẫn chặn từng endpoint (báo cáo S4).

File code: `tochuc/ToChucController.java`, `tochuc/ToChucService.java`, `toanha/DanhMucToaNhaService.java`, `toanha/DanhMucPhongService.java`; frontend `taiKhoan/BatDau.tsx`, `taiKhoan/ThietLap.tsx`.

```mermaid
%% svg: nv-tai-khoan-to-chuc
flowchart LR
  A[Khách vãng lai] --> B[Đăng ký 202]
  B --> C[Thư xác thực 24h]
  C --> D[Đặt mật khẩu]
  D --> E[Tài khoản HOAT_DONG chưa có tổ chức]
  E --> F[Tạo tổ chức → CHU]
  E --> G[Nhập mã tham gia]
  E --> H[Lời mời CHO_NHAN]
  G --> I[HOAT_DONG hoặc CHO_DUYET]
  H --> J[Nhận → HOAT_DONG]
  F --> K[Vào app theo vai]
  I --> K
  J --> K
```

## 2.4 Vào tổ chức: mã tham gia, mời email, duyệt, khoá, chuyển

Người dùng: Chủ (mọi việc), Quản lý (chỉ phần Khách thuê trong toà được giao), người được mời.

Trạng thái thành viên (`NGUOI_DUNG.trang_thai`): `HOAT_DONG`, `BI_KHOA`, `CHO_NHAN` (được mời bằng email, chưa bấm Nhận), `CHO_DUYET` (vào bằng mã cần duyệt).

### Mã tham gia

| Việc | API | Quy tắc |
|---|---|---|
| Tạo mã | `POST /api/ma-tham-gia` | Chủ: vai `QUAN_LY`, `THO`, `NGUOI_THUE`. Quản lý: chỉ `NGUOI_THUE` cho hồ sơ có hợp đồng ở toà mình được giao. Mặc định 7 ngày, tối đa 30; số lần dùng 1–50. Mã `QUAN_LY` luôn cần Chủ duyệt (server ép `can_duyet = true`). Mã `NGUOI_THUE` gắn đúng một hồ sơ, dùng một lần |
| Xem danh sách | `GET /api/ma-tham-gia` | Không trả mã gốc, chỉ 4 ký tự cuối; trạng thái Còn dùng / Hết hạn / Dùng hết / Đã thu hồi |
| Thu hồi | `POST /api/ma-tham-gia/{id}/thu-hoi` | Người đã vào bằng mã đó giữ nguyên |
| Xem trước | `POST /api/tham-gia/xem` | Hiện tên tổ chức, vai, toà/phòng, tên che. Mã sai/hết hạn/thu hồi/hết lượt: 404 một câu chung |
| Nhập mã | `POST /api/tham-gia` | Một transaction khoá hàng mã (`FOR UPDATE`). Đã ở tổ chức đó → 409 "Bạn đã ở tổ chức này"; hồ sơ người thuê đã có người nhận → 409 |

Mã hiển thị `XXXXX-XXXXX` (10 ký tự, bảng chữ Crockford base32), **chỉ hiện một lần** ở hộp mã vừa tạo; DB chỉ giữ sha256. Link vào là `/tham-gia#ma=...`. Nếu khách chưa đăng nhập, `/tham-gia` cất mã (sessionStorage khoá `ardo.maThamGia`) rồi chuyển sang `/dang-nhap`, đăng nhập xong quay lại.

Hạn: `xem` và `tham-gia` dùng chung giới hạn 30 lần/giờ/IP; sai quá 10 lần/giờ/tài khoản bị chặn (`thamgia/MaThamGiaService.java`, `CUA_SO_SAI` 1 giờ).

Quản lý vào bằng mã → `CHO_DUYET`; Chủ duyệt rồi mới dùng được (nhập mã xong không có token, `KetQuaThamGia` trả `token = null`). Dòng `PHAN_QUYEN_TOA` của toà trong mã được ghi ngay lúc nhập mã (`ThanhVienService.taoThanhVien`), nên bị từ chối thì dòng đó bị xoá cùng thành viên.

### Mời trực tiếp bằng email

`POST /api/thanh-vien/moi {email, vaiTro, toaNhaId?, nguoiThueId?}` (Chủ: QL, Thợ, Khách thuê; Quản lý: chỉ Khách thuê trong toà được giao). Luôn trả 202 `{daGui:true}`, cùng thân và cùng thời gian dù email đã có tài khoản hay chưa; tối đa 30 lời mời/giờ/tổ chức.

- Email đã có tài khoản: tạo thành viên `CHO_NHAN` + thư mời. Người nhận mở app → mục "Lời mời" → `POST /api/tai-khoan/loi-moi/{id}/nhan` (→ `HOAT_DONG`, trả token đã chọn tổ chức đó) hoặc `/tu-choi` (xoá hàng).
- Email chưa có: tạo mã tham gia gắn email (`email_rang_buoc`, 1 lần, 7 ngày) + thư mời đăng ký. Khi email đó xác thực xong, mã tự đổi thành thành viên `CHO_NHAN`.
- Mời bằng SĐT: không có đường tự động. Giao diện "Mời qua Zalo" tạo mã một lần (ghi chú = SĐT) rồi mở nút gửi Zalo. SĐT không được xác thực nên hệ thống không định tuyến lời mời theo SĐT.

### Quản lý thành viên (màn `/thanh-vien`, chỉ Chủ)

| Việc | API | Hiệu lực |
|---|---|---|
| Duyệt | `POST /api/thanh-vien/{id}/duyet` | `CHO_DUYET` → `HOAT_DONG` |
| Từ chối | `POST /api/thanh-vien/{id}/tu-choi` | Xoá hàng thành viên và quyền toà |
| Khoá / mở khoá | `POST /api/thanh-vien/{id}/khoa`, `/mo-khoa` | Tăng `phien_ban_token` → phiên đang mở bị 401 ngay; không khoá được chính mình (409) |
| Đổi toà (Quản lý) | `PUT /api/thanh-vien/{id}/toa-nha` | Xoá và ghi lại `PHAN_QUYEN_TOA`, tăng `phien_ban_token` |
| Cấp link đặt lại mật khẩu | `POST /api/thanh-vien/{id}/cap-lai-mat-khau` | Chỉ tài khoản cũ không email, mọi thành viên thuộc tổ chức này |

### Chuyển tổ chức

Một tài khoản thuộc nhiều tổ chức: bộ chuyển ở thanh trên (`taiKhoan/BoChuyenToChuc.tsx`) → `POST /api/auth/chuyen-to-chuc {nguoiDungId}`. Thành viên phải thuộc tài khoản của token, `HOAT_DONG`, tổ chức `HOAT_DONG`; sai điều nào cũng 404. Trả token mới; frontend nạp lại trang để không còn dữ liệu tổ chức cũ. Tổ chức bị khoá hiện "Tạm khoá" và không chọn được. Người chỉ có một tổ chức chỉ thấy tên, không có mũi tên.

File code: `thamgia/MaThamGiaController.java`, `thamgia/MaThamGiaService.java`, `thanhvien/ThanhVienController.java`, `thanhvien/ThanhVienService.java`, `thanhvien/NhanLoiMoiSauXacThuc.java`; frontend `thanhVien/ThanhVien.tsx`, `thanhVien/HopMa.tsx`, `thanhVien/MoiVaoArdo.tsx`.

## 2.5 QTHT khoá tổ chức

Người dùng: `QTHT` (vai nền tảng, không thuộc tổ chức nào, `to_chuc_id` rỗng). Màn `/nen-tang`.

1. QTHT đầu tiên tạo bằng biến `ARDO_QTHT_EMAIL`: lần chạy đầu backend tạo tài khoản `CHO_XAC_THUC` và in một lần link kích hoạt vào log (`docker logs ardo-prod-backend-1 | grep 'Khởi tạo QTHT'`). Mở link là đặt mật khẩu.
2. `GET /api/nen-tang/to-chuc?q=&trangThai=` liệt kê tổ chức với **số đếm** (toà, phòng, thành viên theo vai, lần đăng nhập gần nhất). Không có tên toà, tên người, tiền.
3. `POST /api/nen-tang/to-chuc/{id}/khoa {lyDo}` đặt `BI_KHOA`; lý do bắt buộc. Từ request kế tiếp, mọi thành viên của tổ chức nhận 403 `TO_CHUC_BI_KHOA` (kiểm trong `AuthInterceptor`). Trang công khai của tổ chức cũng ẩn (mục 2.6). Tài khoản của họ vẫn vào được tổ chức khác.
4. `POST .../{id}/mo-khoa` trả `HOAT_DONG`.
5. `GET /api/nen-tang/so-lieu`: tổng tổ chức theo trạng thái, tài khoản/tổ chức mới 7 và 30 ngày, tổ chức có đăng nhập 7 ngày.

QTHT không đọc được dữ liệu nghiệp vụ của tổ chức nào: `PhanQuyenToaService` trả 403 cho `QTHT` ở mọi toà. Hạn chế: màn nền tảng chưa có bộ chuyển, QTHT có nhiều thành viên chưa xử lý (báo cáo S4).

File code: `nentang/NenTangController.java`, `nentang/NenTangService.java`, `nentang/KhoiTaoQtht.java`; frontend `nenTang/NenTang.tsx`.

## 2.6 Đăng phòng công khai và khách đặt lịch xem

Người dùng: Chủ/Quản lý (đăng), khách vãng lai (xem, đặt lịch). Màn công khai: `/tim-phong`, `/phong-trong/:id`; màn quản lý: công tắc ở hồ sơ toà, khối "Đăng phòng" ở hồ sơ phòng, `/lich-hen`.

Đăng phòng:

1. Chủ/Quản lý (toà được giao) bật `GET/PUT /api/toa-nha/{toaNhaId}/dang-cong-khai`. Mặc định **tắt** (`TOA_NHA.dang_cong_khai = FALSE`).
2. Ở từng phòng: mô tả (≤ 2000 ký tự), tối đa 20 tiện ích (`PUT /api/phong/{id}/thong-tin-cong-khai`), tải ảnh `POST /api/phong/{id}/anh` (tối đa 8 ảnh; ảnh thứ 9 → 409), kéo đổi thứ tự `PUT .../anh/thu-tu`. Ảnh được vẽ lại bằng `ImageIO`: bỏ toàn bộ metadata (kể cả GPS), cạnh dài ≤ 1600 px.
3. Trang công khai chỉ trả toà `dang_cong_khai` **và** tổ chức `HOAT_DONG`. Toà tắt hoặc tổ chức bị khoá → 404 ở `GET /api/public/phong/{id}` và `POST /api/public/dat-lich-hen`.
4. Trạng thái "trống" của phòng được làm mới bằng job mỗi giờ (`app.cong-khai.dong-bo-cron`, mặc định `0 0 * * * *`), nên có thể trễ tối đa 1 giờ so với hợp đồng.

Khách đặt lịch xem:

1. Khách (không cần tài khoản) mở `/phong-trong/:id`, nhập họ tên (≥ 2 ký tự), SĐT hợp lệ, thời gian hẹn (phải từ hiện tại trở đi), ghi chú → `POST /api/public/dat-lich-hen`. Giới hạn 10 lần/giờ/IP, có captcha nếu bật.
2. Lịch hẹn vào `/lich-hen` của Chủ/Quản lý (toà được giao). Trạng thái: `CHO_XAC_NHAN` → `DA_XAC_NHAN` → `DA_XEM`, hoặc `HUY`. Cập nhật bằng `PATCH /api/lich-hen/{id}/trang-thai` (bốn giá trị này được phép; code không ép thứ tự chuyển).
3. Việc liên hệ lại khách là việc ngoài hệ thống: nhân viên gọi theo SĐT khách để lại. Không có email xác nhận cho khách (cần xác nhận nếu muốn thêm).

File code: `publicportal/PublicPortalController.java`, `publicportal/PublicPortalService.java`, `publicportal/LichHenQuanLyController.java`, `toanha/DangPhongController.java`, `toanha/DangPhongService.java`; frontend `congKhai/TimPhong.tsx`, `congKhai/ChiTietPhong.tsx`, `DangPhong.tsx`, `QuanLyLichHen.tsx`.

## 2.7 Hợp đồng

Người dùng: Chủ, Quản lý (toà được giao); Khách thuê (xem hợp đồng mình, đề xuất người ở cùng). Màn: `/hop-dong`, `/hop-dong/moi`, `/hop-dong/:id` (Chủ/QL); `/hop-dong` (Khách thuê, "Phòng tôi").

Hai trạng thái chạy song song, đừng nhầm:

- **Trạng thái hợp đồng** (`HOP_DONG.trang_thai`): `CHO_KY` → `DA_COC` → `HIEU_LUC` → `DA_THANH_LY`. Sắp hết hạn không phải trạng thái lưu, chỉ là nhãn tính lúc xem.
- **Trạng thái hồ sơ hợp đồng** (`HOP_DONG_HO_SO.trang_thai_tai_lieu`): `DRAFT` → `DA_CHOT` → `DA_GHI_NHAN_KY`.

Các bước:

1. **Tạo**: `POST /api/hop-dong` với `phongId`, `nguoiThueId`, `ngayBatDau`, `ngayKetThuc`, `giaThue`, `tienCoc`, `soNgayBaoTruoc`, `dichVuApDung[{dichVuId, donGiaApDung}]`. Khoá lạ bị từ chối (400, danh sách khoá cố định trong `HopDongController`). Hợp đồng luôn bắt đầu ở `CHO_KY`; không nhận trạng thái từ client. Chặn: ngày kết thúc phải sau ngày bắt đầu; dịch vụ phải áp dụng được cho phòng; hợp đồng chồng ngày trên cùng phòng bị DB chặn bằng ràng buộc `ex_hop_dong_phong_khong_chong_ngay` → 409 "Phòng … đang có hợp đồng #… chiếm chỗ đến hết …". Người thuê và phòng phải cùng tổ chức (trigger DB).
2. **Soạn hồ sơ**: `PUT /api/hop-dong/{id}/ho-so/draft` (cần `expectedRevision`, sai → 409 "phiên bản không khớp"); chọn mẫu hợp đồng đã `PUBLISHED` của đúng toà (`/api/toa-nha/{id}/mau-hop-dong`, có mẫu chuẩn `MauHopDongChuan`). Gắn biên bản nhận phòng loại `NHAN_PHONG` nếu có. Cảnh báo (chưa chặn) khi thiếu CCCD, ngày cấp, địa chỉ của Bên B hoặc chưa gắn biên bản.
3. **Chốt hồ sơ**: `POST .../ho-so/chot`. Chặn nếu: thiếu thông tin Bên A (tên chủ thể, MST/CCCD, địa chỉ, SĐT, người ký; tư cách ký phải là `CHU_SO_HUU`, `DAI_DIEN_PHAP_LUAT` hoặc `NGUOI_DUOC_UY_QUYEN` kèm căn cứ uỷ quyền); thiếu thông tin Bên B; kỳ thanh toán ≤ 0 tháng; hạn thanh toán hàng tháng ngoài 1–28; điều khoản trống hoặc còn `[CHƯA THỎA THUẬN]`/`[CẦN BỔ SUNG]`; mẫu chưa `PUBLISHED`. Chốt xong lưu **ảnh chụp (snapshot)** điều khoản, dịch vụ, người ở cùng; hồ sơ đã chốt không sửa trực tiếp được, phải tạo phụ lục (`POST .../phu-luc`).
4. **Ghi nhận ký**: `POST .../ho-so/ghi-nhan-ky` với ngày ký thực tế (không ở tương lai, không trước ngày lập hồ sơ), tên file scan (chỉ chữ, số, `_`, `-`, `.`). Ghi rồi thì không ghi đè (409). Chưa ký có thể `mo-lai-draft` quay về `DRAFT`; đã ký thì không mở lại được.
5. **Thu cọc**: `POST /api/hop-dong/{id}/giao-dich-coc` (`THU_COC`, `HOAN_COC`, `KHAU_TRU_COC`); số tiền > 0; tổng cọc đã thu không vượt `tienCoc` của hợp đồng (400). Nút **Nhận cọc** `POST .../nhan-coc` chuyển `CHO_KY` → `DA_COC`; hai việc này tách rời trong code (ghi tiền cọc không tự đổi trạng thái).
6. **Kích hoạt**: `POST .../kich-hoat` chuyển `DA_COC` → `HIEU_LUC`, chỉ khi hôm nay ≥ ngày bắt đầu (409 "Chưa tới ngày bắt đầu…") **và hồ sơ đã được ghi nhận ký** (`ghiNhanKyBoiId` + `thoiDiemGhiNhanKy`; chưa ký → 409 "Hợp đồng chưa được ghi nhận ký, chưa thể kích hoạt."). Nút Kích hoạt ở giao diện bị khoá kèm lý do "Cần ghi nhận ký trước". Hợp đồng đã `HIEU_LUC` từ trước giữ nguyên. Sau mỗi lần đổi trạng thái, `TrangThaiPhongService` đồng bộ trạng thái phòng (`TRONG`, `DA_COC`, `DANG_THUE`, `DANG_SUA`, `NGUNG`).
7. **Gia hạn**: `POST .../gia-han {ngayKetThuc, giaThue}` tạo hợp đồng mới nối tiếp; cọc cần bù = chênh lệch giá thuê mới − cũ (chỉ khi cọc cũ đã thu).
8. **Người ở cùng**: `POST /api/hop-dong/{id}/nguoi-o-cung`. Nếu Khách thuê đề xuất → `CHO_DUYET`; nếu Chủ/Quản lý thêm → `DA_DUYET` ngay, có kiểm sức chứa phòng (khoá bi quan). Quản lý/Chủ `PUT .../{id}/duyet`, `.../tu-choi`, `.../roi-phong {ngayRoiDi, lyDo}` (→ `DA_ROI_DI`). `GET .../so-luong?ngay=` cho số người ở một ngày và cờ vượt sức chứa. Số người ở chốt theo kỳ (`NhanKhauKy`) để tính dịch vụ `THEO_NGUOI`. Có nút "Mời vào Lumor" cho người ở cùng (mục 2.4).
9. **Xuất PDF**: `GET /api/hop-dong/{id}/xuat-pdf` (Chủ/QL; Khách thuê cho hợp đồng của mình).


File code: `hopdong/HopDongController.java`, `hopdong/HopDongService.java`, `hopdong/NguoiOCungService.java`, `hopdong/HopDongPdfService.java`, `billing/GiaoDichCocService.java`, `toanha/MauHopDongController.java`; frontend `TaoHopDong.tsx`, `HoSoHopDong360.tsx`, `HopDongThaoTac.tsx`, `HopDongNguoiThue.tsx`.

## 2.8 Giá dịch vụ, ghi số điện nước, chốt kỳ

Người dùng: Chủ (khai báo dịch vụ, giá, sửa chỉ số kỳ đã chốt); Chủ và Quản lý (xem giá, ghi chỉ số, mở/chốt kỳ). Màn `/dich-vu` ("Giá dịch vụ & cài đặt"), `/chu-ky` ("Tháng N").

Dịch vụ và giá:

- Mỗi dịch vụ (`DICH_VU`) thuộc một toà và có cách tính (`CachTinh`): `THEO_CHI_SO` (điện, nước), `CO_DINH`, `THEO_NGUOI`, `THEO_SO_LUONG`. Chỉ điện/nước (`DIEN`, `NUOC`) mới có chỉ số công tơ.
- Bảng giá (`BANG_GIA`) theo toà và ngày áp dụng, chế độ `CO_DINH` hoặc `BAC_THANG` (bậc thang: `POST /api/dich-vu/{id}/bac-thang`). Truy vấn theo ngày `?ngay=` để biết giá lúc nào. Giá riêng một phòng: `POST /api/phong/{id}/dich-vu/{dichVuId}/bang-gia`.
- Mỗi hợp đồng chốt `donGiaApDung` cho từng dịch vụ lúc tạo. Quản lý chỉ xem; tạo/sửa/bật tắt dịch vụ và đặt giá là việc của Chủ (`toanha/DanhMucDichVuService.java`, `BangGiaController.java`).

Mở kỳ và ghi chỉ số:

1. Mở kỳ: `POST /api/toa-nha/{id}/ky-thanh-toan`. Chặn: tháng đó đã có kỳ (409), toà đang có kỳ mở khác (409). Trạng thái kỳ: `DANG_MO` → `DA_CHOT`.
2. Ghi chỉ số: `POST /api/toa-nha/{id}/ky-thanh-toan/{kyId}/chi-so` cho từng công tơ (điện/nước của phòng, kèm điểm đo chung). Chặn: chỉ số mới < chỉ số cũ (trừ khi chọn "Thay công tơ" và nhập chỉ số cuối công tơ cũ + chỉ số đầu công tơ mới); toà bật `batBuocAnhCongTo` thì phải kèm ảnh công tơ. Cảnh báo (không chặn) khi tiêu thụ ≥ 1,5 lần trung bình ba kỳ trước (`app.toa-nha.canh-bao-tieu-thu-nguong`, mặc định 1.50), Chủ/QL xác nhận cảnh báo.
3. Xem thiếu: `GET .../thieu-chi-so` liệt kê phòng chưa ghi.
4. **Chốt kỳ**: `POST .../chot`. Còn phòng thiếu chỉ số → **không chốt**, trả danh sách thiếu (200). Đủ → `DA_CHOT`, lưu số nhân khẩu kỳ (`NhanKhauKyRepository`). Kỳ đã chốt không ghi mới được; sửa chỉ số kỳ đã chốt chỉ **Chủ** làm được và phải nhập lý do (`capNhatChiSoDaChot`).
5. Giao diện `/chu-ky` dẫn theo bốn bước: Ghi chỉ số → Khoá chỉ số → Gửi hoá đơn → Thu tiền (`tinhBuocChuKy.ts`). Backend không ép thứ tự này khi tạo hoá đơn nháp *(cần xác nhận)*.

File code: `toanha/KyThanhToanService.java`, `toanha/ChiSoDichVuService.java`, `toanha/BangGiaDichVuService.java`, `dashboard/CanhBaoTieuThuController.java`; frontend `DichVuVaKy.tsx`, `ChuKyThang.tsx`, `GhiChiSo.tsx`.

## 2.9 Hoá đơn: tạo, phát hành, huỷ, thay thế

Người dùng: Chủ và Quản lý (toà được giao); huỷ hoặc thay thế hoá đơn **đã phát hành** chỉ Chủ. Màn `/hoa-don`, `/thu-tien`, `/chu-ky`.

Trạng thái hoá đơn (`HOA_DON.trang_thai`): `NHAP` → `DA_PHAT_HANH` → `DA_THU_MOT_PHAN` / `QUA_HAN` → `DA_THANH_TOAN`; từ `NHAP`, `DA_PHAT_HANH`, `QUA_HAN` có thể sang `DA_HUY` (từ `DA_THU_MOT_PHAN` thì không: phải đối ứng cho hết tiền đã thu trước). `DA_THANH_TOAN` và `DA_HUY` là trạng thái cuối. Bảng chuyển hợp lệ ở `billing/calc/QuyTacTrangThaiHoaDon.java`.

Các bước:

1. **Xem trước**: `GET /api/toa-nha/{id}/ky-thanh-toan/{kyId}/hoa-don/tinh-thu` tính thử, kèm lý do bỏ qua từng hợp đồng.
2. **Tạo nháp hàng loạt**: `POST .../hoa-don/tao-hang-loat` cho các hợp đồng hiệu lực của kỳ. Mã hoá đơn `maToa-soPhong-yyyymm`, duy nhất trong tổ chức. Khoản phát sinh (phí sửa chữa người thuê chịu, mục 2.11) được kéo vào nháp.
3. **Sửa nội dung nháp**: `POST .../{hoaDonId}/noi-dung`.
4. **Phát hành**: `POST .../{hoaDonId}/phat-hanh` hoặc `.../phat-hanh-hang-loat`. Chỉ phát hành hoá đơn đang `NHAP` và tổng tiền khác 0 (409 nếu tổng bằng 0 hoặc đã đổi trạng thái). Phát hành tạo thông báo cho Khách thuê (`ThongBaoService.taoKhiPhatHanhHoaDon`).
5. **Huỷ**: `POST .../{hoaDonId}/huy {lyDo}`.
   - Nháp: Chủ/QL huỷ được, trả lại khoản phát sinh và số dư khả dụng cho lần tính sau.
   - Đã phát hành: **chỉ Chủ**, lý do bắt buộc, ghi nhật ký `HUY_HOA_DON`. Nếu hoá đơn đã có tiền thu → 409 "Lập bút toán đối ứng cho các khoản đã thu trước khi huỷ" (mục 2.10).
6. **Thay thế**: `POST .../{hoaDonId}/thay-the {lyDo}` (chỉ Chủ): huỷ hoá đơn cũ và tính hoá đơn mới trong một transaction, giữ lịch sử hoá đơn gốc. Hoá đơn đã thu tiền phải đối ứng trước. Nếu thiếu dữ liệu tính, hoá đơn cũ được giữ nguyên.
7. **Xuất PDF**: `GET .../{hoaDonId}/xuat-pdf` (Chủ/QL cho toà mình; Khách thuê cho hoá đơn của mình).

File code: `billing/HoaDonController.java`, `billing/TaoHoaDonHangLoatService.java`, `billing/PhatHanhHoaDonService.java`, `billing/HuyHoaDonNhapService.java`, `billing/ThayTheHoaDonController.java`, `billing/NoiDungHoaDonService.java`, `billing/calc/MayTinhHoaDon.java`; frontend `HoaDon.tsx`, `HoaDonQuanLy.tsx`, `InvoiceActions.tsx`.

## 2.10 Thu tiền, đối ứng, QR chuyển khoản

Người dùng: Chủ, Quản lý (ghi thu, đối ứng); Khách thuê (xem QR, báo đã chuyển). Màn `/thu-tien` (Chủ/QL), `/hoa-don-cua-toi` và `/lich-su` (Khách thuê).

1. **QR chuyển khoản**: `GET .../hoa-don/{id}/ma-qr-chuyen-khoan` và `.../xem` (ảnh PNG VietQR). Tạo từ mã ngân hàng (BIN) và số tài khoản cấu hình ở toà (`TOA_NHA.ma_ngan_hang`, `tk_ngan_hang`), số tiền còn lại và mã hoá đơn (`billing/VietQrPayloadBuilder.java`). Hệ thống **không tự đối soát ngân hàng**.
2. **Khách thuê báo đã chuyển**: `POST /api/cong/hoa-don/{id}/bao-da-chuyen` → tạo thông báo cho Quản lý toà: "Phòng X báo đã chuyển khoản cho hoá đơn Y. Kiểm tra ngân hàng rồi ghi thu." Gọi lại không tạo thêm (idempotent). Hoá đơn đã thanh toán đủ → 409.
3. **Ghi thu**: `POST .../hoa-don/{id}/thanh-toan {soTien, hinhThuc, ngayThu, xacNhanThuThem?}`. `hinhThuc` là `TIEN_MAT` hoặc `CHUYEN_KHOAN`. Chặn: số tiền ≤ 0; hoá đơn chưa phát hành; hoá đơn đã huỷ. Thu vượt số còn lại: hệ thống hỏi xác nhận, đồng ý thì phần dư thành **số dư** khả dụng, tự trừ vào hoá đơn sau. Trạng thái hoá đơn tính lại từ tổng đã thu (`DA_THU_MOT_PHAN` rồi `DA_THANH_TOAN`).
4. **Bút toán đối ứng** (sửa sai): `POST /api/thanh-toan/{id}/doi-ung {soTien, lyDo}` tạo một dòng âm; **không sửa, không xoá** dòng thu cũ. Không đối ứng cho một đối ứng (409). Quản lý chỉ đối ứng trong **24 giờ** kể từ lúc ghi (sau đó 403, nhờ Chủ); Chủ không bị giới hạn giờ. Cả hai phải đúng tổ chức (lỗ H19 đã vá: Chủ tổ chức khác từng đối ứng được, nay 404).
5. **Biên lai**: `GET /api/thanh-toan/{id}/bien-lai-pdf`. Lịch sử: `GET /api/hoa-don/{id}/thanh-toan`.
6. **Khoản phát sinh** ngoài dịch vụ (`/api/hop-dong/{id}/khoan-phat-sinh`) do Chủ/QL ghi, được kéo vào hoá đơn nháp kế tiếp.

File code: `billing/ThanhToanService.java`, `billing/ThanhToanController.java`, `billing/MaQrChuyenKhoanService.java`, `billing/KhoanPhatSinhService.java`, `portal/CongThanhToanService.java`, `portal/CongNguoiThueController.java`; frontend `ThuTien.tsx`, `FinancePaymentPanel.tsx`, `CanTra.tsx`, `vietQr.ts`.

## 2.11 Sửa chữa và bảo trì (thợ)

Người dùng: Khách thuê (báo hỏng), Quản lý/Chủ (điều phối), Thợ (làm). Màn: `/bao-hong` (Khách thuê), `/su-co` (Chủ/QL), `/viec-cua-toi`, `/tho/chi-phi` (Thợ).

Trạng thái yêu cầu (`YEU_CAU_SUA_CHUA.trang_thai`): `MOI_TIEP_NHAN` → `DA_TIEP_NHAN` → `DA_PHAN_CONG` → `DANG_XU_LY` → `CHO_XAC_NHAN` → `DA_DONG`; từ bất kỳ trạng thái chưa kết thúc có thể sang `DA_HUY` (bảng chuyển ở `suachua/QuyTacTrangThaiYeuCau.java`). Mức độ: `THUONG`, `GAP`, `KHAN_CAP`.

| Bước | Ai | API | Ghi chú |
|---|---|---|---|
| Báo hỏng | Khách thuê (cũng Chủ/Quản lý tạo hộ) | `POST /api/yeu-cau-sua-chua` (kèm tối đa 5 ảnh) | Khách thuê phải có hợp đồng hiệu lực cho phòng đó, không thì 403; tạo thông báo cho quản lý toà |
| Tiếp nhận | Quản lý/Chủ | `POST .../{id}/tiep-nhan` | |
| Phân công thợ | Quản lý/Chủ | `POST .../{id}/phan-cong {thoId}` | Thợ phải `THO`, đang hoạt động, cùng tổ chức (400 nếu không) |
| Bắt đầu xử lý | Thợ được giao | `POST .../{id}/bat-dau-xu-ly` | Chỉ thợ được giao |
| Khảo sát, báo giá | Thợ | `POST /api/tho/cong-viec/{id}/khao-sat`, `.../bao-gia`, `.../bao-gia/{bgId}/gui-duyet` | Báo giá: `NHAP` → `CHO_DUYET` |
| Duyệt báo giá | Quản lý/Chủ | `POST /api/yeu-cau-sua-chua/{id}/bao-gia/{bgId}/duyet` hoặc `/tu-choi` | `DA_DUYET` / `TU_CHOI`; báo giá cũ `BI_THAY_THE` |
| Báo xong | Thợ | `POST /api/tho/cong-viec/{id}/bao-xong` | → `CHO_XAC_NHAN` |
| Xác nhận đóng | Khách thuê đã tạo yêu cầu, Quản lý hoặc Chủ của toà đó (cùng tổ chức) | `POST .../{id}/xac-nhan-dong` | Quá **72 giờ** ở `CHO_XAC_NHAN` thì tự coi như `DA_DONG` khi đọc (không có job ghi) |
| Huỷ | Quản lý/Chủ | `POST .../{id}/huy {lyDo}` | Lý do bắt buộc; vô hiệu khoản phát sinh liên quan |
| Ghi chi phí | Quản lý/Chủ | `PUT .../{id}/chi-phi` | Bên chịu `CHU_NHA` hoặc `NGUOI_THUE`; bên người thuê → thành khoản phát sinh vào hoá đơn kế (đúng một lần) |
| Trả tiền thợ | Quản lý/Chủ | `POST .../{id}/thanh-toan-tho` | Phải có báo giá đã duyệt; không trả quá số còn lại (400); có phương thức "không thu phí" |

Ở màn **Sự cố**, Chủ/Quản lý vẫn thấy tên thợ được giao sau khi đóng yêu cầu, kể cả khi tài khoản thợ đã bị khoá. Bước **Trả tiền thợ** chỉ có dấu ✓ khi sự cố đã đóng và tổng tiền đã ghi nhận trả đủ báo giá có chi phí đã duyệt; trả một phần vẫn hiện số còn lại. Ở màn **Báo hỏng**, khi yêu cầu đã đóng hoặc huỷ, thông tin phòng vẫn hiện nhưng không còn dòng điều phối thợ.

Phòng có yêu cầu đang xử lý chuyển `DANG_SUA` (đồng bộ bởi `TrangThaiPhongService`). Thợ chỉ thấy việc được giao ở tổ chức đang chọn; một thợ làm cho hai Chủ thấy hai danh sách khác nhau theo bộ chuyển tổ chức. Thợ không có quyền ngoài ba màn của mình (`dinhTuyen.ts` chuyển mọi đường dẫn lạ về `/viec-cua-toi`).

File code: `suachua/YeuCauSuaChuaService.java`, `suachua/ThoDashboardService.java`, `suachua/QuyTacTrangThaiYeuCau.java`, `billing/KhoanPhatSinhSuaChuaService.java`.; frontend `BaoHongKhach.tsx`, `TrangSuCo.tsx`, `SuCoQuanLy.tsx`, `QuanLyBaoGiaVaThanhToan.tsx`, `ThoCongViec.tsx`, `ThoChiPhi.tsx`.

## 2.12 Trả phòng, thanh lý, quyết toán

Người dùng: Chủ, Quản lý (toà được giao).

1. **Biên bản tài sản**: `POST /api/hop-dong/{id}/bien-ban-tai-san`, loại `NHAN_PHONG` (lúc nhận) hoặc `TRA_PHONG` (lúc trả), liệt kê tình trạng từng tài sản và tiền khấu trừ hư hỏng (`taisan/TaiSanController.java`).
2. **Nhập chỉ số cuối** (nếu có công tơ): gửi kèm `chiSoCuoi` trong yêu cầu thanh lý; hệ thống ghi vào kỳ đang mở.
3. **Thanh lý**: `POST /api/hop-dong/{id}/thanh-ly {bienBanId?, khauTruHuHong?, lyDo?, xacNhanChenhLech?, chiSoCuoi?}`. Chỉ được từ `CHO_KY`, `DA_COC`, `HIEU_LUC` (409 nếu đã thanh lý). Chặn:
   - Có biên bản `TRA_PHONG` thì **bắt buộc** gửi `bienBanId` đúng hợp đồng, đúng phòng, đúng loại (400).
   - Số khấu trừ khác tổng khấu trừ trên biên bản → phải có `xacNhanChenhLech` và `lyDo`.
   - Không có biên bản mà có khấu trừ > 0 → bắt buộc `lyDo`.
4. **Quyết toán** (cùng một transaction): (a) tính **hoá đơn kỳ cuối** của hợp đồng trong kỳ đang mở (phải có kỳ mở, hợp đồng thuộc kỳ, đủ dữ liệu, hoá đơn không bị huỷ); (b) `GiaoDichCocService.quyetToan` tính công nợ, khấu trừ cọc, số cọc hoàn và có thể tạo hoá đơn quyết toán; (c) đặt hợp đồng `DA_THANH_LY`; (d) đồng bộ trạng thái phòng; (e) ghi nhật ký `THANH_LY_HOP_DONG` đầy đủ số tiền (hoá đơn cuối, đã thu cọc, công nợ, khấu trừ, hoàn).
5. **Thu hoá đơn quyết toán**: nếu còn nợ sau khi trừ cọc, ghi thu bằng `POST /api/hop-dong/{id}/hoa-don-quyet-toan/{hoaDonId}/thanh-toan` (loại thanh toán `QUYET_TOAN`).
6. Trả cọc/khấu trừ ghi ở `GIAO_DICH_COC` (`HOAN_COC`, `KHAU_TRU_COC`). Khai báo cư trú/tạm trú: màn `/cu-tru` (`nguoithue/CuTruController.java`), không chặn thanh lý.

File code: `hopdong/HopDongService.java` (`thanhLy`), `billing/GiaoDichCocService.java`, `billing/TaoHoaDonHangLoatService.java` (`taoHoaDonKyCuoi`), `billing/calc/QuyTacThanhLyHopDong.java`, `taisan/TaiSanService.java`.

## 2.13 Thông báo

Hệ thống tạo thông báo (trong app, chuông ở thanh trên; không có SMS) ở các sự kiện sau:

| Sự kiện | Người nhận | Code |
|---|---|---|
| Khách thuê tạo yêu cầu sửa chữa | Quản lý toà liên quan | `ThongBaoService.taoKhiTaoYeuCau` |
| Quản lý phân công thợ | Thợ được giao | `taoKhiPhanCong` |
| Phát hành hoá đơn | Khách thuê của hợp đồng | `taoKhiPhatHanhHoaDon` |
| Khách thuê báo đã chuyển khoản | Quản lý toà | `taoKhiNguoiThueBaoDaChuyen` |
| Nhắc tiền | Khách thuê: mốc −3, +1, +5 ngày so với hạn; Quản lý: mốc +5 ngày. Job mỗi giờ (`app.nhac-tien.cron`, `Asia/Ho_Chi_Minh`) | `thongbao/NhacTienService.java` |
| Thông báo chung | Chủ/Quản lý gửi cho cư dân (xem trước `POST /api/thong-bao/chung/xem-truoc`, gửi `POST /api/thong-bao/chung`, cần header `Idempotency-Key`, đính kèm tệp) | `ThongBaoService.gui` |

Người đọc: `GET /api/thong-bao` (hộp thư), `/luu-tru` (lưu trữ), `POST .../{ref}/da-doc`. QTHT không có thông báo. Mỗi mốc nhắc tiền chỉ gửi một lần cho một người trên một hoá đơn (`ghiNhanMoc`). Email chỉ dùng cho tài khoản/mời (mục 2.2, 2.4), không dùng nhắc tiền.

Ngoài ra còn bảng việc vận hành `GET /api/toa-nha/{id}/bang-viec` cho Chủ/Quản lý (màn `/hom-nay`).

File code: `thongbao/ThongBaoService.java`, `thongbao/NhacTienService.java`, `thongbao/NhacTienScheduler.java`, `thongbao/BangViecVanHanhService.java`; frontend `ThongBao.tsx`, `ChuongThongBao.tsx`, `HomNay.tsx`.

## 2.14 Vòng đời hợp đồng → hoá đơn → thanh toán

```mermaid
%% svg: nv-hop-dong-hoa-don
flowchart LR
  subgraph HD[Hợp đồng]
    H1[CHO_KY] --> H2[DA_COC] --> H3[HIEU_LUC] --> H4[DA_THANH_LY]
  end
  subgraph KY[Kỳ]
    K1[DANG_MO] --> K2[DA_CHOT]
  end
  subgraph HDN[Hoá đơn]
    D1[NHAP] --> D2[DA_PHAT_HANH] --> D3[DA_THU_MOT_PHAN] --> D4[DA_THANH_TOAN]
    D2 --> D5[QUA_HAN]
    D1 --> D6[DA_HUY]
  end
  H3 --> K1
  K2 --> D1
  D2 --> T[Ghi thu / đối ứng]
  H3 --> H4
  H4 --> Q[Hoá đơn kỳ cuối + quyết toán cọc]
```

Đọc sơ đồ: hợp đồng `HIEU_LUC` là điều kiện để có hoá đơn trong kỳ; kỳ được mở, ghi chỉ số, chốt; hoá đơn tạo nháp từ kỳ, phát hành, thu tiền; thanh lý chốt hoá đơn kỳ cuối và quyết toán cọc.

## 2.15 Khi có sự cố nghiệp vụ

| Triệu chứng | Nguyên nhân thường gặp | Xử lý |
|---|---|---|
| Không chốt được kỳ, trả danh sách phòng | Còn phòng chưa ghi chỉ số | Ghi chỉ số còn thiếu (hoặc đánh dấu theo màn `/chu-ky`), chốt lại |
| 409 "Toà nhà đang có một kỳ thanh toán mở" | Kỳ cũ chưa chốt | Chốt hoặc hoàn tất kỳ cũ rồi mở kỳ mới |
| 409 khi huỷ/thay hoá đơn "Lập bút toán đối ứng…" | Hoá đơn đã có tiền thu | Lập đối ứng (Chủ không giới hạn giờ; Quản lý trong 24 giờ) rồi huỷ |
| Quản lý không đối ứng được (403) | Quá 24 giờ | Nhờ Chủ làm |
| Khách thuê không đăng nhập được sau khi nhập mã | Vào bằng mã cần duyệt (`CHO_DUYET`) hoặc mã đã hết lượt | Chủ duyệt ở `/thanh-vien`; tạo mã mới |
| Link xác thực/đặt lại "không hợp lệ" | Hết hạn (24 giờ / 30 phút) hoặc đã dùng; mã mới cấp thì mã cũ hết hiệu lực | Gửi lại từ `/dang-ky` hoặc `/quen-mat-khau` |
| Thư không tới | Resend lỗi hoặc vào spam | Xem log backend (không ghi link); xem [Sổ tay vận hành](05-so-tay-van-hanh.md) |
| Chủ không thấy toà | Chủ chỉ thấy toà có `PHAN_QUYEN_TOA` | Kiểm bảng `PHAN_QUYEN_TOA` (xem [Bảo mật](06-bao-mat.md)) |
| Tổ chức bị 403 `TO_CHUC_BI_KHOA` | QTHT đã khoá | QTHT mở khoá ở `/nen-tang` |


### Đơn thanh toán payOS & kết quả cho khách (V76)

- Chủ và Quản lý tra cứu yêu cầu payOS chỉ-đọc ở `/don-thanh-toan` qua `GET /api/payos/don-thanh-toan` và `GET /api/payos/don-thanh-toan/{orderCode}` (lọc theo tổ chức và `PHAN_QUYEN_TOA`).
- Đơn cọc theo hợp đồng, không có hoá đơn; màn chi tiết báo số đã ghi sổ cọc và không dựng biên lai hoá đơn. Đơn hoá đơn tách tiền ngân hàng nhận, tiền áp vào hoá đơn và phần vào số dư; tiền vào số dư vẫn có biên lai khi đã ghi sổ.
- `PayosXuLyService` ghi chi tiết phân bổ thực tế theo từng hoá đơn vào `YEU_CAU_PAYOS_CHI_TIET` trong cùng transaction với `ThanhToanService.ghiNhanTuPayos` và lưu `ly_do_can_xu_ly` khi cần xử lý tay. Đơn hoá đơn cũ trước V76 không có chi tiết phân bổ đã xác minh.
- Màn khách (`CanTra` / `QrPayos`) hiển thị kết quả ngay tại màn QR (`DA_NHAN`, `DA_NHAN_MOT_PHAN`, `CAN_XU_LY`) kèm mã đơn `#orderCode`, các hoá đơn liên quan và nút mở từng biên lai PDF hợp lệ (`/api/thanh-toan/{thanhToanId}/bien-lai-pdf`).
