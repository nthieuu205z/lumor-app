# 5. Sổ tay vận hành

Mọi lệnh chạy trên VM sau khi vào được máy (mục 5.1). Lệnh lấy từ `deploy/README-ardo.md` và phiên deploy thật ngày 29/11/2026. Lệnh chưa chạy thử ghi *(cần thử một lần)*.

## 5.1 Vào VM và lệnh viết tắt

- Máy: GCP `miniapart`, vùng asia-southeast1 (Singapore), **e2-medium (2 vCPU, 4 GB)** từ 12/12/2026 (trước đó e2-small), Ubuntu, IP tĩnh `34.87.183.201`. Chi phí khoảng $30/tháng (giá tham khảo, xác nhận trên GCP Billing).
- Cách vào: `ssh root@miniapart` (OpenSSH bằng khoá, đi qua mạng Tailscale tới `100.70.215.75`; Tailscale SSH đã tắt 11/12/2026 bằng `tailscale set --ssh=false` nên không còn bị hỏi xác nhận 12 giờ/lần). Khoá được phép nằm ở `/root/.ssh/authorized_keys`.
- **Từ 12/12/2026 SSH chỉ vào được qua Tailscale** (`tailscale0`); mọi đường khác bị chặn bằng luật iptables do unit `ssh-tailnet-only` dựng lại mỗi lần khởi động (`/usr/local/sbin/ssh-tailnet-only.sh`). Hệ quả: nút **SSH** trên Google Cloud Console **không còn dùng được** (nó đi qua IP công khai). Nếu Tailscale hỏng, vào bằng **Compute Engine → VM → Serial port (interactive)**, rồi `systemctl disable --now ssh-tailnet-only && iptables -D INPUT -p tcp --dport 22 ! -i tailscale0 -m conntrack --ctstate NEW -j DROP` để mở lại tạm.
- Kiểm nhanh: từ máy ngoài tailnet `nc -w3 34.87.183.201 22` phải treo/không ra banner; từ máy trong tailnet `nc -w3 100.70.215.75 22` phải thấy `SSH-2.0-OpenSSH…`.
- Code ở `/opt/miniapart`.

Đặt ba lệnh viết tắt (mỗi phiên SSH một lần). Mọi mục sau dùng chúng:

```sh
cd /opt/miniapart
PROD="docker compose --env-file .env.prod -f docker-compose.yml -f docker-compose.production.yml"
DEMO="docker compose --env-file .env.server -f docker-compose.demo.yml -f docker-compose.server.yml"
EDGE="docker compose --env-file .env.server -f deploy/docker-compose.edge.yml"
```

Ba project: `ardo-prod` (bản thật, gồm tổ chức mẫu — 5.14), `miniapart-prj1demo` (demo cũ, **sẽ tắt** sau khi nạp tổ chức mẫu, giữ volume), `ardo-edge` (Caddy). Chi tiết: [Kiến trúc](01-kien-truc.md), 1.3. **Không `cat` `.env.prod` / `.env.server` ra màn hình** (có khoá bí mật).

## 5.2 Deploy bản mới

```mermaid
%% svg: vh-deploy
flowchart LR
  A[1 Sao lưu] --> B[2 Lấy code] --> C[3 Kiểm cấu hình] --> D[4 Dựng lại] --> E[5 Kiểm]
  E -->|không lên| F[Lùi code + khôi phục DB]
```

Quy tắc: **demo trước, prod sau**; mỗi lần chỉ một project.

1. Sao lưu prod ngay (an toàn nhất trước khi có migration mới):
   ```sh
   $PROD run --rm backup once
   ls -d /var/backups/ardo/miniapart-* | sort | tail -1     # ghi lại tên bản vừa tạo
   ```
2. Lấy code. Nhánh trên VM là `main`, remote là `lumor` (repo `nthieuu205z/lumor-app`):
   ```sh
   git fetch --all && git status -sb
   git log --oneline -1                                      # ghi lại commit hiện tại để lùi
   git pull --ff-only lumor main
   ```
3. Kiểm cú pháp cấu hình, phải in `CONFIG_OK`:
   ```sh
   $DEMO config -q && $PROD config -q && $EDGE config -q && echo CONFIG_OK
   ```
4. Dựng lại demo, xem nó lên, rồi mới prod:
   ```sh
   $DEMO up -d --build
   docker logs --tail 50 miniapart-prj1demo-backend-1
   $PROD up -d --build
   docker logs --tail 50 ardo-prod-backend-1
   ```
   Chỉ đổi frontend: `$PROD up -d --build frontend`. Caddy chỉ cần `$EDGE up -d` khi đổi `deploy/Caddyfile`.
