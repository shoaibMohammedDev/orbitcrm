CREATE TABLE "deal_stage_transitions" (
    "id" UUID NOT NULL,
    "dealId" UUID NOT NULL,
    "fromStageId" UUID,
    "toStageId" UUID NOT NULL,
    "actorId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deal_stage_transitions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "deal_stage_transitions_dealId_createdAt_idx" ON "deal_stage_transitions"("dealId", "createdAt");

ALTER TABLE "deal_stage_transitions" ADD CONSTRAINT "deal_stage_transitions_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "deals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "deal_stage_transitions" ADD CONSTRAINT "deal_stage_transitions_fromStageId_fkey" FOREIGN KEY ("fromStageId") REFERENCES "pipeline_stages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "deal_stage_transitions" ADD CONSTRAINT "deal_stage_transitions_toStageId_fkey" FOREIGN KEY ("toStageId") REFERENCES "pipeline_stages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "deal_stage_transitions" ADD CONSTRAINT "deal_stage_transitions_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
