# Deploy Ardo trên VM GCP (e2-medium từ 12/12/2026, `ssh root@miniapart`)

| Tên | Project compose | DB | Env | Vào từ |
|---|---|---|---|---|
| **prod** `lumor.id.vn` | `ardo-prod` (`docker-compose.yml` + `docker-compose.production.yml`) | `miniapart` (volume riêng + ảnh riêng) | `.env.prod` | Caddy → `prod-web` |
| **demo** `demo.lumor.id.vn` (từ 13/12/2026) | `lumor-demo` (`docker-compose.yml` + `docker-compose.demo-dieu-khien.yml`) — 5 hộp cát tua thời gian, xem sổ tay 5.15. Project cũ `miniapart-prj1demo` đã tắt, giữ volume | `lumor_demo` | `.env.demo` | Caddy → `lumor-demo-web`; `/dieu-khien*` 404 |
| **Caddy** (một container) | `ardo-edge` (`deploy/docker-compose.edge.yml`) | — | `.env.server` (chỉ lấy `SITE_ADDRESS`) | `www.lumor.id.vn` → 301 `lumor.id.vn` |

Ba project nối với nhau bằng mạng ngoài `ardo_edge`. Secret của prod và demo là hai bộ khác nhau (`.env.prod`, `.env.server`, `chmod 600`, không commit; mẫu: `.env.server.example`).

---

## 1. Việc tay của Chủ tịch (không gửi khoá qua chat)

### 1.1 DNS email cho Resend (Tenten)
1. Đăng ký/đăng nhập resend.com → **Domains → Add Domain** → `lumor.id.vn` (region gần nhất, vd Singapore).
2. Resend hiện bảng bản ghi. Vào Tenten → quản lý DNS `lumor.id.vn` → thêm **đúng nguyên văn** từng dòng Resend đưa (tên + loại + giá trị). Thường gồm: `MX send` (bounce), `TXT send` (SPF `v=spf1 include:amazonses.com ~all`), `TXT resend._domainkey` (DKIM, chuỗi dài `p=...`).
3. Thêm thêm DMARC (Resend không bắt buộc nhưng cần để thư vào hộp chính): `TXT` tên `_dmarc`, giá trị `v=DMARC1; p=none; rua=mailto:<email của anh>`.
4. Quay lại Resend bấm **Verify**; chờ trạng thái `Verified` (vài phút đến vài giờ). Tenten có thể tự thêm `.lumor.id.vn` vào tên bản ghi: nếu thấy tên bị thành `send.lumor.id.vn.lumor.id.vn` thì nhập tên rút gọn (`send`).
5. Giữ bản ghi A đang có: `@`, `www`, `demo` → `34.87.183.201`. (Dùng Brevo thay Resend: làm tương tự — Brevo cho TXT `brevo-code`, 2 CNAME `brevo1/2._domainkey`, và DMARC; đặt `ARDO_EMAIL_PROVIDER=brevo`.)

### 1.2 Tạo API key và dán vào VM
1. Resend → **API Keys → Create API Key** → quyền **Sending access**, domain `lumor.id.vn` → copy khoá (chỉ hiện một lần).
2. Google Cloud Console → Compute Engine → VM instances → nút **SSH** ở dòng VM. Trong cửa sổ SSH chạy (khoá nhập ẩn, không hiện, không vào lịch sử lệnh; không dán vào chat):
```sh
sudo -i
cd /opt/miniapart
read -rsp 'Dán khoá rồi Enter: ' K; echo
sed -i "s|^ARDO_EMAIL_API_KEY=.*|ARDO_EMAIL_API_KEY=$K|; s|^ARDO_EMAIL_PROVIDER=.*|ARDO_EMAIL_PROVIDER=resend|; s|^ARDO_CHO_PHEP_EMAIL_LOG=.*|ARDO_CHO_PHEP_EMAIL_LOG=false|" .env.prod
unset K; chmod 600 .env.prod
docker compose --env-file .env.prod -f docker-compose.yml -f docker-compose.production.yml up -d backend
docker logs ardo-prod-backend-1 2>&1 | grep -c '!!!'    # phải ra 0 (hết cảnh báo email)
```
3. Thử: trang `https://lumor.id.vn` → Dùng thử miễn phí → đăng ký bằng email thật → thư xác thực phải về hộp thư.

---

