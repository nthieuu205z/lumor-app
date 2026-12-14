# Handoff — Ticket A: chỉ thu qua QR payOS (nhánh `feat/qr-only`)

Spec đã được Chủ tịch duyệt ngày 13/12/2026: [`docs/design/lumor-v4/SPEC-thi-cong.md`](../design/lumor-v4/SPEC-thi-cong.md), mục **Ticket A** (A1–A4). Đọc hết spec trước khi làm. Bối cảnh payOS v2: `docs/plans/2026-12-13-payos-v2-handoff.md`, `docs/specs/2026-12-12-payos-thanh-toan-tu-dong.md`.

## Hợp đồng thi công
- Repo `C:/Users/nthie/Documents/PRJ/lumor-app`, nhánh `feat/qr-only` (đã tạo từ `design/v4-qr-only`). Chỉ commit trên nhánh này, **không push, không merge, không deploy**. Main session sẽ review rồi mở PR.
- Commit nhỏ theo bước (A1, A2, A3), message tiếng Việt.
- TDD: viết hoặc sửa test cho luật mới **trước**, chạy thấy đỏ, rồi sửa code cho xanh.
- Không đổi phần Thợ: `QuanLyBaoGiaVaThanhToan.tsx`, `ThoChiPhi.tsx`, `ThoCongViec.tsx`, `workerDashboardApi.ts`, `suachua/*`.
- Không xoá dữ liệu cũ. `HinhThucThanhToan.TIEN_MAT` giữ trong enum để đọc bản ghi cũ.
- Migration mới chỉ thêm (`V73__payos_coc.sql`). Cập nhật `xoa_to_chuc` bằng `CREATE OR REPLACE` trong chính V73.
- Test thu tay cũ phải **sửa** để kiểm luật mới, không được xoá cho qua.

## Lệnh kiểm
- Backend: `cd backend && ./gradlew test`. Docker đang chạy, Testcontainers dùng được.
- Frontend: `cd frontend && npm ci && npm test && npm run build`.
- Chạy thật: stack demo local theo `docs/huong-dan-chay-local.md`. Giả webhook payOS có chữ ký đúng như các test payOS v2, cho 3 khoản: hoá đơn tháng, hoá đơn quyết toán, cọc. Ghi lệnh và kết quả vào `docs/plans/qr-only-evidence.md`.
- `git grep -n "TIEN_MAT\|Tiền mặt" -- frontend/src ':!*.test.*'`: chỉ còn ở nhánh Thợ và chỗ hiển thị lịch sử.

## Báo cáo cuối (≤40 dòng)
Danh sách commit, kết quả lệnh test (số test pass/fail), các điểm lệch khỏi spec và lý do, phần chưa làm được.