5. Kiểm:
   ```sh
   docker compose ls                                          # 3 project
   curl -sI https://lumor.id.vn | head -1
   curl -sI https://demo.lumor.id.vn | head -1
   curl -s https://lumor.id.vn/api/health                     # {"status":"UP","database":"UP"}
   ```
   Rồi mở web, đăng nhập thử.

Ghi chú:
- Migration (Flyway) chạy tự động khi backend khởi động. Backend lên chậm lần đầu sau khi có migration là bình thường.
- Nếu có migration, đăng nhập cũ thường còn dùng được; riêng lần nâng V65 (SaaS) mọi người phải đăng nhập lại.
- Cẩn thận trên máy 2 GB: `--build` Java + frontend cùng lúc rất nặng RAM/CPU, web có thể chậm vài phút. Swap 2 GB giúp không bị OOM.

## 5.3 Rollback (quay lại)

Chọn theo tình huống:

**A. Lỗi code, chưa có migration mới.** Chỉ cần lùi code:

```sh
git checkout <commit-cũ>        # commit đã ghi ở 5.2 bước 2
$PROD up -d --build
```

**B. Có migration mới đã chạy.** Lùi code **không đủ**: DB đã đổi schema, code cũ có thể không chạy (và Flyway không có "lùi"). Phải khôi phục DB từ bản sao lưu bước 1 của 5.2:

1. `git checkout <commit-cũ>`.
2. Dừng backend + frontend, khôi phục DB và ảnh (xem mục 5.4, "Khôi phục thật").
3. `$PROD up -d --build`.

**C. Demo hỏng sau khi nâng** (dùng bản sao lưu `demo-truoc-ardo-<T>.dump` + `demo-anh-truoc-ardo-<T>.tgz` trong `/var/backups/ardo`, không đụng prod):

```sh
git checkout <commit-cũ>
$DEMO stop backend frontend
docker exec miniapart-prj1demo-postgres-1 psql -U miniapart -d postgres -c "drop database miniapart_demo_prj1 with (force)" -c "create database miniapart_demo_prj1"
docker exec -i miniapart-prj1demo-postgres-1 pg_restore -U miniapart --no-owner -d miniapart_demo_prj1 < /var/backups/ardo/demo-truoc-ardo-<T>.dump
docker run --rm -v miniapart-prj1demo_demo_attachments:/a -v /var/backups/ardo:/b alpine sh -c 'rm -rf /a/* && tar -xzf /b/demo-anh-truoc-ardo-<T>.tgz -C /a'
$DEMO up -d --build
```

Thay `<T>` bằng thời điểm thật (`ls /var/backups/ardo`).

## 5.4 Sao lưu và khôi phục

Lịch sao lưu tự động và nơi lưu: [Dữ liệu](03-du-lieu.md), 3.9.

**Sao lưu tay prod (DB + ảnh):**

```sh
$PROD run --rm backup once
```

**Kiểm bản mới nhất khôi phục được** (vào DB phụ, không đụng DB thật; kết quả `exit=0`):

```sh
B=$(ls -d /var/backups/ardo/miniapart-* | sort | tail -1)
$PROD run --rm --entrypoint sh backup /opt/miniapart/restore-check.sh /backups/$(basename $B); echo "exit=$?"
```

**Đã thử khôi phục thật ngày 12/12/2026** (cách thủ công, độc lập với `restore-check.sh`): bản `miniapart-20261212T020003Z` qua `sha256sum -c SHA256SUMS` (khớp), khôi phục vào một container Postgres 17 tạm, rồi đếm dòng so với prod — **giống hệt**: `to_chuc=4 nguoi_dung=68 hop_dong=66 hoa_don=252 thanh_toan=246`, 59 bảng ở cả hai. Lỗi duy nhất là 119 lệnh `GRANT` tới role `miniapart_app` (DB tạm không có role đó; dữ liệu không ảnh hưởng). Container tạm đã xoá sau khi kiểm.

Dọn DB thử khôi phục sau khi kiểm:

```sh
docker exec ardo-prod-postgres-1 sh -c 'for d in $(psql -U miniapart -d postgres -tAc "select datname from pg_database where datname like '"'"'miniapart_restore_%'"'"'"); do dropdb -U miniapart $d; done'
```

**Khôi phục thật prod.** `restore-check.sh` chỉ khôi phục vào DB phụ để kiểm. Khôi phục thật *(cần thử một lần, làm lúc không có khách; phiên thật chưa từng chạy)*:

