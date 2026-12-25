import type { MatchStage, MatchStatus } from "@/db/schema";

export interface StandingParticipant {
  id: string;
  playerName: string;
  assignedTeam: string | null;
  groupName: string | null;
  stationId: string | null;
}

export interface StandingMatch {
  id: string;
  stage: MatchStage;
  groupName: string | null;
  homeParticipantId: string | null;
  awayParticipantId: string | null;
  homeScore: number | null;
  awayScore: number | null;
  status: MatchStatus;
}

export type QualificationStatus = "DIRECT" | "WILDCARD" | "ELIMINATED";

export interface StandingRow {
  participantId: string;
  playerName: string;
  assignedTeam: string | null;
  groupName: string;
  position: number;
  pj: number;
  g: number;
  e: number;
  p: number;
  gf: number;
  gc: number;
  dg: number;
  pts: number;
  ppg: number;
  qualificationStatus: QualificationStatus;
  qualificationLabel: string | null;
}

export interface GroupStandingsResult {
  groupName: string;
  standings: StandingRow[];
  totalMatches: number;
  completedMatches: number;
}

export interface QualificationSummary {
  groups: GroupStandingsResult[];
  wildcardCandidates: StandingRow[];
  qualifiers: StandingRow[];
  targetKnockoutSize: 2 | 4 | 8 | 16;
  directPerGroup: number;
  wildcardSlots: number;
  wildcardRankLabel: string | null;
  groupSizesDiffer: boolean;
  allGroupMatchesCompleted: boolean;
}

interface BaseStats {
  participantId: string;
  playerName: string;
  assignedTeam: string | null;
  groupName: string;
  pj: number;
  g: number;
  e: number;
  p: number;
  gf: number;
  gc: number;
  dg: number;
  pts: number;
}

function computeMiniTable(
  ids: Set<string>,
  completedMatches: readonly StandingMatch[]
): Map<string, { pts: number; dg: number; gf: number }> {
  const map = new Map<string, { pts: number; dg: number; gf: number }>();
  for (const id of ids) {
    map.set(id, { pts: 0, dg: 0, gf: 0 });
  }

  for (const m of completedMatches) {
    if (
      !m.homeParticipantId ||
      !m.awayParticipantId ||
      m.homeScore === null ||
      m.awayScore === null
    ) {
      continue;
    }
    if (!ids.has(m.homeParticipantId) || !ids.has(m.awayParticipantId)) {
      continue;
    }

    const home = map.get(m.homeParticipantId)!;
    const away = map.get(m.awayParticipantId)!;

    home.gf += m.homeScore;
    home.dg += m.homeScore - m.awayScore;
    away.gf += m.awayScore;
    away.dg += m.awayScore - m.homeScore;

    if (m.homeScore > m.awayScore) {
      home.pts += 3;
    } else if (m.awayScore > m.homeScore) {
      away.pts += 3;
    } else {
      home.pts += 1;
      away.pts += 1;
    }
  }

  return map;
}

/**
 * Breaks ties recursively using:
 * 1. Points -> 2. Goal Difference -> 3. Goals For -> 4. Head-to-head among tied subset.
 */
function sortWithTiebreakers(
  rows: BaseStats[],
  completedGroupMatches: readonly StandingMatch[]
): BaseStats[] {
  const primarySort = [...rows].sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    if (b.dg !== a.dg) return b.dg - a.dg;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return 0;
  });

  // Partition into primary tie buckets (same pts, dg, gf)
  const result: BaseStats[] = [];
  let i = 0;
  while (i < primarySort.length) {
    let j = i + 1;
    while (
      j < primarySort.length &&
      primarySort[j].pts === primarySort[i].pts &&
      primarySort[j].dg === primarySort[i].dg &&
      primarySort[j].gf === primarySort[i].gf
    ) {
      j += 1;
    }

    const bucket = primarySort.slice(i, j);
    if (bucket.length === 1) {
      result.push(bucket[0]);
    } else {
      result.push(...resolveHeadToHead(bucket, completedGroupMatches));
    }
    i = j;
  }

  return result;
}

