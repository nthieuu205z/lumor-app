# Spec — Thanh toán tự xác nhận qua payOS (khoá theo từng tổ chức)

Trạng thái: **ĐÃ DUYỆT** (12/12/2026) — lấy cả 3 đề xuất: (1) tiền về khi hoá đơn đã đủ → thành số dư + báo Chủ/QL; (2) QR hết hạn 30 phút; (3) `demo.lumor.id.vn` không bật payOS.
Nền: nhánh `saas/spec` = `lumor-app` main @475b6bf.

## Đã chốt (Chủ tịch, 12/12/2026)

| # | Điều |
|---|---|
| 1 | Dùng **payOS**. Mỗi **tổ chức** tự dán khoá payOS của mình (client id, api key, checksum key). Tiền về thẳng tài khoản chủ nhà; Lumor không giữ tiền |
| 2 | Chủ tịch tự dán khoá cho tổ chức mẫu **qua giao diện**, không qua chat |
| 3 | Mục tiêu: khách mở hoá đơn → Thanh toán → QR payOS riêng của hoá đơn → chuyển khoản thật → webhook → hoá đơn tự "Đã thanh toán" + phiếu thu tự ghi + thông báo Chủ/QL. Không ai bấm tay |
| 4 | QL/Chủ ở màn Thu tiền cũng tạo được QR payOS cho khách quét tại chỗ |
| 5 | Giữ VietQR tĩnh hiện có làm đường dự phòng khi tổ chức chưa cấu hình payOS |

## Làm gì

Thêm một đường thu tiền thứ hai **chỉ ở phía tạo QR**: Lumor gọi payOS tạo link thanh toán cho đúng số còn nợ của một hoá đơn, vẽ QR tại chỗ, rồi nhận webhook có chữ ký. Khi tiền về, Lumor ghi thu bằng **chính `ThanhToanService`** đang dùng (cùng sổ `THANH_TOAN`, cùng tính trạng thái, cùng số dư khả dụng). Không có đường ghi tiền thứ hai.

## Nghiệm thu — Chủ tịch sẽ thấy gì

**AC1 — Cấu hình payOS (chỉ Chủ)**
Chủ vào "Thanh toán tự động" → dán 3 khoá → Lưu → bấm "Kiểm tra kết nối" → thấy "Đã kết nối · TK nhận: NGUYEN VAN A · ••••8888 · Webhook đã xác nhận lúc 10:02". Mở lại trang chỉ thấy `••••` + 4 ký tự cuối của từng khoá.
KHÔNG được: khoá đầy đủ xuất hiện trong bất kỳ phản hồi API, log backend, log Caddy, nhật ký thao tác hay DB dạng chữ thường; QL/Thợ/Khách mở được trang hay API này (403); tổ chức khác đọc/sửa được (404).

**AC2 — Khách tự trả, không ai bấm tay**
Khách thuê đăng nhập, mở hoá đơn còn nợ 3.250.000 đ → bấm "Thanh toán" → thấy QR + số tiền + tên TK nhận + đồng hồ hết hạn → quét bằng app ngân hàng, chuyển đúng số → trong ≤ 10 giây màn khách tự đổi "Đã nhận 3.250.000 đ — hoá đơn đã thanh toán"; màn Thu tiền của QL hiện dòng thu "Chuyển khoản · payOS" có mã biên lai tải PDF được; Chủ và QL toà có thông báo.
KHÔNG được: cần F5; số tiền trên QR khác số còn nợ lúc tạo; hai dòng thu cho một giao dịch.

**AC3 — QL/Chủ tạo QR tại quầy**
QL ở `/thu-tien`, chọn hoá đơn → "QR payOS" → khách quét → dòng thu tự hiện trên chính màn đó. QL được nhập số nhỏ hơn số còn nợ (để thu một phần / thử 2.000 đ).
KHÔNG được: QL tạo QR cho hoá đơn toà mình không được giao (403) hay tổ chức khác (404); khách tự sửa số tiền.

**AC4 — Webhook lặp, giả, lệch**
payOS gửi lại cùng webhook 3 lần → vẫn 1 dòng thu. Ai đó POST webhook sửa `amount` hoặc ký bằng checksum key của tổ chức khác → 401, không thêm dòng nào, không lộ lý do chi tiết.
KHÔNG được: ghi thu từ dữ liệu không có chữ ký hợp lệ; ghi thu cho hoá đơn của tổ chức khác dù trùng `orderCode`.

