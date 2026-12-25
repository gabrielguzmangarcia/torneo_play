import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { ArrowLeft, Clock, Gamepad2, Swords, Trophy } from "lucide-react";
import { getDb, participants, tournaments } from "@/db";
import { getServerSession } from "@/lib/auth/server";
import { sanitizeTournamentHtml } from "@/lib/sanitize-html";
import { Navbar } from "@/components/layout/navbar";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { RegisterParticipantForm } from "@/components/tournament/register-participant-form";

export const dynamic = "force-dynamic";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function PublicRegisterPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!UUID_REGEX.test(id)) {
    notFound();
  }

  const db = getDb();
  const [tournament] = await db
    .select()
    .from(tournaments)
    .where(eq(tournaments.id, id));

  if (!tournament) {
    notFound();
  }

  const participantRows = await db
    .select({ id: participants.id })
    .from(participants)
    .where(eq(participants.tournamentId, id));

  const user = await getServerSession();
  const safeRulesHtml = sanitizeTournamentHtml(tournament.rulesHtml);

  return (
    <>
      <Navbar user={user} />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-emerald-400 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver al inicio
          </Link>
        </div>

        <Card className="border-emerald-500/25">
          <CardHeader className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>
                <Gamepad2 className="h-3.5 w-3.5" />
                {tournament.gameName}
              </Badge>
              <Badge variant="secondary">
                <Clock className="h-3.5 w-3.5" />
                {tournament.matchDuration} min / tiempo
              </Badge>
              <Badge variant="muted">
                <Swords className="h-3.5 w-3.5" />
                {tournament.twoLeggedKnockout
                  ? "Eliminatoria Ida y Vuelta"
                  : "Partido Único"}
              </Badge>
            </div>
            <div>
              <CardTitle className="flex items-center gap-2 text-2xl font-black text-white">
                <Trophy className="h-6 w-6 text-emerald-400 shrink-0" />
                {tournament.name}
              </CardTitle>
              <CardDescription className="mt-1">
                Formulario de inscripción vinculado al torneo. Completa tus
                nombres y número de cédula para asegurar tu cupo.
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="space-y-6">
            <RegisterParticipantForm
              tournamentId={tournament.id}
              tournamentName={tournament.name}
              isPublished={tournament.isPublished}
              status={tournament.status}
              initialCount={participantRows.length}
            />

            {safeRulesHtml && (
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Reglas del Torneo
                </p>
                <div
                  className="prose prose-invert prose-sm max-w-none text-slate-300 prose-headings:text-white prose-ul:my-1 prose-li:my-0.5"
                  dangerouslySetInnerHTML={{ __html: safeRulesHtml }}
                />
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </>
  );
}
