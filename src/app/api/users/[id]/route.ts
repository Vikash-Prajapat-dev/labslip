import bcrypt from "bcryptjs";
import { HttpError, readBody, refuseInDemo, route } from "@/lib/api";
import { auditNow } from "@/lib/audit";
import { db } from "@/lib/db";
import { ADMIN_ONLY } from "@/lib/roles";
import { userUpdateSchema } from "@/lib/schemas";
import { userSelect } from "@/lib/users";

// Users are deactivated, never deleted: their names stay on results and the audit log.
export const PATCH = route(ADMIN_ONLY, async ({ request, params, user }) => {
  refuseInDemo();
  const { password, ...data } = await readBody(request, userUpdateSchema);
  // This also means there is always at least one working admin.
  if (params.id === user.id && (data.active === false || (data.role && data.role !== "ADMIN"))) {
    throw new HttpError(409, "own_account", "You cannot deactivate yourself or drop your own admin role");
  }
  const updated = await db.user.update({
    where: { id: params.id },
    data: {
      ...data,
      // A new password logs out every existing session of that user.
      ...(password && { passwordHash: await bcrypt.hash(password, 12), sessionVersion: { increment: 1 } }),
    },
    select: userSelect,
  });
  // Which fields changed, never their values.
  await auditNow({
    actorUserId: user.id,
    action: "user.update",
    entity: "User",
    entityId: updated.id,
    meta: { changed: [...Object.keys(data), ...(password ? ["password"] : [])] },
  });
  return { user: updated };
});
