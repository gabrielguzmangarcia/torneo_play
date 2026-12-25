import { notFound, redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth/server";
import { getTournamentSnapshot } from "@/lib/tournament/service";
import { TournamentDashboard } from "@/components/tournament/tournament-dashboard";

export const dynamic = "force-dynamic";

export default async function TournamentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getServerSession();

  const { id } = await params;

  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(id)) {
    notFound();
  }

  const snapshot = await getTournamentSnapshot(id);
  if (!snapshot) {
    notFound();
  }

  if (snapshot.tournament.status === "DRAFT") {
    if (user) {
      redirect(`/nuevo?draft=${id}`);
    }
    if (!snapshot.tournament.isPublished) {
      redirect(`/login?next=/torneos/${id}`);
    }
    redirect(`/registro/${id}`);
  }

  return (
    <TournamentDashboard
      initialSnapshot={snapshot}
      isAuthenticated={Boolean(user)}
    />
  );
}
