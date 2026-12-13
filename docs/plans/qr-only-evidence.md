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
- “Chạy thật” ở đây là stack demo local + webhook payOS giả có chữ ký được kiểm trong Testcontainers. Chưa thử tạo giao dịch với tài khoản payOS thật, không deploy, không SSH, không tác động production.
- `/actuator/health` không mở trên port local; dùng trạng thái healthcheck của Compose và HTTP 200 ở frontend làm smoke check.
- Cần xử lý riêng trước khi gộp: đường gia hạn có thể yêu cầu phần chênh cọc, trong khi QR cọc hiện tính từ tổng cọc trên hợp đồng mới; chưa có kiểm thử/demo xác nhận phần cọc chuyển tiếp từ hợp đồng cũ. Không coi trường hợp gia hạn đã nghiệm thu trong Ticket A này.
