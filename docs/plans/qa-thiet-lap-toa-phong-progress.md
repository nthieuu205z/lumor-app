# QA Lane A — thiết lập, toà và phòng

Phạm vi: issue #5, comment 7667437560 (chỉ đọc nội dung; không tải test.docx), base `994be74`, branch `fix/qa-thiet-lap-toa-phong`. Không sửa thu tiền, Control/payOS, sửa chữa/thông báo; không push/deploy.

## Checkpoint 1 — mục 1–3
- Thiết lập giữ bản nháp khi lùi bước, giữ phòng đã lưu; chỉnh toà đã lưu qua PUT, không POST lại. Đổi token làm mới wizard. Lỗi tải không được coi là tổ chức chưa có toà.
- Chủ một toà: “Chủ nhà”; QL giữ “được phân công”. Hồ sơ toà cho Chủ/QL mở lại form phòng hiện có, ghim đúng ID được API cho phép, không fallback sang toà khác; QTHT vẫn chỉ đọc.
- FE Node 26.14.0, `NODE_OPTIONS=--no-experimental-webstorage`: red 6/45 ở 4 file đúng các điểm thiếu; green 232/232 ở 7 file (ThietLap, toaDangChon, DanhMucPhong, HoSoToa360, dinhTuyen, designComponents, App); `npm run build` và `git diff --check` đạt. jsdom cảnh báo điều hướng, Vite cảnh báo kích thước chunk. Chưa chụp UI, chưa kiểm HTTP thật cho quyền thêm phòng.

## Còn lại
- Mục 4–5, BE focused, chụp và mở ảnh headless, ghi đúng viewport/kết quả. Dev server riêng đang dùng 127.0.0.1:5315 (`proc_b7b7319dd830`).
