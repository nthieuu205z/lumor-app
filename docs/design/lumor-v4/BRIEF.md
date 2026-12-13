# Brief — Lumor V4: thiết kế lại giao diện cho từng vai (bản demo, chưa đụng code app)

Repo: `C:/Users/nthie/Documents/PRJ/lumor-app` (branch `main`). Bạn CHỈ được ghi file trong `docs/design/lumor-v4/`. Không sửa `frontend/`, `backend/`, không commit, không push, không cài gì toàn hệ thống. Trả lời và viết tài liệu bằng tiếng Việt.

## Vì sao làm lại

Chủ tịch (chủ sản phẩm) dùng app thật và thấy app vẫn khó dùng. Ba chỗ bị chê nặng nhất:
1. **Font và cỡ chữ**: app đang trộn IBM Plex Sans (trong app) với Be Vietnam Pro (trang công khai), chữ nhỏ, nhịp chữ lộn xộn.
2. **Biểu đồ**: xấu, khó đọc số (code hiện tại: `frontend/src/design/charts/*.tsx`, dùng ở `frontend/src/BaoCaoTongQuan.tsx`, `ChuDashboard.tsx`, `TieuThuBaoCao.tsx`, `ChiPhiBaoTriBaoCao.tsx`, `ThoTongQuan.tsx`).
3. **Bố cục và menu**: khó tìm chức năng.

Đây là vòng làm lại thật sự: được phép đổi font, màu, bố cục, menu, cách xếp màn. KHÔNG bỏ chức năng nào: mỗi màn trong demo phải chứa đủ những gì màn thật đang làm (đọc file `.tsx` của màn đó).

## Hệ thiết kế (đã chốt, không đổi)

- **Nền**: skill `admin-console-kit` (đọc bằng `skill_view(name='admin-console-kit')`, rồi đọc `references/vvo-case.md` và mở `assets/prototype.html`, `assets/style.css`). Đây là bộ Chủ tịch đã duyệt cho mọi dashboard: sidebar 250px cùng nền với nội dung, ngăn bằng kẻ 1px, menu 30px, icon nét mảnh, bảng kẻ ngang, trang trống có icon + 1 câu + 1 nút, v.v. Chép `assets/style.css` + `assets/fonts/` vào `docs/design/lumor-v4/` rồi dựng trên đó; không viết lại hệ từ đầu.
- **Mượn tông trắng của Codex**: skill `codex-white-ui` (đọc bằng `skill_view(name='codex-white-ui')`). Chỉ mượn tông: nền trắng `#fff`, chữ gần đen, gần như đơn sắc, đường kẻ rất nhạt, nhiều khoảng trắng, nút chính đen đặc dạng viên thuốc, tối = đảo màu. Bố cục và component vẫn của admin-console-kit.
- **Font**: Inter tự host (file woff2 trong assets của kit, kèm giấy phép OFL). Thay hoàn toàn IBM Plex và Be Vietnam Pro. Số liệu dùng `font-variant-numeric: tabular-nums`. Đậm tối đa 600, không 700.
- **Màu thương hiệu Lumor**: Mực `#14181D` (chữ, nút chính), Đồng `#B98D4F` chỉ làm điểm nhấn nhỏ (badge đếm, một nét trong biểu đồ), KHÔNG làm chữ hay nút trên nền sáng (không đạt tương phản 4.5). Màu trạng thái = badge nền nhạt chữ đậm cùng tông. Đỏ cho việc gấp/quá hạn.
- Logo: `docs/brand/lumor-v2/` (SVG có sẵn, dùng nguyên).
- Có sáng và tối (nút bật ở đáy sidebar, `data-theme` trên `<html>`, lưu localStorage, đặt trước khi paint).

