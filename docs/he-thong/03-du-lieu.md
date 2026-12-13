# 3. Dữ liệu

Postgres 17. Schema do **Flyway** (công cụ chạy file SQL đánh số theo thứ tự) tạo và nâng cấp khi backend khởi động. Tên bảng/cột viết bằng tiếng Việt không dấu (`HOA_DON`, `so_tien`). Nguồn sự thật: `backend/src/main/resources/db/migration/` (58 file, V1 → V68).

## 3.1 Mô hình sau SaaS

Từ V65–V67 hệ thống chuyển từ "một chủ, một DB" sang nhiều tổ chức dùng chung một DB:

| Khái niệm | Bảng | Ý nghĩa |
|---|---|---|
| Tổ chức | `TO_CHUC` | Một khách hàng SaaS (một chủ nhà + đội của họ). Có `ma` duy nhất, trạng thái `HOAT_DONG` / `BI_KHOA`. Dòng `id=1` mã `demo` có từ V65 |
| Tài khoản | `TAI_KHOAN` | Một con người, **toàn cục**: email và/hoặc SĐT, mật khẩu băm, trạng thái `CHO_XAC_THUC` / `HOAT_DONG` / `BI_KHOA`, `phien_ban_token`, đếm đăng nhập sai |
| Thành viên | `NGUOI_DUNG` | Tài khoản **tham gia một tổ chức** với một vai (`CHU`, `QUAN_LY`, `THO`, `NGUOI_THUE`). QTHT là thành viên không thuộc tổ chức nào (`to_chuc_id` rỗng). Bảng giữ tên cũ nhưng nay nghĩa là "thành viên" |
| Mã tham gia | `MA_THAM_GIA` | Mã mời do tổ chức phát (vai QUAN_LY/THO/NGUOI_THUE). Chỉ lưu **băm** (`ma_hash`) và 4 ký tự cuối; có hạn, số lần dùng, thu hồi |
| Mã dùng một lần | `MA_DUNG_MOT_LAN` | Link xác thực email / đặt lại mật khẩu; chỉ lưu băm, có hạn |
| Phân quyền toà | `PHAN_QUYEN_TOA` | Quản lý được phép vào toà nào |
| Nhật ký | `NHAT_KY_THAO_TAC` | Ai làm gì, khi nào. `to_chuc_id` rỗng = nhật ký nền tảng. **Chỉ thêm, không sửa/xoá** (trigger `trg_nhat_ky_bat_bien`, V53) |

Mối quan hệ: một `TAI_KHOAN` có nhiều `NGUOI_DUNG` (mỗi tổ chức một dòng; ràng buộc `UNIQUE (tai_khoan_id, to_chuc_id)`).

## 3.2 ERD cốt lõi

```mermaid
%% svg: dl-erd
erDiagram
  TAI_KHOAN ||--o{ NGUOI_DUNG : "là thành viên"
  TO_CHUC ||--o{ NGUOI_DUNG : có
  TO_CHUC ||--o{ MA_THAM_GIA : phát
  TO_CHUC ||--o{ TOA_NHA : sở_hữu
  TO_CHUC ||--o{ NGUOI_THUE : quản_lý
  NGUOI_DUNG ||--o{ PHAN_QUYEN_TOA : được_gán
  TOA_NHA ||--o{ PHAN_QUYEN_TOA : gán
  TOA_NHA ||--o{ PHONG : có
  TOA_NHA ||--o{ KY_THANH_TOAN : có
  PHONG ||--o{ HOP_DONG : thuê
  NGUOI_THUE ||--o{ HOP_DONG : ký
  HOP_DONG ||--o{ HOA_DON : phát_sinh
  KY_THANH_TOAN ||--o{ HOA_DON : gồm
  HOA_DON ||--o{ THANH_TOAN : thu
  HOP_DONG ||--o{ NGUOI_O_CUNG : có
```

Sơ đồ chỉ vẽ phần lõi. Sửa chữa, thông báo, báo cáo… bám vào `PHONG`/`NGUOI_DUNG` như bảng ở mục 3.3.

## 3.3 Nhóm bảng, màn đọc/ghi

