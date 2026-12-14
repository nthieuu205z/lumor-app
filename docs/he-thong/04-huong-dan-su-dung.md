# 4. Hướng dẫn sử dụng

Hướng dẫn theo từng vai: màn nào, việc hằng ngày làm thế nào, câu hỏi hay gặp. Tên màn và đường dẫn lấy từ `frontend/src/dinhTuyen.ts` (ai vào được màn nào), `roleNavigation.ts` (mục menu), `congKhai/tuyen.ts` (trang công khai) và `App.tsx` (màn nào ứng với đường dẫn nào). Quy tắc nghiệp vụ chi tiết nằm ở [Luồng nghiệp vụ](02-luong-nghiep-vu.md).

Lumor là SaaS (phần mềm dùng chung, trả theo tổ chức) quản lý nhà cho thuê. Mỗi khách hàng là một **tổ chức**; trong tổ chức có bốn vai: Chủ, Quản lý, Thợ, Khách thuê. Ngoài ra có **QTHT** (quản trị nền tảng, người vận hành Lumor) và **khách vãng lai** (chưa đăng nhập, xem trang công khai).

## 4.1 Chung cho mọi vai

| Việc | Cách làm |
|---|---|
| Đăng ký | `/dang-ky`: họ tên + email → mở thư → bấm link → đặt mật khẩu (8–128 ký tự). Link dùng một lần, sống 24 giờ |
| Đăng nhập | `/dang-nhap`: email + mật khẩu. Tài khoản cũ ở demo đăng nhập bằng SĐT. Sai 5 lần trong 15 phút bị khoá 15 phút |
| Quên mật khẩu | `/quen-mat-khau`: nhập email. Hệ thống luôn báo "kiểm tra email"; nếu có tài khoản, thư có link đặt lại sống 30 phút. Đặt lại xong, mọi nơi đang đăng nhập bị đăng xuất |
| Vào một tổ chức | Nhập **mã tham gia** hoặc bấm **Nhận** lời mời, ở màn `/bat-dau` hoặc bộ chuyển tổ chức |
| Chuyển tổ chức | Bộ chuyển ở thanh trên (hiện tên tổ chức + vai). Chuyển xong trang nạp lại. Mục mờ ghi "Chờ chủ duyệt" hoặc "Tạm khoá" là chưa chọn được |
| Phiên | Token đăng nhập sống 30 phút; hết thì đăng nhập lại. Bị Chủ khoá hoặc đổi vai thì bị đăng xuất ngay |
| Thông báo | Biểu tượng chuông và `/thong-bao` (mọi vai trừ QTHT) |
| Điện thoại | Có thanh điều hướng dưới đáy cho Chủ, Thợ, Khách thuê; mục còn lại nằm trong "Thêm" |

Đường dẫn lạ hoặc không đủ quyền: hệ thống đưa về trang đầu của vai (`TRANG_DAU` trong `dinhTuyen.ts`) hoặc hiện "Không có quyền" kèm vai nào mở được. Thợ gõ đường dẫn bất kỳ đều bị đưa về `/viec-cua-toi`.

### Nhập số tiền bằng đồng

Gõ `300000`, ô tiền hiện `300.000` kèm `đ`. Có thể dán `300.000 đ` hoặc `300.000 ₫`. Với ô cho phép phần lẻ (ví dụ đơn giá dịch vụ), dùng dấu phẩy: `3.250,50 đ`. Dấu chấm chỉ dùng để tách nhóm ba chữ số. QR payOS chỉ nhận số đồng nguyên dương, không vượt số còn nợ. Nếu ô báo lỗi, sửa số tiền trước khi lưu.

Ô trống khác `0`: ví dụ bỏ trống giá thuê khi gia hạn để giữ giá cũ, hoặc bỏ trống giá riêng để dùng bảng giá tòa. Cách nhập số lượng và chỉ số công tơ không đổi.

## 4.2 Khách vãng lai (trang công khai)

