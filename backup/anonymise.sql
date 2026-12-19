-- Removes name, phone and address of patients with no order in the last :days days.
-- Age, sex and results stay. Same effect as "Delete personal details" (src/lib/privacy.ts).
WITH old AS (
  SELECT p."id" FROM "patient" p
  WHERE NOT p."anonymised"
    AND p."created_at" < now() - make_interval(days => :days)
    AND NOT EXISTS (
      SELECT 1 FROM "order" o
      WHERE o."patient_id" = p."id" AND o."created_at" >= now() - make_interval(days => :days)
    )
), done AS (
  UPDATE "patient" SET "name" = 'Anonymised', "phone" = NULL, "address" = NULL, "anonymised" = true
  FROM old WHERE "patient"."id" = old."id"
  RETURNING "patient"."id"
)
INSERT INTO "audit_log" ("id", "action", "entity", "entity_id", "meta")
SELECT gen_random_uuid()::text, 'patient.anonymise', 'Patient', "id", '{"reason": "retention"}'::jsonb FROM done;
