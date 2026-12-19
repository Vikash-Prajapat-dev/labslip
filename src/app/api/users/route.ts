import bcrypt from "bcryptjs";
import { readBody, route } from "@/lib/api";
import { db } from "@/lib/db";
import { ADMIN_ONLY } from "@/lib/roles";
import { userCreateSchema } from "@/lib/schemas";
import { listUsers, userSelect } from "@/lib/users";

export const GET = route(ADMIN_ONLY, async () => ({ users: await listUsers() }));

export const POST = route(
  ADMIN_ONLY,
  async ({ request }) => {
    const { password, ...data } = await readBody(request, userCreateSchema);
    const passwordHash = await bcrypt.hash(password, 12);
    return { user: await db.user.create({ data: { ...data, passwordHash }, select: userSelect }) };
  },
  201,
);