| Màn | Đường dẫn | Việc |
|---|---|---|
| Trang chủ | `/` | Giới thiệu, nút "Dùng thử miễn phí" → `/dang-ky`, tính thử hoá đơn bậc thang. Người đã đăng nhập vào `/` sẽ bị đưa về trang đầu |
| Tìm phòng | `/tim-phong` (cũ `/kham-pha`) | Xem phòng trống của các toà **đang bật đăng phòng** |
| Chi tiết phòng | `/phong-trong/:id` | Ảnh, mô tả, tiện ích, giá; form đặt lịch xem |

Đặt lịch xem phòng, từng bước:

1. Mở `/tim-phong`, chọn phòng.
2. Ở chi tiết phòng điền **họ tên** (≥ 2 ký tự), **số điện thoại**, **thời gian hẹn** (từ hiện tại trở đi), ghi chú → gửi.
3. Chủ hoặc Quản lý toà đó thấy lịch ở `/lich-hen` và gọi lại theo số bạn để lại. Hệ thống không gửi email xác nhận cho khách.
4. Giới hạn 10 lần đặt/giờ/IP. Toà đã tắt đăng phòng hoặc tổ chức bị khoá thì phòng biến mất (404).

FAQ khách vãng lai:

- **Không thấy phòng nào?** Chưa có toà nào bật đăng phòng, hoặc phòng đang có người thuê. Trạng thái "trống" làm mới mỗi giờ nên có thể trễ tối đa 1 giờ.
- **Đặt lịch rồi không ai gọi?** Lịch chỉ đến tay Chủ/Quản lý; liên hệ trực tiếp toà qua thông tin trên trang phòng.

## 4.3 QTHT (quản trị nền tảng)

Người vận hành Lumor. Không thuộc tổ chức nào, **không đọc được dữ liệu nghiệp vụ** (toà, hợp đồng, tiền) của bất kỳ tổ chức nào. Trang đầu `/nen-tang`; menu chỉ có một mục "Nền tảng".

Màn hình: `/nen-tang` (danh sách tổ chức + số liệu), `/nhat-ky-thao-tac` (nhật ký nền tảng) và `/toa-nha`, `/hoa-don` còn trong bảng định tuyến cho QTHT nhưng dữ liệu nghiệp vụ trả 403/rỗng.

Việc hằng ngày:

1. **Xem số liệu**: đầu trang `/nen-tang` (tổng tổ chức theo trạng thái, tài khoản/tổ chức mới 7 và 30 ngày, tổ chức có đăng nhập 7 ngày).
2. **Tìm tổ chức**: tìm theo tên (tham số `q` của `GET /api/nen-tang/to-chuc`); mỗi dòng có số toà, số phòng, số thành viên theo vai, lần đăng nhập gần nhất.
3. **Khoá tổ chức** (vi phạm, yêu cầu pháp lý, nghi bị chiếm): bấm Khoá → **bắt buộc nhập lý do** → xác nhận. Từ request kế tiếp mọi thành viên của tổ chức đó nhận 403 và thấy màn "Tổ chức bị khoá". Trang tìm phòng công khai của tổ chức cũng ẩn.
4. **Mở khoá**: bấm Mở khoá ở cùng dòng.
5. Tài khoản QTHT đầu tiên: xem [Sổ tay vận hành](05-so-tay-van-hanh.md) (biến `ARDO_QTHT_EMAIL`, link kích hoạt in một lần vào log).

FAQ: *QTHT quên mật khẩu?* Dùng `/quen-mat-khau` như mọi tài khoản. *QTHT muốn xem dữ liệu một khách để hỗ trợ?* Không có đường này; nhờ Chủ của tổ chức đó chia sẻ màn hình.

## 4.4 Chủ

Chủ sở hữu tổ chức; vai duy nhất tạo toà, đặt giá dịch vụ, mời Quản lý/Thợ, xem báo cáo, huỷ hoá đơn đã phát hành. Trang đầu `/hom-nay`. Chủ **chỉ thấy toà có phân quyền toà cho mình**; toà do chính Chủ tạo tự được gán.

Menu (`roleNavigation.ts`): Hôm nay · Tiền · Toà & phòng · Người thuê · Hợp đồng · Sự cố · Báo cáo; phần chân: Giá dịch vụ & cài đặt · Thành viên · Lịch xem phòng · An toàn PCCC · Nhật ký. Thanh dưới trên điện thoại: Hôm nay, Tiền, Toà, Sự cố.