1. `$PROD stop backend frontend`
2. Chọn bản: `ls /var/backups/ardo`, đặt `B=/var/backups/ardo/miniapart-<thời điểm>`; kiểm `cd $B && sha256sum -c SHA256SUMS`.
3. DB: `docker exec -i ardo-prod-postgres-1 pg_restore -U miniapart --clean --if-exists --no-owner -d miniapart < $B/database.dump`
4. Ảnh: giải `attachments.tar.gz` vào volume ảnh của prod (tên volume: `docker volume ls | grep ardo-prod`), cùng cách lệnh `docker run … alpine tar -xzf` ở mục 5.3C.
5. `$PROD up -d` rồi kiểm như 5.2 bước 5.

**Chép ra ngoài VM** (bản sao cùng ổ đĩa không phải bản sao an toàn): ví dụ từ máy cá nhân `scp -r root@miniapart:/var/backups/ardo ./ardo-backup` *(cần thử một lần)*.

## 5.5 Đổi khoá Resend (API key gửi mail)

Dùng khi khoá lộ hoặc muốn đổi. Khoá **không** bao giờ nhập vào chat hay in ra màn hình.

1. Resend (resend.com) → **API Keys → Create API Key** → quyền **Sending access**, domain `lumor.id.vn` → copy (chỉ hiện một lần).
2. Trên VM (đã `cd /opt/miniapart`), `read -rsp` nhận khoá ẩn, không hiện, không vào lịch sử lệnh:
   ```sh
   read -rsp 'Dán khoá rồi Enter: ' K; echo
   sed -i "s|^ARDO_EMAIL_API_KEY=.*|ARDO_EMAIL_API_KEY=$K|; s|^ARDO_EMAIL_PROVIDER=.*|ARDO_EMAIL_PROVIDER=resend|; s|^ARDO_CHO_PHEP_EMAIL_LOG=.*|ARDO_CHO_PHEP_EMAIL_LOG=false|" .env.prod
   unset K; chmod 600 .env.prod
   $PROD up -d backend
   docker logs ardo-prod-backend-1 2>&1 | grep -c '!!!'      # phải ra 0 (hết cảnh báo email)
   ```
3. Thử: `https://lumor.id.vn` → đăng ký bằng email thật → thư xác thực phải về hộp thư.
4. Xoá khoá cũ trên Resend (**API Keys → Delete**).

Dùng Brevo thay Resend: đặt `ARDO_EMAIL_PROVIDER=brevo` và DNS theo Brevo (xem `deploy/README-ardo.md` §1.1).

## 5.6 Xoay `JWT_SECRET`

`JWT_SECRET` ký token đăng nhập ([Kiến trúc](01-kien-truc.md), 1.6). Xoay khi nghi lộ khoá.

**Hậu quả: mọi người đăng nhập lại** (token cũ sai chữ ký, bị từ chối). Dữ liệu và mật khẩu không đổi. Ảnh dùng khoá khác (`ANH_LINK_SECRET`); link ảnh đang mở (hạn 15 phút) vẫn dùng khoá đó.

```sh
cp -p .env.prod /root/env.prod.bak-$(date +%Y%m%d)              # giữ bản dự phòng, chmod 600
K=$(openssl rand -base64 48 | tr -d '\n=/+')
sed -i "s|^JWT_SECRET=.*|JWT_SECRET=$K|" .env.prod
unset K; chmod 600 .env.prod
$PROD up -d --force-recreate backend
```

Demo có `JWT_SECRET` riêng trong `.env.server`; làm tương tự với `$DEMO`. Xoay `ANH_LINK_SECRET`: cùng cách nhưng chỉ làm link ảnh đã cấp bị vô hiệu (lấy link mới là xong). *(cần thử một lần)*

## 5.7 Cấp lại link QTHT

Link kích hoạt QTHT (quản trị nền tảng) dùng một lần, sống 24 giờ, in vào log backend:

```sh
docker logs ardo-prod-backend-1 2>&1 | grep 'Khởi tạo QTHT'
```

Mở link → đặt mật khẩu → vào `/nen-tang`. Hết hạn hoặc chưa dùng thì tạo link mới (không tạo trùng):

```sh
$PROD up -d --force-recreate backend
```

Cần biến `ARDO_QTHT_EMAIL` còn trong `.env.prod` (sửa bằng `nano`). Link là bí mật: không gửi qua chat/nhóm công khai. Quên mật khẩu QTHT *khi đã kích hoạt*: dùng "Quên mật khẩu" trên web (cần mail chạy).

## 5.8 Xem log

| Cần xem | Lệnh |
|---|---|
| Backend prod, 100 dòng cuối | `docker logs --tail 100 ardo-prod-backend-1` |
| Theo dõi trực tiếp | `docker logs -f --tail 50 ardo-prod-backend-1` (Ctrl+C để thoát) |
| Backend demo | `docker logs --tail 100 miniapart-prj1demo-backend-1` |
| Caddy (HTTPS, truy cập) | `docker logs --tail 100 ardo-edge-caddy-1` |
| Nginx prod | `docker logs --tail 100 ardo-prod-frontend-1` |
| Postgres prod | `docker logs --tail 100 ardo-prod-postgres-1` |
| Sao lưu | `tail -50 /var/log/ardo-backup.log` |
| Tình trạng container | `docker ps --format 'table {{.Names}}\t{{.Status}}'` |

