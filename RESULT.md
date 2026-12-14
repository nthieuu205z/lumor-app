# Lumor — Kết quả review Người thuê

## Bản đã duyệt

- Nhánh `feat/nguoi-thue-tach-ho-so`, gốc demo `15bb915`. HEAD lúc bắt đầu: `367843f`; không có thay đổi tracked. Giữ nguyên `BRIEF.md` và không đưa `resume-run/` vào commit.
- `d75a507`: tách nhóm theo hợp đồng thuộc phạm vi xem; giữ nhóm qua Back; tìm tên/SĐT phía client; khóa nhóm nếu thiếu hợp đồng; link thao tác và điền sẵn người khi tạo hợp đồng.
- `367843f`: tab nhóm, bộ lọc có số đếm và tổng nợ, căn phải cột tiền, thẻ mobile hai cột.

## Phát hiện và sửa

1. **SĐT `+84`:** số lưu dạng quốc tế có thể hiện dạng `0…`, nhưng gõ chính số đang hiện hoặc gõ dở từ `+84` lại mất dòng. Dùng lại cách chuẩn hóa số của app, vẫn giữ tìm theo chữ số gốc. Test hồi quy đỏ trước, xanh sau.
2. **Back/Forward:** nếu mở danh sách bằng URL có mã tòa A, đổi sang tòa B ở sidebar rồi chuyển nhóm, Forward có thể áp lại tòa A. Loại riêng `nhom` khỏi query gửi vào provider từ màn Người thuê; link chọn tòa và các màn khác giữ nguyên. Test hồi quy đỏ trước, xanh sau; Chrome headless cũng tái hiện và xác nhận hết lỗi.
3. **Mobile 390 px:** class `.nt-bang` trùng với bảng khác, làm ô lưới nhận chiều cao tối thiểu ngoài ý muốn. Đổi class riêng, không sửa CSS dùng chung. Thẻ chờ ký trong ảnh app cũ cao khoảng 139 px; fixture cùng kiểu thẻ sau sửa đo 81 px, mẫu duyệt 82 px. Nút vẫn 44 px, không tràn ngang. Desktop 1440 px giữ tiền căn phải, không tràn ngang.

## Checklist

| Mục | Kết quả |
|---|---|
| Hợp đồng tải lỗi hoặc chậm | Test lỗi HTTP 500: khóa nhóm, không hiện dòng bị phân loại nhầm. Chrome headless: trì hoãn hợp đồng lúc đổi tòa, nhóm bị khóa và không hiện hàng từ tòa trước; dữ liệu đến mới mở. |
| Hợp đồng thanh lý cũ | Chrome headless: `DA_THANH_LY` không đè `CHO_KY` mới cùng người, cũng không đè `HIEU_LUC` ở tòa khác khi xem Tất cả tòa. |
| Nhiều tòa | Chrome headless: Tất cả tòa hiện dòng Đang thuê với phòng và tên đúng tòa của hợp đồng hiệu lực; khi chỉ xem tòa có hợp đồng cũ thì cùng người đó hiện Đã trả phòng. |
| Tìm đang gõ | Test và Chrome headless: tên không dấu, khoảng trắng cuối, SĐT có dấu cách và tiền tố quốc tế gõ dở. Không tải lại API theo từng ký tự. |
| Href thao tác | Chrome headless kiểm `Ghi thu → /thu-tien?nguoiThueId=…` cho người đã trả phòng còn nợ, `Gia hạn` và `Xem hợp đồng → /hop-dong/:id` đúng hợp đồng, `Tạo hợp đồng → /hop-dong/moi?nguoiThueId=…`. Đọc route đích; test `TaoHopDong` xác nhận điền đúng người và không tự gửi. Không chạy giao dịch hoặc lưu hợp đồng thật. |
| Query nhóm và provider | Kiểm URL nhóm và Back/Forward bằng Chrome headless. Test App kiểm chọn tòa qua URL, qua sidebar và màn hồ sơ tòa; provider không đổi. |
| Thị giác | Mở hai ảnh QA `nguoi-thue-app-1440.png`, `ho-so-khac-app-390.png` bằng vision; đối chiếu HTML duyệt `nguoi-thue-v1/lumor-nguoi-thue.html`, xem ảnh chụp lại từ build cục bộ ở 1440 và 390 px. |

## Bằng chứng chạy

- Trong `frontend/`: `NODE_OPTIONS=--no-experimental-webstorage npm test -- --maxWorkers=4` — baseline **864/864**; sau sửa **866/866**, 88 file test. Hai thông báo mô phỏng điều hướng của jsdom xuất hiện ở cả hai lượt, không có test lỗi.
- `npm run build` — đạt. Vite vẫn báo cảnh báo kích thước bundle như baseline.
- Chrome headless chỉ dùng loopback, API giả lập, chặn request ngoài loopback và mọi request ghi API. Log cục bộ: `resume-run/review-regression-red.log`, `resume-run/review-frontend-tests.log`, `resume-run/review-build-final.log`, `resume-run/review-browser-final.log`. Ảnh cục bộ: `resume-run/review-after-1440.png`, `resume-run/review-after-390.png`.

## Giới hạn và phần chưa làm

- Tìm kiếm lọc phía client trên danh sách API đã cấp quyền. “Hồ sơ khác” gồm cả người chưa từng thuê. Người thuộc nhiều tòa chỉ hiện hợp đồng của tòa đang xem; ở Tất cả tòa, mỗi người vẫn chỉ hiện một hợp đồng đại diện, ưu tiên hợp đồng hiệu lực.
- Chưa kiểm frontend với backend/dữ liệu thật. **Chưa deploy demo, chưa merge main — chờ Chủ tịch.** Không tạo PR, không đổi quyền, không chạm production hoặc dữ liệu demo.
