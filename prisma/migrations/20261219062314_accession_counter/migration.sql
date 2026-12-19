-- CreateTable
CREATE TABLE "accession_counter" (
    "day" TEXT NOT NULL,
    "last" INTEGER NOT NULL,

    CONSTRAINT "accession_counter_pkey" PRIMARY KEY ("day")
);

-- Carry on after the orders that already exist, so no number is given out twice.
INSERT INTO "accession_counter" ("day", "last")
SELECT split_part("accession_no", '-', 2), max(split_part("accession_no", '-', 3)::int)
FROM "order"
GROUP BY 1;
