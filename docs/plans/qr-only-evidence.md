# Bằng chứng Ticket A — chỉ thu qua QR payOS

Ngày kiểm: 13/12/2026. Nhánh: `feat/qr-only`. Môi trường: Windows, JDK `C:/Users/nthie/.jdks/jdk-24.0.2+12`, Docker Desktop local.

## TDD và kiểm tự động

- Test giao diện hợp đồng quản lý: lần đầu đỏ vì còn nút chuyển hợp đồng sang đã cọc bằng tay; sau khi thay bằng QR payOS, `HopDongThaoTac.test.tsx` xanh (9/9).
- Test `HopDongNguoiThue`: bổ sung test hợp đồng `CHO_KY`, bấm “Tạo QR nộp cọc”, kiểm POST đúng `/api/cong/hop-dong/5/coc/payos`, method POST, Bearer token; xanh (3/3).
- Backend: từ `backend`, `JAVA_HOME=C:/Users/nthie/.jdks/jdk-24.0.2+12 ./gradlew --no-daemon test` — `BUILD SUCCESSFUL`; JUnit XML: 943 tests, 0 failures, 0 errors, 7 skipped.
- Frontend: từ `frontend`, `NODE_OPTIONS=--no-experimental-webstorage npm test` — 85 files, 772 tests passed; `npm run build` — TypeScript/Vite thành công (191 modules).

## Chạy stack demo local

Lệnh:

```sh
docker compose -p lumor-local -f docker-compose.yml -f docker-compose.tu-test.yml up -d --build
docker cp deploy/demo/user-chi-doc.sql lumor-local-postgres-1:/tmp/quyen.sql
docker exec lumor-local-postgres-1 psql -q -U miniapart -d miniapart -f /tmp/quyen.sql
```

Kết quả: build image backend/frontend thành công; cả 3 container `lumor-local-postgres-1`, `lumor-local-backend-1`, `lumor-local-frontend-1` báo `healthy`; `curl -I http://localhost:5173` trả HTTP 200. Stack chạy trên máy local, không kết nối môi trường production. Lệnh kiểm `/actuator/health` trả 404 vì endpoint actuator không được expose; container healthcheck vẫn báo healthy.

## Webhook payOS giả, chữ ký hợp lệ (Testcontainers)

Đã chạy cả bộ backend integration tests với payOS giả cục bộ; helper `webhookBody(...)` ký payload bằng khóa HMAC của fixture, sau đó POST vào `/api/payos/webhook/{maWebhook}`. Không dùng credential hay giao dịch payOS thật.

- Hoá đơn tháng: `PayosIntegrationTest.khachTuTra_qrDungSoNo_webhookLap3Lan_motDongThu_thongBao_bienLaiPdf` — nhận QR và webhook hợp lệ, gửi lặp 3 lần chỉ ghi một giao dịch.
- Quyết toán: `PayosIntegrationTest.hoaDonQuyetToan_qrPayos_webhookTraDu_vaChanSaiHopDongHoacHoaDonCoKy` — nhận QR, webhook ký hợp lệ, hoá đơn quyết toán thanh toán; gửi lặp không ghi trùng.
- Cọc: `PayosIntegrationTest.nguoiThue_taoQrTienCocChoHopDongCuaMinh_vaWebhookGhiSoCoc` và `coc_qrDungPhanConThieu_webhookLapMotGiaoDich_thieuGiuChoKy_duThiDaCoc` — webhook ký hợp lệ ghi sổ cọc, lặp idempotent, trạng thái hợp đồng chỉ `DA_COC` khi đủ cọc.
- Hợp đồng cọc 0: `HopDongIntegrationTest.taoHopDongKhongCoc_khongCanChoQrDeDanhDauDaCoc` — test đỏ trước sửa, sau đó tạo hợp đồng `DA_COC` ngay thay vì mắc ở trạng thái chờ QR; test xanh.

## Điểm lệch / giới hạn

- Review #5 — hoãn theo quyết định đã chốt: seeder demo vẫn gọi service ghi thu trực tiếp để dựng dữ liệu mẫu, không đi qua HTTP. Không mở lại đường thu tay cho người dùng; chuyển seeder sang payOS ở vòng sau.

