import bcrypt from "bcryptjs";
import { readBody, refuseInDemo, route } from "@/lib/api";
import { auditNow } from "@/lib/audit";
import { db } from "@/lib/db";
import { ADMIN_ONLY } from "@/lib/roles";
import { userCreateSchema } from "@/lib/schemas";
import { listUsers, userSelect } from "@/lib/users";

export const GET = route(ADMIN_ONLY, async () => ({ users: await listUsers() }));

export const POST = route(
  ADMIN_ONLY,
  async ({ request, user }) => {
    refuseInDemo();
    const { password, ...data } = await readBody(request, userCreateSchema);
    const passwordHash = await bcrypt.hash(password, 12);
    const created = await db.user.create({ data: { ...data, passwordHash }, select: userSelect });
    await auditNow({ actorUserId: user.id, action: "user.create", entity: "User", entityId: created.id });
    return { user: created };
  },
  201,
);
