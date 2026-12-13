# Handoff cho Đức — payOS v2 (bỏ QR thủ công, ghi tay tiền mặt, trả gộp)

Nhánh: `feat/payos-v2` (tách từ `main` @266af73). Code **đang dở, chưa test**. Commit đầu là WIP của Sonnet, đọc diff trước khi làm tiếp.
Spec gốc: `docs/specs/2026-12-12-payos-thanh-toan-tu-dong.md` (payOS v1 đã chạy trên prod). Tài liệu này là phần bổ sung đã được Chủ tịch duyệt ngày 13/12.

## Chủ tịch đã chốt (bắt buộc)

1. **Bỏ QR thủ công: chuyển khoản chỉ đi qua payOS.**
   - Gỡ VietQR tĩnh, số TK + nội dung CK ở màn khách (`CanTra`) và màn QL (`ThuTien`, `FinancePaymentPanel`).
   - Gỡ nút khách "Tôi đã chuyển khoản". Màn QL xử lý các báo đã chuyển cũ còn treo thì **giữ lại**.
   - **Không xoá** cột/bảng DB. Số TK của toà vẫn dùng cho hợp đồng/biên lai.
   - Tổ chức chưa bật payOS:
     - Khách thấy câu "Chủ nhà chưa bật thanh toán online — vui lòng thanh toán trực tiếp cho quản lý".
     - Chủ thấy banner "Bật thanh toán tự động" dẫn tới `/thanh-toan-tu-dong`.
   - QL phải biết trước tổ chức đã bật payOS chưa: thêm cờ `payosBat` vào một API QL đã có sẵn.
2. **Ghi thu tay: ưu tiên QR payOS, tiền mặt là lựa chọn phụ.**
   - Ghi tay phương thức chuyển khoản thì **bắt lý do ≥ 10 ký tự**. Backend tự kiểm trong `ThanhToanService.ghiNhan`.
   - `ghiNhanTuPayos` không bị ảnh hưởng.
3. **Trả gộp nhiều tháng: một QR payOS cho nhiều hoá đơn còn nợ của cùng một hợp đồng.**
   - Khách: màn Cần trả có nút "Trả tất cả (N tháng) — X đ".
   - QL: ở màn thu theo người, chọn nhiều hoá đơn của một khách rồi tạo một QR.
   - Số tiền do server tính. Tiền về chia cho hoá đơn **hạn cũ nhất trước**. Khoá `FOR UPDATE` theo id tăng dần, mọi bước nằm trong **một** transaction. Phần thừa thành số dư.
   - Hoá đơn đã huỷ, bị thay thế hoặc đã trả trong lúc chờ thì theo luật cũ (`CAN_XU_LY` hoặc số dư).
   - Webhook gửi lặp hoặc đối soát chạy song song thì vẫn chỉ ghi một lần. `description` payOS ≤ 9 ký tự.

## Đã làm (WIP, chưa chạy test)

- Backend:
  - Gỡ `MaQrChuyenKhoan*`, `VietQrPayloadBuilder`, `LienKetMaQrChuyenKhoan`, `ThongTinBaoDaChuyen` và test của chúng.
  - Sửa `PayosRepository`, `PayosXuLyService`, `YeuCauThanhToanPayosService/Controller` để hỗ trợ trả gộp.
  - Thêm `payosBat` vào `ThongTinToaNha`.
- Migration `V72__payos_tra_gop.sql`:
  - Thêm bảng nối `YEU_CAU_PAYOS_HOA_DON`.
  - Chuyển dữ liệu yêu cầu V69 cũ sang bảng nối.
  - `CREATE OR REPLACE xoa_to_chuc` để xoá bảng nối.
- `PayosIntegrationTest`: thêm khoảng 150 dòng test trả gộp, **chưa chạy**.
- Frontend: mới sửa `managementApi.ts`. **Phần UI chưa làm.**

## Còn phải làm

1. Đọc lại diff backend và chạy test. Sửa đến khi xanh.
2. Frontend:
   - Gỡ VietQR/số TK/"Tôi đã chuyển khoản" khỏi `CanTra`, `ThuTien`, `FinancePaymentPanel`. Xoá `vietQr.ts` nếu không còn ai dùng.
   - Thêm câu hướng dẫn khi `payosBat=false` và banner cho Chủ.
   - Thêm nút trả gộp cho khách và chọn nhiều hoá đơn ở màn QL.
   - Đặt QR payOS làm mặc định. Ghi tay chuyển khoản phải bắt lý do.
3. Test bắt buộc:
   - BE: gộp 3 hoá đơn trả đủ thì cả 3 `DA_THANH_TOAN`.
   - BE: trả thiếu thì chia hoá đơn cũ nhất trước.
   - BE: một hoá đơn đã thu tiền mặt trong lúc chờ thì phần đó vào số dư.
   - BE: webhook gửi lặp thì chỉ ghi 1 lần.
   - BE: khách gộp hoá đơn của người khác thì 404/400. QL gộp hoá đơn của toà không phụ trách thì 403/404.
   - BE: ghi tay chuyển khoản thiếu lý do thì 400.
   - BE: migrate dữ liệu V69 cũ đúng.
   - FE: không còn VietQR/số TK; `payosBat=false` hiện câu hướng dẫn; nút trả gộp hiện đúng tổng; chuyển khoản tay bắt lý do.
4. Chụp ảnh 390 + 1440 (khách trả gộp, khách khi chưa bật payOS, màn Thu tiền QL) vào `docs/saas/evidence/payos-v2/`. Có mock sẵn ở `docs/saas/evidence/payos/mock-fetch.js`.
5. Thêm mục "Bổ sung 13/12 (đã duyệt)" vào cuối spec payOS.

## Chạy

- Backend full (~22 phút, nên chạy nền):
  `cd backend && ./gradlew test --continue`
  Nếu không có Docker local, xem `docs/huong-dan-chay-local.md` (Postgres local).
- Frontend:
  `cd frontend && npx tsc -b && npx vitest run && npm run build`
  Node ≥ 25 thì cần `NODE_OPTIONS=--no-experimental-webstorage`.
- Mốc test hiện tại trên `main`: BE 880 + test demo của Đức; FE 781+.

## Luật

- Không gọi payOS thật trong test (đã có server giả `HttpServer` trong `PayosIntegrationTest`).
- Không in khoá ra log hay commit.
- Không sửa migration cũ. Migration mới lấy số kế tiếp, hiện là V72.
- Ngày thu lấy theo đồng hồ nghiệp vụ của tổ chức. Hạn QR và đối soát dùng giờ thật. Whitelist test giờ trực tiếp nếu cần.
- Xong thì mở **PR vào `main`**. Chủ tịch duyệt (CODEOWNERS), sau đó bên vận hành sao lưu và deploy. **Không tự deploy prod.**