| Màn | Đường dẫn | Dùng để |
|---|---|---|
| Hôm nay | `/hom-nay` | Việc cần làm trong ngày (nhắc việc, số đếm) |
| Tháng N | `/chu-ky` | Kỳ thanh toán: ghi chỉ số → khoá → gửi hoá đơn → thu tiền |
| Tiền / Thu tiền | `/thu-tien`, `/hoa-don` | Công nợ, ghi thu, QR, đối ứng, hoá đơn |
| Toà & phòng | `/toa-nha`, `/toa-nha/:id`, `/phong/:id` | Hồ sơ toà/phòng, tạo phòng, đăng phòng công khai, tài sản |
| Người thuê | `/nguoi-thue`, `/nguoi-thue/:id`, `/cu-tru` | Hồ sơ, khai báo cư trú |
| Hợp đồng | `/hop-dong`, `/hop-dong/moi`, `/hop-dong/:id` | Tạo, cọc, ký, kích hoạt, thanh lý |
| Sự cố | `/su-co` | Điều phối sửa chữa, duyệt báo giá |
| Báo cáo | `/tong-quan`, `/bao-cao`, `/bao-cao/tieu-thu`, `/bao-cao/chi-phi-bao-tri`, `/nhat-ky-thao-tac` | Tổng quan, doanh thu & lấp đầy, tiêu thụ điện nước, chi phí bảo trì, nhật ký (có xuất Excel) |
| Giá dịch vụ & cài đặt | `/dich-vu` | Dịch vụ, bảng giá, bậc thang |
| Thành viên | `/thanh-vien` | Mời, duyệt, khoá, mã tham gia |
| Lịch xem phòng | `/lich-hen` | Lịch khách đặt từ trang công khai |
| An toàn PCCC | `/an-toan` | Lịch kiểm tra, hạng mục, tài liệu (chỉ Chủ được ghi) |

### Thiết lập lần đầu (làm một lần)

1. Đăng ký → xác thực email → `/bat-dau` → **Tạo tổ chức của tôi**.
2. `/thiet-lap`: tạo toà (cần tên, địa chỉ, ngày chốt số, hạn thanh toán; **mã ngân hàng và số tài khoản nhận tiền** để sinh QR; có thể bật bắt buộc ảnh công tơ).
3. Thêm phòng (tạo hàng loạt có xem trước).
4. Vào `/dich-vu`: khai báo dịch vụ (điện, nước, internet…), cách tính (`THEO_CHI_SO`, `CO_DINH`, `THEO_NGUOI`, `THEO_SO_LUONG`), bảng giá (cố định hoặc bậc thang). Chưa có giá thì hoá đơn thiếu khoản.
5. `/thanh-vien`: mời Quản lý, Thợ.
6. Tuỳ chọn: bật đăng phòng ở hồ sơ toà, thêm ảnh/mô tả từng phòng (tối đa 8 ảnh).

### Việc hằng ngày

1. Mở `/hom-nay`, xử lý các mục nóng (sự cố mới, lịch xem phòng, kỳ cần làm).
2. **Có khách thuê mới**: `/nguoi-thue` tạo hồ sơ (số giấy tờ trùng chỉ cảnh báo trong tổ chức) → `/hop-dong/moi` chọn phòng + người thuê + ngày + giá + cọc + dịch vụ áp dụng → hồ sơ hợp đồng: chọn mẫu đã xuất bản, điền Bên A/Bên B, **Chốt hồ sơ**, in PDF, ký ngoài đời rồi **Ghi nhận ký** (ngày ký không ở tương lai) → thu cọc (ghi giao dịch cọc) → **Nhận cọc** → đến ngày bắt đầu bấm **Kích hoạt**. Hệ thống **ép** phải ghi nhận ký trước khi kích hoạt: chưa ký thì nút Kích hoạt bị khoá ("Cần ghi nhận ký trước").
3. Mời khách vào app: ở hồ sơ hợp đồng bấm "Mời vào Lumor" → gửi tới email, hoặc tạo mã một lần gửi Zalo.

