# Bằng chứng Ticket A — chỉ thu qua QR payOS

Ngày kiểm: 13/12/2026. Nhánh: `feat/qr-only`. Môi trường: Windows, JDK `C:/Users/nthie/.jdks/jdk-24.0.2+12`, Docker Desktop local.

## TDD và kiểm tự động

- Test giao diện hợp đồng quản lý: lần đầu đỏ vì còn nút chuyển hợp đồng sang đã cọc bằng tay; sau khi thay bằng QR payOS, `HopDongThaoTac.test.tsx` xanh (9/9).
- Test `HopDongNguoiThue`: bổ sung test hợp đồng `CHO_KY`, bấm “Tạo QR nộp cọc”, kiểm POST đúng `/api/cong/hop-dong/5/coc/payos`, method POST, Bearer token; xanh (3/3).
- Backend: từ `backend`, `JAVA_HOME=C:/Users/nthie/.jdks/jdk-24.0.2+12 ./gradlew --no-daemon test` — `BUILD SUCCESSFUL`; JUnit XML: 943 tests, 0 failures, 0 errors, 7 skipped.
- Frontend: từ `frontend`, `NODE_OPTIONS=--no-experimental-webstorage npm test` — 85 files, 772 tests passed; `npm run build` — TypeScript/Vite thành công (191 modules).

## Chạy stack demo local

Lệnh:

```sh
docker compose -p lumor-local -f docker-compose.yml -f docker-compose.tu-test.yml up -d --build
docker cp deploy/demo/user-chi-doc.sql lumor-local-postgres-1:/tmp/quyen.sql
docker exec lumor-local-postgres-1 psql -q -U miniapart -d miniapart -f /tmp/quyen.sql
```

Kết quả: build image backend/frontend thành công; cả 3 container `lumor-local-postgres-1`, `lumor-local-backend-1`, `lumor-local-frontend-1` báo `healthy`; `curl -I http://localhost:5173` trả HTTP 200. Stack chạy trên máy local, không kết nối môi trường production. Lệnh kiểm `/actuator/health` trả 404 vì endpoint actuator không được expose; container healthcheck vẫn báo healthy.

## Webhook payOS giả, chữ ký hợp lệ (Testcontainers)

Đã chạy cả bộ backend integration tests với payOS giả cục bộ; helper `webhookBody(...)` ký payload bằng khóa HMAC của fixture, sau đó POST vào `/api/payos/webhook/{maWebhook}`. Không dùng credential hay giao dịch payOS thật.

- Hoá đơn tháng: `PayosIntegrationTest.khachTuTra_qrDungSoNo_webhookLap3Lan_motDongThu_thongBao_bienLaiPdf` — nhận QR và webhook hợp lệ, gửi lặp 3 lần chỉ ghi một giao dịch.
- Quyết toán: `PayosIntegrationTest.hoaDonQuyetToan_qrPayos_webhookTraDu_vaChanSaiHopDongHoacHoaDonCoKy` — nhận QR, webhook ký hợp lệ, hoá đơn quyết toán thanh toán; gửi lặp không ghi trùng.
- Cọc: `PayosIntegrationTest.nguoiThue_taoQrTienCocChoHopDongCuaMinh_vaWebhookGhiSoCoc` và `coc_qrDungPhanConThieu_webhookLapMotGiaoDich_thieuGiuChoKy_duThiDaCoc` — webhook ký hợp lệ ghi sổ cọc, lặp idempotent, trạng thái hợp đồng chỉ `DA_COC` khi đủ cọc.
- Hợp đồng cọc 0: `HopDongIntegrationTest.taoHopDongKhongCoc_khongCanChoQrDeDanhDauDaCoc` — test đỏ trước sửa, sau đó tạo hợp đồng `DA_COC` ngay thay vì mắc ở trạng thái chờ QR; test xanh.

## Điểm lệch / giới hạn

- Review #5 — hoãn theo quyết định đã chốt: seeder demo vẫn gọi service ghi thu trực tiếp để dựng dữ liệu mẫu, không đi qua HTTP. Không mở lại đường thu tay cho người dùng; chuyển seeder sang payOS ở vòng sau.

- Quyết định sản phẩm được ưu tiên khi khác hành vi cũ: endpoint thu tay hoá đơn/cọc bị chặn HTTP 410 sau kiểm tra quyền/phạm vi; `TIEN_MAT` vẫn giữ để đọc lịch sử; dữ liệu cũ không bị xoá. Cọc payOS dùng bảng `GIAO_DICH_COC`, `nguoi_thu_id = NULL` để đánh dấu giao dịch từ webhook.
- Không thử giao dịch bằng tài khoản payOS thật, không deploy, không SSH, không tác động production.
- `/actuator/health` không mở trên port local; dùng healthcheck Compose và `/api/health` qua frontend.
- #2: khi cọc đã đủ, endpoint tạo QR trả `200 DA_COC` không có QR; frontend tải lại hợp đồng, không polling. Không backfill trạng thái bằng migration.
- #3: enum hợp đồng chỉ có một trạng thái kết thúc (`DA_THANH_LY`), không có API hủy hợp đồng riêng. Migration V74 chỉ mở rộng loại đối tượng thông báo thành `HOP_DONG`; không cập nhật/xoá dữ liệu cũ. Thanh lý huỷ link đang chờ hoặc đang nhận một phần; tiền tới muộn được đánh dấu cần xử lý, không lọt vào sổ cọc.

