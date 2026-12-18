-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'DESK', 'COLLECTOR', 'TECH', 'VERIFIER');

-- CreateEnum
CREATE TYPE "Sex" AS ENUM ('M', 'F', 'O');

-- CreateEnum
CREATE TYPE "RangeSex" AS ENUM ('M', 'F', 'ANY');

-- CreateEnum
CREATE TYPE "Department" AS ENUM ('HAEMATOLOGY', 'BIOCHEMISTRY', 'SEROLOGY', 'MICROBIOLOGY', 'URINE');

-- CreateEnum
CREATE TYPE "SampleType" AS ENUM ('EDTA_BLOOD', 'SERUM', 'FLUORIDE_PLASMA', 'CITRATE_PLASMA', 'URINE', 'SWAB');

-- CreateEnum
CREATE TYPE "Priority" AS ENUM ('ROUTINE', 'URGENT');

-- CreateEnum
CREATE TYPE "Status" AS ENUM ('ORDERED', 'COLLECTED', 'RECEIVED', 'IN_PROCESS', 'RESULTED', 'VERIFIED', 'DELIVERED', 'REJECTED');

-- CreateEnum
CREATE TYPE "RejectReason" AS ENUM ('HAEMOLYSED', 'INSUFFICIENT', 'WRONG_TUBE', 'UNLABELLED', 'CLOTTED');

-- CreateEnum
CREATE TYPE "Flag" AS ENUM ('NORMAL', 'LOW', 'HIGH', 'CRITICAL');

-- CreateTable
CREATE TABLE "lab" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "registration_no" TEXT NOT NULL,
    "report_footer" TEXT NOT NULL DEFAULT '',
    "logo_url" TEXT,
    "settings" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "lab_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "signature_url" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patient" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "age_years" INTEGER NOT NULL,
    "age_months" INTEGER,
    "age_recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sex" "Sex" NOT NULL,
    "address" TEXT,
    "anonymised" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "department" "Department" NOT NULL,
    "sample_type" "SampleType" NOT NULL,
    "unit" TEXT NOT NULL DEFAULT '',
    "decimals" INTEGER NOT NULL DEFAULT 0,
    "method" TEXT,
    "price_paise" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "test_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reference_range" (
    "id" TEXT NOT NULL,
    "test_id" TEXT NOT NULL,
    "sex" "RangeSex" NOT NULL DEFAULT 'ANY',
    "age_min_days" INTEGER NOT NULL,
    "age_max_days" INTEGER NOT NULL,
    "low" DECIMAL(12,4),
    "high" DECIMAL(12,4),
    "critical_low" DECIMAL(12,4),
    "critical_high" DECIMAL(12,4),
    "text" TEXT,

    CONSTRAINT "reference_range_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "panel" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "panel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "panel_test" (
    "panel_id" TEXT NOT NULL,
    "test_id" TEXT NOT NULL,

    CONSTRAINT "panel_test_pkey" PRIMARY KEY ("panel_id","test_id")
);

-- CreateTable
CREATE TABLE "order" (
    "id" TEXT NOT NULL,
    "accession_no" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,
    "referring_doctor" TEXT,
    "priority" "Priority" NOT NULL DEFAULT 'ROUTINE',
    "status" "Status" NOT NULL DEFAULT 'ORDERED',
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sample" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "barcode" TEXT NOT NULL,
    "sample_type" "SampleType" NOT NULL,
    "status" "Status" NOT NULL DEFAULT 'ORDERED',
    "collected_at" TIMESTAMP(3),
    "collected_by" TEXT,
    "received_at" TIMESTAMP(3),
    "reject_reason" "RejectReason",

    CONSTRAINT "sample_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_test" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "test_id" TEXT NOT NULL,
    "sample_id" TEXT NOT NULL,
    "status" "Status" NOT NULL DEFAULT 'ORDERED',

    CONSTRAINT "order_test_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "result" (
    "id" TEXT NOT NULL,
    "order_test_id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "value_text" TEXT NOT NULL,
    "value_num" DECIMAL(12,4),
    "flag" "Flag",
    "unit" TEXT NOT NULL DEFAULT '',
    "ref_text" TEXT,
    "comment" TEXT,
    "entered_by" TEXT NOT NULL,
    "entered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verified_by" TEXT,
    "verified_at" TIMESTAMP(3),
    "correction_reason" TEXT,

    CONSTRAINT "result_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" TEXT NOT NULL,
    "actor_user_id" TEXT,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip" TEXT,
    "meta" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_phone_key" ON "user"("phone");

-- CreateIndex
CREATE INDEX "patient_phone_idx" ON "patient"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "test_code_key" ON "test"("code");

-- CreateIndex
CREATE INDEX "reference_range_test_id_idx" ON "reference_range"("test_id");

-- CreateIndex
CREATE UNIQUE INDEX "panel_name_key" ON "panel"("name");

-- CreateIndex
CREATE UNIQUE INDEX "order_accession_no_key" ON "order"("accession_no");

-- CreateIndex
CREATE INDEX "order_patient_id_idx" ON "order"("patient_id");

-- CreateIndex
CREATE INDEX "order_created_at_idx" ON "order"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "sample_barcode_key" ON "sample"("barcode");

-- CreateIndex
CREATE INDEX "sample_order_id_idx" ON "sample"("order_id");

-- CreateIndex
CREATE INDEX "sample_status_idx" ON "sample"("status");

-- CreateIndex
CREATE INDEX "order_test_order_id_idx" ON "order_test"("order_id");

-- CreateIndex
CREATE INDEX "order_test_sample_id_idx" ON "order_test"("sample_id");

-- CreateIndex
CREATE INDEX "order_test_test_id_status_idx" ON "order_test"("test_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "result_order_test_id_version_key" ON "result"("order_test_id", "version");

-- CreateIndex
CREATE INDEX "audit_log_entity_entity_id_idx" ON "audit_log"("entity", "entity_id");

-- CreateIndex
CREATE INDEX "audit_log_at_idx" ON "audit_log"("at");

-- AddForeignKey
ALTER TABLE "reference_range" ADD CONSTRAINT "reference_range_test_id_fkey" FOREIGN KEY ("test_id") REFERENCES "test"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "panel_test" ADD CONSTRAINT "panel_test_panel_id_fkey" FOREIGN KEY ("panel_id") REFERENCES "panel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "panel_test" ADD CONSTRAINT "panel_test_test_id_fkey" FOREIGN KEY ("test_id") REFERENCES "test"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order" ADD CONSTRAINT "order_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order" ADD CONSTRAINT "order_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sample" ADD CONSTRAINT "sample_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sample" ADD CONSTRAINT "sample_collected_by_fkey" FOREIGN KEY ("collected_by") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_test" ADD CONSTRAINT "order_test_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_test" ADD CONSTRAINT "order_test_test_id_fkey" FOREIGN KEY ("test_id") REFERENCES "test"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_test" ADD CONSTRAINT "order_test_sample_id_fkey" FOREIGN KEY ("sample_id") REFERENCES "sample"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result" ADD CONSTRAINT "result_order_test_id_fkey" FOREIGN KEY ("order_test_id") REFERENCES "order_test"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result" ADD CONSTRAINT "result_entered_by_fkey" FOREIGN KEY ("entered_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result" ADD CONSTRAINT "result_verified_by_fkey" FOREIGN KEY ("verified_by") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