### Việc hằng tháng (kỳ thanh toán)

1. `/chu-ky` → **Mở kỳ** (mỗi toà chỉ một kỳ mở, mỗi tháng một kỳ).
2. **Ghi chỉ số** từng phòng (điện, nước). Chỉ số nhỏ hơn số cũ bị từ chối, trừ khi chọn "Thay công tơ" và nhập số cuối công tơ cũ + số đầu công tơ mới. Toà bật bắt buộc ảnh thì chụp ảnh công tơ. Cảnh báo "gấp 1,5 lần trung bình" thì kiểm tra rồi xác nhận.
3. **Chốt kỳ**. Còn phòng thiếu chỉ số thì hệ thống liệt kê phòng thiếu và không chốt. Sai chỉ số sau khi chốt: chỉ Chủ sửa được, phải nhập lý do.
4. **Xem trước** → **Tạo hoá đơn nháp** → kiểm tra/sửa nội dung → **Phát hành** (hàng loạt hoặc từng cái). Phát hành tạo thông báo cho khách thuê.
5. **Thu tiền** ở `/thu-tien`: khách chuyển khoản (QR trong app) hoặc tiền mặt → ghi thu (`TIEN_MAT`/`CHUYEN_KHOAN`, ngày thu). Khách bấm "đã chuyển" thì Quản lý nhận thông báo; **hệ thống không tự đối soát ngân hàng**, phải kiểm sao kê rồi mới ghi thu.
6. Nhắc tiền tự động: khách thuê nhận nhắc trước hạn 3 ngày, sau hạn 1 và 5 ngày; Quản lý nhận nhắc sau hạn 5 ngày.

### Sửa sai tiền

| Tình huống | Làm |
|---|---|
| Hoá đơn nháp sai | Sửa nội dung hoặc huỷ nháp, tạo lại |
| Hoá đơn đã phát hành, chưa thu | Huỷ (nhập lý do) hoặc **Thay thế** (huỷ + tính lại giữ lịch sử) |
| Đã ghi thu nhầm / hoá đơn đã thu mà muốn huỷ | **Bút toán đối ứng** (dòng âm, không xoá dòng cũ) rồi mới huỷ/thay thế. Chủ không giới hạn giờ; Quản lý chỉ trong 24 giờ |
| Thu dư | Hệ thống hỏi xác nhận; phần dư thành số dư trừ vào hoá đơn sau |

### Trả phòng

1. Lập **biên bản tài sản** loại `TRA_PHONG` ở hồ sơ hợp đồng (tình trạng tài sản, khấu trừ hư hỏng).
2. Nhập chỉ số cuối công tơ (nếu có) và bấm **Thanh lý**: chọn biên bản, số khấu trừ (khác biên bản thì phải xác nhận chênh lệch và nhập lý do).
3. Hệ thống tạo hoá đơn kỳ cuối, quyết toán cọc, đặt hợp đồng `DA_THANH_LY`. Nếu còn nợ, thu ở hoá đơn quyết toán. Hoàn cọc ghi ở giao dịch cọc.

### FAQ Chủ

- **Chuyển toà:** toà mới xuất hiện ngay trong bộ chọn sau khi lưu thành công. Mở hồ sơ toà sẽ đồng bộ bộ chọn với hồ sơ; ngay trong hồ sơ, chọn toà khác để chuyển tới hồ sơ đó hoặc chọn **Tất cả toà** để về danh sách.
- **Không thấy toà đã tạo?** Chủ chỉ thấy toà có dòng phân quyền toà; kiểm tra bảng `PHAN_QUYEN_TOA` (xem [Bảo mật](06-bao-mat.md)).
- **Quản lý không vào được sau khi nhập mã?** Mã Quản lý luôn cần Chủ duyệt: `/thanh-vien` → Duyệt.
- **Mã tham gia mất?** Mã chỉ hiện một lần. Thu hồi mã cũ, tạo mã mới.
- **Người cũ (chưa có email) quên mật khẩu?** `/thanh-vien` → "Cấp link đặt lại mật khẩu", gửi link qua Zalo (sống 72 giờ).
- **Xác nhận đóng sự cố**: khách thuê tạo yêu cầu, Quản lý hoặc Chủ của toà đó đều bấm được.
- **Muốn bỏ một khoản đã chốt trong hợp đồng?** Hồ sơ đã chốt không sửa trực tiếp; tạo phụ lục.

