import { NextResponse } from "next/server";
import { and, asc, eq, ne } from "drizzle-orm";
import { getDb, matches, participants, stations, tournaments } from "@/db";
import { requireApiSession } from "@/lib/auth/server";
import { computeQualificationSummary } from "@/lib/tournament/standings";
import { generateKnockoutBracket } from "@/lib/tournament/knockout";
import { getTournamentSnapshot } from "@/lib/tournament/service";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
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

    if (tournament.status === "DRAW") {
      return NextResponse.json(
        { error: "Debes completar el sorteo y la fase de grupos primero." },
        { status: 400 }
      );
    }

    if (tournament.status === "KNOCKOUT" || tournament.status === "COMPLETED") {
      return NextResponse.json(
        { error: "La fase final ya fue generada para este torneo." },
        { status: 400 }
      );
    }

    const [stationRows, participantRows, matchRows] = await Promise.all([
      db
        .select()
        .from(stations)
        .where(eq(stations.tournamentId, id))
        .orderBy(asc(stations.sortOrder)),
      db
        .select()
        .from(participants)
        .where(eq(participants.tournamentId, id)),
      db
        .select()
        .from(matches)
        .where(eq(matches.tournamentId, id)),
    ]);

    const qualification = computeQualificationSummary({
      participants: participantRows,
      matches: matchRows,
    });

    if (!qualification.allGroupMatchesCompleted) {
      return NextResponse.json(
        {
          error:
            "Aún quedan partidos pendientes en la fase de grupos. Finalízalos antes de generar la fase final.",
        },
        { status: 400 }
      );
    }

    const bracketMatches = generateKnockoutBracket({
      qualifiers: qualification.qualifiers,
      stations: stationRows.map((s) => ({
        id: s.id,
        name: s.name,
        sortOrder: s.sortOrder,
      })),
      twoLegged: tournament.twoLeggedKnockout,
    });

    await db
      .delete(matches)
      .where(and(eq(matches.tournamentId, id), ne(matches.stage, "GROUP")));

    const teamByParticipantId = new Map(
      participantRows.map((p) => [p.id, p.assignedTeam ?? null])
    );

    const firstStage = bracketMatches[0]?.stage;
    await db.insert(matches).values(
      bracketMatches.map((m) => ({
        tournamentId: id,
        stationId: m.stationId,
        stage: m.stage,
        groupName: null,
        roundNumber: m.roundNumber,
        leg: m.leg,
        bracketSlot: m.bracketSlot,
        homeParticipantId: m.homeParticipantId,
        awayParticipantId: m.awayParticipantId,
        homeTeam:
          tournament.teamAssignmentMode === "PRE_DRAW" && m.homeParticipantId
            ? (teamByParticipantId.get(m.homeParticipantId) ?? null)
            : null,
        awayTeam:
          tournament.teamAssignmentMode === "PRE_DRAW" && m.awayParticipantId
            ? (teamByParticipantId.get(m.awayParticipantId) ?? null)
            : null,
        status: (m.stage === firstStage && m.leg === 1
          ? "IN_PROGRESS"
          : "PENDING") as "IN_PROGRESS" | "PENDING",
      }))
    );

    await db
      .update(tournaments)
      .set({ status: "KNOCKOUT" })
      .where(eq(tournaments.id, id));

    const snapshot = await getTournamentSnapshot(id);
    return NextResponse.json(snapshot);
  } catch (error) {
    console.error("POST /api/tournaments/[id]/knockout error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error al generar la fase final.",
      },
      { status: 400 }
    );
  }
}