### Biểu đồ (điểm Chủ tịch chê, làm kỹ)
- SVG tự vẽ, không thư viện. Tham khảo cách VVO làm: `C:/Users/nthie/Documents/Code/VVO-web/src/app/quan-tri/chart.tsx` (nếu có).
- Mỗi biểu đồ trả lời đúng một câu hỏi, ghi câu đó làm tiêu đề (vd "Thu theo tháng — 6 tháng gần nhất").
- Số chính to ở trên (32/400 tabular) + chênh lệch so với kỳ trước; trục Y có 3–4 vạch kẻ ngang mờ, nhãn rút gọn (12 tr, 24 tr); trục X nhãn tháng; giá trị của cột/điểm cuối ghi thẳng trên biểu đồ; rê chuột hiện tooltip số đầy đủ (`173.450.000 ₫`).
- Một màu chính (mực/xám đậm), kỳ hiện tại hoặc chuỗi so sánh dùng Đồng hoặc xám nhạt. Không gradient, không 3D, không bánh tròn nhiều màu, không gauge kiểu đồng hồ.
- Ở 390 px biểu đồ vẫn đọc được (ít vạch hơn, không cuộn ngang).

### Luật cấm (Chủ tịch gọi là "AI slop", đã chê nhiều lần)
- Không sọc/vạch màu dọc ở mép trái thẻ/tiêu đề/callout (border-left màu, `inset 3px 0 0`, `::before` dải dọc).
- Không chip/nhãn có màu đứng trước hoặc trên tiêu đề (eyebrow). Không chữ IN HOA đậm.
- Không hộp viền lồng hộp viền cùng độ nổi; không lưới thẻ tính năng; không gradient trang trí, không bóng nặng, không emoji, không glass.
- Mỗi màn chỉ MỘT nút chính đen; còn lại nút xám/viền/link.
- Không thẻ số liệu trống, không số bịa cho đầy màn: chỉ hiện số app tính được thật.
- Không font serif fallback ở số/tiêu đề (kiểm font Inter thực sự tải).
- Khung chi tiết không phải danh sách key/value trơn.
Nạp và áp các skill: `no-ai-design-slop`, `design-taste-frontend`, `emil-design-eng`; cuối cùng tự chấm bằng `audit-ai-design-slop` trên ảnh và sửa trước khi nộp.

## Phạm vi demo: 8 màn, 5 vai

Mỗi vai có sidebar/menu riêng chỉ gồm mục vai đó dùng được (danh sách quyền: `frontend/src/dinhTuyen.ts`, bảng `TUYEN`). Thiết kế lại menu cho dễ tìm: gom nhóm theo việc (vd "Hằng ngày / Tiền / Nhà & người / Báo cáo / Cài đặt"), mục đang mở nền xám, badge đếm chỉ cho việc cần làm. Các mục menu khác (chưa vẽ trong vòng này) vẫn hiện trong menu, bấm vào thì ra màn "Vòng sau sẽ vẽ" gọn.

| Vai | Màn | Màn hình chính | File code để đọc chức năng thật |
|---|---|---|---|
| Chủ (CHU) | Hôm nay | máy tính 1440 | `frontend/src/HomNay*.tsx` (grep `hom-nay`) |
| Chủ | Báo cáo (có biểu đồ) | máy tính | `BaoCaoTongQuan.tsx`, `ChuDashboard.tsx`, `TieuThuBaoCao.tsx`, `ChiPhiBaoTriBaoCao.tsx` |
| Quản lý (QUAN_LY) | Hôm nay | máy tính | như trên, nhánh QL |
| Quản lý | Thu tiền | máy tính | grep `thu-tien` / `ThuTien` |
| Thợ (THO) | Việc của tôi | **điện thoại 390** là chính | grep `viec-tho` / `ViecCuaToi` / `ThoTongQuan` |
| Người thuê (NGUOI_THUE) | Hoá đơn cần trả | **điện thoại 390** là chính | grep `can-tra` / `HoaDonCuaToi`; luồng trả bằng QR payOS: `QrPayos.tsx` |
| QTHT | Nền tảng | máy tính | grep `nen-tang` / `NenTang` |

