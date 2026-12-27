-- Run ONLY after the compatible 0007 backend is live and /health/ready is healthy.
BEGIN;
DO $$ BEGIN
 IF to_regclass('oms.community_posts') IS NULL THEN RAISE EXCEPTION 'Prepare 0007 first'; END IF;
 IF (SELECT version_num FROM oms.alembic_version) IS DISTINCT FROM '0006_blood_bank' THEN RAISE EXCEPTION 'Expected 0006_blood_bank'; END IF;
END $$;
UPDATE oms.alembic_version SET version_num='0007_community_home' WHERE version_num='0006_blood_bank';
COMMIT;
SELECT version_num FROM oms.alembic_version;
