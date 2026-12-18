import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";

// The language is kept in a cookie, so URLs are the same in both languages.
export default getRequestConfig(async () => {
  const locale = (await cookies()).get("locale")?.value === "hi" ? "hi" : "en";
  return { locale, messages: (await import(`../../messages/${locale}.json`)).default };
});
