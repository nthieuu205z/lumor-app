# Spec thi công Lumor V4: chỉ thu qua QR + giao diện V4

Trạng thái: **bản nháp, chờ Chủ tịch duyệt 1 lần.** Chưa sửa code app.
Nguồn: bản thiết kế đã duyệt `docs/design/lumor-v4/` (prototype, `design-system.md`). Các quyết định Chủ tịch chốt ngày 13/12/2026:

1. Mọi khoản **người thuê** trả (hoá đơn tháng, hoá đơn quyết toán, tiền cọc) chỉ đi qua **QR payOS**. Không tiền mặt.
2. **Bỏ hẳn** "chuyển khoản ngoại lệ" (ghi tay kèm lý do).
3. Tổ chức **chưa bật payOS thì không thu được tiền**. Màn thu tiền chỉ hướng dẫn bật.
4. **Tiền công trả cho Thợ giữ nguyên** (vẫn có Tiền mặt / Chuyển khoản / Không thu phí).
5. Giao diện V4 duyệt cả 4 đề xuất trong README: gom Tổng quan vào Báo cáo, mặc định xem 6 tháng, việc khẩn lên đầu trên điện thoại của Chủ, Thu tiền mở QR trước.

Chia 2 ticket, mỗi ticket một nhánh riêng và một PR riêng. **Ticket A làm trước** vì nó đổi luật tiền. Ticket B chỉ đổi giao diện.

---

## Ticket A: chỉ thu qua QR payOS (nhánh `feat/qr-only`)

### A1. Backend: chặn ghi tay
| Chỗ | Đổi |
|---|---|
| `POST /api/toa-nha/{t}/ky-thanh-toan/{k}/hoa-don/{id}/thanh-toan` (`HoaDonController` → `ThanhToanService.ghiNhan`) | Trả `410 Gone` hoặc `403` kèm thông báo "Chỉ thu qua QR payOS". Giữ nguyên `ghiNhanTuPayos` (webhook và đối soát dùng). |
| `POST /api/hop-dong/{id}/hoa-don-quyet-toan/{hd}/thanh-toan` (`ghiNhanHoaDonQuyetToan`) | Chặn như trên. Hoá đơn quyết toán trả qua payOS (xem A2). |
| `POST /api/hop-dong/{id}/giao-dich-coc` (`GiaoDichCocService.thuCoc`) | Chặn khi người gọi là người dùng (chiều **thu**). Chiều **hoàn cọc / khấu trừ** khi quyết toán là tiền chi ra, giữ nguyên. |
| `POST /api/hop-dong/{id}/nhan-coc` (CHO_KY → DA_COC bằng tay) | Bỏ bấm tay. Trạng thái tự chuyển khi tiền cọc payOS về đủ (A2). |
| `ThanhToanService`: hằng `LY_DO_GHI_TAY_*`, nhánh `lyDo` | Xoá. `HinhThucThanhToan.TIEN_MAT` **giữ trong enum** để đọc dữ liệu cũ. |
| Bút toán đối ứng `POST /api/thanh-toan/{id}/doi-ung` | Giữ (sửa sai, không phải thu tiền). |

Dữ liệu cũ có `TIEN_MAT` hoặc `lyDo` vẫn đọc, hiển thị và in PDF bình thường. Không migration xoá dữ liệu.

### A2. Backend: payOS cho tiền cọc và hoá đơn quyết toán
- **Hoá đơn quyết toán** là hoá đơn không có kỳ (`ky_id` null). Endpoint payOS hiện tại cần `kyId` trong path. Thêm `POST /api/hop-dong/{id}/hoa-don-quyet-toan/{hd}/payos`, dùng lại `YeuCauThanhToanPayosService` và bảng `YEU_CAU_PAYOS_HOA_DON`.
- **Tiền cọc**: migration `V73__payos_coc.sql` thêm `hop_dong_id BIGINT NULL REFERENCES HOP_DONG(id)` vào `YEU_CAU_THANH_TOAN_PAYOS`. Thêm CHECK: một yêu cầu thuộc **hoặc** hoá đơn **hoặc** hợp đồng. Thêm `POST /api/hop-dong/{id}/coc/payos`: số tiền = cọc thoả thuận trừ phần cọc đã thu.
- `PayosXuLyService` (webhook) và `PayosDoiSoatService`: yêu cầu có `hop_dong_id` thì ghi `GIAO_DICH_COC` (người thu = null, giống `ghiNhanTuPayos`). Cọc đủ và hợp đồng đang `CHO_KY` thì chuyển `DA_COC`, ghi nhật ký. Dùng cùng luật chống ghi trùng theo orderCode như hoá đơn.
- Cập nhật hàm `xoa_to_chuc` (V71/V72) để xoá cả yêu cầu payOS gắn hợp đồng.
- Tổ chức chưa bật payOS: các endpoint tạo QR trả `409` với thông báo "Tổ chức chưa bật payOS". Đúng hành vi hiện có, thêm test.

