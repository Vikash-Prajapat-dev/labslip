"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorText, Field, Input, Select } from "@/components/ui/form";
import { ROLES } from "@/lib/roles";
import { send } from "@/lib/send";
import type { UserDto } from "@/lib/users";

export function UserForm({ user, isSelf = false }: { user?: UserDto; isSelf?: boolean }) {
  const t = useTranslations();
  const router = useRouter();
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const password = String(form.get("password") ?? "");
    const result = await send(user ? `/api/users/${user.id}` : "/api/users", user ? "PATCH" : "POST", {
      name: form.get("name"),
      phone: form.get("phone"),
      // Your own role and status are not editable, so they are not sent.
      ...(!isSelf && { role: form.get("role") }),
      ...(user && !isSelf && { active: form.get("active") === "on" }),
      ...(password && { password }),
    });
    setError(result.error ?? "");
    setSaved(result.error === undefined);
    if (result.error !== undefined) return;
    // Changing your own password ends this session.
    if (isSelf && password) return router.push("/login");
    if (!user) element.reset();
    router.refresh();
  }

  return (
    <form onSubmit={save} className="mt-3 grid gap-3 sm:grid-cols-2">
      <Field label={t("users.name")}>
        <Input name="name" defaultValue={user?.name} required maxLength={120} />
      </Field>
      <Field label={t("login.phone")}>
        <Input name="phone" type="tel" defaultValue={user?.phone} required />
      </Field>
      <Field label={t("users.role")}>
        <Select name="role" defaultValue={user?.role ?? "DESK"} disabled={isSelf}>
          {ROLES.map((role) => (
            <option key={role} value={role}>
              {t(`roles.${role}`)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t(user ? "users.newPassword" : "login.password")}>
        <Input name="password" type="password" autoComplete="new-password" minLength={8} required={!user} />
      </Field>
      {user && (
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="active" defaultChecked={user.active} disabled={isSelf} />
          {t("common.active")}
        </label>
      )}
      <div className="col-span-full flex items-center gap-3">
        <Button type="submit">{t("common.save")}</Button>
        {saved && <span className="text-sm text-muted-foreground">{t("common.saved")}</span>}
        <ErrorText>{error}</ErrorText>
      </div>
    </form>
  );
}
