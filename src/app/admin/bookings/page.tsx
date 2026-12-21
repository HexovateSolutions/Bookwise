import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AdminOperations } from "@/components/admin-operations";

export default async function AdminBookingsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login?callbackUrl=%2Fadmin%2Fbookings");
  if (session.user.role !== "ADMIN") redirect("/dashboard");
  const { view } = await searchParams;
  return <AdminOperations initialView={view === "users" ? "users" : "list"} />;
}
