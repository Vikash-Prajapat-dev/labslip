"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { login } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { ErrorText, Field, Input } from "@/components/ui/form";

export function LoginForm() {
  const t = useTranslations("login");
  const [error, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label={t("phone")}>
        <Input name="phone" type="tel" inputMode="numeric" autoComplete="username" required autoFocus />
      </Field>
      <Field label={t("password")}>
        <Input name="password" type="password" autoComplete="current-password" required />
      </Field>
      <ErrorText>{error && t(error === "locked" ? "locked" : "wrong")}</ErrorText>
      <Button type="submit" disabled={pending}>
        {t("submit")}
      </Button>
    </form>
  );
}