## Review #4 — webhook thật qua ingress stack local, payOS giả lập

Từ root repo trên Windows, với một đường dẫn overlay chưa tồn tại:

```bash
docker compose -p lumor-local -f docker-compose.yml -f docker-compose.tu-test.yml build backend
node docs/plans/qr-only-local-smoke.mjs 'C:/Users/nthie/AppData/Local/hermes/profiles/bot-nthieuu/cache/scratch/qr-only-payos-smoke.yml'
```

Backend image build thành công (`sha256:ed8f67de01506862d719fd2b6461bfb2e4ca902ab68d8a026051f4a83de61caa`). Script thay container backend bằng image vừa build, cài khóa fixture tạm qua overlay, đặt gateway trỏ vào loopback không có dịch vụ (không gọi payOS thật), tạo các dòng yêu cầu mẫu bằng `psql` và gửi hai POST có cùng chữ ký hợp lệ qua `127.0.0.1:5173/api/payos/webhook/{maWebhook}` cho mỗi khoản. Sau đó script đọc lại `PAYOS_GIAO_DICH`, `YEU_CAU_THANH_TOAN_PAYOS` và sổ thu trực tiếp từ PostgreSQL; tất cả assert pass.

| Khoản | ID local / orderCode | HTTP | DB sau hai lần gửi |
|---|---|---|---|
| Hoá đơn tháng | HD `493` / `100001` | `200/200` | `DA_THANH_TOAN`, đúng 1 dòng `THANH_TOAN` 41.000 đ |
| Hoá đơn quyết toán | HD `494` / `100002` | `200/200` | `DA_THANH_TOAN`, đúng 1 dòng `THANH_TOAN` 52.000 đ |
| Cọc | HĐ `133` / `100003` | `200/200` | `DA_COC`, đúng 1 dòng `THU_COC` 3.000.000 đ |
| Cọc gia hạn | HĐ `134 → 135` / `100004` | `200/200` | Cọc cũ 3.000.000 đ giữ nguyên; HĐ mới `DA_COC`, đúng 1 dòng `THU_COC` 500.000 đ |

DB có đúng 4 giao dịch từ fixture `QR74-731a6bbc0b`, đều `DA_GHI/WEBHOOK`; cả 4 yêu cầu `DA_NHAN`. Flyway V74 thành công. Cả 3 container báo healthy sau khi backend trở về cấu hình local mặc định. Chỉ cấu hình payOS giả lập mới tạo được gỡ; các dòng thu fixture giữ lại để đối chiếu. Lượt này không thử API gateway tạo QR thật; tính đúng phần chênh của lệnh tạo QR có regression test backend riêng.

## Gate review

- #1: QR gia hạn tính 500.000 đ nhưng webhook trước sửa để hợp đồng ở `CHO_KY`; sau sửa webhook chuyển `DA_COC`. Fixture `GiaHanHopDongIntegrationTest` dọn giao dịch cọc trước hợp đồng để hết lỗi FK; giữ nguyên assertion quyền Thợ trả 403.
- #2, #3, #6, #7, #8: regression test đã ghi nhận trạng thái/hành vi sai trước sửa. #9 là refactor không đổi hành vi: characterization test giữ 403 (Thợ), 404 (khác tổ chức), 410 (QL đúng phạm vi).
- Backend lượt đầu: 947 test, 938 pass, 2 fail, 7 skip. Hai test `NgayNghiepVuIntegrationTest` cộng UTC+7 lần thứ hai vì SQL giả định JVM ghi `Timestamp` ở UTC; Windows thực tế ghi theo zone JVM. Sửa cách diễn giải timestamp trong test theo `ZoneId.systemDefault()`, giữ nguyên assertion ngày nghiệp vụ và không đổi mã production. Chạy riêng lớp này sau sửa: `BUILD SUCCESSFUL`.
- Backend lượt cuối: `JAVA_HOME=C:/Users/nthie/.jdks/jdk-24.0.2+12 ./gradlew test` → `BUILD SUCCESSFUL` (9m49s). JUnit XML: 947 tổng, **940 pass, 0 fail, 0 error, 7 skip**. Test 403 khi Thợ gia hạn, webhook cọc gia hạn và ca cọc đến muộn đều pass.
- Frontend: `NODE_OPTIONS=--no-experimental-webstorage npm test` → 85 file, 773 pass, 0 fail; `npm run build` thành công. Vite có cảnh báo chunk >500 kB. Rà `git grep` xác nhận `TIEN_MAT`/“Tiền mặt” chỉ còn ở lịch sử và phần Thợ.
