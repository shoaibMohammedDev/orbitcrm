-- Tenant isolation for the audit log.
--
-- audit_events is workspace-scoped like the other CRM tables. It was intentionally left
-- without RLS while audit writes were performed through PrismaService without a workspace
-- GUC. AuditService.emit and AuditServiceQueries.list now run inside a transaction that
-- sets app.current_workspace_id, so this policy can be enforced for both writes and reads.
--
-- FORCE is required because the runtime role may be the table owner on Neon, and owners
-- bypass RLS by default. NULLIF(..., '') makes an unset/empty GUC fail closed (no rows
-- visible or writable) instead of raising an invalid-uuid cast.

ALTER TABLE "audit_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "audit_events" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "audit_events";
CREATE POLICY tenant_isolation_policy ON "audit_events"
  FOR ALL
  TO PUBLIC
  USING ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);