### A3. Frontend
| File | Đổi |
|---|---|
| `ThuTien.tsx` (ngăn Ghi thu) | Bỏ tab "Ghi tay", ô Hình thức, ô Lý do. Chỉ giữ QR (chọn nhiều hoá đơn trả gộp). Chưa bật payOS: hiện câu hướng dẫn. Chủ có thêm link `/thanh-toan-tu-dong`. |
| `FinancePaymentPanel.tsx` | Bỏ khối "Ghi thu tay". Thông báo dòng 73 đổi thành "Tổ chức chưa bật payOS nên chưa thu được tiền". Lịch sử vẫn hiện nhãn "Tiền mặt" cho bản ghi cũ. |
| `HopDongThaoTac.tsx` | Nút "Nhận cọc" đổi thành "Tạo QR thu cọc" (gọi A2). Trạng thái tự cập nhật khi tiền về: dùng chung cơ chế polling của `QrPayos.tsx`. Dòng 1477 (`<option TIEN_MAT>` ở phương thức thanh toán trong hợp đồng) chỉ còn Chuyển khoản qua QR. |
| `financeApi.ts` | Xoá `collectDeposit` và phần thu tay của `PaymentCommand`. Thêm hàm gọi 2 endpoint payOS mới. |
| Người thuê (`QrPayos.tsx`, màn Cần trả) | Chưa bật payOS: "Chủ nhà chưa bật thanh toán QR". Bỏ "trả trực tiếp cho quản lý". Có QR trả cọc khi hợp đồng đang chờ cọc. |
| **Không đổi** | `QuanLyBaoGiaVaThanhToan.tsx`, `ThoChiPhi.tsx`, `ThoCongViec.tsx`, `workerDashboardApi.ts` (tiền công Thợ). |

### A4. Test và nghiệm thu A
- Backend: test cho từng endpoint bị chặn (trả đúng mã lỗi, không ghi gì vào DB). Webhook cọc: ghi đúng 1 lần dù webhook lặp; cọc đủ thì chuyển DA_COC; cọc thiếu thì giữ CHO_KY. Hoá đơn quyết toán trả qua payOS. Tổ chức chưa bật payOS trả 409. Hợp đồng/hoá đơn cũ có TIEN_MAT vẫn đọc được.
- Toàn bộ test hiện có xanh, trừ test thu tay: các test đó **sửa** để kiểm luật mới, không xoá cho qua.
- Chạy thật trên stack demo local, dùng payOS sandbox hoặc giả webhook có chữ ký đúng (giống test payOS v2), cho cả 3 khoản: hoá đơn tháng, hoá đơn quyết toán, cọc.
- `grep` toàn `frontend/src` (trừ test và nhánh Thợ) không còn chữ "Tiền mặt" ở chỗ nhập liệu.

---

## Ticket B: giao diện V4 (nhánh `feat/ui-v4`, làm sau khi A gộp)

Bám `design-system.md` và prototype. **Không đổi API hay quyền.**

1. **Token**: đổi giá trị các biến `--ma-*` theo bảng ánh xạ trong `design-system.md`, giữ tên biến. Sáng và tối.
2. **Font**: Inter tự host (woff2 + giấy phép OFL) thay IBM Plex Sans và Be Vietnam Pro. Gỡ `@font-face` và file font cũ. Số liệu dùng `tabular-nums`.
3. **Biểu đồ**: viết lại `frontend/src/design/charts/*` theo luật trong `design-system.md`: tiêu đề là câu hỏi, số chính và chênh lệch so kỳ trước, 3–4 vạch kẻ, nhãn rút gọn, giá trị cột cuối ghi trên biểu đồ, tooltip, đọc được ở 390px. Bỏ `Gauge`. Tháng thiếu dữ liệu ghi "chưa có số", không để trống.
4. **Menu / shell**: sidebar nhóm theo việc cho từng vai, theo prototype. Thợ và Người thuê có thanh điều hướng đáy trên điện thoại. `dinhTuyen.ts` giữ nguyên quyền. Tổng quan gom dưới Báo cáo, đường dẫn cũ vẫn mở được.
5. **8 màn đã thiết kế**: Chủ Hôm nay / Báo cáo / Điện nước, QL Hôm nay / Thu tiền, Thợ Việc của tôi, Người thuê Cần trả, QTHT Nền tảng. Các màn khác chỉ ăn token, font và shell mới. Vẽ lại chi tiết các màn đó ở vòng sau.

### Nghiệm thu B
- Ảnh app thật (stack demo) của 8 màn × 1440 sáng/tối + 390, đặt cạnh ảnh prototype trong `compare.html`. Em tự soát từng ảnh trước khi gửi Chủ tịch.
- Font thực tế là Inter. 0 lỗi console. Không cuộn ngang ở 390. Tương phản chữ ≥ 4.5. Mỗi trang đúng 1 `h1`.
- `npm test` và `npm run build` xanh. Các guard token và repo-guard hiện có xanh.

---

## Cách chạy và bàn giao
- Mỗi ticket chạy trong session mới qua handoff. Sonnet 5.5 medium code và test. Opus 5.5 medium review diff. Tester không sửa file.
- Mỗi ticket: PR vào `main`, Chủ tịch bấm Merge. Deploy demo (`demo.lumor.id.vn`) trước, Chủ tịch thử, rồi mới deploy prod.
- Prod: trước khi deploy Ticket A, kiểm mọi tổ chức trên prod đã bật payOS. Tổ chức nào chưa bật sẽ **không thu được tiền** sau khi deploy, nên báo Chủ tịch danh sách trước.

## Ngoài phạm vi
- Hoàn cọc cho người thuê qua chuyển khoản tự động (vẫn ghi nhận chiều chi như hiện tại).
- Đổi luồng tiền công Thợ.
- Vẽ chi tiết các màn ngoài 8 màn.