Log backend có `taiKhoan`, `toChuc`, `nguoiDung` (MDC) để lần theo người dùng. Caddy không ghi phần `?...` của URL để link/mã không lộ vào log.

## 5.9 Đo RAM, khi nào nâng máy

Mở vài màn mỗi bên, chờ 10 phút rồi chạy:

```sh
docker stats --no-stream --format 'table {{.Name}}\t{{.MemUsage}}\t{{.MemPerc}}'; free -m
for c in $(docker ps -q); do docker inspect -f '{{.Name}} OOM={{.State.OOMKilled}} restart={{.RestartCount}}' $c; done
```

Số đo ngày 29/11/2026: tổng khoảng 1,1 / 2 GB. Giới hạn đang đặt:

| Container | Giới hạn |
|---|---|
| backend prod | `-Xmx512m`, `mem_limit 720m` |
| backend demo | `-Xmx384m`, `mem_limit 600m` |
| Postgres (mỗi cái) | `shared_buffers=64MB`, `192m` |
| nginx (mỗi cái) | `32m` |
| Caddy | `64m` |

**Nâng lên e2-medium (4 GB) khi** tổng MemUsage > khoảng 1740 MiB, hoặc có container `OOM=true` / `restart` tăng, hoặc swap dùng liên tục (`free -m`). Máy tắt khoảng 1–2 phút; container tự lên (`restart: unless-stopped`); IP tĩnh giữ nguyên:

```sh
gcloud compute addresses list                  # IP 34.87.183.201 phải IN_USE
gcloud compute instances list                  # lấy <vm> và <zone>
gcloud compute instances stop <vm> --zone <zone> && gcloud compute instances set-machine-type <vm> --zone <zone> --machine-type e2-medium && gcloud compute instances start <vm> --zone <zone>
```

Sau khi lên: SSH lại, `docker compose ls`, kiểm như 5.2 bước 5, đo RAM lại. Khi đã 4 GB có thể nới `-Xmx` và `mem_limit` trong `docker-compose.production.yml` / `docker-compose.server.yml`. **Đã nâng e2-medium ngày 12/12/2026** (Chủ tịch đổi trên Console: Stop → Edit → Machine type → Save → Start). Hạ về e2-small làm ngược lại. Giá tham khảo vùng Singapore: e2-small ≈ $15/tháng, e2-medium ≈ $30/tháng.

## 5.10 DNS

Domain `lumor.id.vn` (tên miền .id.vn miễn phí cho người 18–23 tuổi). DNS đặt ở Tenten (NS `ns-b1/b2/b3.tenten.vn`).

| Tên | Loại | Giá trị |
|---|---|---|
| `@` | A | `34.87.183.201` |
| `www` | A | `34.87.183.201` (Caddy chuyển 301 về `lumor.id.vn`) |
| `demo` | A | `34.87.183.201` |
| `resend._domainkey`, `send`, `rsend` | TXT/MX/CNAME | đúng như Resend đưa ra (không ghi ở đây) |
| `_dmarc` | TXT | `v=DMARC1; p=none; rua=mailto:<email chủ>` *(giá trị theo `deploy/README-ardo.md` §1.1)* |

- Bản ghi email: Resend → **Domains → lumor.id.vn** hiện bảng đầy đủ; nhập **đúng nguyên văn**. Tenten có thể tự thêm `.lumor.id.vn` vào tên: nếu thấy `send.lumor.id.vn.lumor.id.vn` thì nhập tên rút gọn (`send`).
- Đổi IP máy: sửa ba bản ghi A. IP tĩnh để `IN_USE` trên GCP thì không đổi khi tắt/bật máy.

## 5.11 Khi có sự cố (theo triệu chứng)

**Web báo 502 Bad Gateway**

1. `docker compose ls` và `docker ps --format 'table {{.Names}}\t{{.Status}}'` — container nào `Restarting`/`Exited`?
2. 502 ngay ở trang chủ: Caddy không tới được nginx. `docker logs --tail 50 ardo-edge-caddy-1`. Kiểm mạng `docker network inspect ardo_edge` có `prod-web`/`demo-web`. Thử `$PROD up -d frontend`.
3. Trang tải được nhưng gọi API lỗi 502: nginx không tới được backend. `docker logs --tail 100 ardo-prod-backend-1`. Backend đang khởi động (30–60 giây) hay chết do thiếu RAM (`docker inspect -f '{{.State.OOMKilled}}' ardo-prod-backend-1`)? Xem 5.9.
4. Sau khi sửa: `$PROD up -d backend`, `curl -s https://lumor.id.vn/api/health`.

