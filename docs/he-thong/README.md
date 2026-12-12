# Tài liệu hệ thống Lumor

Bộ tài liệu này mô tả **Lumor** (web quản lý nhà cho thuê nhiều tổ chức, `https://lumor.id.vn`): kiến trúc, nghiệp vụ, dữ liệu, cách dùng, vận hành, bảo mật. Mã nguồn: `github.com/nthieuu205z/lumor-app` (riêng tư, nhánh `main`; thành viên được mời có quyền Write). Viết cho người tự học lập trình: đọc từ trên xuống, hoặc nhảy thẳng tới mục cần.

Đọc nhanh bằng trang `index.html` cùng thư mục (mở bằng trình duyệt, đọc offline được).

## Mục lục

| # | Tài liệu | Dùng khi |
|---|---|---|
| 1 | [Kiến trúc](01-kien-truc.md) | Muốn biết hệ thống gồm gì, request đi đâu, đọc code ở đâu, biến môi trường nào |
| 2 | [Luồng nghiệp vụ](02-luong-nghiep-vu.md) | Muốn hiểu từ đăng ký tổ chức tới hợp đồng, hoá đơn, thu tiền, sửa chữa, trả phòng |
| 3 | [Dữ liệu](03-du-lieu.md) | Cần biết bảng/quan hệ, ràng buộc, migration, sao lưu |
| 4 | [Hướng dẫn sử dụng](04-huong-dan-su-dung.md) | Cần làm việc hằng ngày trên web theo từng vai (Chủ, Quản lý, Thợ, Khách thuê, QTHT) |
| 5 | [Sổ tay vận hành](05-so-tay-van-hanh.md) | Deploy, rollback, sao lưu/khôi phục, đổi khoá, xử lý sự cố, lịch bảo trì |
| 6 | [Bảo mật](06-bao-mat.md) | Quyền theo vai trò, tách dữ liệu giữa tổ chức, rủi ro còn lại |

## Quy ước

- **Không ghi giá trị khoá, mật khẩu, token, mã tham gia.** Chỉ ghi tên biến và nơi lưu (`.env.prod`, `.env.server` trên VM).
- Chỗ không kiểm được từ repo (cấu hình server, dịch vụ ngoài) ghi **(cần xác nhận)**. Lệnh chưa chạy thử khi soạn ghi *(cần thử một lần)*.
- Mọi câu lần được tới file code, config hoặc lệnh đã chạy thật. Đường dẫn file tính từ gốc repo.
- Tiền: VND. Thời điểm lưu `TIMESTAMPTZ`, đồng hồ backend theo `Asia/Ho_Chi_Minh` ([Dữ liệu](03-du-lieu.md), 3.6).
- Tên kỹ thuật còn `ardo` / `ARDO_*` / `miniapart` (biến môi trường, project docker, DB, khoá `sessionStorage` `ardo.maThamGia`, class CSS `.ardo`) được **giữ cố ý** để không phá server và không làm người dùng bị đăng xuất.
- Sơ đồ: khối `mermaid` trong `.md` (dòng đầu `%% svg: <tên>`) + file vẽ tay `diagrams/<tên>.svg`. Tiền tố tên: `kt-` (kiến trúc), `dl-` (dữ liệu), `vh-` (vận hành); các tài liệu khác dùng tiền tố riêng. Tối đa 2 sơ đồ mỗi tài liệu.
- Rủi ro viết thẳng, có mức độ; không tô hồng.

## Bạn vừa đổi … → cập nhật file …

Sửa code thì sửa `.md` **trong cùng commit**, rồi build lại `index.html`.