- Quyết định sản phẩm được ưu tiên khi khác hành vi cũ: endpoint thu tay hoá đơn/cọc bị chặn HTTP 410 sau kiểm tra quyền/phạm vi; `TIEN_MAT` vẫn giữ để đọc lịch sử; dữ liệu cũ không bị xoá. Cọc payOS dùng bảng `GIAO_DICH_COC`, `nguoi_thu_id = NULL` để đánh dấu giao dịch từ webhook.
- Không thử giao dịch bằng tài khoản payOS thật, không deploy, không SSH, không tác động production.
- `/actuator/health` không mở trên port local; dùng healthcheck Compose và `/api/health` qua frontend.
- #2: khi cọc đã đủ, endpoint tạo QR trả `200 DA_COC` không có QR; frontend tải lại hợp đồng, không polling. Không backfill trạng thái bằng migration.
- #3: enum hợp đồng chỉ có một trạng thái kết thúc (`DA_THANH_LY`), không có API hủy hợp đồng riêng. Migration V74 chỉ mở rộng loại đối tượng thông báo thành `HOP_DONG`; không cập nhật/xoá dữ liệu cũ. Thanh lý huỷ link đang chờ hoặc đang nhận một phần; tiền tới muộn được đánh dấu cần xử lý, không lọt vào sổ cọc.

## Review #4 — webhook thật qua ingress stack local, payOS giả lập

Từ root repo trên Windows, với một đường dẫn overlay chưa tồn tại:

```bash
docker compose -p lumor-local -f docker-compose.yml -f docker-compose.tu-test.yml build backend
node docs/plans/qr-only-local-smoke.mjs 'C:/Users/nthie/AppData/Local/hermes/profiles/bot-nthieuu/cache/scratch/qr-only-payos-smoke.yml'
```

Backend image build thành công (`sha256:ed8f67de01506862d719fd2b6461bfb2e4ca902ab68d8a026051f4a83de61caa`). Script thay container backend bằng image vừa build, cài khóa fixture tạm qua overlay, đặt gateway trỏ vào loopback không có dịch vụ (không gọi payOS thật), tạo các dòng yêu cầu mẫu bằng `psql` và gửi hai POST có cùng chữ ký hợp lệ qua `127.0.0.1:5173/api/payos/webhook/{maWebhook}` cho mỗi khoản. Sau đó script đọc lại `PAYOS_GIAO_DICH`, `YEU_CAU_THANH_TOAN_PAYOS` và sổ thu trực tiếp từ PostgreSQL; tất cả assert pass.

| Khoản | ID local / orderCode | HTTP | DB sau hai lần gửi |
|---|---|---|---|
| Hoá đơn tháng | HD `493` / `100001` | `200/200` | `DA_THANH_TOAN`, đúng 1 dòng `THANH_TOAN` 41.000 đ |
| Hoá đơn quyết toán | HD `494` / `100002` | `200/200` | `DA_THANH_TOAN`, đúng 1 dòng `THANH_TOAN` 52.000 đ |
| Cọc | HĐ `133` / `100003` | `200/200` | `DA_COC`, đúng 1 dòng `THU_COC` 3.000.000 đ |
| Cọc gia hạn | HĐ `134 → 135` / `100004` | `200/200` | Cọc cũ 3.000.000 đ giữ nguyên; HĐ mới `DA_COC`, đúng 1 dòng `THU_COC` 500.000 đ |

DB có đúng 4 giao dịch từ fixture `QR74-731a6bbc0b`, đều `DA_GHI/WEBHOOK`; cả 4 yêu cầu `DA_NHAN`. Flyway V74 thành công. Cả 3 container báo healthy sau khi backend trở về cấu hình local mặc định. Chỉ cấu hình payOS giả lập mới tạo được gỡ; các dòng thu fixture giữ lại để đối chiếu. Lượt này không thử API gateway tạo QR thật; tính đúng phần chênh của lệnh tạo QR có regression test backend riêng.

## Gate review

