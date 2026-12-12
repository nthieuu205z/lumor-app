package com.prj1.ccm.demo;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@ConditionalOnProperty(name = "lumor.demo.bat", havingValue = "true")
public class XoaToChucRepository {
    private final JdbcTemplate jdbc;

    public XoaToChucRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void xoa(Long toChucId) {
        jdbc.queryForObject("SELECT xoa_to_chuc(?)", Object.class, toChucId);
    }
}
