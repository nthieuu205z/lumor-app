# Handoff cho Đức — thi công "Bản demo điều khiển thời gian"

Người giao: Chủ tịch (Hiếu). Ngày: 12/12/2026. Spec đã duyệt, không cần hỏi lại phạm vi.

## 1. Làm gì (1 phút đọc)

Bản demo `demo.lumor.id.vn` để thuyết trình cuối kỳ:
- **5 hộp cát**: mỗi hộp là một tổ chức mẫu riêng (Hiếu, Đức, Bạn 3, Bạn 4, Thuyết trình), có bộ tài khoản CHỦ/QL/thợ/người thuê riêng.
- **Tua thời gian theo từng hộp**: "+1 ngày", "Tới ngày 25", "Tới ngày 5 tháng sau", "Chạy việc định kỳ ngay", "Khôi phục". Mục đích là demo trọn chu kỳ thu tiền một tháng: ghi chỉ số → tạo hoá đơn → người thuê trả → quá hạn → nhắc nợ.
- Tua hay khôi phục **chỉ ảnh hưởng hộp của mình**, không phá việc của người khác.
- Phần đăng nhập/OTP/rate limit **luôn chạy theo giờ thật** (tua tháng không bị văng ra).
- Trang điều khiển và Postgres **chỉ mở trong tailnet**; prod `lumor.id.vn` không đổi gì.

## 2. Đọc theo thứ tự

1. Spec (AC1–AC9 = định nghĩa "xong"): [`docs/specs/2026-12-12-demo-dieu-khien.md`](../specs/2026-12-12-demo-dieu-khien.md)
2. Plan (5 lô, từng task, test, lệnh kiểm): [`docs/plans/2026-12-12-demo-dieu-khien-plan.md`](2026-12-12-demo-dieu-khien-plan.md). Đọc kỹ mục **Chia lô**, **Hợp đồng chung**, **Review Focus**.
3. Mã mẫu đã chạy xanh (12/12 test): [`docs/plans/demo-dieu-khien-ma-mau/`](demo-dieu-khien-ma-mau/). Lớp `DongHoNghiepVu` và test quét chỗ lấy giờ: chép vào code thật ở Task 1.1, đừng viết lại từ đầu.

## 3. Phạm vi của Đức

| Lô | Đức làm? | Ghi chú |
|---|---|---|
| 1 Đồng hồ nền | ✅ | làm trước |
| 2 Giờ nghiệp vụ backend | ✅ | sau Lô 1 |
| 3 Frontend | ✅ | làm song song từ đầu được |
| 4 Hộp cát + trang điều khiển | ✅ | sau Lô 1; Task 4.4 chờ Task 2.3 |
| 5.1 File compose/Caddy/SQL user chỉ đọc | ✅ | chỉ viết file + test cục bộ |
| 5.2–5.5 Bật trên VM, `tailscale serve`, Share máy | ❌ | Hiếu/bot làm (cần quyền root VM + tailnet). Đức gửi PR xong là hết phần mình |

## 4. Git

- Nhánh tích hợp: **`feat/demo-dieu-khien`** (đã có trên GitHub).
- Mỗi lô một nhánh con tách từ nhánh tích hợp: `demo/lo1-dong-ho`, `demo/lo2-gio-nghiep-vu`, `demo/lo3-frontend`, `demo/lo4-hop-cat`, `demo/lo5-deploy`.
- Xong lô nào → **mở PR vào `feat/demo-dieu-khien`** (KHÔNG vào `main`), mô tả: task nào, test nào xanh (dán con số), AC nào đã chứng minh. Hiếu review rồi merge.
- Trước khi tạo migration: `git fetch` rồi `ls backend/src/main/resources/db/migration | sort -V | tail -1`. Plan gán **V69** (Lô 1) và **V70** (Lô 4); nếu ai đã lấy số đó trên `main` thì dời lên số trống kế tiếp và ghi vào PR.
- Đang làm mà `main` có commit mới: merge `main` vào nhánh tích hợp (báo trong PR), không rebase nhánh đã push.

