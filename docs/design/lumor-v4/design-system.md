# Lumor V4 · Quy ước thi công

`prototype/style.css` là bản gốc admin-console-kit. `prototype/lumor.css` ghi đè sau kit. Dùng tông trắng Codex, không thay bố cục quản trị bằng trang quảng bá. Giữ hai SVG `lumor-logo-nho` nguyên bản. Sáng mặc định; đọc `?theme=` trước `localStorage.lumor-v4` trước khi nạp CSS, đặt `data-theme` trên `html`. Nút trăng ở chân menu đổi màu và lưu lựa chọn.

## Ánh xạ sang app

Đối chiếu `frontend/src/design/base.css` (body, link, số), `components.css` (shell, bảng, nút, nhãn và chart) và `frontend/src/tokens/`. Giữ tên bên trái; không nhập cả CSS prototype vào app. Trường có hai giá trị lần lượt là sáng / tối.

| Token đang dùng | Kit / nghĩa | Giá trị V4 |
|---|---|---|
| `--ma-bg-page`, `--ma-bg-nav` | `--bg` | #fff / #0b0b0c |
| `--ma-bg-card` | `--surface` | #fff / #121214 |
| `--ma-bg-sunken` | `--fill` | #f5f6f7 / #1b1b1e |
| `--ma-bg-nav-active`, `--ma-bg-row-selected` | `--fill-2` | #edeef0 / #26262a |
| `--ma-text-primary`, `--ma-text-link`, `--ma-focus-outline` | `--ink` (link có gạch chân) | #14181D / #ededed |
| `--ma-text-secondary` | `--ink-2` | #5c5c5c / #a8a8a8 |
| `--ma-text-muted`, `--ma-text-disabled` | `--ink-3` | #60646a / #b4b6bc |
| `--ma-brand-primary`, `--ma-bg-inverse` | `--pri` | #14181D / #f2f2f2 |
| `--ma-text-on-inverse` | `--pri-ink` | #fff / #111 |
| `--ma-line-100`, `--ma-chart-grid` | `--line` | #ebebeb / #222226 |
| `--ma-line-200`, `--ma-border-strong` | `--line-2` | #dcdcdc / #333338 |
| `--ma-accent-warm` | `--accent` | #B98D4F ở cả hai chế độ; chỉ dùng cho nền số đếm và cột kỳ cuối |
| `--ma-accent-warm-text` | số trên nền Đồng | #191919 ở cả hai chế độ |
| `--ma-chart-1`, `--ma-chart-2`, `--ma-chart-track` | chính, so sánh, nền thanh | `--ink`, #d8dade / #515359, `--fill` |
| `--ma-urgent`, `--ma-urgent-bg` | quá hạn, việc khẩn | #b42318 trên #fdeae7 / #ff9086 trên #3a1613 |
| `--ma-waiting`, `--ma-waiting-bg` | chờ phản hồi | #8a5700 trên #fcefd2 / #f0c46a trên #33260b |
| `--ma-done-text`, `--ma-done-bg` | xác nhận | #17663a trên #e4f4e9 / #6fd99a trên #12301f |
| `--ma-status-neutral`, `--ma-status-neutral-light` | thông tin trung tính | #5c5c5c trên #eee / #a8a8a8 trên #222226 |

Không dùng Đồng làm chữ hoặc nút trên nền sáng. Không dùng riêng màu để báo trạng thái. Giữ tương phản chữ từ 4,5:1, kể cả khi rê vào dòng.

## Chữ, khoảng cách và mật độ

Inter variable 100–900 có hai tệp Latin và Vietnamese, kèm `fonts/OFL-Inter.txt`. Chỉ chọn 400–600. Dùng `font-variant-numeric: tabular-nums` trên body và các trường số. Không rút gọn số tiền ngoài trục/nhãn biểu đồ. Đơn vị sau số. Dấu tiếng Việt cần nhãn có line-height tối thiểu 1.6, không đặt chiều cao cứng cắt chữ.

