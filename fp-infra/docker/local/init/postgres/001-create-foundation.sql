CREATE EXTENSION IF NOT EXISTS pgcrypto;

SELECT 'CREATE DATABASE fp_test'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fp_test')\gexec

SELECT 'CREATE DATABASE fp_shadow'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fp_shadow')\gexec

\connect fp_test
CREATE EXTENSION IF NOT EXISTS pgcrypto;

\connect fp_shadow
CREATE EXTENSION IF NOT EXISTS pgcrypto;