function resolveHeadToHead(
  tiedBucket: BaseStats[],
  completedGroupMatches: readonly StandingMatch[]
): BaseStats[] {
  if (tiedBucket.length <= 1) {
    return tiedBucket;
  }

  const ids = new Set(tiedBucket.map((r) => r.participantId));
  const mini = computeMiniTable(ids, completedGroupMatches);

  const sortedByH2H = [...tiedBucket].sort((a, b) => {
    const ma = mini.get(a.participantId)!;
    const mb = mini.get(b.participantId)!;
    if (mb.pts !== ma.pts) return mb.pts - ma.pts;
    if (mb.dg !== ma.dg) return mb.dg - ma.dg;
    if (mb.gf !== ma.gf) return mb.gf - ma.gf;
    return 0;
  });

  // Check if sub-buckets still tie on H2H
  const resolved: BaseStats[] = [];
  let i = 0;
  while (i < sortedByH2H.length) {
    let j = i + 1;
    const mi = mini.get(sortedByH2H[i].participantId)!;
    while (j < sortedByH2H.length) {
      const mj = mini.get(sortedByH2H[j].participantId)!;
      if (mj.pts === mi.pts && mj.dg === mi.dg && mj.gf === mi.gf) {
        j += 1;
      } else {
        break;
      }
    }

    const subBucket = sortedByH2H.slice(i, j);
    if (subBucket.length === 1) {
      resolved.push(subBucket[0]);
    } else if (subBucket.length < tiedBucket.length) {
      // Subset shrunk: re-apply H2H on the smaller subset
      resolved.push(...resolveHeadToHead(subBucket, completedGroupMatches));
    } else {
      // Complete tie even after H2H: deterministic alphabetical fallback
      resolved.push(
        ...[...subBucket].sort((a, b) =>
          a.playerName.localeCompare(b.playerName, "es")
        )
      );
    }
    i = j;
  }

  return resolved;
}

export function calculateGroupStandings(input: {
  groupName: string;
  participants: readonly StandingParticipant[];
  matches: readonly StandingMatch[];
}): GroupStandingsResult {
  const groupParticipants = input.participants.filter(
    (p) => p.groupName === input.groupName
  );
  const groupMatches = input.matches.filter(
    (m) => m.stage === "GROUP" && m.groupName === input.groupName
  );
  const completedMatches = groupMatches.filter(
    (m) =>
      m.status === "COMPLETED" &&
      m.homeScore !== null &&
      m.awayScore !== null &&
      m.homeParticipantId !== null &&
      m.awayParticipantId !== null
  );

  const statsMap = new Map<string, BaseStats>();
  for (const p of groupParticipants) {
    statsMap.set(p.id, {
      participantId: p.id,
      playerName: p.playerName,
      assignedTeam: p.assignedTeam,
      groupName: input.groupName,
      pj: 0,
      g: 0,
      e: 0,
      p: 0,
      gf: 0,
      gc: 0,
      dg: 0,
      pts: 0,
    });
  }

  for (const m of completedMatches) {
    const home = statsMap.get(m.homeParticipantId!);
    const away = statsMap.get(m.awayParticipantId!);
    if (!home || !away) continue;

    const hs = m.homeScore!;
    const as = m.awayScore!;

    home.pj += 1;
    away.pj += 1;
    home.gf += hs;
    home.gc += as;
    home.dg = home.gf - home.gc;

    away.gf += as;
    away.gc += hs;
    away.dg = away.gf - away.gc;

    if (hs > as) {
      home.g += 1;
      home.pts += 3;
      away.p += 1;
    } else if (as > hs) {
      away.g += 1;
      away.pts += 3;
      home.p += 1;
    } else {
      home.e += 1;
      away.e += 1;
      home.pts += 1;
      away.pts += 1;
    }
  }

  const ordered = sortWithTiebreakers(
    Array.from(statsMap.values()),
    completedMatches
  );

  const standings: StandingRow[] = ordered.map((row, idx) => ({
    ...row,
    position: idx + 1,
    ppg: row.pj > 0 ? Number((row.pts / row.pj).toFixed(3)) : 0,
    qualificationStatus: "ELIMINATED",
    qualificationLabel: null,
  }));

  return {
    groupName: input.groupName,
    standings,
    totalMatches: groupMatches.length,
    completedMatches: completedMatches.length,
  };
}

function compareCrossGroupRows(
  a: StandingRow,
  b: StandingRow,
  groupSizesDiffer: boolean
): number {
  if (groupSizesDiffer) {
    if (b.ppg !== a.ppg) return b.ppg - a.ppg;
    const dgPerA = a.pj > 0 ? a.dg / a.pj : 0;
    const dgPerB = b.pj > 0 ? b.dg / b.pj : 0;
    if (dgPerB !== dgPerA) return dgPerB - dgPerA;
    const gfPerA = a.pj > 0 ? a.gf / a.pj : 0;
    const gfPerB = b.pj > 0 ? b.gf / b.pj : 0;
    if (gfPerB !== gfPerA) return gfPerB - gfPerA;
  }
  if (b.pts !== a.pts) return b.pts - a.pts;
  if (b.dg !== a.dg) return b.dg - a.dg;
  if (b.gf !== a.gf) return b.gf - a.gf;
  return a.playerName.localeCompare(b.playerName, "es");
}

