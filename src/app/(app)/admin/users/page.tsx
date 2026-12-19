import { getTranslations } from "next-intl/server";
import { ADMIN_ONLY } from "@/lib/roles";
import { requirePageUser } from "@/lib/session";
import { listUsers } from "@/lib/users";
import { UserForm } from "./user-form";

export default async function UsersPage() {
  const me = await requirePageUser(ADMIN_ONLY);
  const t = await getTranslations();
  const users = await listUsers();
  return (
    <>
      <h1 className="text-2xl font-bold">{t("nav.users")}</h1>
      {users.map((user) => (
        <details key={user.id} className="rounded-lg border p-4">
          <summary className="cursor-pointer">
            <span className="font-semibold">{user.name}</span> · {user.phone} · {t(`roles.${user.role}`)}
            {!user.active && <span className="text-destructive"> ({t("common.inactive")})</span>}
          </summary>
          <UserForm user={user} isSelf={user.id === me.id} />
        </details>
      ))}
      <details className="rounded-lg border p-4">
        <summary className="cursor-pointer font-semibold text-primary">{t("users.add")}</summary>
        <UserForm />
      </details>
    </>
  );
}
