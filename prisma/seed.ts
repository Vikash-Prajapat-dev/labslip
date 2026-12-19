import { PrismaClient } from "@prisma/client";
import { seed } from "./seed-data/run";

const db = new PrismaClient();

seed(db, { sampleData: process.env.SEED_SAMPLE_DATA !== "false" })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
