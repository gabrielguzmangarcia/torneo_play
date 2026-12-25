import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb, matches, tournaments } from "@/db";
import { requireApiSession } from "@/lib/auth/server";
import { assignMatchTeams } from "@/lib/tournament/draw";
import { getTournamentSnapshot } from "@/lib/tournament/service";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string; matchId: string }> }
) {
  const auth = await requireApiSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id, matchId } = await context.params;
    const db = getDb();

    const [tournament] = await db
      .select()
      .from(tournaments)
      .where(eq(tournaments.id, id));

    if (!tournament) {
      return NextResponse.json(
        { error: "Torneo no encontrado." },
        { status: 404 }
      );
    }

    const tournamentMatches = await db
      .select()
      .from(matches)
      .where(eq(matches.tournamentId, id));

    const match = tournamentMatches.find((m) => m.id === matchId);
    if (!match) {
      return NextResponse.json(
        { error: "Partido no encontrado." },
        { status: 404 }
      );
    }

    if (!match.homeParticipantId || !match.awayParticipantId) {
      return NextResponse.json(
        {
          error:
            "Este partido aún no tiene ambos jugadores definidos para asignar equipos.",
        },
        { status: 400 }
      );
    }

    if (match.status === "COMPLETED") {
      return NextResponse.json(
        {
          error:
            "No se pueden reasignar equipos de un partido ya finalizado.",
        },
        { status: 400 }
      );
    }

    const { homeTeam, awayTeam } = assignMatchTeams({
      matchId: match.id,
      homeParticipantId: match.homeParticipantId,
      awayParticipantId: match.awayParticipantId,
      teamPool: tournament.teamPool,
      existingMatches: tournamentMatches,
    });

    await db
      .update(matches)
      .set({
        homeTeam,
        awayTeam,
      })
      .where(and(eq(matches.id, matchId), eq(matches.tournamentId, id)));

    const snapshot = await getTournamentSnapshot(id);
    return NextResponse.json(snapshot);
  } catch (error) {
    console.error(
      "POST /api/tournaments/[id]/matches/[matchId]/assign-teams error:",
      error
    );
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error al asignar equipos al partido.",
      },
      { status: 400 }
    );
  }
}