## 2. Hành vi email của prod (đọc kỹ)
- `ARDO_EMAIL_PROVIDER=resend|brevo` + `ARDO_EMAIL_API_KEY` → gửi thật. Thiếu khoá khi provider là resend/brevo → **backend không khởi động**.
- Chưa có khoá: đặt tạm `ARDO_EMAIL_PROVIDER=log` **và** `ARDO_CHO_PHEP_EMAIL_LOG=true`. Prod lên được, nhưng: **không thư nào được gửi**; link xác thực/đặt lại mật khẩu chỉ nằm trong log (`docker logs ardo-prod-backend-1`); mỗi lần khởi động guard in cảnh báo `!!! ARDO_EMAIL_PROVIDER=log trong production …`. Người đăng ký ngoài sẽ KHÔNG nhận được thư, nên chỉ dùng cách này để QTHT tự đặt mật khẩu (link in ra log, xem §3.5) trước khi có khoá.
- `provider=log` mà không có cờ → backend từ chối khởi động. Không có đường nào bỏ qua xác thực email âm thầm.

---

## 3. Lệnh deploy lần đầu (điều phối chạy, theo thứ tự)

Điều kiện: nhánh `saas/s7-deploy` (hoặc nhánh đã gộp) đã nằm trên VM ở `/opt/miniapart`; DNS A đã trỏ.

```sh
ssh root@miniapart
cd /opt/miniapart
git fetch --all && git status -sb          # kiểm đang ở nhánh nào; checkout nhánh đã gộp rồi git pull
```

### 3.1 Sao lưu demo TRƯỚC khi nâng (V64 → V65+) — bắt buộc
```sh
mkdir -p /var/backups/ardo && chmod 700 /var/backups/ardo
T=$(date -u +%Y%m%dT%H%M%SZ)
docker exec miniapart-prj1demo-postgres-1 pg_dump -U miniapart --format=custom --no-owner miniapart_demo_prj1 > /var/backups/ardo/demo-truoc-ardo-$T.dump
docker run --rm -v miniapart-prj1demo_demo_attachments:/a:ro -v /var/backups/ardo:/b alpine tar -czf /b/demo-anh-truoc-ardo-$T.tgz -C /a .
ls -l /var/backups/ardo; docker exec miniapart-prj1demo-postgres-1 pg_restore -l < /var/backups/ardo/demo-truoc-ardo-$T.dump | wc -l   # phải > 0
cat /etc/cron.d/miniapart-backup           # cron cũ của demo: để nguyên, chỉ đọc xem còn đúng tên container/volume
```
(Tên volume nếu khác: `docker volume ls | grep demo`.)

Lấy ngày seed của demo (backend so với ngày hôm nay mỗi lần khởi động; lệch thì **không lên**) rồi ghi vào `.env.server`:
```sh
D=$(docker exec miniapart-prj1demo-postgres-1 psql -U miniapart -d miniapart_demo_prj1 -tAc "select gia_tri_sau from nhat_ky_thao_tac where hanh_dong='DEMO_DATASET_READY'")
echo "ngày seed = $D"                       # đúng 1 dòng dạng 2026-11-xx
grep -q '^DEMO_REFERENCE_DATE=' .env.server && sed -i "s|^DEMO_REFERENCE_DATE=.*|DEMO_REFERENCE_DATE=$D|" .env.server || echo "DEMO_REFERENCE_DATE=$D" >> .env.server
```

### 3.2 (Khuyến nghị) swap 1 GB cho máy 2 GB
```sh
swapon --show | grep -q . || { fallocate -l 1G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab; }
```

### 3.3 Tạo `.env.prod`, bổ sung `.env.server`
```sh
grep -q '^SITE_ADDRESS=' .env.server || echo 'SITE_ADDRESS=lumor.id.vn' >> .env.server   # .env.server cũ giữ nguyên các khoá demo
k() { openssl rand -base64 48 | tr -d '\n=/+' ; }
umask 077
cat > .env.prod <<EOF
JWT_SECRET=$(k)
ANH_LINK_SECRET=$(k)
POSTGRES_PASSWORD=$(k)
APP_DB_PASSWORD=$(k)
ARDO_PUBLIC_URL=https://lumor.id.vn
ARDO_EMAIL_PROVIDER=log
ARDO_EMAIL_API_KEY=
ARDO_EMAIL_FROM=Ardo <no-reply@lumor.id.vn>
ARDO_CHO_PHEP_EMAIL_LOG=true
ARDO_QTHT_EMAIL=<email QTHT đầu tiên>
BACKUP_DIR=/var/backups/ardo
EOF
```
`ARDO_QTHT_EMAIL`: thay bằng email thật (một dòng, sửa bằng `nano .env.prod`; không `cat` file này ra màn hình). `ARDO_CHO_PHEP_EMAIL_LOG=true` là tạm cho đến khi §1.2 xong.