**Backend demo không lên, log có "Dataset already exists with another reference date"**

Seeder so ngày tham chiếu với ngày đã lưu; lệch thì dừng. Lấy ngày đã seed rồi ghi vào `.env.server`:

```sh
D=$(docker exec miniapart-prj1demo-postgres-1 psql -U miniapart -d miniapart_demo_prj1 -tAc "select gia_tri_sau from nhat_ky_thao_tac where hanh_dong='DEMO_DATASET_READY'")
echo "ngày seed = $D"                  # đúng 1 dòng dạng 2026-11-xx
grep -q '^DEMO_REFERENCE_DATE=' .env.server && sed -i "s|^DEMO_REFERENCE_DATE=.*|DEMO_REFERENCE_DATE=$D|" .env.server || echo "DEMO_REFERENCE_DATE=$D" >> .env.server
$DEMO up -d backend
```

Hiện ghim `DEMO_REFERENCE_DATE=2026-11-28`. Đây chỉ ảnh hưởng demo; prod vẫn chạy.

**Không gửi được mail (người đăng ký không nhận thư xác thực)**

1. `docker logs ardo-prod-backend-1 2>&1 | grep -c '!!!'` khác 0 → đang ở `provider=log`, không thư nào được gửi. Làm lại mục 5.5.
2. Backend không lên và log nói thiếu khoá email → guard prod. Điền `ARDO_EMAIL_API_KEY` (5.5).
3. Có khoá nhưng thư không tới: Resend → **Domains** phải `Verified`; **Logs** xem thư có bị từ chối/bounce; kiểm DNS (5.10); thử hộp thư khác, xem mục Spam.
4. Nhớ: mail gửi một luồng, không thử lại, mất nếu backend khởi động lại giữa chừng ([Kiến trúc](01-kien-truc.md), 1.7). Người dùng bấm "gửi lại" (giới hạn theo `RateLimitFilter`).
5. Tạm thời cần giúp ai đó xác thực: link nằm trong log khi `provider=log`; không dùng cách này với người ngoài.

**Hết dung lượng đĩa**

```sh
df -h /                                   # %Use
docker system df                          # image/volume/cache chiếm bao nhiêu
du -sh /var/backups/ardo /opt/backup 2>/dev/null
```

Dọn theo thứ tự an toàn: (1) `docker image prune -f` và `docker builder prune -f` (xoá image/cache build cũ, không đụng volume dữ liệu); (2) chép bản sao lưu cũ ra ngoài rồi xoá bớt trong `/var/backups/ardo`; (3) `journalctl --vacuum-size=200M`. **Không** `docker volume prune` hay `docker system prune --volumes` (xoá cả DB và ảnh nếu container đang dừng). Hết hẳn: tăng dung lượng đĩa GCP *(cần xác nhận cách làm)*.

**Lỗi chứng chỉ HTTPS (trình duyệt báo không an toàn)**