function determineQualificationPlan(
  groupCount: number,
  totalParticipants: number
): {
  targetKnockoutSize: 2 | 4 | 8 | 16;
  directPerGroup: number;
  wildcardSlots: number;
} {
  if (groupCount <= 1) {
    if (totalParticipants >= 8) {
      return { targetKnockoutSize: 8, directPerGroup: 8, wildcardSlots: 0 };
    }
    if (totalParticipants >= 4) {
      return { targetKnockoutSize: 4, directPerGroup: 4, wildcardSlots: 0 };
    }
    return { targetKnockoutSize: 2, directPerGroup: 2, wildcardSlots: 0 };
  }

  if (groupCount === 2) {
    if (totalParticipants >= 10) {
      return { targetKnockoutSize: 8, directPerGroup: 4, wildcardSlots: 0 };
    }
    return { targetKnockoutSize: 4, directPerGroup: 2, wildcardSlots: 0 };
  }

  if (groupCount === 3) {
    if (totalParticipants >= 8) {
      // Standard 3-group format: Top 2 per group (6) + 2 best thirds (2) = 8
      return { targetKnockoutSize: 8, directPerGroup: 2, wildcardSlots: 2 };
    }
    return { targetKnockoutSize: 4, directPerGroup: 1, wildcardSlots: 1 };
  }

  if (groupCount === 4) {
    return { targetKnockoutSize: 8, directPerGroup: 2, wildcardSlots: 0 };
  }

  // 5+ groups
  if (totalParticipants >= 18 && groupCount <= 8) {
    const directPerGroup = Math.floor(16 / groupCount);
    const wildcardSlots = 16 - directPerGroup * groupCount;
    return { targetKnockoutSize: 16, directPerGroup, wildcardSlots };
  }

  const directPerGroup = Math.max(1, Math.floor(8 / groupCount));
  const wildcardSlots = Math.max(0, 8 - directPerGroup * groupCount);
  return { targetKnockoutSize: 8, directPerGroup, wildcardSlots };
}

/**
 * Calculates standings for all groups, determines direct qualifiers and
 * comparative wildcard/best-thirds table, and tags every participant.
 */
export function computeQualificationSummary(input: {
  participants: readonly StandingParticipant[];
  matches: readonly StandingMatch[];
}): QualificationSummary {
  const groupNames = Array.from(
    new Set(
      input.participants
        .map((p) => p.groupName)
        .filter((g): g is string => Boolean(g))
    )
  ).sort((a, b) => a.localeCompare(b, "es"));

  const groups = groupNames.map((groupName) =>
    calculateGroupStandings({
      groupName,
      participants: input.participants,
      matches: input.matches,
    })
  );

  const groupSizes = groups.map((g) => g.standings.length);
  const groupSizesDiffer =
    groupSizes.length > 1 && new Set(groupSizes).size > 1;

  const { targetKnockoutSize, directPerGroup, wildcardSlots } =
    determineQualificationPlan(groups.length, input.participants.length);

  const directQualifiers: StandingRow[] = [];
  const candidateWildcards: StandingRow[] = [];

  for (const group of groups) {
    for (const row of group.standings) {
      if (row.position <= directPerGroup) {
        row.qualificationStatus = "DIRECT";
        row.qualificationLabel = `${row.position}° ${group.groupName}`;
        directQualifiers.push(row);
      } else if (wildcardSlots > 0 && row.position === directPerGroup + 1) {
        candidateWildcards.push(row);
      }
    }
  }

  const sortedWildcards = [...candidateWildcards].sort((a, b) =>
    compareCrossGroupRows(a, b, groupSizesDiffer)
  );

  const chosenWildcards: StandingRow[] = [];
  for (let i = 0; i < sortedWildcards.length; i += 1) {
    const row = sortedWildcards[i];
    if (i < wildcardSlots) {
      row.qualificationStatus = "WILDCARD";
      row.qualificationLabel = `Mejor ${directPerGroup + 1}° #${i + 1}`;
      chosenWildcards.push(row);
    }
  }

  const allGroupMatchesCompleted =
    groups.length > 0 &&
    groups.every((g) => g.totalMatches > 0 && g.completedMatches === g.totalMatches);

  const wildcardRankLabel =
    wildcardSlots > 0
      ? `Tabla de Mejores ${directPerGroup + 1}° (${wildcardSlots} cupo${wildcardSlots > 1 ? "s" : ""})`
      : null;

  return {
    groups,
    wildcardCandidates: sortedWildcards,
    qualifiers: [...directQualifiers, ...chosenWildcards],
    targetKnockoutSize,
    directPerGroup,
    wildcardSlots,
    wildcardRankLabel,
    groupSizesDiffer,
    allGroupMatchesCompleted,
  };
}
