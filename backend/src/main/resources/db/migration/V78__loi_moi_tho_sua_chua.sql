ALTER TABLE YEU_CAU_SUA_CHUA
    ADD COLUMN tho_duoc_moi_id BIGINT REFERENCES NGUOI_DUNG(id),
    ADD COLUMN ma_loi_moi UUID,
    ADD CONSTRAINT ck_loi_moi_tho CHECK (ma_loi_moi IS NULL OR tho_duoc_moi_id IS NOT NULL);

CREATE INDEX idx_yeu_cau_loi_moi_tho ON YEU_CAU_SUA_CHUA(tho_duoc_moi_id) WHERE ma_loi_moi IS NOT NULL;
