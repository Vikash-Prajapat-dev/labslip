"use server";

import { CredentialsSignin } from "next-auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { signIn, signOut } from "@/lib/auth";
import { DEMO_LOGINS, isDemo } from "@/lib/demo";

export async function login(_previous: string | null, form: FormData): Promise<string | null> {
  try {
    await signIn("credentials", {
      phone: String(form.get("phone") ?? ""),
      password: String(form.get("password") ?? ""),
      redirect: false,
    });
  } catch (error) {
    if (error instanceof CredentialsSignin) return error.code === "rate_limited" ? "locked" : "wrong";
    throw error;
  }
  redirect("/dashboard");
}

/** One tap into the demo as a given role. Does nothing on a real lab's install. */
export async function demoLogin(form: FormData) {
  const user = DEMO_LOGINS.find((u) => u.role === form.get("role"));
  if (!isDemo() || !user) redirect("/login");
  await signIn("credentials", { phone: user.phone, password: process.env.SEED_PASSWORD ?? "", redirect: false });
  redirect("/dashboard");
}

export async function logout() {
  await signOut({ redirect: false });
  redirect("/login");
}

export async function setLocale(form: FormData) {
  const locale = form.get("locale") === "hi" ? "hi" : "en";
  (await cookies()).set("locale", locale, { maxAge: 60 * 60 * 24 * 365, sameSite: "lax", path: "/" });
}