## 4.5 Quản lý

Do Chủ mời (hoặc nhập mã, Chủ duyệt). Chỉ làm việc trong **toà được giao**; ở toà khác nhận 403, ở tổ chức khác nhận 404. Trang đầu `/hom-nay`; không có bộ báo cáo, không có `/thanh-vien` đầy đủ.

Menu: Hôm nay · Tháng N · Thu tiền · Phòng · Người thuê · Hợp đồng · Lịch xem phòng · Sự cố; chân: An toàn PCCC · Báo cho cư dân · Giá dịch vụ (chỉ xem).

Khác Chủ:

| Việc | Quản lý |
|---|---|
| Tạo toà | Không |
| Sửa dịch vụ, bảng giá | Không (chỉ xem) |
| Sửa chỉ số kỳ đã chốt | Không |
| Huỷ/thay thế hoá đơn đã phát hành | Không (huỷ nháp được) |
| Đối ứng thanh toán | Được, trong 24 giờ kể từ lúc ghi |
| Mời thành viên | Chỉ Khách thuê trong toà được giao (mã `NGUOI_THUE` hoặc email) |
| Báo cáo | Không (dashboard của Quản lý ở `/hom-nay`) |
| Ghi PCCC | Không (chỉ xem) |

Việc hằng ngày:

1. `/hom-nay`: nhắc việc và số đếm.
2. **Sự cố** `/su-co`: tiếp nhận → phân công thợ → duyệt/từ chối báo giá của thợ → khi thợ báo xong, chờ khách xác nhận (hoặc tự đóng sau 72 giờ) → ghi chi phí (chủ nhà hay người thuê chịu) → trả tiền thợ.
3. **Chỉ số và kỳ**: `/chu-ky` như phần Chủ (ghi chỉ số, chốt kỳ, tạo nháp, phát hành).
4. **Thu tiền**: kiểm sao kê khi nhận thông báo "đã chuyển khoản", ghi thu.
5. **Lịch xem phòng** `/lich-hen`: tìm khách bằng tên (có thể gõ không dấu) hoặc một phần số điện thoại. Kết quả theo tòa và trạng thái đang chọn. Gọi khách, đổi trạng thái `CHO_XAC_NHAN` → `DA_XAC_NHAN` → `DA_XEM` hoặc `HUY`.
6. **Báo cho cư dân**: gửi thông báo chung (xem trước rồi gửi; có thể đính kèm tệp).
7. **Hợp đồng/người ở cùng**: duyệt hoặc từ chối đề xuất của khách thuê; ghi ngày rời phòng.

FAQ Quản lý: *Thấy lỗi 403?* Toà đó chưa được giao cho bạn; nhờ Chủ đổi toà ở `/thanh-vien`. *Không đối ứng được?* Đã quá 24 giờ, nhờ Chủ.

## 4.6 Thợ

Do Chủ mời (mã hoặc email). Chỉ ba màn; thấy **việc được giao ở tổ chức đang chọn** (làm cho hai chủ thì chuyển tổ chức để xem việc của chủ kia). Trang đầu `/viec-cua-toi`.

| Màn | Đường dẫn | Dùng để |
|---|---|---|
| Việc của tôi | `/viec-cua-toi` | Danh sách việc, chi tiết, khảo sát, báo giá, báo xong |
| Tiền công | `/tho/chi-phi` | Các khoản đã được trả |
| Thông báo | `/thong-bao` | Việc mới được giao |

Việc hằng ngày:

