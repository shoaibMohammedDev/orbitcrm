-- Defense-in-depth tenant isolation for every workspace-owned business table.
--
-- Mirrors the leads policy (20261130120000_add_leads_rls). Only tables with a direct
-- "workspaceId" column that are always accessed inside an active workspace context are
-- covered. Intentionally excluded:
--   * workspaces, workspace_memberships, workspace_invitations -- read/written before a
--     workspace is selected (login, registration, workspace switching).
--   * audit_events -- security events are written before a workspace is active.
--   * ai_knowledge_base -- written by the Python copilot over raw SQL with no GUC.
--   * users, sessions, auth_tokens, mfa_factors, mfa_recovery_codes, oauth_identities,
--     user_preferences -- not workspace-scoped.
--
-- FORCE is required because the runtime role may be the table owner on Neon, and owners
-- bypass RLS by default. NULLIF(..., '') makes an unset/empty GUC fail closed (no rows
-- visible or writable) instead of raising an invalid-uuid cast.

ALTER TABLE "companies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "companies" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "companies";
CREATE POLICY tenant_isolation_policy ON "companies"
  FOR ALL
  TO PUBLIC
  USING ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);

ALTER TABLE "contacts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "contacts" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "contacts";
CREATE POLICY tenant_isolation_policy ON "contacts"
  FOR ALL
  TO PUBLIC
  USING ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);

ALTER TABLE "pipelines" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pipelines" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "pipelines";
CREATE POLICY tenant_isolation_policy ON "pipelines"
  FOR ALL
  TO PUBLIC
  USING ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);

ALTER TABLE "deals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "deals" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "deals";
CREATE POLICY tenant_isolation_policy ON "deals"
  FOR ALL
  TO PUBLIC
  USING ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);

ALTER TABLE "activities" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "activities" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "activities";
CREATE POLICY tenant_isolation_policy ON "activities"
  FOR ALL
  TO PUBLIC
  USING ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);

ALTER TABLE "tasks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tasks" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "tasks";
CREATE POLICY tenant_isolation_policy ON "tasks"
  FOR ALL
  TO PUBLIC
  USING ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);

ALTER TABLE "notifications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notifications" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "notifications";
CREATE POLICY tenant_isolation_policy ON "notifications"
  FOR ALL
  TO PUBLIC
  USING ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);

ALTER TABLE "teams" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "teams" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "teams";
CREATE POLICY tenant_isolation_policy ON "teams"
  FOR ALL
  TO PUBLIC
  USING ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);

ALTER TABLE "custom_field_definitions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "custom_field_definitions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "custom_field_definitions";
CREATE POLICY tenant_isolation_policy ON "custom_field_definitions"
  FOR ALL
  TO PUBLIC
  USING ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);

ALTER TABLE "custom_field_values" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "custom_field_values" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "custom_field_values";
CREATE POLICY tenant_isolation_policy ON "custom_field_values"
  FOR ALL
  TO PUBLIC
  USING ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);

ALTER TABLE "integrations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "integrations" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "integrations";
CREATE POLICY tenant_isolation_policy ON "integrations"
  FOR ALL
  TO PUBLIC
  USING ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);

ALTER TABLE "import_jobs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "import_jobs" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "import_jobs";
CREATE POLICY tenant_isolation_policy ON "import_jobs"
  FOR ALL
  TO PUBLIC
  USING ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);