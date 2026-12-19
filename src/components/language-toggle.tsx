import { getLocale } from "next-intl/server";
import { setLocale } from "@/app/actions";
import { Button } from "@/components/ui/button";

export async function LanguageToggle() {
  const next = (await getLocale()) === "hi" ? "en" : "hi";
  return (
    <form action={setLocale}>
      <input type="hidden" name="locale" value={next} />
      <Button type="submit" variant="outline" size="sm" lang={next}>
        {next === "hi" ? "हिन्दी" : "English"}
      </Button>
    </form>
  );
}