- #1: QR gia hạn tính 500.000 đ nhưng webhook trước sửa để hợp đồng ở `CHO_KY`; sau sửa webhook chuyển `DA_COC`. Fixture `GiaHanHopDongIntegrationTest` dọn giao dịch cọc trước hợp đồng để hết lỗi FK; giữ nguyên assertion quyền Thợ trả 403.
- #2, #3, #6, #7, #8: regression test đã ghi nhận trạng thái/hành vi sai trước sửa. #9 là refactor không đổi hành vi: characterization test giữ 403 (Thợ), 404 (khác tổ chức), 410 (QL đúng phạm vi).
- Backend lượt đầu: 947 test, 938 pass, 2 fail, 7 skip. Hai test `NgayNghiepVuIntegrationTest` cộng UTC+7 lần thứ hai vì SQL giả định JVM ghi `Timestamp` ở UTC; Windows thực tế ghi theo zone JVM. Sửa cách diễn giải timestamp trong test theo `ZoneId.systemDefault()`, giữ nguyên assertion ngày nghiệp vụ và không đổi mã production. Chạy riêng lớp này sau sửa: `BUILD SUCCESSFUL`.
- Backend lượt cuối: `JAVA_HOME=C:/Users/nthie/.jdks/jdk-24.0.2+12 ./gradlew test` → `BUILD SUCCESSFUL` (9m49s). JUnit XML: 947 tổng, **940 pass, 0 fail, 0 error, 7 skip**. Test 403 khi Thợ gia hạn, webhook cọc gia hạn và ca cọc đến muộn đều pass.
- Frontend: `NODE_OPTIONS=--no-experimental-webstorage npm test` → 85 file, 773 pass, 0 fail; `npm run build` thành công. Vite có cảnh báo chunk >500 kB. Rà `git grep` xác nhận `TIEN_MAT`/“Tiền mặt” chỉ còn ở lịch sử và phần Thợ.

## Ticket A — xác định đúng tiền cọc chuyển khi gia hạn

