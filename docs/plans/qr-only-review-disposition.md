# Ticket A — Review Opus (commit 9e9cc02) và quyết định xử lý

| # | Mức | Xử lý |
|---|---|---|
| 1 | P0 | **Sửa.** Gia hạn: "đã thu" của hợp đồng gia hạn cộng cả cọc đã thu của hợp đồng trước (cùng phòng + người thuê, nối tiếp); `tien_coc` mới = cọc cũ + `tienCocCanThu`. Test gia hạn có tăng giá: QR chỉ đòi phần chênh; không tăng giá → không đòi gì và tự sang DA_COC. |
| 2 | P1 | **Sửa.** `taoCoc`: `conThieu<=0` và hợp đồng đang `CHO_KY` → chuyển `DA_COC` + nhật ký (không 409). Không viết UPDATE dữ liệu trong migration. |
| 3 | P1 | **Sửa.** Tiền cọc về khi hợp đồng không còn CHO_KY/DA_COC/HIEU_LUC → ghi `PAYOS_GIAO_DICH` CAN_XU_LY + thông báo Chủ/QL, giống nhánh hoá đơn; huỷ QR cọc đang chờ khi thanh lý/huỷ hợp đồng; thông báo "đã nhận cọc". |
| 4 | P1 | **Sửa.** Bắn webhook có chữ ký vào stack local đang chạy cho 3 khoản (hoá đơn tháng, quyết toán, cọc) + 1 ca gia hạn; ghi lệnh + kết quả DB vào `qr-only-evidence.md`. |
| 5 | P2 | **Deferred** — seeder demo vẫn gọi service thu tay trực tiếp (không qua HTTP, không phải lỗ hổng). Ghi điểm lệch có chủ đích vào evidence; chuyển seeder sang payOS ở vòng sau. |
| 6 | P2 | **Sửa.** Dùng lại QR cọc đang chờ của hợp đồng, không lọc theo người tạo. |
| 7 | P2 | **Sửa.** Javadoc + nhật ký khi hợp đồng cọc 0 tạo thẳng DA_COC. |
| 8 | P2 | **Sửa.** Kiểm quyền trước / 403 khi người gọi null. |
| 9 | P2 | **Sửa.** Bỏ kiểm vai trò lặp trong controller. |

Ghi chú môi trường: frontend trên Node 26 phải chạy `NODE_OPTIONS=--no-experimental-webstorage npm test` (main cũng đỏ nếu thiếu cờ — lỗi môi trường có sẵn, không do Ticket A).
