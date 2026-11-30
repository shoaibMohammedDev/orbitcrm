-- Tenant isolation for the Lead model. Prisma maps model Lead to table "leads".
ALTER TABLE "leads" ENABLE ROW LEVEL SECURITY;

-- Table owners bypass RLS by default. The runtime role may be the table owner on Neon,
-- so FORCE is required for the policy to apply to it.
ALTER TABLE "leads" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_policy ON "leads";

-- FOR ALL + USING covers SELECT/UPDATE/DELETE; WITH CHECK covers INSERT/UPDATE.
-- NULLIF(..., '') prevents an empty GUC from raising an invalid-uuid cast instead of
-- failing closed. When the GUC is unset, current_setting(..., true) is NULL, the
-- comparison is NULL (not true), and no rows are visible or writable.
CREATE POLICY tenant_isolation_policy ON "leads"
  FOR ALL
  TO PUBLIC
  USING (
    "workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid
  )
  WITH CHECK (
    "workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid
  );