Base `3c0097c` (PR #7). Cả hai nhánh tạo QR và sổ cọc từng cộng `THU_COC` theo phòng/người thuê/ngày liền nhau. `giaHan` cũ không lưu ID hợp đồng nguồn, bút toán chuyển hoặc nhật ký ghép cặp; sao chép dịch vụ/người ở cùng không chứng minh được quan hệ. `HIEU_LUC` cũng không chứng minh số tiền còn giữ. Hồ sơ ký hiển thị `tienCocThucThu` từ khoản thực thu vào riêng hợp đồng; giữ nguyên nghĩa lịch sử đó.

- V75 chỉ thêm cột/ràng buộc/view. Chỉ `giaHan` ghi ID nguồn và số dư cọc chuyển trong cùng transaction (khóa hợp đồng nguồn trước khi đọc). FK buộc cùng phòng/người thuê, UNIQUE chặn hai hợp đồng nhận cùng khoản. Số dư dùng cho QR, webhook và quyết toán = khoản chuyển vào + thu − hoàn − khấu trừ − khoản đã chuyển ra, tối thiểu 0. Tiền giữ ở hợp đồng nhận không bị hoàn thêm ở hợp đồng nguồn; bút toán lịch sử không bị đổi. Kích hoạt vẫn cần `DA_COC` và hồ sơ đã ký; gia hạn không cấp `DA_COC` dựa vào trạng thái hợp đồng nguồn.
- Legacy: không backfill quan hệ. Nếu hợp đồng trước V75 có ứng viên cùng phòng/người thuê liền ngày, kể cả nguồn đã kết thúc, dùng ngày chỉ để báo **cần đối chiếu**, không tự kế thừa hay tự đòi toàn bộ cọc. Chặn tạo QR, kích hoạt, gia hạn tiếp và quyết toán khi hồ sơ mơ hồ; webhook của QR đã phát hành được lưu `CAN_XU_LY` và báo Chủ/QL, không tự ghi `THU_COC`. QR cũ chưa hết hạn có thể vẫn nhận tiền ở ngân hàng; cần đối chiếu thủ công từ hồ sơ/giao dịch thật, không có quy trình tự gán trong commit này. Hợp đồng độc lập tạo từ V75 không bị suy diễn theo ngày.
- `xoa_to_chuc` V73 xóa toàn bộ hợp đồng của tổ chức bằng một lệnh `DELETE`; FK `NO ACTION` cho phép xóa cả cặp cùng lệnh, không cascade sang tổ chức khác. Test thêm cặp liên kết vào fixture và vẫn so hash các bảng trước/sau để bắt xóa nhầm/sót. Không sửa migration đã ship.

### RED / GREEN — Windows, backend, Testcontainers local

```bash
JAVA_HOME=C:/Users/nthie/.jdks/jdk-24.0.2+12 ./gradlew --offline test \
  --tests '*PayosIntegrationTest.coc_hopDongDocLapNgaySauKhiHoanHetCoc_vanPhaiNopDu' \
  --tests '*PayosIntegrationTest.giaHan_*' \
  --tests '*PayosIntegrationTest.coc_hopDongLegacyLienNgay_khongTuSuyRaGiaHanHayThuTien' \
  --tests '*XoaToChucIntegrationTest'
```

RED trên V74: 7 test, 5 fail, 2 pass. Hợp đồng độc lập trả 0 thay vì 3.000.000 đ; legacy trả HTTP 200/QR 500.000 đ thay vì 409; gia hạn có hoàn/khấu trừ báo 0 thay vì 1.500.000 đ; gia hạn thu đúng 500.000 đ và webhook không lặp sổ nhưng quyết toán nguồn vẫn tính cọc đã chuyển; fixture xóa tổ chức chưa có cột liên kết.

```bash
JAVA_HOME=C:/Users/nthie/.jdks/jdk-24.0.2+12 ./gradlew --offline test \
  --tests '*PayosIntegrationTest' --tests '*GiaHanHopDongIntegrationTest' \
  --tests '*GiaoDichCocIntegrationTest' --tests '*ThanhLyHopDongIntegrationTest' \
  --tests '*HopDongIntegrationTest' --tests '*XoaToChuc*IntegrationTest' --tests '*HopDongServiceTest' \
  --tests '*MoneySchemaRegressionTest'
```

GREEN cuối: 89 pass, 0 fail/error/skip (JUnit XML, 9 lớp). Hợp đồng độc lập cùng phòng/người thuê, ký ngày kế tiếp sau khi hợp đồng cũ hoàn đủ: QR 3.000.000 đ và `CHO_KY` trước khi tiền về. Gia hạn thật qua API: QR 500.000 đ, webhook lặp chỉ một `THU_COC` và một chuyển `DA_COC`; nguồn quyết toán với 0 đ cọc, hợp đồng nhận hoàn đúng 3.500.000 đ. Khi nguồn đã hoàn và khấu trừ một phần, QR thu 1.500.000 đ. Legacy bị chặn, giao dịch từ link cũ vào `CAN_XU_LY`, không ghi cọc; fixture xóa tổ chức có FK pass. Từ chối gia hạn nếu số cọc vượt phạm vi cột tiền `NUMERIC(15,2)`, không làm tròn/cắt số dư để tiếp tục.

Full backend lượt đầu: `JAVA_HOME=C:/Users/nthie/.jdks/jdk-24.0.2+12 ./gradlew --offline test` → 950 test, 2 fail, 7 skip (8m51s). `MoneySchemaRegressionTest` bắt FK cũ tên `gia_han_tu_id` trùng quy ước tiền `gia_*`: đổi thành `hop_dong_nguon_id`, cột tiền mới dùng `NUMERIC(15,2)`. `PayosIntegrationTest.cocVeSauKhiHopDongThanhLy_duocDanhDauCanXuLyVaBaoChuQuanLy` đụng `uq_tai_khoan_sdt_cu` trong `@BeforeEach`; dùng số tuần tự cho `HaiToChucFixture`, không sửa assertion hoặc mã nghiệp vụ của ca này.

Full backend lượt cuối: `JAVA_HOME=C:/Users/nthie/.jdks/jdk-24.0.2+12 ./gradlew --offline test` → `BUILD SUCCESSFUL` (9m09s). Đếm JUnit XML: 126 lớp, 951 test, **944 pass, 0 fail, 0 error, 7 skip**; cả 7 skip thuộc `PresentationDemoSeederIntegrationTest` như bộ baseline.

`node --check docs/plans/qr-only-local-smoke.mjs` và `git diff --check` pass. Fixture Compose được chỉnh sang liên kết V75 để không còn dựa vào ngày; không chạy lại Compose ở lượt này. Không gọi payOS thật, không frontend, Ticket B, worker pay, SSH, push, merge hay deploy.

Ngoài phạm vi: thanh lý hợp đồng chưa có hóa đơn cuối và không thuộc kỳ đang mở vẫn trả 409 (“Hợp đồng không thuộc kỳ thanh toán đang mở”). Test chuyển cọc dùng hóa đơn cuối 0 đ để cô lập phép tính tiền cọc; không đổi quy tắc kỳ thanh toán.
