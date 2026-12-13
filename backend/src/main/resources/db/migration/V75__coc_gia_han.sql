-- NULL đánh dấu hợp đồng trước V75; 0 là hợp đồng mới độc lập hoặc gia hạn không còn cọc để chuyển.
ALTER TABLE HOP_DONG ADD COLUMN hop_dong_nguon_id BIGINT UNIQUE,
    ADD COLUMN tien_coc_chuyen_sang NUMERIC(15,2);
ALTER TABLE HOP_DONG ALTER COLUMN tien_coc_chuyen_sang SET DEFAULT 0.00;
ALTER TABLE HOP_DONG
    ADD UNIQUE (id, phong_id, nguoi_thue_id),
    ADD FOREIGN KEY (hop_dong_nguon_id, phong_id, nguoi_thue_id) REFERENCES HOP_DONG (id, phong_id, nguoi_thue_id),
    ADD CHECK ((hop_dong_nguon_id IS NULL AND COALESCE(tien_coc_chuyen_sang, 0) = 0) OR
               (hop_dong_nguon_id IS NOT NULL AND hop_dong_nguon_id < id AND tien_coc_chuyen_sang IS NOT NULL AND tien_coc_chuyen_sang >= 0));

CREATE VIEW HOP_DONG_SO_DU_COC AS
SELECT h.id,
       COALESCE(h.tien_coc_chuyen_sang, 0.00) + COALESCE(g.tong_thu, 0.00) AS tong_thu,
       GREATEST(0.00, COALESCE(h.tien_coc_chuyen_sang, 0.00) + COALESCE(g.so_du, 0.00)
                    - COALESCE(sau.tien_coc_chuyen_sang, 0.00)) AS so_du,
       sau.id IS NOT NULL AS da_chuyen_coc,
       -- Ngày liền nhau chỉ dùng để chặn thao tác cần đối chiếu, không phải bằng chứng chuyển cọc.
       ((h.tien_coc_chuyen_sang IS NULL AND EXISTS (
           SELECT 1 FROM HOP_DONG cu
           WHERE cu.phong_id = h.phong_id AND cu.nguoi_thue_id = h.nguoi_thue_id
             AND cu.ngay_ket_thuc = h.ngay_bat_dau - 1
       )) OR EXISTS (
           SELECT 1 FROM HOP_DONG ke
           WHERE ke.phong_id = h.phong_id AND ke.nguoi_thue_id = h.nguoi_thue_id
             AND ke.ngay_bat_dau = h.ngay_ket_thuc + 1 AND ke.tien_coc_chuyen_sang IS NULL
       )) AS can_doi_chieu
FROM HOP_DONG h
LEFT JOIN HOP_DONG sau ON sau.hop_dong_nguon_id = h.id
CROSS JOIN LATERAL (
    SELECT SUM(so_tien) FILTER (WHERE loai = 'THU_COC') AS tong_thu,
           SUM(CASE WHEN loai = 'THU_COC' THEN so_tien ELSE -so_tien END) AS so_du
    FROM GIAO_DICH_COC WHERE hop_dong_id = h.id
) g;
