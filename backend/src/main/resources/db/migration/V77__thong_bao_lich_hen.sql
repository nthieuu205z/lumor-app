ALTER TABLE THONG_BAO
    DROP CONSTRAINT ck_thong_bao_doi_tuong_loai,
    ADD CONSTRAINT ck_thong_bao_doi_tuong_loai
        CHECK (doi_tuong_loai IN ('YEU_CAU_SUA_CHUA', 'HOA_DON', 'THONG_BAO_CHUNG', 'HOP_DONG', 'LICH_HEN_XEM_PHONG'));
