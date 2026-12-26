import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, matches, participants, tournaments } from "@/db";
import { requireApiSession } from "@/lib/auth/server";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    if (!UUID_REGEX.test(id)) {
      return NextResponse.json(
        { error: "Torneo no encontrado." },
        { status: 404 }
      );
    }

    const db = getDb();
    const [existing] = await db
      .select()
      .from(tournaments)
      .where(eq(tournaments.id, id));

    if (!existing) {
      return NextResponse.json(
        { error: "Torneo no encontrado." },
        { status: 404 }
      );
    }

    if (existing.status === "DRAFT") {
      return NextResponse.json({
        tournament: existing,
        alreadyDraft: true,
        redirectTo: `/nuevo?draft=${id}`,
      });
    }

    // Preserve tournament, stations, and registered participants; clear only
    // generated matches and draw/team assignments so parameters can be edited.
    await db.delete(matches).where(eq(matches.tournamentId, id));

    await db
      .update(participants)
      .set({
        stationId: null,
        groupName: null,
        assignedTeam: null,
        rerollUsed: false,
      })
      .where(eq(participants.tournamentId, id));

    const [updated] = await db
      .update(tournaments)
      .set({ status: "DRAFT" })
      .where(eq(tournaments.id, id))
      .returning();

    return NextResponse.json({
      tournament: updated,
      alreadyDraft: false,
      redirectTo: `/nuevo?draft=${id}`,
    });
  } catch (error) {
    console.error("POST /api/tournaments/[id]/reset error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "No se pudo reiniciar el torneo a edición de parámetros.",
      },
      { status: 500 }
    );
  }
}
