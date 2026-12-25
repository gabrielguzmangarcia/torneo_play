import { and, asc, desc, eq, ilike, type SQL } from "drizzle-orm";
import {
  getDb,
  matches,
  participants,
  stations,
  tournaments,
  users,
  type MatchRow,
  type MatchStage,
  type ParticipantRow,
  type StationRow,
  type TeamAssignmentMode,
  type TeamTierType,
  type TournamentRow,
  type TournamentStatus,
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
  creatorName: string | null;
  participantCount: number;
  stationCount: number;
  completedMatches: number;
  totalMatches: number;
}

export type TournamentSortField =
  | "createdAt"
  | "name"
  | "status"
  | "participants"
  | "progress";

export interface TournamentListQuery {
  q?: string;
  status?: TournamentStatus | "ALL";
  tier?: TeamTierType | "ALL";
  mode?: TeamAssignmentMode | "ALL";
  onlyPublished?: boolean;
  published?: "ALL" | "PUBLISHED" | "UNPUBLISHED";
  sortBy?: TournamentSortField;
  sortDir?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

export interface PaginatedTournamentsResult {
  items: TournamentListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function listTournaments(): Promise<TournamentListItem[]> {
  const result = await listTournamentsPaginated({
    page: 1,
    pageSize: 100,
  });
  return result.items;
}

export async function listTournamentsPaginated(
  query: TournamentListQuery = {}
): Promise<PaginatedTournamentsResult> {
  const db = getDb();
  const conditions: SQL[] = [];

  if (query.q?.trim()) {
    conditions.push(ilike(tournaments.name, `%${query.q.trim()}%`));
  }
  if (query.status && query.status !== "ALL") {
    conditions.push(eq(tournaments.status, query.status));
  }
  if (query.tier && query.tier !== "ALL") {
    conditions.push(eq(tournaments.teamTierType, query.tier));
  }
  if (query.mode && query.mode !== "ALL") {
    conditions.push(eq(tournaments.teamAssignmentMode, query.mode));
  }
  if (query.onlyPublished || query.published === "PUBLISHED") {
    conditions.push(eq(tournaments.isPublished, true));
  } else if (query.published === "UNPUBLISHED") {
    conditions.push(eq(tournaments.isPublished, false));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const filteredTournaments = await db
    .select()
    .from(tournaments)
    .where(whereClause)
    .orderBy(desc(tournaments.createdAt));

  if (filteredTournaments.length === 0) {
    return {
      items: [],
      total: 0,
      page: 1,
      pageSize: query.pageSize ?? 10,
      totalPages: 1,
    };
  }

  const [allStations, allParticipants, allMatches, allUsers] = await Promise.all([
    db.select().from(stations),
    db.select().from(participants),
    db.select().from(matches),
    db.select({ id: users.id, name: users.name }).from(users),
  ]);

  const userNameById = new Map(allUsers.map((u) => [u.id, u.name]));

  const enriched: TournamentListItem[] = filteredTournaments.map((t) => {
    const pCount = allParticipants.filter(
      (p) => p.tournamentId === t.id
    ).length;
    const sCount = allStations.filter((s) => s.tournamentId === t.id).length;
    const tMatches = allMatches.filter((m) => m.tournamentId === t.id);
    const completed = tMatches.filter((m) => m.status === "COMPLETED").length;
    return {
      tournament: t,
      creatorName: t.createdByUserId
        ? (userNameById.get(t.createdByUserId) ?? null)
        : null,
      participantCount: pCount,
      stationCount: sCount,
      completedMatches: completed,
      totalMatches: tMatches.length,
    };
  });

  const sortBy = query.sortBy ?? "createdAt";
  const sortDir = query.sortDir ?? "desc";
  const dir = sortDir === "asc" ? 1 : -1;

  enriched.sort((a, b) => {
    switch (sortBy) {
      case "name":
        return a.tournament.name.localeCompare(b.tournament.name, "es") * dir;
      case "status":
        return a.tournament.status.localeCompare(b.tournament.status) * dir;
      case "participants":
        return (a.participantCount - b.participantCount) * dir;
      case "progress": {
        const pctA =
          a.totalMatches > 0 ? a.completedMatches / a.totalMatches : 0;
        const pctB =
          b.totalMatches > 0 ? b.completedMatches / b.totalMatches : 0;
        return (pctA - pctB) * dir;
      }
      case "createdAt":
      default:
        return (
          (new Date(a.tournament.createdAt).getTime() -
            new Date(b.tournament.createdAt).getTime()) *
          dir
        );
    }
  });

  const pageSize = Math.max(1, Math.min(100, query.pageSize ?? 10));
  const total = enriched.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.max(1, Math.min(totalPages, query.page ?? 1));
  const start = (page - 1) * pageSize;

  return {
    items: enriched.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    totalPages,
  };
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

export interface TournamentDraftData {
  id: string;
  name: string;
  gameName: string;
  rulesHtml: string;
  matchDuration: number;
  twoLeggedKnockout: boolean;
  isPublished: boolean;
  teamTierType: TeamTierType;
  teamAssignmentMode: TeamAssignmentMode;
  teamPool: string[];
  stations: string[];
  participants: Array<{ playerName: string; nationalId: string }>;
}

export async function getTournamentDraftData(
  tournamentId: string
): Promise<TournamentDraftData | null> {
  const db = getDb();
  const [tournament] = await db
    .select()
    .from(tournaments)
    .where(eq(tournaments.id, tournamentId));

  if (!tournament || tournament.status !== "DRAFT") {
    return null;
  }

  const [stationRows, participantRows] = await Promise.all([
    db
      .select()
      .from(stations)
      .where(eq(stations.tournamentId, tournamentId))
      .orderBy(asc(stations.sortOrder)),
    db
      .select()
      .from(participants)
      .where(eq(participants.tournamentId, tournamentId)),
  ]);

  return {
    id: tournament.id,
    name: tournament.name,
    gameName: tournament.gameName,
    rulesHtml: tournament.rulesHtml,
    matchDuration: tournament.matchDuration,
    twoLeggedKnockout: tournament.twoLeggedKnockout,
    isPublished: tournament.isPublished,
    teamTierType: tournament.teamTierType,
    teamAssignmentMode: tournament.teamAssignmentMode,
    teamPool: tournament.teamPool,
    stations: stationRows.map((s) => s.name),
    participants: participantRows.map((p) => ({
      playerName: p.playerName,
      nationalId: p.nationalId ?? "",
    })),
  };
}
