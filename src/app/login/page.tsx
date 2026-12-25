import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth/server";
import { LoginForm } from "@/components/auth/login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const session = await getServerSession();
  if (session) {
    redirect("/");
  }

  const params = await searchParams;

  return (
    <main className="flex min-h-screen flex-1 items-center justify-center px-4 py-12">
      <LoginForm nextPath={params.next} />
    </main>
  );
}