| Bạn vừa đổi | Cập nhật |
|---|---|
| Thêm/đổi module backend, endpoint, cách đăng nhập/JWT, cổng gọi API | [1. Kiến trúc](01-kien-truc.md) (1.4–1.6); nếu đổi quyền: [6. Bảo mật](06-bao-mat.md) |
| Thêm/đổi biến môi trường (`application.yml`, `docker-compose*.yml`, `.env.server.example`) | [1. Kiến trúc](01-kien-truc.md) (1.9) và [5. Sổ tay](05-so-tay-van-hanh.md) nếu đổi cách đặt |
| Thêm/đổi đường dẫn, màn, vai trò trong `dinhTuyen.ts` / `congKhai/tuyen.ts` | [1. Kiến trúc](01-kien-truc.md) (1.5), [4. Hướng dẫn](04-huong-dan-su-dung.md), [6. Bảo mật](06-bao-mat.md) |
| Thêm migration, bảng, cột, ràng buộc | [3. Dữ liệu](03-du-lieu.md) (3.1–3.5) |
| Đổi cách tính tiền, hoá đơn, trạng thái, quy trình nghiệp vụ | [2. Luồng nghiệp vụ](02-luong-nghiep-vu.md), [3. Dữ liệu](03-du-lieu.md) nếu đổi bảng |
| Đổi nhà gửi mail, mẫu thư, hạn link | [1. Kiến trúc](01-kien-truc.md) (1.7), [5. Sổ tay](05-so-tay-van-hanh.md) (5.5) |
| Đổi nơi/cách lưu ảnh | [1. Kiến trúc](01-kien-truc.md) (1.8), [3. Dữ liệu](03-du-lieu.md) (3.8–3.9) |
| Đổi compose, Caddyfile, nginx, giới hạn RAM, cron, sao lưu | [5. Sổ tay](05-so-tay-van-hanh.md), [1. Kiến trúc](01-kien-truc.md) (1.3), [3. Dữ liệu](03-du-lieu.md) (3.9) |
| Đổi VM, DNS, tên miền, nhà cung cấp mail | [5. Sổ tay](05-so-tay-van-hanh.md) (5.1, 5.10), [1. Kiến trúc](01-kien-truc.md) |
| Đổi màn hình/thao tác của người dùng | [4. Hướng dẫn](04-huong-dan-su-dung.md) |
| Đổi cơ chế tách tổ chức, rate limit, Turnstile, guard prod | [6. Bảo mật](06-bao-mat.md), [3. Dữ liệu](03-du-lieu.md) (3.4) |
| Đổi tài khoản demo / ngày seed demo | [3. Dữ liệu](03-du-lieu.md) (3.7), [5. Sổ tay](05-so-tay-van-hanh.md) (5.11) |

## Cách build `index.html`

Chỉ cần Node (không cài thêm gói). Từ **gốc repo**:

```sh
node scripts/docs-build.mjs docs/he-thong
```

Script đọc `docs/he-thong/docs.json` (thứ tự và tên 7 tài liệu), các file `.md`, sơ đồ `diagrams/*.svg` và font `fonts/`, rồi tạo `docs/he-thong/index.html` một file duy nhất. File `.md` chưa viết hiện khung "đang viết". Sơ đồ thiếu `.svg` thì trang hiện mã Mermaid kèm cảnh báo. Sau khi build, mở `index.html` kiểm bằng mắt (mục lục, sơ đồ, bảng không tràn) rồi commit cả `.md`, `.svg`, `index.html`.

Renderer chỉ hỗ trợ: tiêu đề, đoạn, danh sách lồng, bảng, trích dẫn, code, **đậm**, *nghiêng*, `code`, link. Link giữa tài liệu viết `[Dữ liệu](03-du-lieu.md)`; không dùng HTML thô, footnote, ảnh.

## Tài liệu cũ

`docs/MINIAPART_SYSTEM_CONTEXT.md` là bản mô tả **trước SaaS** (một chủ, một DB, chưa có tổ chức/tài khoản toàn cục). Nó đã được **thay bằng bộ này**; chỉ giữ để tra cứu lịch sử, không dùng làm nguồn sự thật. Những tài liệu khác còn dùng làm nguồn tham khảo: `docs/saas/02-spec.md` (spec SaaS), `docs/saas/03-plan-thi-cong.md`, `docs/saas/01-ra-soat-tach-du-lieu.md`, báo cáo từng lô `docs/saas/shots/s*/BAO-CAO.md`, `docs/adr/`, `deploy/README-ardo.md` (lệnh deploy lần đầu).

## Lịch sử tên

| Giai đoạn | Tên | Ghi chú |
|---|---|---|
| Ban đầu | **MiniApart** | Quản lý nhà cho thuê một chủ. Repo vẫn tên `MiniApart`, DB `miniapart`, project demo `miniapart-prj1demo` |
| Chuyển SaaS | **Ardo** | Nhiều tổ chức. Biến `ARDO_*`, project `ardo-prod`/`ardo-edge`, khoá `ardo.maThamGia` còn từ giai đoạn này |
| Hiện tại | **Lumor** | Tên thương hiệu, tên miền `lumor.id.vn`, người gửi mail `Lumor <no-reply@lumor.id.vn>` |

Tên kỹ thuật cũ không đổi theo thương hiệu: đổi sẽ phải di chuyển volume/DB và đăng xuất toàn bộ người dùng, không đáng.
