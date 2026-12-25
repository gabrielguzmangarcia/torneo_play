import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, participants, stations, tournaments } from "@/db";
import { requireApiSession } from "@/lib/auth/server";
import { sanitizeTournamentHtml } from "@/lib/sanitize-html";
import {
  createTournamentSchema,
  saveDraftSchema,
} from "@/lib/validators/tournament";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = saveDraftSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Datos inválidos.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const db = getDb();

    const [existing] = await db
      .select()
      .from(tournaments)
      .where(eq(tournaments.id, id));

    if (!existing) {
      return NextResponse.json(
        { error: "Borrador no encontrado." },
        { status: 404 }
      );
    }

    if (existing.status !== "DRAFT") {
      return NextResponse.json(
        { error: "Este torneo ya salió del estado borrador." },
        { status: 400 }
      );
    }

    if (data.finalizeToDraw) {
      const fullParsed = createTournamentSchema.safeParse({
        name: data.name,
        gameName: data.gameName,
        rulesHtml: data.rulesHtml,
        matchDuration: data.matchDuration,
        twoLeggedKnockout: data.twoLeggedKnockout,
        isPublished: data.isPublished,
        teamTierType: data.teamTierType ?? existing.teamTierType,
        teamAssignmentMode:
          data.teamAssignmentMode ?? existing.teamAssignmentMode,
        participants: data.participants ?? [],
        stations: data.stations,
        teamPool: data.teamPool ?? existing.teamPool,
      });

      if (!fullParsed.success) {
        return NextResponse.json(
          {
            error:
              fullParsed.error.issues[0]?.message ??
              "Faltan datos para finalizar el torneo.",
            issues: fullParsed.error.issues,
          },
          { status: 400 }
        );
      }
    }

    const uniqueTeamPool = data.teamPool
      ? Array.from(new Set(data.teamPool.map((t) => t.trim()).filter(Boolean)))
      : existing.teamPool;

    const [updated] = await db
      .update(tournaments)
      .set({
        name: data.name,
        gameName: data.gameName,
        rulesHtml: sanitizeTournamentHtml(data.rulesHtml),
        isPublished: data.isPublished,
        matchDuration: data.matchDuration,
        twoLeggedKnockout: data.twoLeggedKnockout,
        teamTierType: data.teamTierType ?? existing.teamTierType,
        teamAssignmentMode:
          data.teamAssignmentMode ?? existing.teamAssignmentMode,
        teamPool: uniqueTeamPool,
        status: data.finalizeToDraw ? "DRAW" : "DRAFT",
      })
      .where(eq(tournaments.id, id))
      .returning();

    // Sync stations while in DRAFT
    await db.delete(stations).where(eq(stations.tournamentId, id));
    const createdStations = await db
      .insert(stations)
      .values(
        data.stations.map((sName, index) => ({
          tournamentId: id,
          name: sName.trim(),
          sortOrder: index,
        }))
      )
      .returning();

    // Sync participants if provided
    if (data.participants) {
      await db.delete(participants).where(eq(participants.tournamentId, id));
      if (data.participants.length > 0) {
        await db.insert(participants).values(
          data.participants.map((p) => ({
            tournamentId: id,
            playerName: p.playerName.trim(),
            nationalId: p.nationalId.trim() || null,
            rerollUsed: false,
          }))
        );
      }
    }

    return NextResponse.json({
      tournament: updated,
      stations: createdStations,
    });
  } catch (error) {
    console.error("PATCH /api/tournaments/[id]/draft error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error al actualizar el borrador.",
      },
      { status: 500 }
    );
  }
}
