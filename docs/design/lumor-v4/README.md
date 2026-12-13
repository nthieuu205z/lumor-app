# Lumor V4 · Bản duyệt giao diện

Mở [so sánh trước/sau](compare.html) hoặc [bản bấm thử](prototype/index.html) trực tiếp bằng Chrome. Không cần server, tài khoản, mạng hay build. Chọn vai cạnh logo; trên điện thoại mở menu để đổi sáng/tối. Tải lại để đặt lại thao tác mẫu.

## Hướng thiết kế

- Chủ mở app để biết đã thu bao nhiêu, ai đang nợ và việc nào cần quyết ngay.
- Quản lý mở app để tìm bước đang kẹt trong tháng và xử lý từng người thuê.
- Thợ và người thuê thấy việc chính trong tầm tay, không phải dò một menu quản trị thu nhỏ.
- Inter thay hai họ chữ; số tiền thẳng cột, nhãn đủ khoảng cho dấu. Tiêu đề nhẹ hơn số liệu.
- Giữ khung admin-console-kit, lấy nền trắng và nút chính từ Codex. Đường kẻ thay cho các tầng thẻ.
- Mỗi biểu đồ nêu câu hỏi, số của tháng cuối và mức đổi trước khi người xem phải đọc trục.
- Menu nhóm theo việc và quyền. Dấu đếm chỉ hiện khi còn việc; các mục ngoài phạm vi mở “Vòng sau sẽ vẽ”.

## Tám màn

Bảng brief có bảy dòng. Điện và nước là route riêng của Chủ đã có trong `TUYEN`, nên được tính là màn thứ tám. Tổng quan và Bảo trì mở được từ cùng nhóm Báo cáo, không tính thêm bộ ảnh.