**AC5 — Tình huống lệch tiền**
- Chuyển thiếu → hoá đơn "Đã thu một phần", còn nợ đúng; khách bấm Thanh toán lại ra QR mới cho phần còn lại.
- Chuyển thừa, hoặc QL đã thu tiền mặt trong lúc khách đang chờ QR → tiền vẫn được ghi, phần dư thành **số dư khả dụng** (như luật thu thừa hiện có); thông báo ghi rõ "thừa X đ, đã thành số dư".
- Hoá đơn đã bị thay thế/huỷ khi tiền về → không ghi vào hoá đơn đã huỷ; giao dịch nằm ở trạng thái "Cần xử lý", Chủ có thông báo "Tiền đã về nhưng hoá đơn đã huỷ — xử lý tay".
KHÔNG được: tiền đã về tài khoản mà Lumor im lặng không ghi và không báo.

**AC6 — Webhook lạc**
Tắt webhook (giả lập) → khách chuyển tiền → trong ≤ 5 phút (hoặc ngay khi màn khách đang mở và hỏi trạng thái) hệ thống tự hỏi payOS, ghi thu và báo như AC2.

**AC7 — Chưa cấu hình payOS thì như cũ**
Tổ chức không có khoá (hoặc máy chủ chưa đặt khoá chủ) → khách vẫn thấy VietQR tĩnh + nút "Báo đã chuyển" y như hiện nay; không có nút Thanh toán payOS.

**AC8 — Không nới CSP**
Sau deploy, mở màn khách và Thu tiền, bấm Thanh toán → console 0 vi phạm CSP; `deploy/Caddyfile` không đổi.

## Nguồn payOS (đọc 12/12/2026) và điểm chưa kiểm