Tên màn lấy từ `frontend/src/dinhTuyen.ts`. Cột "ghi" nghĩa là màn đó tạo/sửa dữ liệu; ngoài ra chỉ đọc.

| Nhóm bảng | Các bảng | Màn đọc / ghi |
|---|---|---|
| Tổ chức, tài khoản, thành viên | `TO_CHUC`, `TAI_KHOAN`, `NGUOI_DUNG`, `MA_THAM_GIA`, `MA_DUNG_MOT_LAN`, `PHAN_QUYEN_TOA`, `THEO_DOI_DANG_NHAP`, `LAN_DANG_NHAP_SAI`, `KICH_HOAT_TAI_KHOAN`, `DAT_LAI_MAT_KHAU` | `/dang-ky`, `/dang-nhap`, `/xac-thuc-email`, `/quen-mat-khau`, `/bat-dau`, `/tham-gia` (ghi); `/thanh-vien` của Chủ (ghi); `/nen-tang` của QTHT (khoá/mở tổ chức) |
| Toà, phòng, giá | `TOA_NHA`, `PHONG`, `DICH_VU`, `BANG_GIA`, `BANG_GIA_BAC_THANG`, `BANG_GIA_PHONG`, `CAU_HINH_BEN_A_TOA_NHA`, `MAU_HOP_DONG` | `/toa-nha`, `/toa-nha/:id`, `/phong/:id`, `/dich-vu` (ghi: Chủ/Quản lý) |
| Kỳ và chỉ số | `KY_THANH_TOAN`, `CHI_SO_DICH_VU`, `NHAN_KHAU_KY`, `CANH_BAO_TIEU_THU`, `CANH_BAO_TIEU_THU_LICH_SU`, `XAC_NHAN_CANH_BAO_CHI_SO`, `DIEM_DO_DUNG_CHUNG`, `CHI_SO_DUNG_CHUNG` | `/chu-ky` (ghi chỉ số, chốt kỳ); `/bao-cao/tieu-thu` (đọc) |
| Người thuê, hợp đồng | `NGUOI_THUE`, `HOP_DONG`, `HOP_DONG_DICH_VU`, `HOP_DONG_HO_SO`, `HOP_DONG_PHU_LUC`, `NGUOI_O_CUNG`, `GHI_CHU_LIEN_HE` | `/nguoi-thue`, `/hop-dong`, `/hop-dong/moi`, `/cu-tru` (ghi); người thuê xem `/hop-dong` của mình |
| Hoá đơn, thu tiền | `HOA_DON`, `CHI_TIET_HOA_DON`, `CHI_TIET_HOA_DON_BAC_THANG`, `KHOAN_PHAT_SINH`, `THANH_TOAN`, `GIAO_DICH_COC`, `SO_DU_KHA_DUNG`, `BAO_DA_CHUYEN` | `/hoa-don`, `/thu-tien` (ghi: phát hành, thu tiền); `/hoa-don-cua-toi` (người thuê đọc, báo đã chuyển) |
| Sửa chữa | `YEU_CAU_SUA_CHUA`, `BAO_GIA_SUA_CHUA`, `DONG_BAO_GIA_SUA_CHUA`, `THANH_TOAN_THO` | `/su-co` (Chủ/QL), `/bao-hong` (người thuê tạo), `/viec-cua-toi`, `/tho/chi-phi` (thợ) |
| Tài sản, an toàn | `TAI_SAN_PHONG`, `BIEN_BAN_BAN_GIAO_TAI_SAN`, `CHI_TIET_BIEN_BAN_TAI_SAN`, `PCCC_HO_SO`, `PCCC_THIET_BI`, `PCCC_KIEM_TRA` | `/ho-so-phong`, `/an-toan` |
| Thông báo | `THONG_BAO`, `THONG_BAO_CHUNG`, `NHAC_TIEN_MOC`, `NHAT_KY_NHAC_TIEN` | Chuông thông báo, `/thong-bao`; `NhacTienScheduler` ghi nhắc tiền |
| Công khai | `LICH_HEN_XEM_PHONG` (và cờ `TOA_NHA.dang_cong_khai`) | `/tim-phong`, `/phong-trong/:id` (khách đặt lịch); `/lich-hen` (QL đọc/ghi) |
| Ảnh | `ANH_DINH_KEM` | Mọi màn có ảnh; file nằm ở volume ([Kiến trúc](01-kien-truc.md), 1.8) |
| Nhật ký | `NHAT_KY_THAO_TAC` | `/nhat-ky-thao-tac` (QTHT, Chủ đọc) |
| Hệ thống | `flyway_schema_history` | Flyway tự quản, không đụng |