### 3.4 Lên: demo → prod → Caddy
```sh
DEMO="docker compose --env-file .env.server -f docker-compose.demo.yml -f docker-compose.server.yml"
PROD="docker compose --env-file .env.prod -f docker-compose.yml -f docker-compose.production.yml"
EDGE="docker compose --env-file .env.server -f deploy/docker-compose.edge.yml"
$DEMO config -q && $PROD config -q && $EDGE config -q && echo CONFIG_OK
docker network create ardo_edge
$DEMO up -d --build --remove-orphans   # Flyway nâng demo lên V68; --remove-orphans gỡ Caddy cũ (giải phóng cổng 80/443). Mọi người đăng nhập lại một lần (token đổi dạng).
$PROD up -d --build                    # prod trống: tự dọn dữ liệu mẫu V2, khởi tạo QTHT
$EDGE up -d                            # Caddy cấp chứng chỉ Let's Encrypt cho lumor.id.vn, www, demo
```
Giữa `--remove-orphans` và `$EDGE up` các tên miền gián đoạn vài phút. Chứng chỉ cũ nằm ở volume `miniapart-prj1demo_caddy_data`, Caddy mới cấp lại (cần cổng 80/443 mở, DNS đã đúng).

### 3.5 Lấy link QTHT (hiện một lần) và kiểm
```sh
docker logs ardo-prod-backend-1 2>&1 | grep 'Khởi tạo QTHT'     # mở link trong trình duyệt → đặt mật khẩu → vào /nen-tang
```
Link là bí mật dùng một lần (24 giờ). Hết hạn/chưa dùng: `$PROD up -d --force-recreate backend` (cấp link mới, không tạo trùng). Sau khi QTHT kích hoạt, có thể xoá dòng `ARDO_QTHT_EMAIL` (không bắt buộc).

```sh
docker compose ls                                                   # 3 project: ardo-prod, miniapart-prj1demo, ardo-edge
curl -sI https://lumor.id.vn | head -1; curl -sI https://demo.lumor.id.vn | head -1
curl -sI https://www.lumor.id.vn/tim-phong | grep -i '^location'    # https://lumor.id.vn/tim-phong (301)
docker exec ardo-prod-postgres-1 psql -U miniapart -d miniapart -tAc "select (select count(*) from tai_khoan),(select count(*) from nguoi_dung),(select count(*) from toa_nha)"   # 1|1|0
curl -s https://lumor.id.vn/api/public/toa-nha                       # []
```
Demo: `https://demo.lumor.id.vn` đăng nhập bằng SĐT mẫu (chủ `0999000011`, quản lý `0999000020`, thợ `0999000031`, khách thuê `0999100001`, QTHT `0999000001`; mật khẩu = `DEMO_PASSWORD` trong `.env.server`).

### 3.6 Đo bộ nhớ trên VM (quyết định nâng cỡ máy)
Mở vài màn mỗi bên, chờ 10 phút, rồi:
```sh
docker stats --no-stream --format 'table {{.Name}}\t{{.MemUsage}}\t{{.MemPerc}}'; free -m
for c in $(docker ps -q); do docker inspect -f '{{.Name}} OOM={{.State.OOMKilled}} restart={{.RestartCount}}' $c; done
```
**Nâng e2-medium khi**: tổng MemUsage các container > 85% × 2 GB (≈ 1740 MiB), **hoặc** có container `OOM=true`/`restart` tăng, **hoặc** swap đang dùng liên tục (`free -m`). Giới hạn đang đặt (đổi trong `docker-compose.production.yml` / `docker-compose.server.yml`): backend prod `-Xmx512m` + `mem_limit 720m`, backend demo `-Xmx384m` + `600m`, mỗi Postgres `shared_buffers=64MB` + `192m`, nginx `32m` ×2, Caddy `64m`.

### 3.7 Cron sao lưu prod (hằng ngày 02:00, giữ 14 bản, DB + ảnh)
```sh
cat > /etc/cron.d/ardo-backup <<'EOF'
0 2 * * * root cd /opt/miniapart && docker compose --env-file .env.prod -f docker-compose.yml -f docker-compose.production.yml run --rm backup once >> /var/log/ardo-backup.log 2>&1
EOF
chmod 644 /etc/cron.d/ardo-backup
# chạy thử một lần + kiểm bản mới nhất
cd /opt/miniapart; PROD="docker compose --env-file .env.prod -f docker-compose.yml -f docker-compose.production.yml"
$PROD run --rm backup once
B=$(ls -d /var/backups/ardo/miniapart-* | sort | tail -1); $PROD run --rm --entrypoint sh backup /opt/miniapart/restore-check.sh /backups/$(basename $B); echo "exit=$?"   # 0
docker exec ardo-prod-postgres-1 sh -c 'for d in $(psql -U miniapart -d postgres -tAc "select datname from pg_database where datname like '"'"'miniapart_restore_%'"'"'"); do dropdb -U miniapart $d; done'   # dọn DB thử khôi phục
```
Sao lưu thư mục ảnh/DB demo: cron cũ `/etc/cron.d/miniapart-backup` giữ nguyên (xem §3.1). Nên chép thư mục `/var/backups/ardo` ra ngoài VM định kỳ (cùng ổ đĩa không phải bản sao an toàn).