## 5. Chạy test

- Backend cần Docker (Testcontainers). Trên Windows, lệnh chuẩn ở mục **Lệnh kiểm chuẩn** của plan (Gradle chạy trong container `eclipse-temurin:24-jdk-noble`). Nếu Đức đã quen chạy `TestPostgres` bằng Postgres cục bộ (commit `52e051b`) thì dùng cách đó cũng được, ghi rõ trong PR.
- Frontend: `cd frontend && npm ci && npx vitest run` + `npm run build`.
- Mỗi lô: test của lô xanh **và** full suite backend + frontend không đỏ thêm.

## 6. Luật không được phá

- **Prod không đổi hành vi**: cờ `lumor.demo.bat` mặc định `false`; tắt cờ thì độ lệch luôn 0. Cờ bật trên prod → backend phải từ chối khởi động (AC8, có test).
- **Không thêm chỗ lấy giờ trực tiếp** (`LocalDate.now()`, `new Date()`, `CURRENT_DATE`…) ngoài danh sách cho phép; test quét sẽ đỏ. Code nghiệp vụ lấy giờ qua bean `Clock`; frontend lấy "hôm nay" qua `dongHo.ts`.
- **Không đụng VM/prod**, không commit mật khẩu/secret. Mật khẩu hộp cát chỉ nằm ở `.env.demo` trên VM (AC9).
- Không thêm endpoint `/api/*` mới trừ khi khai báo luôn vào `backend/src/test/resources/tach-to-chuc/endpoints.txt` + `bodies.txt` (test tách tổ chức).
- Chỗ nào plan sai so với code thật: sửa theo code thật, ghi một dòng "lệch plan: … → làm …" trong PR. Đổi phạm vi/AC thì hỏi Hiếu trước.

## 7. "Xong" nghĩa là

- [ ] Lô 1–4 + 5.1 đã merge vào `feat/demo-dieu-khien`.
- [ ] Bảng **AC → task → bằng chứng** cuối plan: mỗi dòng AC1–AC9 phần code có test xanh (AC6/AC7 phần mạng do Hiếu kiểm trên VM).
- [ ] Ảnh trang điều khiển ở 1440px và 390px (Task 4.5) đính trong PR.
- [ ] Chạy cục bộ thử được kịch bản: hộp "Đức" tua tới 25 → tạo hoá đơn → tua tới 10 tháng sau → chạy việc định kỳ → thấy quá hạn + nhắc nợ; hộp "Hiếu" không đổi; khôi phục hộp "Đức" về ban đầu.

## 8. Prompt dán cho AI agent (Claude Code / Codex / Antigravity…)

```text
Repo lumor-app, nhánh feat/demo-dieu-khien. Đọc theo thứ tự:
docs/plans/2026-12-12-demo-dieu-khien-handoff.md,
docs/specs/2026-12-12-demo-dieu-khien.md,
docs/plans/2026-12-12-demo-dieu-khien-plan.md.
Thi công Lô <N> đúng plan, trên nhánh demo/lo<N>-..., theo từng task:
viết test trước, chạy cho đỏ, code, chạy cho xanh, commit.
Chép mã mẫu ở docs/plans/demo-dieu-khien-ma-mau/ thay vì viết lại.
Không đụng VM/prod, không commit secret, không tạo PR vào main.
Cuối lô: chạy full suite backend + frontend, báo số test pass/fail,
liệt kê chỗ lệch plan, rồi mở PR vào feat/demo-dieu-khien.
```

## 9. Hạ tầng (để biết, không phải việc của Đức)

- VM `miniapart` đã nâng lên **e2-medium (4 GB)** ngày 12/12/2026, đủ RAM chạy prod + demo.
- Phần vào DB qua tailnet: sau khi bật demo, Hiếu sẽ Share máy `miniapart` cho email Tailscale của từng người. Đức cần **tạo tài khoản Tailscale và gửi email cho Hiếu**.
