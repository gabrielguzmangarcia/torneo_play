import { notFound } from "next/navigation";
import { getTournamentSnapshot } from "@/lib/tournament/service";
import { TournamentDashboard } from "@/components/tournament/tournament-dashboard";

export const dynamic = "force-dynamic";

export default async function TournamentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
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

  return <TournamentDashboard initialSnapshot={snapshot} />;
}