| Điều | Nguồn | Kiểm |
|---|---|---|
| Base URL `https://api-merchant.payos.vn`; header `x-client-id`, `x-api-key` | [payos.vn/docs/api](https://payos.vn/docs/api/), [webhook API](https://payos.vn/docs/du-lieu-tra-ve/webhook/), SDK Go/Node | Đọc tài liệu |
| `POST /v2/payment-requests` {orderCode int, amount int, description, cancelUrl, returnUrl, expiredAt (Unix giây, Int32), signature}; trả `paymentLinkId`, `checkoutUrl`, `qrCode` (chuỗi EMV), `bin`, `accountNumber`, `accountName`, `status` | payos.vn/docs/api | Đọc tài liệu |
| Chữ ký tạo link = HMAC_SHA256(checksumKey, `amount=..&cancelUrl=..&description=..&orderCode=..&returnUrl=..`), hex | payos.vn/docs/api | **Vector em tự tính** (dưới), chưa đối chiếu với payOS thật |
| Chữ ký webhook = HMAC_SHA256 trên mọi khoá của `data` xếp alphabet, `k=v&...`, null → rỗng | [kiem-tra-du-lieu-voi-signature](https://payos.vn/docs/tich-hop-webhook/kiem-tra-du-lieu-voi-signature/) | **Đã chạy lại**: key `1a54716c…d7675` + data mẫu → `412e915d2871504ed31be63c8f62a149a4410d34c4c42affc9006ef9917eaa03` khớp mẫu PHP. Chữ ký `8d8640d8…` trong mẫu JSON **không khớp** — đừng dùng làm vector |
| `GET /v2/payment-requests/{orderCode hoặc paymentLinkId}` → `status`, `amountPaid`, `amountRemaining`, `transactions` | payos.vn/docs/api | Đọc tài liệu; **chưa rõ** danh sách giá trị `status` và các trường trong `transactions` (mẫu để `{}`) |
| `POST /v2/payment-requests/{id}/cancel` | payos.vn/docs/api | Đọc tài liệu |
| `POST /confirm-webhook` {webhookUrl}: payOS gửi **một webhook mẫu có chữ ký** tới URL, đạt thì lưu URL cho kênh; 400 = URL lỗi, 401 = sai khoá | payos.vn/docs/api, mã nguồn payos-lib-golang v1.0.7 | Đọc tài liệu. **Chưa rõ** nội dung mẫu (đoán `orderCode` 123) |
| Webhook phải trả 2xx | trang webhook API | Đọc tài liệu. **Chưa rõ** payOS có gửi lại khi lỗi không, bao nhiêu lần |
| `description`: tài liệu API ghi **tối đa 9 ký tự** với tài khoản ngân hàng không liên kết qua payOS (brief ghi 25) | payos.vn/docs/api | Lấy mức an toàn 9 ký tự |
| `orderCode` duy nhất | tài liệu + SDK | Giới hạn trên chưa rõ (SDK JS dùng number) → giữ < 2^53 |
| Số tiền tối thiểu | — | **Chưa rõ**; thử 2.000 đ |

Vector tạo link (em tính bằng Python `hmac`, key mẫu ở trên): chuỗi `amount=2000&cancelUrl=https://lumor.id.vn/hoa-don-cua-toi&description=TT100001&orderCode=100001&returnUrl=https://lumor.id.vn/hoa-don-cua-toi` → `1770471d9f095359199ee8677b718fca53561c3793f72c745acae3a4314d8de0`.

## Dữ liệu — migration Flyway mới (số kế tiếp lúc merge, hiện là V69)

Chỉ `CREATE TABLE`/`CREATE SEQUENCE`, không đụng bảng có dữ liệu → an toàn trên prod. Quyền cho `miniapart_app` tự có nhờ `ALTER DEFAULT PRIVILEGES` ở V53. Thêm `REVOKE UPDATE, DELETE ON PAYOS_GIAO_DICH FROM miniapart_app` (nhật ký thô chỉ thêm).

**`CAU_HINH_PAYOS`** (≤ 1 dòng / tổ chức)
`to_chuc_id` PK FK TO_CHUC · `client_id_mh`, `api_key_mh`, `checksum_key_mh` BYTEA (AES-256-GCM, IV 12 byte ngẫu nhiên đặt đầu chuỗi, **AAD = `to_chuc_id`** để không chép bản mã sang tổ chức khác được) · `client_id_bam` CHAR(64) UNIQUE (sha256 client id — chặn hai tổ chức dùng chung một kênh payOS, vì một kênh chỉ có một webhook URL) · `cuoi4_client`, `cuoi4_api`, `cuoi4_checksum` · `ma_webhook` VARCHAR(43) UNIQUE (32 byte ngẫu nhiên base64url) · `ten_tk_nhan`, `cuoi4_tk_nhan` (từ phản hồi confirm-webhook) · `kiem_tra_luc`, `webhook_xac_nhan_luc` TIMESTAMPTZ · `cap_nhat_boi` FK NGUOI_DUNG · `cap_nhat_luc`.

**`YEU_CAU_THANH_TOAN_PAYOS`**
`id` · `order_code` BIGINT UNIQUE (sequence riêng bắt đầu 100001, duy nhất toàn hệ thống) · `to_chuc_id` · `hoa_don_id` FK HOA_DON · `so_tien` NUMERIC(15,2) (= còn nợ lúc tạo, hoặc số QL nhập ≤ còn nợ) · `payment_link_id` · `qr_code` TEXT · `checkout_url` · `trang_thai` CHECK (`CHO`, `DA_NHAN`, `DA_NHAN_MOT_PHAN`, `HET_HAN`, `HUY`, `CAN_XU_LY`) · `het_han_luc` TIMESTAMPTZ (giờ thật) · `nguoi_tao_id` FK NGUOI_DUNG · `tao_luc` · `doi_soat_luc`. Index `(trang_thai, tao_luc)` cho đối soát.

**`PAYOS_GIAO_DICH`** (nhật ký webhook thô, chỉ dữ liệu đã qua chữ ký)
`id` · `to_chuc_id` · `ma_giao_dich` (`data.reference`; rỗng thì sha256 của `orderCode|amount|transactionDateTime`) · **UNIQUE (`to_chuc_id`, `ma_giao_dich`)** = chống trùng · `yeu_cau_id` NULL · `order_code` · `so_tien` · `thoi_diem_ngan_hang` (chuỗi payOS, giờ thật) · `nguon` (`WEBHOOK`/`DOI_SOAT`) · `ket_qua` (`DA_GHI`, `CAN_XU_LY`, `BO_QUA` cho webhook mẫu/không khớp) · `thanh_toan_id` FK THANH_TOAN NULL · `du_lieu` JSONB · `nhan_luc`.

`THANH_TOAN` không đổi schema: dòng do payOS ghi có `hinh_thuc='CHUYEN_KHOAN'`, `nguoi_thu_id = NULL` (cột vốn cho phép NULL). Truy ngược qua `PAYOS_GIAO_DICH.thanh_toan_id`.

## API

Danh mục: thêm mọi endpoint vào `backend/src/test/resources/tach-to-chuc/endpoints.txt`, thân mẫu vào `bodies.txt` (quét tách tổ chức phải xanh).

| Endpoint | Ai | Việc |
|---|---|---|
| `GET /api/payos/cau-hinh` | CHỦ | `{daCauHinh, cuoi4Client, cuoi4Api, cuoi4Checksum, tenTkNhan, cuoi4TkNhan, kiemTraLuc, webhookXacNhanLuc, mayChuSanSang}` — không bao giờ trả khoá |
| `PUT /api/payos/cau-hinh` {clientId, apiKey, checksumKey} | CHỦ | Kiểm định dạng, mã hoá, lưu; tạo `ma_webhook` nếu chưa có; nhật ký `CAU_HINH_PAYOS_LUU` (trước/sau chỉ 4 ký tự cuối). Client id đã thuộc tổ chức khác → 409 |
| `POST /api/payos/cau-hinh/kiem-tra` | CHỦ | Gọi `POST /confirm-webhook` với `ARDO_PUBLIC_URL + /api/payos/webhook/{ma_webhook}`. 401 từ payOS → "Sai client id / api key". Webhook mẫu về và qua chữ ký → ghi `webhook_xac_nhan_luc` (chứng minh checksum key đúng). Lưu tên + 4 số cuối TK nhận. Nhật ký `CAU_HINH_PAYOS_KIEM_TRA` |
| `DELETE /api/payos/cau-hinh` | CHỦ | Xoá dòng cấu hình; yêu cầu `CHO` chuyển `HUY`; nhật ký `CAU_HINH_PAYOS_XOA`. Khách quay về VietQR |
| `POST /api/cong/hoa-don/{hoaDonId}/payos` | KHÁCH (hoá đơn của mình, như `findHoaDon` ở `CongThanhToanRepository`) | Tạo hoặc **dùng lại** yêu cầu `CHO` còn hạn ≥ 2 phút và cùng số tiền. Số tiền = `tong_tien - da_thu` đọc từ DB, không nhận từ client |
| `POST /api/toa-nha/{toaNhaId}/ky-thanh-toan/{kyId}/hoa-don/{hoaDonId}/payos` {soTien?} | CHỦ, QL (quyền toà như `MaQrChuyenKhoanService.kiemTraQuyen`) | Như trên; `soTien` tuỳ chọn, 0 < soTien ≤ còn nợ |
| `GET /api/payos/yeu-cau/{id}` | Người tạo / CHỦ, QL toà đó | `{trangThai, soTien, daNhan, hoaDonTrangThai, conNo, hetHanLuc}`. Nếu `CHO` và lần hỏi payOS gần nhất > 20 giây → hỏi payOS (đối soát lười) |
| `POST /api/payos/webhook/{maWebhook}` | Công khai (thêm vào `excludePathPatterns` của `AuthWebConfig`) | Xem luồng dưới |

Ràng buộc tạo yêu cầu: hoá đơn `NHAP`/`DA_HUY` → 409; còn nợ ≤ 0 → 409; số tiền có phần lẻ dưới 1 đồng → 409 "dùng VietQR"; tổ chức chưa cấu hình hoặc thiếu khoá chủ → 409 `PAYOS_CHUA_CAU_HINH` (frontend hiện VietQR). Gửi payOS: `amount` = số nguyên đồng, `description` = `"TT" + orderCode` (≤ 9 ký tự, assert), `returnUrl`/`cancelUrl` = `ARDO_PUBLIC_URL + /hoa-don-cua-toi` (khách) hoặc `/thu-tien` (QL), `expiredAt` = giờ thật + 30 phút.

**Luồng webhook** (một transaction):
1. `ma_webhook` không có → 404 rỗng.
2. Tính chữ ký trên `data` bằng checksum key của **đúng tổ chức sở hữu `ma_webhook`**; so `MessageDigest.isEqual` trên hex chữ thường. Sai → 401 rỗng, log một dòng (tổ chức, IP), không log thân.
3. `data.code != "00"` → lưu `BO_QUA`, 200.
4. `INSERT PAYOS_GIAO_DICH … ON CONFLICT (to_chuc_id, ma_giao_dich) DO NOTHING`; trùng → 200 (idempotent).
5. Tìm yêu cầu theo (`to_chuc_id`, `order_code`) **và** khớp `paymentLinkId`. Không thấy → `BO_QUA` (webhook mẫu của confirm-webhook rơi vào đây; đặt `webhook_xac_nhan_luc`), 200.
6. Gọi `ThanhToanService.ghiNhanTuPayos(hoaDonId, data.amount, homNayNghiepVu(toChucId), yeuCau.nguoiTaoId)` (mới, xem lô P2). Kết quả `HOA_DON_DA_HUY` → `CAN_XU_LY` + thông báo Chủ. Ngược lại → `DA_GHI`, gắn `thanh_toan_id`; yêu cầu `DA_NHAN` (đủ/thừa so với `so_tien`) hoặc `DA_NHAN_MOT_PHAN` (thiếu).
7. Thông báo Chủ tổ chức + QL toà: "Phòng X đã trả Y đ cho hoá đơn Z qua payOS" (+ "thừa W đ, đã thành số dư" nếu có). 200.
Lỗi DB bất ngờ → 500 để payOS gửi lại (nếu payOS có gửi lại — chưa kiểm).

**Đối soát bù** (cùng hàm xử lý bước 4–7, `nguon = DOI_SOAT`): `@Scheduled` mỗi 5 phút (giờ thật, như `NhacTienScheduler`) lấy yêu cầu `CHO` tạo trong 24 giờ qua và chưa hỏi trong 5 phút → `GET /v2/payment-requests/{orderCode}`; mỗi phần tử `transactions` đi qua bước 4–7. Có `amountPaid > 0` mà không tách được giao dịch → `CAN_XU_LY` + báo Chủ. `CHO` quá hạn mà payOS báo chưa trả → `HET_HAN`.

**Thay thế hoá đơn**: trong `ThayTheHoaDonController` (trước khi huỷ hoá đơn cũ) chuyển yêu cầu `CHO` của hoá đơn đó sang `HUY`; sau commit gọi payOS cancel, lỗi thì chỉ log (tiền về muộn vẫn bắt ở bước 6).

## Frontend

- **Màn mới `/thanh-toan-tu-dong`** (chỉ CHỦ; thêm vào `dinhTuyen.ts`, `roleNavigation.ts`): 3 ô `type=password autocomplete=off`, Lưu, "Kiểm tra kết nối", trạng thái (đã kết nối / sai khoá / chưa xác nhận webhook), "Xoá cấu hình" (`ConfirmDialog variant="danger"`). Hiện URL webhook để Chủ tự khai nếu cần. Câu cảnh báo: "Kiểm tra kết nối sẽ đặt webhook của kênh payOS này về Lumor". Đủ 6 trạng thái (loading/empty/error/partial/success/permission).
- **Một component chung `QrPayos.tsx`**, dùng ở `CanTra.tsx` (khách) và `FinancePaymentPanel.tsx` (QL/Chủ): gọi POST tạo yêu cầu → vẽ `qrCode` bằng `QRCode.toString(..., {type:'svg'})` thành `data:` SVG như `CanTra.tsx` đang làm với VietQR → số tiền, tên TK nhận, đếm ngược → poll `GET /api/payos/yeu-cau/{id}` mỗi 3 giây, dừng khi trạng thái cuối, hết hạn, hoặc sau 10 phút → báo thành công và gọi `tra()`/`onChanged()` để tải lại.
- `checkoutUrl` chỉ là link phụ "Mở trang payOS" `target="_blank" rel="noopener noreferrer"`. Không iframe, không redirect.
- `/api/cong/thanh-toan` thêm `payosBat: boolean`; `false` → giữ nguyên UI VietQR + "Báo đã chuyển".

## Bảo mật

- Chữ ký: HMAC-SHA256 so bằng `MessageDigest.isEqual`; chỉ tin các trường trong `data` đã ký, **không** tin `code`/`success` ở vỏ ngoài.
- Số tiền: tạo link lấy từ DB; ghi thu dùng `data.amount` đã ký; không nhận số tiền từ khách.
- Tách tổ chức: webhook đi theo `ma_webhook` → đúng một tổ chức → đúng checksum key; tìm yêu cầu luôn kèm `to_chuc_id`; API cấu hình kiểm `kiemTraCungToChuc`; quét `TachToChucIntegrationTest` phủ endpoint mới.
- Khoá: AES-256-GCM, khoá chủ `ARDO_PAYOS_MASTER_KEY`; giải mã chỉ trong `PayosClient` lúc gọi; DTO/`toString`/log không chứa khoá; client HTTP không log header. `ma_webhook` nằm trong path nên có trong log Caddy — chấp nhận được vì nó chỉ định tuyến, không thay chữ ký.
- Rate limit (`RateLimitFilter.dangKyNhom`): `payos-webhook` POST `/api/payos/webhook/**` 120/phút theo IP; tạo yêu cầu 20/giờ theo tài khoản; `kiem-tra` 10/giờ theo tổ chức. Thân webhook vẫn dưới trần 16 KB.
- Nhật ký thao tác khi lưu/kiểm tra/xoá cấu hình; ghi thu payOS dùng `GHI_NHAN_THANH_TOAN_PAYOS` với `nguoi_dung_id` = người tạo yêu cầu (cột NOT NULL).
- **CSP không đổi**: QR là `data:` (đã cho trong `img-src`), mọi `fetch` cùng gốc, link mở tab mới không chịu `connect-src`/`form-action`. Gọi payOS là backend → backend.
- `ProductionConfigurationGuard`: có `ARDO_PAYOS_MASTER_KEY` mà không phải base64 32 byte → từ chối khởi động. Thiếu biến → payOS tắt, `mayChuSanSang=false`.

## Vận hành

- Biến mới (`.env.prod`, mẫu ở `.env.server.example`, truyền qua `docker-compose.production.yml`): `ARDO_PAYOS_MASTER_KEY` (`openssl rand -base64 32`, nhập bằng `read -rs`); `ARDO_PAYOS_BASE_URL` (mặc định `https://api-merchant.payos.vn`, test trỏ server giả). Dùng lại `ARDO_PUBLIC_URL`. **Mất khoá chủ = phải dán lại khoá payOS**, nên chép khoá chủ vào nơi cất bí mật của Chủ tịch.
- Bước tay Chủ tịch: (1) em đặt khoá chủ trên VM và deploy; (2) Chủ tịch đăng nhập Chủ của tổ chức mẫu → "Thanh toán tự động" → dán 3 khoá lấy ở my.payos.vn (kênh thanh toán → Client ID / Api Key / Checksum Key) → Lưu → Kiểm tra kết nối; (3) nếu webhook không xác nhận được thì khai tay URL hiển thị trên màn vào my.payos.vn.
- Thử bằng giao dịch nhỏ thật: QL tổ chức mẫu → Thu tiền → hoá đơn bất kỳ → "QR payOS" nhập 2.000 đ → Chủ tịch quét bằng app ngân hàng → thấy dòng thu + thông báo → Chủ lập bút toán đối ứng 2.000 đ để trả sổ về như cũ (tiền thật đã nằm trong TK của Chủ tịch). Lần hai: đăng nhập khách mẫu, thử luồng AC2 với hoá đơn còn nợ nhỏ nếu có.
- Cập nhật `docs/he-thong/` (01 §1.9 biến, 02 §2.10 + §2.13, 03 bảng mới, 06 §6.5/6.7) cùng commit với code; runbook một mục trong `deploy/README-ardo.md`.

## Chia lô cho coder (Sonnet)

Luật chung: migration số mới, không sửa migration cũ; mỗi endpoint mới có test và có trong `endpoints.txt`; không in khoá/mật khẩu ra log hay terminal; test payOS **không gọi mạng thật** — dùng `com.sun.net.httpserver.HttpServer` như `EmailAdaptersTest` (không thêm WireMock).

**P1 — Nền backend** (làm trước)
File: `db/migration/V69__payos.sql` · gói mới `com/prj1/ccm/payos/`: `PayosMaHoaKhoa` (AES-GCM), `PayosChuKy` (tạo link + webhook), `PayosClient` (`java.net.http.HttpClient`, base URL cấu hình được), `CauHinhPayosRepository/Service/Controller` · `config/ProductionConfigurationGuard.java` · `config/RateLimitFilter.java` (nhóm `kiem-tra`) · `application.yml` · `.env.server.example` · `docker-compose.production.yml` · `endpoints.txt`, `bodies.txt`.
Test bắt buộc: vector webhook `412e915d…` và vector tạo link `1770471d…`; đổi 1 ký tự `amount` → sai chữ ký; AES: giải mã đúng, AAD tổ chức khác → lỗi, hai lần mã hoá ra hai bản mã khác; API cấu hình: QL/khách 403, CHỦ tổ chức khác 404, phản hồi + nhật ký không chứa khoá (assert chuỗi khoá không xuất hiện); client id trùng tổ chức khác → 409; kiểm tra kết nối với server giả: 401 → báo sai khoá, 200 + server giả bắn webhook mẫu có chữ ký → `webhook_xac_nhan_luc` được đặt.

**P2 — Thanh toán + webhook + đối soát** (sau P1)
File: `billing/ThanhToanService.java` (tách phần sau kiểm quyền của `ghiNhan` thành hàm nội bộ; thêm `ghiNhanTuPayos` khoá `HOA_DON FOR UPDATE` theo id, `xacNhanThuThem=true`, `nguoi_thu_id=NULL`, **trả kết quả `HOA_DON_DA_HUY` thay vì ném lỗi** để không làm hỏng transaction webhook) · `billing/ThanhToanRepository.java` (`timHoaDonTheoId`, `ghiNhan` nhận `nguoiThuId` null) · `payos/YeuCauThanhToanPayos*`, `PayosWebhookController`, `PayosDoiSoatScheduler` · `portal/CongThanhToanService.java`, `CongNguoiThueController.java`, `ThongTinThanhToanCong.java` (`payosBat`) · `billing/ThayTheHoaDonController.java` · `thongbao/ThongBaoService.java` (`taoKhiPayosDaNhan`, `taoKhiPayosCanXuLy` — gửi QL toà **và** Chủ tổ chức) · `auth/AuthWebConfig.java` · `config/RateLimitFilter.java`.
Test bắt buộc (Testcontainers): cùng webhook gửi 2 lần → 1 dòng `THANH_TOAN`; webhook + đối soát chạy song song cùng giao dịch → 1 dòng; ký bằng key tổ chức B gửi vào `ma_webhook` tổ chức A → 401, 0 dòng; `orderCode` của tổ chức B gửi vào A → `BO_QUA`; thiếu / đủ / thừa → trạng thái hoá đơn + số dư khả dụng đúng; đã thu tiền mặt rồi mới tới webhook → số dư; hoá đơn bị thay thế → `CAN_XU_LY` + thông báo Chủ, không có dòng thu; khách tạo cho hoá đơn người khác → 404; khách gửi `soTien` bị bỏ qua; dùng lại yêu cầu còn hạn; đối soát với server giả trả `PAID` → ghi thu; biên lai PDF với `nguoi_thu_id` NULL không vỡ; quét tách tổ chức xanh.

**P3 — Frontend** (song song P2 khi contract trên đã chốt)
File: `frontend/src/QrPayos.tsx` (+ test) · `CanTra.tsx` · `FinancePaymentPanel.tsx` · `managementApi.ts` · màn `ThanhToanTuDong.tsx` (+ test) · `dinhTuyen.ts`, `roleNavigation.ts`, `App.tsx`.
Test bắt buộc (vitest, fake timers): vẽ QR từ `qrCode` ra `data:image/svg+xml`; poll dừng khi `DA_NHAN` và gọi tải lại; hết hạn hiện "Tạo QR mới"; `payosBat=false` → vẫn VietQR + "Báo đã chuyển"; màn cấu hình chỉ hiện `••••` + 4 ký tự, không giữ khoá trong state sau khi lưu; route chỉ CHỦ. Chụp ảnh 390 + 1440 cho màn khách và màn cấu hình; kiểm nút sticky không bị bottom-nav che.

**P4 — Docs + deploy** (cuối, nhỏ): `docs/he-thong/*` (phần chưa cập nhật ở lô trước), `deploy/README-ardo.md`.

## Giao với spec demo điều khiển (`2026-12-12-demo-dieu-khien.md`, đang chờ duyệt)

1. **Ngày thu**: dòng `THANH_TOAN.ngay_thu` lấy **ngày nghiệp vụ của tổ chức** (đồng hồ hộp cát), còn giờ ngân hàng thật nằm ở `PAYOS_GIAO_DICH.thoi_diem_ngan_hang`. Webhook và scheduler không có phiên đăng nhập, nên đồng hồ nghiệp vụ phải có hàm nhận `toChucId` trực tiếp (spec demo đang ghi "lấy từ phiên"). Trước khi spec demo được code, `ghiNhanTuPayos` dùng `Clock` hiện có (prod lệch 0, kết quả như nhau).
2. **Giờ thật** cho: `het_han_luc`, `expiredAt` gửi payOS, chu kỳ đối soát, chống trùng. Tua đồng hồ không được làm QR hết hạn sớm hay muộn.
3. Test quét "cấm lấy giờ trực tiếp" của spec demo phải whitelist các chỗ dùng giờ thật trong gói `payos/`.
4. Mặc định trên `ma_bien_lai` dùng SQL `CURRENT_DATE` (V26) — spec demo đã định chuyển các chỗ này; payOS không thêm chỗ mới.
5. Lệnh "xoá một tổ chức theo thứ tự khoá ngoại" của spec demo phải xoá thêm 3 bảng payOS (giao dịch → yêu cầu → cấu hình).
6. Một kênh payOS chỉ có **một** webhook URL → không dùng chung khoá giữa prod và `demo.lumor.id.vn`. Đề xuất: bản demo không đặt `ARDO_PAYOS_MASTER_KEY` (chỉ VietQR); thanh toán thật chỉ ở tổ chức mẫu trên prod.
7. Hai nhánh cùng thêm migration: ai merge sau đổi sang số kế tiếp.

## Không làm

- Hoàn tiền, chi hộ (payouts), hoá đơn điện tử của payOS; iframe/redirect sang trang payOS; nới CSP.
- Tự động ghi tiền vào hoá đơn thay thế khi hoá đơn cũ đã huỷ (để Chủ xử lý tay).
- Xoay vòng khoá chủ tự động (đổi khoá chủ = Chủ dán lại khoá payOS).
- Thanh toán payOS cho tiền cọc, khoản ngoài hoá đơn.
- Gửi email/SMS khi nhận tiền (chỉ thông báo trong app).

## Rủi ro

- Tài liệu payOS lệch nhau (giới hạn `description` 9 vs 25; chữ ký mẫu JSON sai; `status`/`transactions` chưa mô tả đủ). Giảm: lấy mức chặt, vector tự tính, thử 2.000 đ thật trước khi mở cho khách.
- "Kiểm tra kết nối" ghi đè webhook URL nếu kênh payOS của Chủ đang dùng cho app khác. Giảm: câu cảnh báo trên màn + khuyên tạo kênh riêng cho Lumor.
- Mất `ARDO_PAYOS_MASTER_KEY` → mọi cấu hình không giải mã được. Giảm: guard khởi động + ghi chép nơi cất.
- Rate limit đang ở bộ nhớ một máy (nợ cũ) — đủ cho một VM.
- Tiền về lúc hoá đơn đã huỷ cần người xử lý; nếu Chủ không đọc thông báo thì sổ lệch với ngân hàng. Giảm: trạng thái "Cần xử lý" hiện ở đầu màn Thu tiền.

## Cần Chủ tịch chốt (trả "duyệt" = lấy hết đề xuất)

1. **Trả thừa / trả trùng với tiền mặt**: tiền payOS về khi hoá đơn đã đủ → (a) tự ghi và thành **số dư** trừ vào hoá đơn sau, báo Chủ/QL — *đề xuất*, vì tiền đã nằm trong TK chủ nhà, từ chối cũng không trả lại được; (b) giữ ở "Cần xử lý" chờ Chủ duyệt.
2. **Thời hạn QR payOS**: 30 phút, hết thì bấm tạo lại — *đề xuất* (giảm rủi ro trả vào QR cũ khi số nợ đã đổi); hay 24 giờ.
3. **Bản demo `demo.lumor.id.vn`**: không bật payOS, chỉ VietQR; thanh toán thật chỉ ở tổ chức mẫu trên prod — *đề xuất* (một kênh payOS chỉ có một webhook, và người test không chuyển nhầm tiền thật); hay Chủ tịch tạo thêm kênh payOS riêng cho demo.

## Bổ sung 13/12 (đã duyệt)

Áp dụng ở nhánh `feat/payos-v2` (migration `V72__payos_tra_gop.sql`):

1. **Bỏ QR thủ công — chuyển khoản chỉ đi qua payOS**:
   - Gỡ VietQR tĩnh, số tài khoản, nội dung chuyển khoản và nút "Tôi đã chuyển khoản" ở màn khách (`CanTra`) và màn QL/Chủ (`ThuTien`, `FinancePaymentPanel`); xoá `MaQrChuyenKhoan*`, `VietQrPayloadBuilder`, `LienKetMaQrChuyenKhoan`, `ThongTinBaoDaChuyen`, `frontend/src/vietQr.ts`.
   - Không xoá cột/bảng DB; số tài khoản của toà vẫn dùng cho hợp đồng và biên lai; màn QL xử lý báo đã chuyển cũ còn treo vẫn giữ nguyên.
   - Tổ chức chưa bật payOS (`payosBat = false` ở `/api/cong/thanh-toan` và `ThongTinToaNha`):
     - Khách thấy câu hướng dẫn: *"Chủ nhà chưa bật thanh toán online — vui lòng thanh toán trực tiếp cho quản lý."*
     - Chủ thấy banner *"Bật thanh toán tự động"* dẫn tới `/thanh-toan-tu-dong`.
2. **Ghi thu tay — ưu tiên QR payOS, tiền mặt là lựa chọn phụ**:
   - Khi tổ chức bật payOS, ngăn thu tiền mặc định ở chế độ **QR payOS**; ghi tay là lựa chọn phụ (mặc định tiền mặt).
   - Ghi tay phương thức `CHUYEN_KHOAN` là ca ngoại lệ, bắt buộc nhập lý do **≥ 10 ký tự** (kiểm tra ở cả frontend và `ThanhToanService.ghiNhan`, lưu vào `NHAT_KY_THAO_TAC.ly_do`). `ThanhToanService.ghiNhanTuPayos` không bị ảnh hưởng.
3. **Trả gộp nhiều tháng — một QR payOS cho nhiều hoá đơn cùng hợp đồng**:
   - Bảng nối `YEU_CAU_PAYOS_HOA_DON` (`yeu_cau_id`, `hoa_don_id`, `to_chuc_id`, `so_tien_phan_bo`, `da_phan_bo`); chuyển dữ liệu yêu cầu V69 cũ sang bảng nối; cập nhật `xoa_to_chuc` xoá bảng nối trước khi xoá yêu cầu.
   - API mới: `POST /api/cong/payos/gop` (khách) và `POST /api/toa-nha/{toaNhaId}/payos/gop` (Chủ/QL), rate-limit 20/giờ theo tài khoản; số tiền luôn do server tính; `description` payOS ≤ 9 ký tự.
   - Khi tiền về (webhook hoặc đối soát bù): khoá `HOA_DON FOR UPDATE` theo id tăng dần trong một transaction, phân bổ cho hoá đơn **hạn cũ nhất trước**; phần thừa thành số dư khả dụng; hoá đơn đã huỷ/đã quyết toán chuyển `CAN_XU_LY` + thông báo Chủ; webhook lặp vẫn idempotent theo `(to_chuc_id, ma_giao_dich)`.
   - Frontend: màn khách (`CanTra`) có nút *"Trả tất cả (N tháng) — X ₫"*; ngăn thu tiền QL/Chủ (`ThuTien`) cho chọn nhiều hoá đơn của cùng một khách để tạo một mã QR payOS gộp.
