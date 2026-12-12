# Chạy Lumor trên máy của mình (local) — để tự chỉnh DB thoải mái

Bản này chạy hoàn toàn trên laptop của bạn: có app, có **hộp cát tua thời gian** giống bản demo trên server, và **DB toàn quyền** (sửa/xoá gì cũng được, hỏng thì dựng lại). Không ảnh hưởng ai khác.

> Bản demo chung `demo.lumor.id.vn` vẫn dùng để **test chung và thuyết trình** (DB chỉ đọc). Muốn thử SQL tay → dùng bản local này.

## Cần có
- **Docker Desktop** đang chạy (Windows/Mac) — tải ở https://www.docker.com/products/docker-desktop
- **Git** và quyền đọc repo `nthieuu205z/lumor-app`
- RAM trống khoảng 2 GB; lần đầu build mất 5–10 phút

## 5 bước

**1. Lấy code**
```bash
git clone https://github.com/nthieuu205z/lumor-app.git
cd lumor-app
```

**2. Tạo file khoá bí mật `.env`** (chỉ làm một lần; file này không bao giờ đưa lên Git)

Windows (PowerShell):
```powershell
powershell -ExecutionPolicy Bypass -File scripts/init-local.ps1
```
Mac / Linux:
```bash
k() { openssl rand -base64 48 | tr -d '\n'; }
printf 'POSTGRES_PASSWORD=%s\nAPP_DB_PASSWORD=%s\nJWT_SECRET=%s\nANH_LINK_SECRET=%s\nAPP_PROFILE=local\nBIND_ADDRESS=127.0.0.1\nFRONTEND_PORT=5173\n' "$(k)" "$(k)" "$(k)" "$(k)" > .env
```

**3. Chạy**
```bash
docker compose -p lumor-local -f docker-compose.yml -f docker-compose.tu-test.yml up -d --build
```
Đợi đến khi `docker compose -p lumor-local ps` báo 3 container `healthy` (backend nạp 2 hộp cát mất thêm ~1 phút).

Rồi cấp quyền cho nút **Khôi phục** (mỗi lần dựng DB mới — lần đầu và sau `down -v`; bỏ qua bước này thì Khôi phục báo lỗi 500):
```bash
docker cp deploy/demo/user-chi-doc.sql lumor-local-postgres-1:/tmp/quyen.sql
docker exec lumor-local-postgres-1 psql -q -U miniapart -d miniapart -f /tmp/quyen.sql
```

**4. Mở**

| Gì | Địa chỉ |
|---|---|
| App | http://localhost:5173 |
| Trang tua thời gian | http://localhost:18081/dieu-khien |
| DB (DBeaver / pgAdmin) | host `localhost`, port `15432`, database `miniapart`, user `miniapart`, mật khẩu = dòng `POSTGRES_PASSWORD` trong file `.env` |

Đăng nhập app bằng SĐT, mật khẩu chung `lumor-local-123`:

| Vai | Hộp 1 | Hộp 2 |
|---|---|---|
| Chủ | `0981000011` | `0982000011` |
| Quản lý | `0981000020` | `0982000020` |
| Thợ | `0981000031` | `0982000031` |
| Người thuê | `0981100001` | `0982100001` |

**5. Tắt / bật lại**
```bash
docker compose -p lumor-local down        # tắt, GIỮ dữ liệu
docker compose -p lumor-local -f docker-compose.yml -f docker-compose.tu-test.yml up -d   # bật lại
```

## Làm hỏng dữ liệu thì sao
- **Hỏng một hộp:** trang tua thời gian → nút **Khôi phục** của hộp đó (về dữ liệu mẫu + ngày thật).
- **Hỏng nặng (xoá nhầm bảng…)**: xoá sạch rồi dựng lại từ đầu:
  ```bash
  docker compose -p lumor-local down -v    # -v = xoá luôn DB của bản local
  docker compose -p lumor-local -f docker-compose.yml -f docker-compose.tu-test.yml up -d
  ```
  Đợi `healthy` rồi chạy lại lệnh cấp quyền ở bước 3.

## Lấy code mới của nhóm
```bash
git pull
docker compose -p lumor-local -f docker-compose.yml -f docker-compose.tu-test.yml up -d --build
```
Nếu có migration mới mà DB local đã bị sửa tay đến mức không chạy được → `down -v` rồi dựng lại.

## Lỗi hay gặp
| Hiện tượng | Cách xử lý |
|---|---|
| `JWT_SECRET ... Run scripts/init-local.ps1` | Chưa làm bước 2 (thiếu file `.env`) |
| `port is already allocated` | Cổng đang bị app khác dùng. Thêm vào `.env`: `FRONTEND_PORT=5174`, `DB_PORT=15433`, `DIEU_KHIEN_PORT=18082` rồi chạy lại bước 3 |
| PowerShell báo `The string is missing the terminator` | Đang dùng bản cũ của script; `git pull` rồi chạy lại bước 2 |
| Bấm Khôi phục báo lỗi / 500 | Chưa chạy lệnh cấp quyền ở bước 3 |
| Mở app thấy 502 | Backend đang khởi động, đợi 1 phút |
| Muốn nhiều hộp hơn | Thêm vào `.env`: `LUMOR_DEMO_TEN_HOP_CAT=Hộp 1,Hộp 2,Hộp 3` (tối đa 9) rồi chạy lại bước 3 |

## Quy tắc
- Sửa DB thoải mái **trên máy mình**. Thấy bug thì ghi lại **các bước trên app** để người khác làm lại được — bug chỉ xảy ra sau khi sửa tay SQL thường không phải bug thật.
- Không đưa file `.env` lên Git, không dùng mật khẩu local cho server.
