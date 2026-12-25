import { NextResponse } from "next/server";
import {
  getDb,
  participants,
  stations,
  tournaments,
  type TeamAssignmentMode,
  type TeamTierType,
  type TournamentStatus,
} from "@/db";
import { requireApiSession } from "@/lib/auth/server";
import { sanitizeTournamentHtml } from "@/lib/sanitize-html";
import {
  listTournamentsPaginated,
  type TournamentSortField,
} from "@/lib/tournament/service";
import { createTournamentSchema } from "@/lib/validators/tournament";

export async function GET(req: Request) {
  const auth = await requireApiSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q") ?? undefined;
    const status = (searchParams.get("status") ?? "ALL") as
      | TournamentStatus
      | "ALL";
    const tier = (searchParams.get("tier") ?? "ALL") as TeamTierType | "ALL";
    const mode = (searchParams.get("mode") ?? "ALL") as
      | TeamAssignmentMode
      | "ALL";
    const published = (searchParams.get("published") ?? "ALL") as
      | "ALL"
      | "PUBLISHED"
      | "UNPUBLISHED";
    const sortBy = (searchParams.get("sortBy") ??
      "createdAt") as TournamentSortField;
    const sortDir = (searchParams.get("sortDir") === "asc"
      ? "asc"
      : "desc") as "asc" | "desc";
    const page = Number(searchParams.get("page") ?? "1") || 1;
    const pageSize = Number(searchParams.get("pageSize") ?? "10") || 10;

    const result = await listTournamentsPaginated({
      q,
      status,
      tier,
      mode,
      published,
      sortBy,
      sortDir,
      page,
      pageSize,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("GET /api/tournaments error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error al listar los torneos.",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const auth = await requireApiSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const parsed = createTournamentSchema.safeParse(body);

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
    const uniqueTeamPool = Array.from(
      new Set(data.teamPool.map((t) => t.trim()).filter(Boolean))
    );

    const db = getDb();

    const [createdTournament] = await db
      .insert(tournaments)
      .values({
        name: data.name,
        gameName: data.gameName,
        rulesHtml: sanitizeTournamentHtml(data.rulesHtml),
        status: "DRAW",
        isPublished: data.isPublished,
        matchDuration: data.matchDuration,
        twoLeggedKnockout: data.twoLeggedKnockout,
        teamTierType: data.teamTierType,
        teamAssignmentMode: data.teamAssignmentMode,
        teamPool: uniqueTeamPool,
        createdByUserId: auth.user.id,
      })
      .returning();

    const stationInserts = data.stations.map((name, index) => ({
      tournamentId: createdTournament.id,
      name: name.trim(),
      sortOrder: index,
    }));

    const createdStations = await db
      .insert(stations)
      .values(stationInserts)
      .returning();

    const participantInserts = data.participants.map((p) => ({
      tournamentId: createdTournament.id,
      playerName: p.playerName.trim(),
      nationalId: p.nationalId.trim() || null,
      rerollUsed: false,
    }));

    const createdParticipants = await db
      .insert(participants)
      .values(participantInserts)
      .returning();

    return NextResponse.json(
      {
        tournament: createdTournament,
        stations: createdStations,
        participants: createdParticipants,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/tournaments error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error al crear el torneo.",
      },
      { status: 500 }
    );
  }
}
