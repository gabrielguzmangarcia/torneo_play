import { NextResponse } from "next/server";
import { getDb, stations, tournaments } from "@/db";
import { requireApiSession } from "@/lib/auth/server";
import { sanitizeTournamentHtml } from "@/lib/sanitize-html";
import { saveDraftSchema } from "@/lib/validators/tournament";

export async function POST(req: Request) {
  const auth = await requireApiSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const parsed = saveDraftSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Datos de borrador inválidos.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const db = getDb();

    const [createdTournament] = await db
      .insert(tournaments)
      .values({
        name: data.name,
        gameName: data.gameName,
        rulesHtml: sanitizeTournamentHtml(data.rulesHtml),
        status: "DRAFT",
        isPublished: data.isPublished,
        matchDuration: data.matchDuration,
        twoLeggedKnockout: data.twoLeggedKnockout,
        teamTierType: data.teamTierType ?? "4_5_STARS",
        teamAssignmentMode: data.teamAssignmentMode ?? "ON_MATCH",
        teamPool: data.teamPool ?? [],
        createdByUserId: auth.user.id,
      })
      .returning();

    const createdStations = await db
      .insert(stations)
      .values(
        data.stations.map((name, index) => ({
          tournamentId: createdTournament.id,
          name: name.trim(),
          sortOrder: index,
        }))
      )
      .returning();

    return NextResponse.json(
      {
        tournament: createdTournament,
        stations: createdStations,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/tournaments/draft error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error al guardar el borrador.",
      },
      { status: 500 }
    );
  }
}