1. `docker logs --tail 100 ardo-edge-caddy-1 | grep -i -E 'error|certificate|acme'`.
2. Caddy cần cổng **80 và 443 mở** (tường lửa GCP) và DNS A của `@`, `www`, `demo` đúng `34.87.183.201` (5.10). `curl -sI http://lumor.id.vn` phải trả 301/308 sang https.
3. Sau khi sửa: `$EDGE up -d --force-recreate`. Đợi 1–2 phút. Chứng chỉ lưu ở volume `caddy_data` của `ardo-edge`; đừng xoá volume này (Let's Encrypt có giới hạn số lần cấp, quá thì phải đợi).
4. Tên miền mới/đổi: thêm vào `deploy/Caddyfile` rồi `$EDGE up -d`.

**SSH không vào được**

Từ 11/12/2026 `miniapart` dùng OpenSSH thường qua mạng Tailscale (Tailscale SSH đã tắt), nên không còn bước bấm link xác nhận. **Từ 12/12/2026 SSH chỉ vào được qua `tailscale0`** — nút SSH của GCP Console không còn tác dụng. Không vào được thì: (1) kiểm máy mình còn trong tailnet (`tailscale status`, `tailscale ping 100.70.215.75`); (2) máy mới phải thêm khoá công khai vào `/root/.ssh/authorized_keys` trên VM; (3) Tailscale hỏng hẳn thì vào **Compute Engine → VM → Serial port (interactive)**, chạy `systemctl disable --now ssh-tailnet-only` + `iptables -D INPUT -p tcp --dport 22 ! -i tailscale0 -m conntrack --ctstate NEW -j DROP`, sửa Tailscale, rồi `systemctl enable --now ssh-tailnet-only`. Muốn bật lại Tailscale SSH: `tailscale set --ssh=true` (khi đó ACL `check` sẽ hỏi xác nhận ~12 giờ/lần).

**Sau khi VM khởi động lại**

Container có `restart: unless-stopped` nên tự lên. Kiểm `docker compose ls`; nếu thiếu project thì `$PROD up -d`, `$DEMO up -d`, `$EDGE up -d`. Demo lên chậm hơn do seeder kiểm dữ liệu.

## 5.12 Lịch bảo trì

| Khi nào | Việc |
|---|---|
| Hằng ngày (tự động) | 02:00 sao lưu prod; 03:15 sao lưu demo; 03:15 dọn tài khoản chưa xác thực quá 7 ngày |
| Hằng tuần | Xem `tail /var/log/ardo-backup.log` (có `Backup complete` mỗi ngày); `df -h /`; `docker ps` không có container restart lặp |
| Hằng tháng | Chạy `restore-check.sh` (5.4) trên bản mới nhất; chép `/var/backups/ardo` ra ngoài VM; `docker stats` + `free -m` (5.9); `docker image prune -f` |
| Mỗi quý | `apt update && apt upgrade` trên VM rồi reboot trong giờ vắng *(cần thử một lần)*; kiểm Resend vẫn `Verified`; xem lại danh sách thành viên QTHT |
| Khi cần | Đổi khoá (5.5, 5.6); nâng máy (5.9); kiểm hạn tên miền `lumor.id.vn` ở Tenten *(cần xác nhận quy tắc gia hạn .id.vn)* |

## 5.13 Chạy test trước khi deploy

Không cần chạy trên VM (nặng). Làm trên máy dev:

```sh
# backend (847 test, 7 bỏ qua)
docker run --rm -v "$PWD":/repo -w /repo/backend -v /var/run/docker.sock:/var/run/docker.sock -e TESTCONTAINERS_HOST_OVERRIDE=host.docker.internal -v gradle-cache:/root/.gradle eclipse-temurin:24-jdk-noble sh ./gradlew test
# frontend (81 file / 756 test)
cd frontend && npx vitest run
```

## 5.14 Tổ chức mẫu (thay cho demo riêng)

Từ nay chỉ còn MỘT trang `https://lumor.id.vn`. Dữ liệu mẫu (bộ `PresentationDemoSeeder`: 6 toà, 72 phòng, 252 hoá đơn, 66 hợp đồng, 64 thành viên) là **một tổ chức tên "Tổ chức mẫu Lumor"** (`TO_CHUC.ma = 'mau-lumor'`) nằm cạnh các tổ chức thật. Người dùng thật vẫn đăng ký/tạo tổ chức riêng như bình thường.

**Cách hoạt động.** Backend có lệnh chạy một lần, bật bằng biến môi trường (hoặc `--ardo.nap-to-chuc-mau=true`):

| Biến (`.env.prod`) | Ý nghĩa |
|---|---|
| `ARDO_NAP_TO_CHUC_MAU=true` | Bật nạp lúc backend khởi động. Mặc định `false` |
| `ARDO_MAU_MAT_KHAU=<12–128 ký tự>` | Mật khẩu chung của các tài khoản mẫu. **Bắt buộc khi nạp**, không có mặc định trong code |

- Chỉ **thêm** dữ liệu của tổ chức mới, trong một giao dịch (lỗi giữa chừng thì không để lại gì). Không `TRUNCATE`/`DELETE` bảng nào.
- Chạy lại khi tổ chức `mau-lumor` đã có: bỏ qua, log `Tổ chức mẫu 'mau-lumor' đã có`. Bật cờ vĩnh viễn cũng không tạo trùng, nhưng nên tắt.
- Nếu đã có tài khoản dùng SĐT dải mẫu (`099900…`, `09991…`) thì dừng, không nạp (SĐT là duy nhất toàn hệ thống).
- **Không có QTHT mẫu** (`0999000001` không được tạo): QTHT là quyền toàn hệ thống. Đăng nhập bằng SĐT: Chủ `0999000011` (thấy 3 toà được gán; `0999000012` thấy 3 toà còn lại), Quản lý `0999000020`–`25`, Thợ `0999000031`/`32`, Khách thuê `09991xxxxx` (ví dụ `0999100001`), đều chỉ là thành viên của tổ chức mẫu.
- Ngày mốc = **ngày nạp** (giờ VN): màn "Hôm nay", kỳ hiện tại có số liệu. Dữ liệu **cũ dần** theo thời gian (hạn thanh toán, lịch hẹn, hạn PCCC trôi về quá khứ).
- Ảnh phòng là file tĩnh trong frontend (`/rooms/*.webp`), nên không dính volume ảnh prod. Bộ dữ liệu không tạo ảnh đính kèm.
- Không nạp `ThoBatchDemoSeeder` (batch phiếu sửa chữa của thợ; nó quét mọi toà nên không an toàn trên DB có dữ liệu thật).
- `KhoiTaoProd` chỉ dọn khi DB chỉ có dữ liệu V2; có tổ chức `mau-lumor` là nó không đụng gì. Guard prod vẫn chặn tài khoản V2 cũ (`090…`).

**Nạp lại cho tươi.** Chưa có lệnh xoá riêng tổ chức mẫu (nhật ký thao tác là append-only và nhiều bảng tham chiếu chéo nên xoá an toàn cần thiết kế riêng). Cách hiện có: khôi phục bản sao lưu trước khi nạp (5.4) rồi nạp lại, **mất mọi dữ liệu phát sinh sau bản sao lưu đó** — chỉ làm khi chưa có khách thật mới. *(chưa làm: lệnh xoá đúng một tổ chức.)*

**Lệnh điều phối chạy trên VM** (theo thứ tự; `$PROD`, `$EDGE`, `$DEMO` như 5.1):

```sh
cd /opt/miniapart
# 1. Sao lưu prod, ghi lại tên bản
$PROD run --rm backup once && ls -d /var/backups/ardo/miniapart-* | sort | tail -1
# 2. Lấy code + deploy prod (nhánh có tính năng; cờ nạp vẫn tắt)
git fetch --all && git log --oneline -1
git pull --ff-only lumor main
$PROD config -q && $EDGE config -q && echo CONFIG_OK
$PROD up -d --build
docker logs --tail 30 ardo-prod-backend-1
# 3. Bật cờ nạp (nhập mật khẩu ẩn, không in ra màn hình)
read -rsp 'Mat khau mau (>=12 ky tu): ' P; echo
printf 'ARDO_NAP_TO_CHUC_MAU=true\nARDO_MAU_MAT_KHAU=%s\n' "$P" >> .env.prod; unset P
$PROD up -d backend
docker logs ardo-prod-backend-1 2>&1 | grep -E "tổ chức mẫu|Tổ chức mẫu"      # "Đã nạp tổ chức mẫu 'mau-lumor' ..."
# 4. Tắt cờ + bỏ mật khẩu khỏi file (mật khẩu chỉ còn dạng băm trong DB)
sed -i '/^ARDO_NAP_TO_CHUC_MAU=/d;/^ARDO_MAU_MAT_KHAU=/d' .env.prod
$PROD up -d backend
# 5. Caddy: demo.lumor.id.vn -> 301 về lumor.id.vn (file bind-mount, nên tạo lại container)
$EDGE up -d --force-recreate caddy
curl -sI https://demo.lumor.id.vn/tim-phong | grep -iE '^(HTTP|location)'
# 6. Tắt project demo, GIỮ volume (KHÔNG dùng -v) để quay lại được
$DEMO down
docker volume ls | grep miniapart-prj1demo      # demo_pg, demo_attachments vẫn còn
# 7. Kiểm
curl -s https://lumor.id.vn/api/public/toa-nha | head -c 200
docker exec ardo-prod-postgres-1 psql -U miniapart -d miniapart -tAc "select (select count(*) from to_chuc),(select count(*) from tai_khoan),(select count(*) from toa_nha)"
```

Quay lại demo cũ (nếu cần): `$DEMO up -d` (volume còn), rồi đổi lại khối `demo.{$SITE_ADDRESS}` trong `deploy/Caddyfile` thành `import chung` + `import web demo-web`.

## 5.15 Bản demo điều khiển thời gian (`demo.lumor.id.vn`, từ 13/12/2026)

Spec: [`docs/specs/2026-12-12-demo-dieu-khien.md`](../specs/2026-12-12-demo-dieu-khien.md). Bản demo là project riêng `lumor-demo` (DB `lumor_demo`, volume `lumor-demo_*`), có **5 hộp cát** (`hop-cat-1`…`5` = Hiếu, Đức, Bạn 3, Bạn 4, Thuyết trình). Mỗi hộp là một tổ chức mẫu có đồng hồ nghiệp vụ riêng, tua tới và khôi phục độc lập. Đăng nhập/OTP/rate limit luôn theo giờ thật. Prod không đổi (cờ `LUMOR_DEMO_BAT` chỉ bật ở project demo; bật trên prod thì backend từ chối khởi động).

| Gì | Ở đâu | Ai vào được |
|---|---|---|
| App demo | `https://demo.lumor.id.vn` | công khai |
| Trang điều khiển | `http://miniapart:8081/dieu-khien` (phải dùng **tên máy**, gõ IP thì `tailscale serve` trả 404) | chỉ tailnet / máy được Share |
| DB demo chỉ đọc | `100.70.215.75:5433`, db `lumor_demo`, user `lumor_doc` (không đọc được cột mật khẩu/hash; xem bảng có cột ẩn qua schema `xem`) | chỉ tailnet / máy được Share |
| Tài khoản + mật khẩu | `/root/lumor-demo-tai-khoan.txt` trên VM (`chmod 600`). SĐT hộp k: nhân viên `098k00xxxx`, người thuê `098k1xxxxx` | — |

Từ internet: `https://demo.lumor.id.vn/dieu-khien*` → 404 (Caddy), cổng 8081/18081/5433/15432 bị chặn. API điều khiển cần header `X-Dieu-Khien: 1` (thiếu → 403).

```sh
cd /opt/miniapart
DEMO2="docker compose -p lumor-demo --env-file .env.demo -f docker-compose.yml -f docker-compose.demo-dieu-khien.yml"
$DEMO2 ps                          # 3 container healthy
$DEMO2 up -d --build               # sau git pull có code mới
docker exec -i lumor-demo-postgres-1 psql -q -U miniapart -d lumor_demo -v ON_ERROR_STOP=1 < deploy/demo/user-chi-doc.sql   # BẮT BUỘC chạy lại sau deploy có migration (bảng mới mới hiện cho lumor_doc; cấp quyền gọi xoa_to_chuc cho nút Khôi phục)
tailscale serve status             # 8081 -> 127.0.0.1:18081, tcp 5433 -> 127.0.0.1:15432
```

- **Thêm/bớt/đổi tên hộp cát:** sửa `LUMOR_DEMO_TEN_HOP_CAT` trong `.env.demo` (tối đa 9 tên, cách nhau dấu phẩy) rồi `$DEMO2 up -d backend`. Hộp chưa có thì được nạp lúc khởi động.
- **Khôi phục hộp:** nút trên trang điều khiển. Xoá dữ liệu hộp đó rồi nạp lại mẫu + đưa ngày về thật; ai đang đăng nhập hộp đó bị văng (401). File ảnh do người dùng tải lên hộp cũ vẫn nằm trên volume.
- **Đổi mật khẩu chung:** sửa `LUMOR_DEMO_MAT_KHAU` trong `.env.demo` rồi khôi phục từng hộp (mật khẩu chỉ áp khi nạp).
- **Thanh toán giả lập (tuỳ chọn):** chỉ đặt `LUMOR_DEMO_THANH_TOAN_GIA_LAP=true` trong `.env.demo`, không đặt trên prod. Không cấu hình khoá payOS thật trên demo; backend từ chối khởi động nếu có cấu hình payOS thật cùng cờ này. Sau khi cập nhật bản demo, khách mở hoá đơn và tạo mã; vào Control qua Tailscale, chọn đúng hộp cát và mã đơn, bấm **Xác nhận giả lập**. Mã, kết quả và biên lai đều là giả lập, không có tiền thật. Tắt cờ để ẩn tính năng; không cần xoá dữ liệu.
- **Caddyfile là bind-mount một file:** sau `git pull` có đổi `deploy/Caddyfile` thì `caddy reload` KHÔNG đủ, phải `$EDGE up -d --force-recreate` (prod gián đoạn vài giây).
- **Tắt demo:** `$DEMO2 down` (giữ volume) + `tailscale serve reset`; muốn `demo.` chuyển về trang chính thì đổi lại khối `demo.{$SITE_ADDRESS}` trong Caddyfile thành `redir`.
- **Share cho bạn trong nhóm:** https://login.tailscale.com/admin/machines → máy `miniapart` → `…` → **Share…** → email Tailscale của bạn. Người được Share nhìn thấy MỌI cổng tailnet của `miniapart` — kể cả cổng DB prod nếu đang mở (`ardo-db-tailnet`, 5432); xử lý cổng đó trước khi Share.

Nghiệm thu lần bật 13/12/2026: tua `hop-cat-1` tới 25/12 → hộp 2 vẫn 13/12; tua lùi → 400; QL hộp 1 đăng nhập, `/api/auth/me` trả `soNgayLech=12`; chạy định kỳ 22 thành công/0 lỗi; khôi phục → về 13/12, token cũ 401. `lumor_doc` đọc được `to_chuc` (5), `hoa_don` (1230); đọc `tai_khoan.mat_khau_hash` / `DELETE` → permission denied; db `miniapart` không tồn tại trên cổng 5433. RAM sau khi bật: còn ~2,5 GB.

