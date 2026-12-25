import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb, matches, participants, tournaments } from "@/db";
import { requireApiSession } from "@/lib/auth/server";
import { generateGroupSchedule } from "@/lib/tournament/scheduler";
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

    if (tournament.status !== "DRAW") {
      return NextResponse.json(
        { error: "El sorteo ya fue confirmado." },
        { status: 400 }
      );
    }

    const participantRows = await db
      .select()
      .from(participants)
      .where(eq(participants.tournamentId, id));

    const requiresTeamOnDraw = tournament.teamAssignmentMode === "PRE_DRAW";
    const incomplete = participantRows.some(
      (p) =>
        !p.groupName ||
        !p.stationId ||
        (requiresTeamOnDraw && !p.assignedTeam)
    );
    if (incomplete) {
      return NextResponse.json(
        {
          error: requiresTeamOnDraw
            ? "Primero ejecuta el sorteo para asignar equipos y grupos a todos los jugadores."
            : "Primero ejecuta el sorteo para asignar grupos y estaciones a todos los jugadores.",
        },
        { status: 400 }
      );
    }

    // Group participants by groupName -> stationId
    const groupsMap = new Map<
      string,
      { stationId: string; participantIds: string[] }
    >();
    for (const p of participantRows) {
      const gName = p.groupName!;
      const existing = groupsMap.get(gName);
      if (existing) {
        existing.participantIds.push(p.id);
      } else {
        groupsMap.set(gName, {
          stationId: p.stationId!,
          participantIds: [p.id],
        });
      }
    }

    const scheduledMatches = Array.from(groupsMap.entries()).flatMap(
      ([groupName, group]) =>
        generateGroupSchedule({
          groupName,
          stationId: group.stationId,
          participantIds: group.participantIds,
        })
    );

    // Clear any leftover group matches if any, then insert fresh schedule
    await db
      .delete(matches)
      .where(
        and(eq(matches.tournamentId, id), eq(matches.stage, "GROUP"))
      );

    if (scheduledMatches.length > 0) {
      const teamByParticipantId = new Map(
        participantRows.map((p) => [p.id, p.assignedTeam ?? null])
      );
      // Mark the very first match of each station as IN_PROGRESS for instant live dashboard readiness
      const firstRoundByStation = new Set<string>();
      await db.insert(matches).values(
        scheduledMatches.map((m) => {
          const isFirstOnStation = !firstRoundByStation.has(m.stationId);
          if (isFirstOnStation) {
            firstRoundByStation.add(m.stationId);
          }
          return {
            tournamentId: id,
            stationId: m.stationId,
            stage: "GROUP" as const,
            groupName: m.groupName,
            roundNumber: m.roundNumber,
            leg: 1,
            homeParticipantId: m.homeParticipantId,
            awayParticipantId: m.awayParticipantId,
            homeTeam:
              tournament.teamAssignmentMode === "PRE_DRAW"
                ? (teamByParticipantId.get(m.homeParticipantId) ?? null)
                : null,
            awayTeam:
              tournament.teamAssignmentMode === "PRE_DRAW"
                ? (teamByParticipantId.get(m.awayParticipantId) ?? null)
                : null,
            status: (isFirstOnStation ? "IN_PROGRESS" : "PENDING") as
              | "IN_PROGRESS"
              | "PENDING",
          };
        })
      );
    }

    await db
      .update(tournaments)
      .set({ status: "GROUP_STAGE" })
      .where(eq(tournaments.id, id));

    const snapshot = await getTournamentSnapshot(id);
    return NextResponse.json(snapshot);
  } catch (error) {
    console.error("POST /api/tournaments/[id]/confirm-draw error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error al confirmar el sorteo.",
      },
      { status: 500 }
    );
  }
}