Báo cáo (`/tong-quan`, `/bao-cao*`) chỉ đọc, không có bảng riêng. Danh sách bảng ở trên lấy từ `CREATE TABLE` trong các migration; bảng nào chưa gặp thì tra thẳng `db/migration`.

## 3.4 Ràng buộc quan trọng

Các ràng buộc nằm ở **DB** chứ không chỉ ở code, để một lỗi code không làm lộ dữ liệu giữa tổ chức (spec: `docs/saas/02-spec.md` §1.4).

| Ràng buộc | Ở đâu | Tác dụng |
|---|---|---|
| FK kép `(…_id, to_chuc_id)` | `NGUOI_DUNG`, `PHAN_QUYEN_TOA`, `MA_THAM_GIA` (V65, V67) | Không gán thành viên/toà/người thuê của tổ chức khác |
| `UNIQUE (to_chuc_id, ma_toa)` | `TOA_NHA` | Mã toà duy nhất trong một tổ chức, không toàn hệ thống |
| `UNIQUE (to_chuc_id, ma_hoa_don)` | `HOA_DON` | Mã hoá đơn duy nhất theo tổ chức. Tên ràng buộc `uq_hoa_don_ma_hoa_don` giữ nguyên vì Java bắt lỗi theo tên |
| `CHECK ((vai_tro='QTHT') = (to_chuc_id IS NULL))` | `NGUOI_DUNG` | QTHT không thuộc tổ chức; ai khác bắt buộc thuộc |
| Trigger `bat_bien_thanh_vien` | `NGUOI_DUNG` | Cấm đổi `to_chuc_id` / `tai_khoan_id` của thành viên |
| Trigger cùng tổ chức | `HOP_DONG`, `NGUOI_O_CUNG`, `YEU_CAU_SUA_CHUA` | Phòng, người thuê, thợ, người tiếp nhận phải cùng tổ chức (mã lỗi 23514) |
| `EXCLUDE USING gist` | `HOP_DONG` (V13) | Cùng phòng không có hai hợp đồng chồng thời gian |
| Chỉ mục duy nhất email | `TAI_KHOAN` (`lower(email)`) | Một email một tài khoản |
| Chỉ một mã còn hiệu lực | `MA_DUNG_MOT_LAN` `(tai_khoan_id, muc_dich)` khi `dung_luc IS NULL` | Xin link mới thì link cũ hết hiệu lực |
| `ma_tham_gia_id` không có FK | `NGUOI_DUNG` | Cố ý: FK này làm `TRUNCATE TOA_NHA CASCADE` xoá dây chuyền cả thành viên |
| Append-only | `NHAT_KY_THAO_TAC` | Không sửa/xoá nhật ký |

Test chứng minh tách tổ chức: `TachToChucIntegrationTest`, `HaiToChucFixture`, `EndpointDanhMuc` (xem [Bảo mật](06-bao-mat.md)).

## 3.5 Migration Flyway

