// For whoever runs the lab PC, when no admin can log in:
//   docker compose exec app npx tsx prisma/reset-password.ts <phone> <new password>
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { normalisePhone, userUpdateSchema } from "../src/lib/schemas";

const db = new PrismaClient();

async function main() {
  const [phone, password] = process.argv.slice(2);
  if (!phone || !password || !userUpdateSchema.safeParse({ password }).success) {
    throw new Error("Give the user's phone number and a new password of at least 8 characters.");
  }
  const user = await db.user.findUnique({ where: { phone: normalisePhone(phone) } });
  if (!user) throw new Error("No user has that phone number.");

  await db.$transaction([
    db.user.update({
      where: { id: user.id },
      // Also switches the account back on, and logs out anyone still using it.
      data: { passwordHash: await bcrypt.hash(password, 12), active: true, sessionVersion: { increment: 1 } },
    }),
    db.auditLog.create({
      data: { action: "user.password_reset_on_server", entity: "User", entityId: user.id },
    }),
  ]);
  console.log(`Password changed for ${user.name}.`);
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
