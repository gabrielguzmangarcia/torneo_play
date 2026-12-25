import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { getDb, participants, stations, tournaments } from "@/db";
import { requireApiSession } from "@/lib/auth/server";
import {
  performGroupOnlyDraw,
  performInitialDraw,
} from "@/lib/tournament/draw";
import { getTournamentSnapshot } from "@/lib/tournament/service";
import { updateTeamPoolSchema } from "@/lib/validators/tournament";

export async function POST(
  req: Request,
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
        { error: "El sorteo ya fue confirmado y no puede volver a ejecutarse." },
        { status: 400 }
      );
    }

    let teamPool = tournament.teamPool;
    try {
      const body = await req.json();
      if (body && Array.isArray(body.teamPool)) {
        const parsed = updateTeamPoolSchema.safeParse(body);
        if (!parsed.success) {
          return NextResponse.json(
            {
              error:
                parsed.error.issues[0]?.message ?? "Bombo de equipos inválido.",
            },
            { status: 400 }
          );
        }
        teamPool = Array.from(new Set(parsed.data.teamPool));
        await db
          .update(tournaments)
          .set({ teamPool })
          .where(eq(tournaments.id, id));
      }
    } catch {
      // Empty body is fine; use stored teamPool
    }

    const [stationRows, participantRows] = await Promise.all([
      db
        .select()
        .from(stations)
        .where(eq(stations.tournamentId, id))
        .orderBy(asc(stations.sortOrder)),
      db
        .select()
        .from(participants)
        .where(eq(participants.tournamentId, id)),
    ]);

    const drawInput = {
      participants: participantRows.map((p) => ({
        id: p.id,
        playerName: p.playerName,
      })),
      stations: stationRows.map((s) => ({
        id: s.id,
        name: s.name,
        sortOrder: s.sortOrder,
      })),
    };

    const drawResult =
      tournament.teamAssignmentMode === "ON_MATCH"
        ? performGroupOnlyDraw(drawInput)
        : performInitialDraw({
            ...drawInput,
            teamPool,
          });

    await Promise.all(
      drawResult.assignments.map((a) =>
        db
          .update(participants)
          .set({
            assignedTeam: a.assignedTeam,
            groupName: a.groupName,
            stationId: a.stationId,
            rerollUsed: false,
          })
          .where(eq(participants.id, a.participantId))
      )
    );

    const snapshot = await getTournamentSnapshot(id);
    return NextResponse.json(snapshot);
  } catch (error) {
    console.error("POST /api/tournaments/[id]/draw error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error al realizar el sorteo.",
      },
      { status: 400 }
    );
  }
}
