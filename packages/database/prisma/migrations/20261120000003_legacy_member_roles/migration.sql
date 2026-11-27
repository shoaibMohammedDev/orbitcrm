-- Converts legacy MEMBER roles to VIEWER in one pass. This migration must run after the enum
-- extension that adds VIEWER. There is no rollback: the MEMBER enum value is intentionally
-- retained for compatibility with existing data. See ADR 0001.
UPDATE "workspace_memberships"
SET "role" = 'VIEWER', "updatedAt" = CURRENT_TIMESTAMP
WHERE "role" = 'MEMBER';

-- Memberships record when the role changed, so updatedAt is bumped above. Invitations have no
-- equivalent timestamp; only the role is rewritten here.
UPDATE "workspace_invitations"
SET "role" = 'VIEWER'
WHERE "role" = 'MEMBER';