| Màn | Thay đổi và lý do |
|---|---|
| [Chủ · Hôm nay](prototype/index.html#/chu/hom-nay) | Dải tiền, danh sách nợ lớn và hàng chờ quyết định. Phòng trùng số luôn cần nhìn cùng tên toà. Trên điện thoại đưa việc khẩn lên trước danh sách nợ. |
| [Chủ · Báo cáo](prototype/index.html#/chu/bao-cao) | So sánh đã gửi và đã thu theo tháng, tuổi nợ và tổng từng toà. Chọn kỳ, toà, xem Tổng quan để xếp nợ theo số ngày hoặc số tiền. Nút tải cạnh tab xuất bảng. |
| [Chủ · Điện và nước](prototype/index.html#/chu/bao-cao/tieu-thu) | Lấy phòng 101 vì có chuỗi đo liên tục. Đổi điện/nước, lọc phòng và tháng, tìm chỉ số thiếu, chọn toà để xem tình trạng đối soát. Không so kWh với m³ trên cùng trục. |
| [Quản lý · Hôm nay](prototype/index.html#/ql/hom-nay) | Đưa số công tơ thiếu và phòng cần bổ sung lên trước. Tách việc khỏi lịch xem phòng; xác nhận ngay tại dòng. |
| [Quản lý · Thu tiền](prototype/index.html#/ql/thu-tien) | Tìm người, phòng, mã; lọc, sắp xếp, phân trang, nhắc nhiều người, xem nợ từng tháng. Một QR chỉ gộp hoá đơn của một người. Chỉ thu qua QR payOS, không tiền mặt (Chủ tịch chốt 13/12/2026); tổ chức chưa bật payOS thì chưa thu được. Tiền cọc cũng thu qua QR; bỏ chuyển khoản ngoại lệ (Chủ tịch chốt 13/12). Tiền công Thợ giữ nguyên. Có tab đã thu, hoá đơn tháng trước, thu cọc và quyết toán. |
| [Thợ · Việc của tôi](prototype/index.html#/tho/viec-tho) | Phòng, toà, hiện trạng rồi đến gọi và báo xong. Mở liên hệ để xem địa chỉ, quản lý và lịch sử. Hoàn tác trong 10 giây. Tổng quan tách khỏi danh sách cần xử lý. |
| [Người thuê · Cần trả](prototype/index.html#/khach/can-tra) | Tổng nợ và hạn cũ nhất xuất hiện trước. Trả tất cả hoặc mở một tháng để xem khoản mục và trả riêng. Gói bốn tháng vừa một màn 390×844. |
| [QTHT · Nền tảng](prototype/index.html#/qtht/nen-tang) | Tìm tên/mã, lọc trạng thái, xem lần đăng nhập và số thành viên trước khi khoá. Từ chối lý do toàn khoảng trắng. Có mở khoá. Đây là dữ liệu minh hoạ. |

## Thử trong 30 giây

1. Vào Báo cáo, rê hoặc bấm cột T11. Đổi toà, đối chiếu tổng cuối bảng. Dùng phím Tab cũng đọc được con số.
2. Chọn Người thuê → Trả tất cả 4 tháng → Giả lập kết quả. Thử hết hạn, nhận một phần hoặc đủ. Xem [tổ chức chưa bật payOS](prototype/index.html?payos=off#/khach/can-tra).
3. Mở [Thợ không có việc](prototype/index.html?state=empty#/tho/viec-tho), [lỗi tải](prototype/index.html?state=error#/ql/hom-nay), [giao diện tối](prototype/index.html?theme=dark#/chu/bao-cao). Query đứng trước hash. Bỏ query theme để dùng lựa chọn đã lưu.

## Dữ liệu và giới hạn

- `prototype/data.js` rút từ GET demo V3 lúc 21:59 ngày 26/11/2026. Không chép tài khoản ngân hàng mẫu. Không phải dữ liệu hiện tại. Quản lý có số liệu của An Nhiên Residence. Các phòng trùng số và các tháng thu bằng nhau là từ mẫu, không điều chỉnh cho biểu đồ đẹp hơn.
- `D.thang` của V3 ghi thu tháng 11 bằng 0 nhưng ba hoá đơn đã trả đủ. V4 cộng `hoaDon.daThu` theo kỳ hoá đơn, được 15.367.000 ₫ tháng 11. Toàn khoảng: 564.947.000 ₫ đã gửi = 391.497.000 ₫ đã thu + 173.450.000 ₫ còn nợ. Không diễn giải đây là tiền thực nhận theo ngày ngân hàng. Các kỳ dài chỉ có phần lịch sử tháng 6–11/2026.
- Điện nước ghép lịch sử phòng 101 với bảng chỉ số tháng 11. Thiếu số công tơ tổng, không kết luận khớp hay thất thoát. Không có sổ cọc, chi phí theo bên chịu, ảnh hiện trạng, tiền công hay lịch sử duyệt báo giá để xác minh các nhánh có dữ liệu. Bảo trì dùng ngày tạo yêu cầu để minh hoạ. Nền tảng chưa có trong bản GET V3; danh sách và thống kê này chỉ minh hoạ. Khoản mục tháng 7–9 của khách được chú thích là minh hoạ theo tháng 10.
- HTML/CSS/JS thuần. `ui.js` lo menu, bảng, dialog; `pages.js` lo công việc và tổ chức; `reports.js` vẽ SVG; `money.js` lo thu và trả. [Hệ thiết kế và ánh xạ --ma-*](design-system.md). Xuất bảng dạng TSV UTF-8 đọc được trong Excel, không gọi API xuất file thật.
- QR không chứa lệnh trả tiền, không chuyển hướng tới cổng thật, không polling hay webhook. Ghi thu, quyết toán, khoá tổ chức và báo xong không ghi backend. Thao tác giữa các vai không đồng bộ. Gọi điện và mở Zalo là liên kết ngoài do người xem chủ động bấm; không tự gửi tin. Không thử với số mẫu.
- Ảnh trong `shots/` là bản V4. `compare.html` tham chiếu ảnh app từ V3 y9, y10, y11 theo kích thước. Giữ cấu trúc repo để xem ảnh trước; không dùng ảnh tài khoản cũ thay cho Nền tảng.

## Tự kiểm trên ảnh

| Mức / loại | Trước | Sau | Vì sao |
|---|---|---|---|
| P1 · bố cục | Tổng quan 390: dòng người nợ dài vượt vùng 18px | Cho cột người thuê co và xuống dòng, giữ số tiền | Tránh mất mép phải |
| P1 · thứ tự | Hôm nay 390: phải qua năm người nợ mới đến sự cố | Đảo riêng thứ tự mobile | Nhìn thấy việc khẩn sớm hơn |
| P1 · phân biệt | Ba hợp đồng cùng phòng 303, cùng hạn | Tên toà đứng cạnh số phòng và hạn, mỗi toà một dòng | Tránh gia hạn nhầm |
| P2 · khoảng cách | Hoá đơn 390 dài 965px dù các tháng đang đóng | Giảm đệm dòng tháng đóng, giữ vùng chạm 48px | Không phải cuộn để thấy kỳ cuối |
| P2 · chữ và số | Nhãn cột cuối dùng dấu chấm thập phân | Hiện 15,37 tr, tooltip 15.367.000 ₫ | Khớp cách đọc tiền Việt |
| Đạt · tiết chế | Nguy cơ mỗi số một hộp, màu trang trí, nhiều nút cạnh tranh | Dải số phẳng, không sọc hoặc nhãn màu trên tiêu đề, không gradient trang trí; tối đa một nút chính nổi trong lớp hiện hành | Đọc theo hàng, màu dành cho tín hiệu |

Đã mở 26 PNG, xem phần ảnh dài theo vùng ở độ phân giải gốc. Kiểm bằng Chrome headless: 8 màn × 4 chiều rộng (390, 768, 1280, 1440) × 2 chế độ; duyệt thêm các hash liên kết, tổng 71 hash, 127 lượt kiểm bố cục. Không có lỗi console, tràn ngang hay sai số h1. Tương phản nhỏ nhất đo trên chữ hiển thị của các trang kiểm: 5,66:1 trở lên. CDP xác nhận Inter tại h1, h2, KPI và nhãn SVG. Chưa đo mọi tổ hợp hover, dialog hoặc thiết bị vật lý.

Chạy lại trong thư mục này: đặt `TASTE_CDP` là đường dẫn tuyệt đối tới `scripts/lib/cdp.mjs` của design-taste-frontend, chạy `node check.mjs` với Chrome đã cài. Script ghi lại ảnh. Chỉ khâu chụp cần công cụ này, bản mẫu tự chạy offline.

## Câu hỏi cho Chủ tịch

“Duyệt” = lấy toàn bộ đề xuất dưới đây cho vòng thi công, không phải lệnh triển khai production.

1. Có giữ Tổng quan riêng với Báo cáo? Đề xuất giữ đường dẫn nhưng gom dưới Báo cáo, mở Doanh thu mặc định để tránh hai nơi bắt đầu.
2. Mặc định xem khoảng nào? Đề xuất sáu tháng gồm tháng đang mở, ghi rõ kỳ chưa kết thúc để không hiểu nhầm mức giảm.
3. Nên xếp việc khẩn hay nợ trước trên điện thoại Chủ? Đề xuất việc khẩn sau dải tiền; tổng nợ vẫn bấm được ngay.
4. ~~Mở QR hay ghi tay~~ → Chủ tịch chốt 13/12/2026: chỉ QR payOS, bỏ tiền mặt. Câu 1–3: đã duyệt theo đề xuất.
5. Thanh đáy người thuê có cần cả sáu mục? Đề xuất đưa Hợp đồng và Điện nước vào menu khi màn hẹp hơn 390px, giữ đủ chức năng.