| Token | Làm việc · Chủ, Quản lý, QTHT | Thoáng · Thợ, Người thuê |
|---|---|---|
| `--ma-font-ui` | Inter, system-ui, sans-serif | như trái |
| `--ma-text-screen-title`, `--ma-tracking-title` | 500 28px/1.6, −0.72px; điện thoại 24px, −0.5px | như trái |
| `--ma-text-block-title` | 600 16px/1.6 | 600 18px/1.6 cho việc |
| `--ma-text-body`, `--ma-text-body-sm` | 400 15px/1.6; bảng 14px | 400 17px/1.6; dòng gọn 16px |
| `--ma-text-caption`, `--ma-text-badge` | 13px/1.6, cân 400 / 550 | 15 / 14px, cùng nhịp |
| `--ma-text-figure`, `--ma-tracking-figure` | 400 32px/1.25, −0.9px | tổng cần trả 36px/1.4 |
| `--ma-text-figure-sm` | phụ trên điện thoại 5.5vw, chặn 18–27px | từng tháng 17px |
| `--ma-control-h`, `--ma-control-h-touch` | 32px, chạm 44px | 48px; chữ nút 16px |
| `--ma-row-h` | tối thiểu 44px, thêm dòng phụ thì tự cao | theo nội dung, đệm dọc 24px mỗi việc |
| `--ma-nav-width`, `--ma-topbar-height` | 250px, thanh di động 56px | như trái, cột giữa tối đa 660px |
| `--ma-bottom-nav-height` | không có thanh đáy | 65px + safe area, chừa cuối trang 110px |
| `--ma-radius`, `--ma-radius-md`, `--ma-radius-xl`, `--ma-radius-pill` | nhãn 6px, menu 10px, hộp thoại 16px, nút chính 999px | như trái |
| `--ma-space-1` đến `--ma-space-9` | 4, 8, 12, 16, 20, 24, 32, 44, 48px | cùng thang |
| `--ma-dur-press`, `--ma-dur-normal`, `--ma-dur-dialog-in` | 120, 160, 220ms | bỏ co nút khi giảm chuyển động |

Khi thi công, giữ selector mật độ cũ cho tương thích: Chủ di động dùng cỡ chạm của nhóm làm việc, không tạo hệ thứ ba. Font shorthand phải kết thúc bằng `var(--ma-font-ui)`. Đổi token không tự đổi thứ tự DOM: nhóm menu, chuyển bảng thành dòng có nhãn và thay chart vẫn là công việc component.

## Bố cục và thao tác

- Desktop: sidebar cùng nền, một đường ngăn; mục cao 30px, SVG 24 nét 1.7, nền chọn xám. Tên nhóm chữ thường. Badge đếm người còn nợ, việc chưa xong hoặc kỳ cần trả, không đếm toàn bộ dữ liệu.
- Nội dung đệm 32px trên, 44px ngang. Dùng kẻ ngang, không bọc bảng vào hộp thứ hai. Một h1, tối đa một nút chính trong lớp đang thao tác. Riêng khoá tổ chức không làm nổi trước bước xác nhận.
- ≤1180px: hai cột thành một. ≤860px: menu toàn màn, đệm ngang 18px, bảng chuyển dòng có `data-l`, bộ lọc danh sách thu gọn. Không cắt tên toà. Tổng lớn chiếm nguyên hàng. Dùng dialog gốc để giữ focus và đóng bằng Esc.
- Chỉ màn công việc và hoá đơn có điều hướng đáy khi dùng điện thoại. Bộ chọn vai chỉ là công cụ xem thử, không thay kiểm quyền `TUYEN` hoặc bộ chọn tổ chức thật.

## Biểu đồ SVG

Một câu hỏi cho một đại lượng. Số của kỳ cuối 32px/400, chênh tuyệt đối với kỳ trước ngay dưới; thiếu kỳ trước thì nói rõ. Tổng toàn khoảng nằm ở dải số phía trên. Gửi hoá đơn và thu cùng kỳ đặt cạnh nhau, không cộng chồng. Điện và nước đổi bằng chọn dịch vụ, không dùng trục kép. Phân bố tuổi nợ dùng thanh ngang kèm số đầy đủ, không có đồng hồ.

`reports.js` tính lại theo chiều rộng thực, không co cả SVG bằng transform. Trục Y từ 0, 4 vạch hoặc 3 khi vùng vẽ dưới 440px, bước làm tròn lên. Trục X theo tháng; không nội suy tháng thiếu chỉ số. Dùng xám cho số đã gửi, mực cho đã thu, Đồng cho cột chính cuối. Ghi giá trị cuối ngay trên cột bằng màu chữ. Hover, focus hoặc chạm vào cả vùng tháng để đọc số đầy đủ. Đối chiếu từng dòng: đã gửi = đã thu + còn nợ. Không dùng số trên hoá đơn thay dòng tiền theo ngày giao dịch.
