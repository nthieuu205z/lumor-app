# Handoff — thi công "Bản demo điều khiển thời gian"

Dán file này vào session MỚI. Chủ tịch đã duyệt spec + cho chạy hết plan, không cần hỏi lại duyệt.

## Nguồn
- Spec (đã duyệt, AC1–AC9): `docs/specs/2026-12-12-demo-dieu-khien.md`
- Plan: `docs/plans/2026-12-12-demo-dieu-khien-plan.md` (5 lô, bảng song song, lệnh kiểm chuẩn, bảng AC → bằng chứng)
- Mã mẫu đã chạy xanh (12/12 test, 14 guard bị bắt khi gỡ): `docs/plans/demo-dieu-khien-ma-mau/`
- Repo: `C:/Users/nthie/Documents/PRJ/lumor-app`, nhánh tích hợp `feat/demo-dieu-khien` (tách từ `main` @ commit chứa plan này). Mỗi lô một nhánh con `demo/loN-…` gộp vào nhánh tích hợp; xong hết + nghiệm thu mới gộp `main`.

## Cách chạy (luật Chủ tịch)
- Opus 5.5 medium (`reviewer`) = điều phối + review, không tự code. Sonnet 5.5 medium (`coder`) code + test đúng task trong plan. Tester chỉ đọc, cấm sửa file. Không dùng Fable.
- Song song theo bảng "Chia lô": Lô 1 ∥ Lô 3 ∥ Task 5.1; Lô 2 và Lô 4 sau Lô 1; Task 4.4 chờ 2.3. Worktree riêng cho từng lô chạy song song (báo Chủ tịch 1 dòng khi tạo).
- Mỗi thao tác git báo 1 dòng kèm giải thích ngắn; cuối buổi có mục "git 5 phút".

## Điểm dừng phải hỏi Chủ tịch
- Task 5.2 đo RAM VM `miniapart`: tổng mem_limit ~1720/1740 MiB — thiếu thì DỪNG, báo giá nâng máy, chờ duyệt (tốn tiền).
- Bước Share máy `miniapart` cho email Tailscale từng bạn: tay Chủ tịch bấm; gửi công thức bấm + link.
- Đụng VM prod (`ardo-prod`, `ardo-edge`): chỉ những bước plan Lô 5 ghi; không đổi đồng hồ/dữ liệu/cổng của prod (AC8).

## Coi chừng
- Nhóm (Đức) đẩy `main` thường xuyên: trước mỗi lô `git fetch` + kiểm số Flyway V69/V70 còn trống; bị chiếm thì đổi số và sửa plan.
- Không in/ghi secret, không `cat` `.env`/compose có mật khẩu. Mật khẩu hộp cát chỉ để ở file vận hành trên server (AC9).
- "Xong" = AC1–AC9 có bằng chứng thật (test xanh + ảnh 1440/390 + curl ngoài tailnet 404 + DBeaver từ tailnet), full suite backend + frontend xanh. Báo cuối: Đã làm gì / Còn gì / Đề xuất + checklist "thử 30 giây thấy gì".