1. Mở `/viec-cua-toi`, chọn việc mới (trạng thái `DA_PHAN_CONG`).
2. Bấm **Bắt đầu xử lý** khi tới nơi (→ `DANG_XU_LY`).
3. **Khảo sát**: ghi chú tình trạng. Nếu cần chi phí: **Tạo báo giá** (các dòng, tổng tiền) → **Gửi duyệt** (`NHAP` → `CHO_DUYET`). Quản lý/Chủ duyệt hoặc từ chối; bị từ chối thì tạo báo giá khác và gửi lại (trạng thái báo giá có `TU_CHOI`, `BI_THAY_THE`).
4. Sửa xong: bấm **Báo đã sửa xong**, ghi kết quả thật vào ô **Đã làm gì**, rồi bấm **Gửi báo xong** (→ `CHO_XAC_NHAN`). Khi chưa có kết quả, ô chỉ hiện ví dụ và chưa cho gửi. Khách thuê xác nhận đóng; quá 72 giờ tự coi như đóng.
5. `/tho/chi-phi`: xem tiền công được ghi nhận. Chứng từ thanh toán xem được cho việc của mình.

FAQ Thợ: *Không thấy việc?* Kiểm tra đang chọn đúng tổ chức ở bộ chuyển. *Không bấm được "Bắt đầu"?* Chỉ thợ được phân công mới bấm được; nhờ Quản lý phân công lại.

## 4.7 Khách thuê

Vào bằng mã tham gia hoặc email mời do Chủ/Quản lý gửi. Mã gắn đúng một hồ sơ, dùng một lần. Trang đầu `/hoa-don-cua-toi`.

Nhập mã, từng bước:

1. Mở link `/tham-gia#ma=...` (hoặc `/bat-dau` → Nhập mã). Chưa có tài khoản thì đăng ký trước; mã được giữ qua bước đăng nhập.
2. Xem trước: tên tổ chức, toà, phòng, **tên đã che** (ví dụ `N*** V** A`). Đúng mình thì **Xác nhận**.
3. Không phải mình? Đừng xác nhận; báo Quản lý để cấp lại mã đúng hồ sơ.

Menu: Tiền nhà · Báo hỏng · Phòng tôi · Lịch sử.

| Màn | Đường dẫn | Dùng để |
|---|---|---|
| Tiền nhà | `/hoa-don-cua-toi` | Hoá đơn cần trả, QR chuyển khoản, nút "Đã chuyển" |
| Lịch sử | `/lich-su` | Hoá đơn và thanh toán đã qua |
| Báo hỏng | `/bao-hong` | Gửi yêu cầu sửa chữa (kèm tối đa 5 ảnh), theo dõi, xác nhận xong |
| Phòng tôi | `/hop-dong` | Hợp đồng, tài sản, người ở cùng |
| Tiêu thụ | `/tieu-thu` | Biểu đồ điện nước |
| Thông báo | `/thong-bao` | Hoá đơn mới, nhắc tiền, thông báo chung |

Việc hằng ngày:

1. **Trả tiền**: `/hoa-don-cua-toi` → mở hoá đơn → quét QR VietQR (số tiền và nội dung có sẵn) → bấm **Đã chuyển**. Quản lý được báo và đối chiếu ngân hàng rồi ghi thu; hoá đơn chưa đổi trạng thái cho đến khi họ ghi thu.
2. **Báo hỏng**: `/bao-hong` → chọn phòng → hạng mục, mô tả, mức độ (thường/gấp/khẩn cấp), ảnh → gửi. Chỉ báo được khi bạn có hợp đồng hiệu lực ở phòng đó.
3. **Xác nhận sửa xong**: khi thợ báo xong, bạn xác nhận đóng. Quá 72 giờ không xác nhận thì tự đóng.
4. **Thêm người ở cùng**: ở `/hop-dong` đề xuất → Quản lý duyệt (`CHO_DUYET` → `DA_DUYET`). Người ở cùng có thể được mời vào app bằng mã riêng.
5. Xem hợp đồng và tải PDF hợp đồng, hoá đơn của mình.

FAQ Khách thuê:

- **Không vào được sau khi nhập mã?** Mã cần duyệt thì chờ Chủ duyệt; mã hết hạn/hết lượt thì báo Quản lý cấp lại (mọi lỗi mã chỉ hiện một câu chung).
- **Thấy "Hồ sơ này đã có người nhận"?** Hồ sơ đã gắn với tài khoản khác; hỏi Quản lý.
- **Không thấy hoá đơn mới?** Kỳ chưa chốt hoặc hoá đơn còn nháp; hoá đơn chỉ hiện sau khi phát hành.
- **Đã chuyển khoản nhưng vẫn "chưa thanh toán"?** Chờ Quản lý kiểm tra ngân hàng và ghi thu.

