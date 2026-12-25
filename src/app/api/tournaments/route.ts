import { NextResponse } from "next/server";
import { getDb, participants, stations, tournaments } from "@/db";
import { listTournaments } from "@/lib/tournament/service";
import { createTournamentSchema } from "@/lib/validators/tournament";

export async function GET() {
  try {
    const items = await listTournaments();
    return NextResponse.json({ tournaments: items });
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
        status: "DRAW",
        matchDuration: data.matchDuration,
        twoLeggedKnockout: data.twoLeggedKnockout,
        teamTierType: data.teamTierType,
        teamAssignmentMode: data.teamAssignmentMode,
        teamPool: uniqueTeamPool,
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

    const participantInserts = data.participants.map((playerName) => ({
      tournamentId: createdTournament.id,
      playerName: playerName.trim(),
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
