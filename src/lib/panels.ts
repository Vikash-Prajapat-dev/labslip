import { HttpError } from "./api";
import { db } from "./db";

export async function assertTestsExist(testIds: string[]) {
  const count = await db.test.count({ where: { id: { in: testIds } } });
  if (count !== testIds.length) throw new HttpError(400, "invalid_input", "A chosen test does not exist");
}
