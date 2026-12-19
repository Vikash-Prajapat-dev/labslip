-- AlterTable
ALTER TABLE "sample" ADD COLUMN "rejected_at" TIMESTAMP(3);

-- Rejections made so far: take the time from the audit log, or the nearest thing known.
UPDATE "sample" s SET "rejected_at" = coalesce(
  (SELECT max(a."at") FROM "audit_log" a WHERE a."action" = 'sample.reject' AND a."entity_id" = s."id"),
  s."received_at",
  s."collected_at",
  (SELECT o."created_at" FROM "order" o WHERE o."id" = s."order_id")
)
WHERE s."reject_reason" IS NOT NULL;

-- CreateTable
CREATE TABLE "report" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "result_ids" TEXT[],
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "report_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "report_code_key" ON "report"("code");
CREATE UNIQUE INDEX "report_order_id_version_key" ON "report"("order_id", "version");
ALTER TABLE "report" ADD CONSTRAINT "report_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Hand-written: what was issued and what was done stay on record.
-- ---------------------------------------------------------------------------
CREATE FUNCTION "keep_record"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% rows are never changed or deleted', TG_TABLE_NAME;
END;
$$;

CREATE TRIGGER "audit_log_append_only" BEFORE UPDATE OR DELETE ON "audit_log"
  FOR EACH ROW EXECUTE FUNCTION "keep_record"();
CREATE TRIGGER "audit_log_no_truncate" BEFORE TRUNCATE ON "audit_log"
  FOR EACH STATEMENT EXECUTE FUNCTION "keep_record"();
CREATE TRIGGER "report_append_only" BEFORE UPDATE OR DELETE ON "report"
  FOR EACH ROW EXECUTE FUNCTION "keep_record"();
