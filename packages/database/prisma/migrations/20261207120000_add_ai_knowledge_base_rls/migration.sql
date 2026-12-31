ALTER TABLE "ai_knowledge_base" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_knowledge_base" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON "ai_knowledge_base";
CREATE POLICY tenant_isolation_policy ON "ai_knowledge_base"
  FOR ALL
  TO PUBLIC
  USING ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  WITH CHECK ("workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);

ALTER TABLE "pipeline_stages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pipeline_stages" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "pipeline_stages"
  FOR ALL
  TO PUBLIC
  USING (EXISTS (
    SELECT 1 FROM "pipelines"
    WHERE "pipelines"."id" = "pipeline_stages"."pipelineId"
      AND "pipelines"."workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM "pipelines"
    WHERE "pipelines"."id" = "pipeline_stages"."pipelineId"
      AND "pipelines"."workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid
  ));

ALTER TABLE "deal_stage_transitions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "deal_stage_transitions" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "deal_stage_transitions"
  FOR ALL
  TO PUBLIC
  USING (EXISTS (
    SELECT 1 FROM "deals"
    WHERE "deals"."id" = "deal_stage_transitions"."dealId"
      AND "deals"."workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM "deals"
    WHERE "deals"."id" = "deal_stage_transitions"."dealId"
      AND "deals"."workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid
  ));

ALTER TABLE "team_memberships" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "team_memberships" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "team_memberships"
  FOR ALL
  TO PUBLIC
  USING (EXISTS (
    SELECT 1 FROM "teams"
    WHERE "teams"."id" = "team_memberships"."teamId"
      AND "teams"."workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM "teams"
    WHERE "teams"."id" = "team_memberships"."teamId"
      AND "teams"."workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid
  ));

ALTER TABLE "webhook_deliveries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "webhook_deliveries" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "webhook_deliveries"
  FOR ALL
  TO PUBLIC
  USING (EXISTS (
    SELECT 1 FROM "integrations"
    WHERE "integrations"."id" = "webhook_deliveries"."integrationId"
      AND "integrations"."workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM "integrations"
    WHERE "integrations"."id" = "webhook_deliveries"."integrationId"
      AND "integrations"."workspaceId" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid
  ));
