import { notFound } from "next/navigation";
import { findTest } from "@/lib/catalogue";
import { requirePageUser } from "@/lib/session";
import { TestForm } from "../test-form";

export default async function TestPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser();
  const test = await findTest((await params).id);
  if (!test) notFound();
  return (
    <>
      <h1 className="text-2xl font-bold">{test.name}</h1>
      <TestForm test={test} readOnly={user.role !== "ADMIN"} />
    </>
  );
}
