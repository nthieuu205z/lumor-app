# QA Lane A — thiết lập, toà và phòng

Phạm vi: issue #5, comment 7667437560 (chỉ đọc nội dung; không tải test.docx), base `994be74`, branch `fix/qa-thiet-lap-toa-phong`. Không sửa thu tiền, Control/payOS, sửa chữa/thông báo; không push/deploy.

## Checkpoint 1 — mục 1–3
- Thiết lập giữ bản nháp khi lùi bước, giữ phòng đã lưu; chỉnh toà đã lưu qua PUT, không POST lại. Đổi token làm mới wizard. Lỗi tải không được coi là tổ chức chưa có toà.
- Chủ một toà: “Chủ nhà”; QL giữ “được phân công”. Hồ sơ toà cho Chủ/QL mở lại form phòng hiện có, ghim đúng ID được API cho phép, không fallback sang toà khác; QTHT vẫn chỉ đọc.
- FE Node 26.14.0, `NODE_OPTIONS=--no-experimental-webstorage`: red 6/45 ở 4 file đúng các điểm thiếu; green 232/232 ở 7 file (ThietLap, toaDangChon, DanhMucPhong, HoSoToa360, dinhTuyen, designComponents, App). `1b959c6` lưu checkpoint; `50fc7ca` tinh gọn đường dẫn từ tòa thành màn form trực tiếp sau khi mở ảnh thực tế, không đọc danh sách phòng trên màn đó. FE cuối 805/805 (88 file), `npm run build` và `git diff --check` đạt. jsdom cảnh báo điều hướng, Vite cảnh báo kích thước chunk.

## Checkpoint 2 — mục 4–5
- Hồ sơ phòng chỉ hỏi `/api/hop-dong/{id}/nguoi-o-cung` của hợp đồng đúng phòng, còn hiệu lực đúng ngày nghiệp vụ, từ danh sách hợp đồng đã được phân quyền. Không hiện SĐT/giấy tờ. Tách hiện ở/đã duyệt và chờ duyệt, bỏ bản ghi trùng người đứng tên, đã rời, bị từ chối, hết/chưa tới kỳ ở. Quyền đọc từ API cũ; không thêm endpoint. FE red 4/4 khi thiếu card, green 108/108 ở 3 file, nằm trong full gate 805/805.
- Fixture PostgreSQL riêng: DEMO-P1 trước sửa 9 hồ sơ chính chưa khai báo; sau sửa 7 chưa khai báo, 1 đã thông báo lưu trú, 1 đã đăng ký tạm trú. Có thêm ví dụ người ở cùng đã thông báo lưu trú. Hóa đơn đã có đủ 37 đã trả / 2 trả một phần / 2 chưa trả cả trước và sau; không sửa seed thu tiền. Chỉ áp dụng khi tạo fixture mới, không backfill/reset DB cũ.
- BE snapshot Windows → Linux, bind nguồn read-only, không `.env*`/`.git`/`.scratch`/`node_modules`/`build`/`dist`/`.gradle`, Testcontainers socket và `TESTCONTAINERS_HOST_OVERRIDE=host.docker.internal`. Cache `lumor-sol-qa-gradle` không có container khác đang dùng trước khi chạy. DB fixture chỉ trên network riêng `lumor-lane-a-test`, không publish cổng. Test fixture red 1/1 khi bật DB riêng (lần không bật biến JDBC: 1 skipped, không tính). Kiểm thử PDF đọc text, không lấy tài liệu thật; hai lần chạy thử assertion JsonPath trên mảng trả `null` dù JSON có phần tử đúng, đổi sang kiểm trực tiếp phần tử JSON.

## Ảnh và hành vi headless
- Chrome headless, app thật tại `http://127.0.0.1:5315`, API mock fixture trong browser, không gửi ra demo; không có overflow ngang. Ảnh lưu ở [qa-thiet-lap-toa-phong-shots](./qa-thiet-lap-toa-phong-shots/).
- `01`–`03`, 390×844: mở cả ba ảnh, chỉ báo là text, bước hiện tại gạch chân, Quay lại rõ ở 2/3. Chạy DOM qua 1→2→3→2→1→2; giữ nháp số phòng và chỉ ghi một POST tòa, một POST phòng.
- `04`–`06`, 1440×900: mở ảnh hồ sơ Chủ và QL, đúng nhãn một tòa, thấy nút Thêm phòng. Bấm mở form đúng tên tòa, focus Số phòng; cả nút Khai báo phòng nằm trong viewport. Link tòa không cấp quyền không hiện form.
- `07`, 390×844: mở ảnh card Người ở trong phòng; thấy người thuê chính, người đang ở đã duyệt và người chờ duyệt tách riêng. Ảnh đã cuộn tới card; không phải bằng chứng giao tiếp với backend thật.

## Kiểm lại trên PostgreSQL + trình duyệt thật (cục bộ)
- FE: `NODE_OPTIONS=--no-experimental-webstorage npm exec -- vitest run` → 805/805, 88 file. BE: `PresentationDemoSeederIntegrationTest` 8/8, `HopDongNghiepVuMoRongIntegrationTest` 6/6, `DanhMucPhongIntegrationTest` 11/11; 0 lỗi/skip từ XML `cache/scratch/lumor-qa-rooms-target-xml`, `bootJar` exit 0. Test seeder tạo DB mới trong Docker riêng `lumor-qa-rooms-verification`, không backfill demo đang chạy.
- Chrome headless + Vite 5327 + backend 46281 dùng JAR từ lượt BE trên, API thật. Hồ sơ `/phong/1?toaNhaId=3`: QL/Chủ 200, tách người thuê chính, đã duyệt đang ở và đề nghị chờ. Khách tạo đề nghị 201, tự duyệt 403; QL ngoài quyền toà và khách ngoài hợp đồng đọc danh sách đều 403; trang ngoài quyền không gọi API người ở cùng. QL mở `/toa-nha/3/phong/moi`, focus Số phòng, POST đúng `/api/toa-nha/3/phong` 201, đọc lại phòng #73, không thêm sang toà khác.
- DB mới DEMO-P1: cư trú 7 chưa khai báo / 1 thông báo lưu trú / 1 đăng ký tạm trú; hoá đơn 37 đã trả / 2 trả một phần / 2 chưa trả, không sửa billing. Ảnh thật `cache/scratch/lumor-qa-room-shots/`: đã mở `rooms-occupants-owner-mobile.png` (390×844) và `rooms-add-ql.png` (1440×900), cả hai không tràn ngang; không đính kèm dữ liệu cư dân thật.
- Full BE và kiểm tra ghép cả hai lane thuộc nhánh tổng hợp; không kiểm Control/payOS/tiền thật hay deploy trong lane này.
