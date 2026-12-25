import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, participants, tournaments } from "@/db";
import { requireApiSession } from "@/lib/auth/server";
import { rerollParticipantTeam } from "@/lib/tournament/draw";
import { getTournamentSnapshot } from "@/lib/tournament/service";
import { rerollSchema } from "@/lib/validators/tournament";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = rerollSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Solicitud inválida." },
        { status: 400 }
      );
    }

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
        { error: "El re-roll solo está disponible antes de confirmar el sorteo." },
        { status: 400 }
      );
    }

    const participantRows = await db
      .select()
      .from(participants)
      .where(eq(participants.tournamentId, id));

    const { newTeam } = rerollParticipantTeam({
      participantId: parsed.data.participantId,
      participants: participantRows.map((p) => ({
        id: p.id,
        assignedTeam: p.assignedTeam,
        rerollUsed: p.rerollUsed,
      })),
      teamPool: tournament.teamPool,
    });

    await db
      .update(participants)
      .set({
        assignedTeam: newTeam,
        rerollUsed: true,
      })
      .where(eq(participants.id, parsed.data.participantId));

    const snapshot = await getTournamentSnapshot(id);
    return NextResponse.json(snapshot);
  } catch (error) {
    console.error("POST /api/tournaments/[id]/reroll error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Error al ejecutar re-roll.",
      },
      { status: 400 }
    );
  }
}