## 4.8 Thử nhanh bằng tổ chức mẫu trên lumor.id.vn

Dùng `https://lumor.id.vn/dang-nhap` với SĐT mẫu: Chủ `0999000011`, Quản lý `0999000020`, Thợ `0999000031`, Khách thuê `0999100001` (mật khẩu do người vận hành đặt ở `ARDO_MAU_MAT_KHAU`, hỏi họ; không có QTHT mẫu). Các tài khoản này chỉ thấy tổ chức "Tổ chức mẫu Lumor" (6 toà, 72 phòng), không thấy dữ liệu tổ chức thật. `demo.lumor.id.vn` tự chuyển về trang chính. Dữ liệu mẫu tính theo ngày nạp nên sẽ cũ dần. Phần mô tả dưới đây là của bản demo cũ, số liệu chỉ để tham khảo.

### Bản demo cũ (đã tắt)

Bản demo `https://demo.lumor.id.vn` chạy dữ liệu mẫu (8 toà, 72 phòng, 246 hoá đơn, 70 người dùng; ngày dữ liệu ghim `DEMO_REFERENCE_DATE=2026-11-28`). Dữ liệu demo tách hẳn bản thật `https://lumor.id.vn`.

**Mật khẩu demo không ghi trong tài liệu.** Mật khẩu của năm tài khoản mẫu nằm ở biến `DEMO_PASSWORD` trong `/opt/miniapart/.env.server` trên server (xem [Sổ tay vận hành](05-so-tay-van-hanh.md)).

| Vai | SĐT đăng nhập (ô định danh) | Trang đầu | Nên thử |
|---|---|---|---|
| QTHT | `0999000001` | `/nen-tang` | Xem danh sách tổ chức, số liệu; thử khoá/mở khoá một tổ chức (có thể làm hỏng demo, nhớ mở lại) |
| Chủ | `0999000011` | `/hom-nay` | `/chu-ky` ghi chỉ số → chốt kỳ → tạo nháp → phát hành → ghi thu; `/dich-vu`; báo cáo |
| Quản lý | `0999000020` | `/hom-nay` | `/su-co` phân công thợ, `/lich-hen`, thu tiền |
| Thợ | `0999000031` | `/viec-cua-toi` | Mở một việc, tạo báo giá, gửi duyệt, báo xong |
| Khách thuê | `0999100001` | `/hoa-don-cua-toi` | Xem QR, bấm "Đã chuyển", `/bao-hong` gửi yêu cầu |

Gợi ý chạy một vòng đầy đủ trong khoảng 10 phút:

1. Đăng nhập **Khách thuê**, tạo một yêu cầu ở `/bao-hong`.
2. Đăng xuất, đăng nhập **Quản lý**: tiếp nhận yêu cầu, phân công thợ `0999000031`.
3. Đăng nhập **Thợ**: bắt đầu xử lý, tạo báo giá, gửi duyệt.
4. Quay lại **Quản lý**: duyệt báo giá, chờ thợ báo xong.
5. Đăng nhập **Chủ**: `/chu-ky`, xem hoá đơn của tháng; thử "Thay thế" một hoá đơn nháp/đã phát hành chưa thu.
6. Khách vãng lai: mở `/tim-phong` (chưa đăng nhập) và đặt lịch xem một phòng; lịch xuất hiện ở `/lich-hen` của Chủ/Quản lý.

Lưu ý khi thử:

- Tài khoản demo cũ đăng nhập bằng SĐT; tài khoản tạo mới luôn dùng email. Email thư của demo gửi thật qua Resend, nên chỉ đăng ký bằng email bạn kiểm soát.
- Demo có dữ liệu mẫu cho một tổ chức tên "Demo"; trên bản thật tổ chức tự tạo, ban đầu trống.
- Backend demo không lên nếu `DEMO_REFERENCE_DATE` bị sai; xem [Sổ tay vận hành](05-so-tay-van-hanh.md).