Thợ và Người thuê: chữ thân 16–17px, nút 48px, thanh điều hướng đáy trên điện thoại; trên máy tính vẫn dùng được (cột giữa, không kéo giãn). Chủ/QL/QTHT: máy tính là chính, điện thoại theo quy tắc mobile của kit (☰, bảng → thẻ, không cuộn ngang ở 390).

Người thuê trả tiền: payOS là kênh chuyển khoản DUY NHẤT (không có số tài khoản/VietQR tĩnh, không nút "Tôi đã chuyển khoản"); có "Trả tất cả N tháng" khi nợ nhiều tháng; tổ chức chưa bật payOS thì hiện "trả trực tiếp cho quản lý".

## Dữ liệu

- Dùng dữ liệu thật đã lấy từ GET của tổ chức mẫu trong `docs/design/ui-redesign/v3/prototype/data.js` (chép sang thư mục của bạn, có thể rút gọn). Chữ tiếng Việt lấy đúng từ code/locale thật.
- Thiếu số liệu cho một khối thì ghi nhãn nhỏ "minh hoạ" ngay trên khối đó, không bịa im lặng.
- Có trạng thái trống ít nhất cho 1 màn (vd Thợ không có việc) và trạng thái lỗi tải cho 1 màn (bật bằng query `?state=empty` / `?state=error`).

## Đầu ra (tất cả trong `docs/design/lumor-v4/`)

1. `prototype/index.html` + css + js thuần, mở offline không cần mạng/build. Có bộ chọn vai ở đầu (hoặc màn chọn vai) để chuyển 5 vai; điều hướng bằng hash (`#/chu/hom-nay` …). Hỗ trợ `?theme=dark` để chụp.
2. `design-system.md`: token (màu sáng/tối, chữ, khoảng cách, bo góc, mật độ 2 kiểu: làm việc cho Chủ/QL/QTHT, thoáng cho Thợ/Người thuê) + **bảng ánh xạ sang token CSS hiện có `--ma-*`** (đọc `frontend/src/design/base.css`, `components.css`) để vòng thi công chỉ đổi giá trị, giữ tên. Kèm quy tắc biểu đồ.
3. `shots/`: mỗi màn chụp 1440 sáng, 1440 tối, 390 sáng; Thợ và Người thuê thêm 390 tối. Chụp được bằng Chrome headless: `"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --hide-scrollbars --window-size=1440,1000 --screenshot=<out.png> "file:///.../index.html?theme=dark#/chu/hom-nay"` (hoặc tool `docs/design/ui-redesign/tools/cdp-run.mjs` / `app-shot.mjs` nếu cần chụp cả trang). Lưu JPEG nếu ảnh nặng.
4. `compare.html`: trước/sau từng màn. Ảnh "trước" lấy từ ảnh app thật gần nhất trong `docs/design/ui-redesign/v3/shots/y*/` (chọn đúng màn tương ứng; thiếu thì ghi "chưa có ảnh trước").
5. `README.md`: tóm tắt hướng (5–8 dòng), từng màn đổi gì và vì sao (đặc biệt font, biểu đồ, menu), bảng slop tự chấm, các lựa chọn kỹ thuật bạn tự đặt, và **câu hỏi đánh số cho Chủ tịch, mỗi câu có đề xuất** (≤6 câu; "duyệt" = lấy hết đề xuất).

## Tự kiểm trước khi nộp

- Mở từng ảnh của bạn (vision) ở độ phân giải gốc: không chữ bị cắt/đè, dấu tiếng Việt không mất (nhãn có `line-height ≥ 1.6`), số tiền lớn không tràn ở 390, mỗi trang đúng 1 `h1`, không cuộn ngang ở 390, font là Inter (không phải Times/Segoe).
- Tương phản chữ ≥ 4.5 cả sáng và tối (có `docs/design/ui-redesign/tools/contrast.py`).
- 0 lỗi console khi mở mọi hash route (kiểm bằng Chrome headless `--enable-logging=stderr` hoặc cdp-run).
- Báo cáo cuối (≤40 dòng): danh sách file, đường dẫn 2 ảnh tiêu biểu, điều chưa làm được.