- File `V<số>__<mô_tả>.sql` chạy **một lần theo thứ tự số** khi backend khởi động; Flyway ghi checksum vào `flyway_schema_history`.
- **Quy tắc: không bao giờ sửa file migration đã chạy** (trên prod, demo hoặc máy ai khác). Sửa nội dung → checksum lệch → backend không khởi động. Cần đổi schema thì thêm file mới `V69__…sql`.
- Số hiện có: V1–V31, V36–V39, V46–V68; các số V32–V35 và V40–V45 không có file *(cần xác nhận: có chủ ý bỏ số không)*.
- `config/FlywayUpgradeStrategy.java` xử lý các lịch sử DB cũ đặc biệt (DB cũ trước V49, mốc 046d45a, d2e3d69…) để validate không vỡ. Đừng gỡ khi chưa đọc kỹ chú thích đầu file.
- Migration lớn nhất: V65 (tổ chức + tài khoản; chuyển mỗi `NGUOI_DUNG` cũ thành một `TAI_KHOAN` cùng `id` và gán `to_chuc_id = 1`). V65 dừng với lỗi nếu có SĐT trùng, không bao giờ âm thầm gộp hai người.
- Sau V65 token cũ không còn hợp lệ → mọi người đăng nhập lại một lần.
- Thêm migration: viết `V69__…sql`, chạy test backend ([Sổ tay vận hành](05-so-tay-van-hanh.md)), sao lưu trước khi deploy.
- User DB: Flyway dùng `miniapart` (chủ DB); backend chạy bằng `miniapart_app` (không superuser, tạo bởi `deploy/init-app-user.sh`). Migration mới tạo bảng thì phải đảm bảo `miniapart_app` có quyền *(cần xác nhận cách cấp quyền mặc định trong `init-app-user.sh`)*.

## 3.6 Đơn vị tiền, thời gian

| Loại | Lưu thế nào | Nguồn |
|---|---|---|
| Tiền | `NUMERIC(15,2)`, đơn vị **VND** (không đổi sang ngàn/đô). Quy tắc làm tròn: `billing/calc/QuyTacLamTron.java` | `V22`, `V26` |
| Ngày nghiệp vụ (hợp đồng, kỳ, ngày thu) | `DATE`, không có múi giờ | `V12` |
| Thời điểm (tạo, hết hạn, nhật ký) | Phần lớn `TIMESTAMPTZ` (lưu UTC, hiển thị theo giờ máy khách). Một số cột cũ như `TAI_KHOAN.lan_sai_dau_tien`, `khoa_den` là `TIMESTAMP` không múi giờ | `V65` |
| Đồng hồ backend | `Asia/Ho_Chi_Minh` | `AuthClockConfig.java` |
| Lịch tự động | Dọn tài khoản chưa xác thực email quá 7 ngày: 03:15 giờ VN hằng ngày (`DonDepDangKyBoDo`) | code |
| Token | Giây UNIX (`iat`, `exp`) | `JwtTokenService` |

Thống kê theo ngày dùng `AT TIME ZONE 'Asia/Ho_Chi_Minh'` (ví dụ `dashboard/DashboardChuRepository.java`).

## 3.7 Dữ liệu demo / tổ chức mẫu

- **Mới:** dữ liệu mẫu nằm trong prod như một tổ chức `TO_CHUC.ma='mau-lumor'` ("Tổ chức mẫu Lumor"), nạp một lần bằng `ARDO_NAP_TO_CHUC_MAU=true` ([Sổ tay 5.14](05-so-tay-van-hanh.md)): 6 toà `DEMO-P1…6`, 72 phòng, ngày mốc = ngày nạp, **không có QTHT mẫu**. Mã toà/hoá đơn duy nhất theo tổ chức nên không đụng tổ chức thật; SĐT mẫu phải chưa tồn tại. Dữ liệu cũ dần theo thời gian.
- Phần dưới là bản demo cũ (project `miniapart-prj1demo`, sẽ tắt nhưng giữ volume):
- Chỉ có trên project `miniapart-prj1demo` (DB `miniapart_demo_prj1`). Dữ liệu 100% giả lập, do `PresentationDemoSeeder` sinh khi backend khởi động (profile `presentation-demo`).
- Seeder ghi ngày tham chiếu vào `NHAT_KY_THAO_TAC` (hành động `DEMO_DATASET_READY`) và so với `DEMO_REFERENCE_DATE` trong `.env.server`. Lệch → backend demo không lên (xem [Sổ tay vận hành](05-so-tay-van-hanh.md)). Ngày hiện ghim: `2026-11-28`.
- Tài khoản demo: Chủ `0999000011`, Quản lý `0999000020`, Thợ `0999000031`, Khách thuê `0999100001`, QTHT `0999000001`. Mật khẩu: biến `DEMO_PASSWORD` trong `.env.server` (không ghi ở đây).
- Prod bắt đầu rỗng: chỉ 1 QTHT (tạo từ `ARDO_QTHT_EMAIL`) và tổ chức `demo` rỗng. Guard prod từ chối chạy nếu còn tài khoản mẫu cũ (V2) đang hoạt động; trên DB mới backend tự xoá chúng trước.

