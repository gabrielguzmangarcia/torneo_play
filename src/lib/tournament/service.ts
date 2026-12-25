import { asc, desc, eq } from "drizzle-orm";
import {
  getDb,
  matches,
  participants,
  stations,
  tournaments,
  type MatchRow,
  type MatchStage,
  type ParticipantRow,
  type StationRow,
  type TournamentRow,
} from "@/db";
import {
  computeQualificationSummary,
  type QualificationSummary,
} from "./standings";
import { evaluateKnockoutTie, type TieEvaluation } from "./knockout";

export interface TournamentSnapshot {
  tournament: TournamentRow;
  stations: StationRow[];
  participants: ParticipantRow[];
  matches: MatchRow[];
  qualification: QualificationSummary;
  knockoutTies: TieEvaluation[];
  championId: string | null;
}

export interface TournamentListItem {
  tournament: TournamentRow;
  participantCount: number;
  stationCount: number;
  completedMatches: number;
  totalMatches: number;
}

export async function listTournaments(): Promise<TournamentListItem[]> {
  const db = getDb();
  const allTournaments = await db
    .select()
    .from(tournaments)
    .orderBy(desc(tournaments.createdAt));

  if (allTournaments.length === 0) {
    return [];
  }

  const [allStations, allParticipants, allMatches] = await Promise.all([
    db.select().from(stations),
    db.select().from(participants),
    db.select().from(matches),
  ]);

  return allTournaments.map((t) => {
    const pCount = allParticipants.filter(
      (p) => p.tournamentId === t.id
    ).length;
    const sCount = allStations.filter((s) => s.tournamentId === t.id).length;
    const tMatches = allMatches.filter((m) => m.tournamentId === t.id);
    const completed = tMatches.filter((m) => m.status === "COMPLETED").length;
    return {
      tournament: t,
      participantCount: pCount,
      stationCount: sCount,
      completedMatches: completed,
      totalMatches: tMatches.length,
    };
  });
}

export async function getTournamentSnapshot(
  tournamentId: string
): Promise<TournamentSnapshot | null> {
  const db = getDb();
  const [tournament] = await db
    .select()
    .from(tournaments)
    .where(eq(tournaments.id, tournamentId));

  if (!tournament) {
    return null;
  }

  const [stationRows, participantRows, matchRows] = await Promise.all([
    db
      .select()
      .from(stations)
      .where(eq(stations.tournamentId, tournamentId))
      .orderBy(asc(stations.sortOrder)),
    db
      .select()
      .from(participants)
      .where(eq(participants.tournamentId, tournamentId)),
    db
      .select()
      .from(matches)
      .where(eq(matches.tournamentId, tournamentId))
      .orderBy(asc(matches.roundNumber), asc(matches.leg)),
  ]);

  const qualification = computeQualificationSummary({
    participants: participantRows,
    matches: matchRows,
  });

  const knockoutMatches = matchRows.filter((m) => m.stage !== "GROUP");
  const tieBuckets = new Map<string, MatchRow[]>();
  for (const m of knockoutMatches) {
    const slot = m.bracketSlot ?? 0;
    const key = `${m.stage}::${slot}`;
    const list = tieBuckets.get(key) ?? [];
    list.push(m);
    tieBuckets.set(key, list);
  }

  const stageOrder: Record<Exclude<MatchStage, "GROUP">, number> = {
    QUARTER: 1,
    SEMI: 2,
    FINAL: 3,
  };

  const knockoutTies: TieEvaluation[] = Array.from(tieBuckets.entries())
    .map(([key, list]) => {
      const [stage, slotStr] = key.split("::") as [
        Exclude<MatchStage, "GROUP">,
        string,
      ];
      return evaluateKnockoutTie(
        stage,
        Number(slotStr),
        list,
        tournament.twoLeggedKnockout
      );
    })
    .sort((a, b) => {
      if (stageOrder[a.stage] !== stageOrder[b.stage]) {
        return stageOrder[a.stage] - stageOrder[b.stage];
      }
      return a.bracketSlot - b.bracketSlot;
    });

  const finalTie = knockoutTies.find((t) => t.stage === "FINAL");
  const championId = finalTie?.winnerId ?? null;

  return {
    tournament,
    stations: stationRows,
    participants: participantRows,
    matches: matchRows,
    qualification,
    knockoutTies,
    championId,
  };
}
