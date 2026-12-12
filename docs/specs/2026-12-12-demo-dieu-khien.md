# Spec — Bản demo có điều khiển thời gian + xem DB qua tailnet

Trạng thái: **Đã duyệt 12/12/2026 — Chủ tịch: "duyệt"** (lấy hết đề xuất trong spec).

## Đã chốt (lời Chủ tịch, 12/12/2026)

| # | Điều | Chốt |
|---|---|---|
| 1 | Chỗ chạy | Bản demo riêng ở `demo.lumor.id.vn`, DB riêng; `lumor.id.vn` (prod) không đổi |
| 2 | Ai vào trang điều khiển + DB | Chỉ người trong tailnet |
| 3 | Nhiều người test cùng lúc | Cách A: mỗi người một "tổ chức mẫu" riêng, đồng hồ riêng, khôi phục riêng |
| 4 | Vào DB | Nối thẳng Postgres qua Tailscale (DBeaver/pgAdmin), không qua trang web |
| 5 | Hạn | Không có hạn; làm kỹ |

## Làm gì

Một bản demo của Lumor có nhiều **hộp cát** (mỗi hộp cát = một tổ chức nạp sẵn bộ dữ liệu mẫu, kèm bộ tài khoản CHỦ/QL/thợ/người thuê riêng). Mỗi hộp cát có **đồng hồ nghiệp vụ** riêng tua tới được, và nút khôi phục chỉ đụng đúng hộp cát đó. Trang điều khiển và cổng Postgres chỉ mở trong tailnet.

## Nghiệm thu — Chủ tịch sẽ thấy gì

**AC1 — Tua tháng trong hộp cát của mình**
Hộp cát "Hiếu", hôm nay 12/12 → bấm "Tới ngày 25" → dashboard, danh sách hoá đơn, hạn đóng tiền, màn ghi chỉ số… đều tính theo 25/12; QL tạo hoá đơn tháng được bình thường.
KHÔNG được: màn nào còn hiện 12/12; hoá đơn/thanh toán mới mang ngày thật.

**AC2 — Quá hạn và nhắc nợ**
Đã có hoá đơn tháng → tua tới ngày 10 tháng sau → bấm "Chạy việc định kỳ ngay" → phòng chưa trả hiện quá hạn, sinh nhắc nợ, dashboard CHỦ hiện số thu / số nợ đúng.
KHÔNG được: nhắc nợ sinh ra ở hộp cát khác.

**AC3 — Bốn người không giẫm nhau**
Hiếu tua tới ngày 10, Đức vẫn ở ngày thật → Đức không thấy gì đổi. Hiếu bấm "Khôi phục" → hộp cát Hiếu về dữ liệu mẫu ban đầu và ngày thật.
KHÔNG được: dữ liệu hay ngày của hộp cát Đức đổi; mất phiên đăng nhập của người khác.

**AC4 — Đăng nhập không hỏng khi tua**
Tua tới cuối tháng → vẫn đăng nhập/giữ phiên bình thường; mã OTP, giới hạn đăng nhập sai chạy theo giờ thật.
KHÔNG được: bị văng ra hoặc token hết hạn vì tua.

**AC5 — Chỉ tua tới, lùi = khôi phục**
Trang điều khiển không có nút lùi ngày; "Khôi phục" đưa dữ liệu + đồng hồ về mốc ban đầu cùng lúc.

**AC6 — Trang điều khiển chỉ trong tailnet**
Mở `https://demo.lumor.id.vn/...` từ mạng ngoài → không có trang điều khiển, API điều khiển trả 404. Mở bằng địa chỉ tailnet của VM → có trang, chọn được hộp cát, thấy ngày hiện tại của hộp cát.
KHÔNG được: người ngoài tailnet tua/khôi phục được, kể cả khi có tài khoản.

**AC7 — Xem DB qua tailnet**
Máy trong tailnet (hoặc được chia sẻ máy `miniapart`) mở DBeaver → nối `miniapart:5432` bằng user chỉ đọc → thấy bảng demo, lọc được, thấy dòng vừa tạo trên app.
KHÔNG được: ghi/xoá được bằng user đó; thấy cột hash mật khẩu; nối được từ internet; thấy DB prod.

**AC8 — Prod an toàn**
Cờ demo bật trên prod (hoặc DB có tổ chức thật) → backend từ chối khởi động. Prod sau đợt này: đồng hồ, dữ liệu, cổng mở y như trước.

**AC9 — Tài khoản mẫu**
Mỗi hộp cát có bộ tài khoản đăng nhập bằng SĐT riêng (không trùng giữa các hộp cát), danh sách SĐT + mật khẩu ghi ở file vận hành trên server, không ở repo.

## Hướng kỹ thuật (em đặt, Chủ tịch bác nếu sai)

- Hai đồng hồ: **giờ thật** cho auth/bảo mật (JWT, OTP, rate limit, dọn đăng ký bỏ dở); **đồng hồ nghiệp vụ** = giờ thật + độ lệch của tổ chức đang thao tác (lấy từ phiên đăng nhập). Cờ demo tắt → độ lệch luôn 0, hành vi như cũ.
- Độ lệch lưu trong DB theo tổ chức; khôi phục xoá nó cùng dữ liệu.
- Mọi chỗ đang tự lấy giờ (Java `now()` không qua đồng hồ, SQL `CURRENT_DATE`/`now()`, frontend `new Date()` cho nghiệp vụ) chuyển sang đồng hồ nghiệp vụ; frontend lấy "hôm nay" từ server. Có test quét chặn chỗ mới lấy giờ trực tiếp.
- Việc định kỳ (nhắc tiền) chạy lần lượt từng tổ chức với ngày của tổ chức đó.
- Bộ nạp mẫu (`PresentationDemoSeeder`) nhận tên hộp cát + dải SĐT; thêm lệnh xoá đúng một tổ chức theo thứ tự khoá ngoại (test trên DB có tổ chức khác để chứng minh không đụng ngoài) — dùng lại được để làm mới tổ chức mẫu trên prod sau này.
- Bản demo = một compose project riêng trên VM `miniapart`, DB riêng; trang/API điều khiển nghe một cổng chỉ phục vụ qua `tailscale serve`; Postgres demo `tailscale serve --tcp 5432`, user chỉ đọc có quyền cột (bỏ cột mật khẩu).
- Đo RAM VM trước khi bật; thiếu thì báo trước khi nâng VM (tốn tiền).

## Không làm

- Lùi ngày tuỳ ý; tua riêng từng người trong cùng một hộp cát.
- Nút "giả lập cả toà trả tiền"; demo bằng thao tác thật.
- Tua thời gian trên prod; mở DB prod.
- Mời bạn trong nhóm vào cả tailnet (chỉ chia sẻ máy `miniapart`).

## Còn mở

- Số hộp cát ban đầu: em đặt 5 (4 người + 1 cho buổi thuyết trình), đổi bằng cấu hình.
- Chủ tịch tự bấm Share máy `miniapart` cho email Tailscale của từng bạn; em gửi từng bước lúc tới đó.