## 3.8 Nơi dữ liệu nằm trên VM

| Dữ liệu | Prod | Demo |
|---|---|---|
| DB | volume `postgres_data` của project `ardo-prod`, DB `miniapart` | volume của `miniapart-prj1demo`, DB `miniapart_demo_prj1` |
| Ảnh | volume `private_attachments` | volume `miniapart-prj1demo_demo_attachments` |
| Chứng chỉ HTTPS | volume `caddy_data` của `ardo-edge` | cùng |

Muốn đúng tên volume: `docker volume ls` — đã kiểm 08/12/2026: prod `ardo-prod_postgres_data`, `ardo-prod_private_attachments`, `ardo-prod_restore_attachments`; demo `miniapart-prj1demo_demo_pg`, `miniapart-prj1demo_demo_attachments`; Caddy `ardo-edge_caddy_data`, `ardo-edge_caddy_config` (hai volume `miniapart-prj1demo_caddy_*` là của Caddy cũ, không còn dùng).

## 3.9 Sao lưu và lưu giữ

| | Prod | Demo |
|---|---|---|
| Lịch | `/etc/cron.d/ardo-backup`, 02:00 hằng ngày | `/etc/cron.d/miniapart-backup`, 03:15 hằng ngày |
| Nơi lưu | `/var/backups/ardo/miniapart-<thời điểm UTC>/` | `/opt/backup/db-YYYY-MM-DD.sql.gz` |
| Nội dung | `database.dump` (pg_dump định dạng custom) + `attachments.tar.gz` (ảnh) + `SHA256SUMS` | Chỉ DB (ảnh demo: sao lưu tay trước khi nâng cấp) |
| Giữ | 14 bản mới nhất (`deploy/backup.sh`) | 7 ngày |
| Log | `/var/log/ardo-backup.log` | prod: có, dòng cuối `Backup complete: …` (đã kiểm 08/12/2026, chạy đều mỗi 02:00); demo: cron không ghi log, kiểm bằng `ls /opt/backup` |
| Kiểm khôi phục | `deploy/restore-check.sh` (khôi phục vào DB phụ `miniapart_restore_*`, không đụng DB thật) | không có |

Bản sao lưu demo trước khi nâng cấp SaaS: `/var/backups/ardo/demo-truoc-ardo-20261129T043002Z.dump` + `.tgz` ảnh.

Rủi ro: các bản sao lưu nằm **cùng ổ đĩa với VM**. Mất VM/ổ là mất cả dữ liệu lẫn bản sao lưu. Mức: **cao** với prod khi có khách thật. Việc cần làm: chép định kỳ `/var/backups/ardo` ra ngoài (bucket GCS hoặc máy khác). Hiện chưa có tự động *(cần xác nhận)*.

Lưu giữ dữ liệu cá nhân: tài khoản đăng ký nhưng không xác thực email bị xoá sau 7 ngày. Các dữ liệu khác (hợp đồng, hoá đơn, giấy tờ người thuê) chưa có chính sách xoá tự động; nhật ký không xoá được. Quy định thời hạn lưu theo pháp luật: *(cần xác nhận)*.


### Bổ sung payOS V73 (`V73__payos_chi_tiet_phan_bo.sql`)

- `YEU_CAU_THANH_TOAN_PAYOS.ly_do_can_xu_ly` (`TEXT NULL`): lưu lý do thật khi đơn chuyển `CAN_XU_LY`.
- `YEU_CAU_PAYOS_CHI_TIET`: lưu kết quả ghi thu thực tế theo từng hoá đơn (`so_tien_yeu_cau`, `so_tien_da_ghi`, `thanh_toan_id`, `trang_thai`, `ly_do`) cho các giao dịch mới; `xoa_to_chuc(BIGINT)` xoá bảng này trước `PAYOS_GIAO_DICH` và `THANH_TOAN`.
