-- Tạo và làm mới role chỉ đọc lumor_doc + view schema xem.* cho DB demo điều khiển.
-- Chạy lại idempotent được cả qua psql lẫn JDBC; không đặt mật khẩu trong file.
DO $$
DECLARE
    r            RECORD;
    v_cols       TEXT;
    v_has_hidden BOOLEAN;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'lumor_doc') THEN
        CREATE ROLE lumor_doc LOGIN;
    END IF;

    EXECUTE format('GRANT CONNECT ON DATABASE %I TO lumor_doc', current_database());
    GRANT USAGE ON SCHEMA public TO lumor_doc;
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM lumor_doc;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM lumor_doc;
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM lumor_doc;

    CREATE SCHEMA IF NOT EXISTS xem;
    GRANT USAGE ON SCHEMA xem TO lumor_doc;

    FOR r IN
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_type = 'BASE TABLE'
          AND table_name <> 'flyway_schema_history'
        ORDER BY table_name
    LOOP
        SELECT string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position)
        INTO v_cols
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = r.table_name
          AND column_name !~* '(mat_khau|hash|token|bi_mat|chu_ky)';

        SELECT EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = r.table_name
              AND column_name ~* '(mat_khau|hash|token|bi_mat|chu_ky)'
        )
        INTO v_has_hidden;

        IF v_cols IS NOT NULL THEN
            EXECUTE format('GRANT SELECT (%s) ON TABLE public.%I TO lumor_doc', v_cols, r.table_name);
            IF v_has_hidden THEN
                EXECUTE format('DROP VIEW IF EXISTS xem.%I CASCADE', r.table_name);
                EXECUTE format('CREATE VIEW xem.%I AS SELECT %s FROM public.%I', r.table_name, v_cols, r.table_name);
                EXECUTE format('GRANT SELECT ON xem.%I TO lumor_doc', r.table_name);
            END IF;
        END IF;
    END LOOP;

    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'miniapart_app') THEN
        EXECUTE format('GRANT CONNECT ON DATABASE %I TO miniapart_app', current_database());
        GRANT USAGE ON SCHEMA public TO miniapart_app;
        IF to_regprocedure('xoa_to_chuc(bigint)') IS NOT NULL THEN
            EXECUTE 'GRANT EXECUTE ON FUNCTION xoa_to_chuc(BIGINT) TO miniapart_app';
        END IF;
    END IF;
END $$;
