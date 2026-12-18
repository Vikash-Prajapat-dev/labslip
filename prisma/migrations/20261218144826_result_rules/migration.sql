-- DropForeignKey
ALTER TABLE "audit_log" DROP CONSTRAINT "audit_log_actor_user_id_fkey";

-- DropForeignKey
ALTER TABLE "result" DROP CONSTRAINT "result_verified_by_fkey";

-- AddForeignKey
ALTER TABLE "result" ADD CONSTRAINT "result_verified_by_fkey" FOREIGN KEY ("verified_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Hand-written rules that Prisma cannot express.
-- ---------------------------------------------------------------------------

-- A correction is a new version and must say why.
ALTER TABLE "result" ADD CONSTRAINT "result_version_reason" CHECK (
  "version" >= 1
  AND ("version" = 1 OR length(btrim(coalesce("correction_reason", ''))) > 0)
);

ALTER TABLE "result" ADD CONSTRAINT "result_verified_pair" CHECK (
  ("verified_by" IS NULL) = ("verified_at" IS NULL)
);

ALTER TABLE "reference_range" ADD CONSTRAINT "reference_range_order" CHECK (
  "age_min_days" >= 0
  AND "age_min_days" <= "age_max_days"
  AND ("low" IS NULL OR "high" IS NULL OR "low" <= "high")
);

-- Results are append-only. The single allowed change is adding the verifier, once.
CREATE FUNCTION "result_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD."verified_at" IS NULL
       AND (to_jsonb(NEW) - 'verified_by' - 'verified_at')
         = (to_jsonb(OLD) - 'verified_by' - 'verified_at')
    THEN
      RETURN NEW;
    END IF;
  END IF;
  RAISE EXCEPTION 'results are never overwritten or deleted: add a new version';
END;
$$;

CREATE TRIGGER "result_append_only"
  BEFORE UPDATE OR DELETE ON "result"
  FOR EACH ROW EXECUTE FUNCTION "result_append_only"();

CREATE TRIGGER "result_no_truncate"
  BEFORE TRUNCATE ON "result"
  FOR EACH STATEMENT EXECUTE FUNCTION "result_append_only"();
