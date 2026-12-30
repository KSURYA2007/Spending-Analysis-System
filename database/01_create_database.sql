-- =============================================================================
-- Project:     SpendWise - Smart Financial Risk Detection System
-- File:        01_create_database.sql
-- Purpose:     Create the PostgreSQL database `spendwise_db`
-- PostgreSQL:  13+ recommended (compatible with 12+)
--
-- IMPORTANT EXECUTION NOTES:
-- 1. Connect to the default maintenance database (`postgres`) before running
--    this script. You cannot create a database while connected to it.
-- 2. In PostgreSQL, CREATE DATABASE cannot run inside a transaction block
--    (BEGIN ... COMMIT) and does NOT support `IF NOT EXISTS`.
--    If `spendwise_db` already exists, PostgreSQL will return a harmless
--    error: "database \"spendwise_db\" already exists".
-- 3. Docker note: If your Docker Compose file sets POSTGRES_DB=spendwise_db,
--    the official postgres image creates this database automatically on first
--    container startup, so you can skip this file inside Docker init scripts.
-- 4. Do NOT hardcode passwords or credentials in SQL files. Use environment
--    variables (.env) in Node.js and Docker.
-- =============================================================================

CREATE DATABASE spendwise_db
    WITH
        ENCODING = 'UTF8'
        TEMPLATE = template0;

COMMENT ON DATABASE spendwise_db IS
    'SpendWise - Smart Financial Risk Detection System primary PostgreSQL database';

-- After running this script:
--   - In psql CLI:       \c spendwise_db
--   - In VS Code / GUI:  Switch your active connection to `spendwise_db`
-- Then execute the remaining scripts in exact order:
--   02_create_tables.sql
--   05_indexes.sql
--   03_insert_sample_data.sql
--   04_queries.sql (reference queries for backend integration)
