-- Additive preparation: keeps 0006 recorded so the existing API stays ready.
-- Run as schema owner after CI passes, before deploying the compatible backend.
BEGIN;
SET LOCAL search_path TO oms;
DO $$ BEGIN
 IF (SELECT version_num FROM alembic_version) IS DISTINCT FROM '0006_blood_bank' THEN
  RAISE EXCEPTION 'Expected 0006_blood_bank';
 END IF;
 IF (SELECT rolsuper OR rolcreaterole OR rolcreatedb OR rolbypassrls FROM pg_roles WHERE rolname='oms_runtime') IS DISTINCT FROM false THEN
  RAISE EXCEPTION 'oms_runtime must exist without administrative privileges';
 END IF;
END $$;


-- Running upgrade 0006_blood_bank -> 0007_community_home

CREATE TABLE community_posts (
    id UUID NOT NULL, 
    creator_id UUID NOT NULL, 
    recipient_id UUID, 
    kind VARCHAR(16) NOT NULL, 
    content_encrypted TEXT NOT NULL, 
    published BOOLEAN NOT NULL, 
    archived BOOLEAN NOT NULL, 
    completed BOOLEAN NOT NULL, 
    starts_at TIMESTAMP WITH TIME ZONE, 
    expires_at TIMESTAMP WITH TIME ZONE, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    version INTEGER NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(creator_id) REFERENCES app_users (id), 
    FOREIGN KEY(recipient_id) REFERENCES app_users (id)
);

CREATE INDEX ix_community_kind_published ON community_posts (kind, published, archived);

CREATE INDEX ix_community_recipient ON community_posts (recipient_id);

ALTER TABLE community_posts ENABLE ROW LEVEL SECURITY;


REVOKE ALL ON TABLE oms.community_posts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE oms.community_posts TO oms_runtime;
CREATE POLICY oms_runtime_select ON oms.community_posts FOR SELECT TO oms_runtime USING (true);
CREATE POLICY oms_runtime_insert ON oms.community_posts FOR INSERT TO oms_runtime WITH CHECK (true);
CREATE POLICY oms_runtime_update ON oms.community_posts FOR UPDATE TO oms_runtime USING (true) WITH CHECK (true);
COMMIT;
SELECT version_num FROM oms.alembic_version;
SELECT has_table_privilege('oms_runtime','oms.community_posts','SELECT') AS runtime_read,
 has_table_privilege('anon','oms.community_posts','SELECT') AS anonymous_read,
 has_table_privilege('authenticated','oms.community_posts','SELECT') AS browser_read;