---

## 4. Khôi phục / quay lại
**Demo hỏng sau khi nâng** (dùng bản §3.1; dừng chỉ demo, không đụng prod):
```sh
DEMO="docker compose --env-file .env.server -f docker-compose.demo.yml -f docker-compose.server.yml"
git checkout <nhánh/commit cũ>                      # code cũ (V64)
$DEMO stop backend frontend
docker exec miniapart-prj1demo-postgres-1 psql -U miniapart -d postgres -c "drop database miniapart_demo_prj1 with (force)" -c "create database miniapart_demo_prj1"
docker exec -i miniapart-prj1demo-postgres-1 pg_restore -U miniapart --no-owner -d miniapart_demo_prj1 < /var/backups/ardo/demo-truoc-ardo-<T>.dump
docker run --rm -v miniapart-prj1demo_demo_attachments:/a -v /var/backups/ardo:/b alpine sh -c 'rm -rf /a/* && tar -xzf /b/demo-anh-truoc-ardo-<T>.tgz -C /a'
$DEMO up -d --build
```
**Prod**: `restore-check.sh` chỉ khôi phục vào DB phụ để kiểm. Khôi phục thật: dừng backend, `pg_restore --clean --if-exists --no-owner -d miniapart` bản `database.dump`, giải nén `attachments.tar.gz` vào volume ảnh, bật lại backend.

---

## 5. DNS cần có
| Tên | Loại | Giá trị |
|---|---|---|
| `@` (lumor.id.vn) | A | 34.87.183.201 (đã có) |
| `www` | A | 34.87.183.201 (đã có; Caddy chuyển 301 về `lumor.id.vn`) |
| `demo` | A | 34.87.183.201 (đã có) |
| email | MX/TXT/CNAME | theo Resend/Brevo (§1.1) + `_dmarc` TXT |

Giữ IP tĩnh: `gcloud compute addresses list` (cột STATUS `IN_USE` nghĩa là đã đặt tĩnh); chưa tĩnh thì `gcloud compute addresses create ardo-ip --addresses 34.87.183.201 --region asia-southeast1`.

---

## 6. Nâng cỡ máy (khi §3.6 báo thiếu)
Điều phối được phép chạy, không cần hỏi duyệt chi (spec C7). Máy tắt khoảng 1–2 phút; sau đó các container tự lên (`restart: unless-stopped`).
```sh
gcloud compute addresses list                       # kiểm IP đã tĩnh (34.87.183.201 giữ nguyên sau khi tắt/bật)
gcloud compute instances list                       # lấy <vm> và <zone> (zone thuộc asia-southeast1)
gcloud compute instances stop <vm> --zone <zone> && gcloud compute instances set-machine-type <vm> --zone <zone> --machine-type e2-medium && gcloud compute instances start <vm> --zone <zone>
```
Sau khi lên: SSH lại, `docker compose ls`, chạy lại §3.5 (curl) và §3.6. Khi đã lên e2-medium (4 GB) có thể nới `-Xmx` và `mem_limit` trong hai file compose.

## 7. Hành vi cần nhớ
- Caddy không log query string; `/xac-thuc-email`, `/dat-lai-mat-khau`, `/tham-gia` trả `Referrer-Policy: no-referrer`; mọi trang có `Strict-Transport-Security`.
- Guard prod từ chối chạy nếu còn tài khoản mẫu V2 (`0900000001/02/03/04/06`) đang hoạt động. Trên DB mới tinh (chỉ dữ liệu V2 + tổ chức `demo` rỗng) backend tự xoá chúng trước; DB có thêm dữ liệu khác thì không tự xoá gì và guard dừng backend.
- Prod chạy với `SPRING_PROFILES_ACTIVE=production` và user DB `miniapart_app` (không superuser); Flyway dùng user `miniapart`.

## Tổ chức mẫu thay demo riêng

`demo.<SITE_ADDRESS>` nay chỉ 301 về `<SITE_ADDRESS>` (Caddyfile). Dữ liệu mẫu là tổ chức `mau-lumor` trong prod, nạp một lần: thêm `ARDO_NAP_TO_CHUC_MAU=true` và `ARDO_MAU_MAT_KHAU=<>=12 ký tự>` vào `.env.prod`, `$PROD up -d backend`, xem log `Đã nạp tổ chức mẫu`, rồi xoá hai dòng đó và `$PROD up -d backend`. Idempotent; không có QTHT mẫu. Tắt demo giữ volume: `$DEMO down` (không `-v`). Chi tiết và lệnh đầy đủ: `docs/he-thong/05-so-tay-van-hanh.md` mục 5.14.

