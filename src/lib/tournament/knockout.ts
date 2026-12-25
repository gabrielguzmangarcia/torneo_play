import type { MatchStage, MatchStatus } from "@/db/schema";
import type { StandingRow } from "./standings";

export interface KnockoutStation {
  id: string;
  name: string;
  sortOrder: number;
}

export interface KnockoutMatchSeed {
  stage: Exclude<MatchStage, "GROUP">;
  roundNumber: number;
  leg: 1 | 2;
  bracketSlot: number;
  stationId: string;
  homeParticipantId: string | null;
  awayParticipantId: string | null;
  status: MatchStatus;
}

export interface TieMatchInput {
  id: string;
  stage: MatchStage;
  leg: number;
  bracketSlot: number | null;
  stationId: string | null;
  homeParticipantId: string | null;
  awayParticipantId: string | null;
  homeTeam?: string | null;
  awayTeam?: string | null;
  homeScore: number | null;
  awayScore: number | null;
  extraTimeWinnerId: string | null;
  status: MatchStatus;
}

export interface TieEvaluation {
  stage: Exclude<MatchStage, "GROUP">;
  bracketSlot: number;
  homeTeamId: string | null;
  awayTeamId: string | null;
  leg1: TieMatchInput | null;
  leg2: TieMatchInput | null;
  aggregateHome: number | null;
  aggregateAway: number | null;
  isComplete: boolean;
  isTiedAggregate: boolean;
  needsExtraTimeWinner: boolean;
  winnerId: string | null;
}

function rankQualifiersForSeeding(qualifiers: readonly StandingRow[]): StandingRow[] {
  return [...qualifiers].sort((a, b) => {
    // Direct qualifiers precede wildcards; within direct, lower position (1st) before 2nd
    const tierA = a.qualificationStatus === "WILDCARD" ? 99 : a.position;
    const tierB = b.qualificationStatus === "WILDCARD" ? 99 : b.position;
    if (tierA !== tierB) return tierA - tierB;
    if (b.ppg !== a.ppg) return b.ppg - a.ppg;
    if (b.pts !== a.pts) return b.pts - a.pts;
    if (b.dg !== a.dg) return b.dg - a.dg;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return a.playerName.localeCompare(b.playerName, "es");
  });
}

function buildSeededPairs(seeds: StandingRow[]): [StandingRow, StandingRow][] {
  const n = seeds.length;
  if (n === 2) {
    return [[seeds[0], seeds[1]]];
  }
  if (n === 4) {
    const pairs: [StandingRow, StandingRow][] = [
      [seeds[0], seeds[3]],
      [seeds[1], seeds[2]],
    ];
    if (pairs[0][0].groupName === pairs[0][1].groupName && pairs[1][0].groupName !== pairs[0][1].groupName) {
      // Swap lower seeds to avoid same-group clash in Semifinals
      [pairs[0][1], pairs[1][1]] = [pairs[1][1], pairs[0][1]];
    }
    return pairs;
  }

  if (n === 8) {
    // Standard 8-team bracket order: (1v8), (4v5), (2v7), (3v6)
    const pairs: [StandingRow, StandingRow][] = [
      [seeds[0], seeds[7]],
      [seeds[3], seeds[4]],
      [seeds[1], seeds[6]],
      [seeds[2], seeds[5]],
    ];
    // Try swapping bottom seeds among pairs if a same-group QF clash occurs
    for (let i = 0; i < pairs.length; i += 1) {
      if (pairs[i][0].groupName === pairs[i][1].groupName) {
        for (let j = 0; j < pairs.length; j += 1) {
          if (i === j) continue;
          if (
            pairs[i][0].groupName !== pairs[j][1].groupName &&
            pairs[j][0].groupName !== pairs[i][1].groupName
          ) {
            [pairs[i][1], pairs[j][1]] = [pairs[j][1], pairs[i][1]];
            break;
          }
        }
      }
    }
    return pairs;
  }

  // Generic power-of-2 (e.g. 16)
  const pairs: [StandingRow, StandingRow][] = [];
  for (let i = 0; i < n / 2; i += 1) {
    pairs.push([seeds[i], seeds[n - 1 - i]]);
  }
  return pairs;
}

/**
 * Generates the entire knockout bracket tree (Quarterfinals -> Semifinals -> Final)
 * with stations assigned per tie and the Final strictly assigned to the primary station.
 */
export function generateKnockoutBracket(input: {
  qualifiers: readonly StandingRow[];
  stations: readonly KnockoutStation[];
  twoLegged: boolean;
}): KnockoutMatchSeed[] {
  const sortedStations = [...input.stations].sort(
    (a, b) => a.sortOrder - b.sortOrder
  );
  if (sortedStations.length === 0) {
    throw new Error("No hay estaciones configuradas para la fase final.");
  }

  const primaryStation = sortedStations[0];
  const ranked = rankQualifiersForSeeding(input.qualifiers);

  let bracketSize = 2;
  if (ranked.length >= 8) bracketSize = 8;
  else if (ranked.length >= 4) bracketSize = 4;
  else if (ranked.length >= 2) bracketSize = 2;
  else {
    throw new Error("Se necesitan al menos 2 clasificados para la fase final.");
  }

  const activeQualifiers = ranked.slice(0, bracketSize);
  const firstStagePairs = buildSeededPairs(activeQualifiers);

  const output: KnockoutMatchSeed[] = [];

  const pushTie = (
    stage: Exclude<MatchStage, "GROUP">,
    slot: number,
    stationId: string,
    homeId: string | null,
    awayId: string | null,
    roundNumber: number
  ) => {
    output.push({
      stage,
      roundNumber,
      leg: 1,
      bracketSlot: slot,
      stationId,
      homeParticipantId: homeId,
      awayParticipantId: awayId,
      status: "PENDING",
    });

    if (input.twoLegged) {
      output.push({
        stage,
        roundNumber,
        leg: 2,
        bracketSlot: slot,
        stationId,
        homeParticipantId: awayId,
        awayParticipantId: homeId,
        status: "PENDING",
      });
    }
  };

  if (bracketSize === 8) {
    firstStagePairs.forEach(([home, away], slot) => {
      const station = sortedStations[slot % sortedStations.length];
      pushTie("QUARTER", slot, station.id, home.participantId, away.participantId, 1);
    });

    for (let slot = 0; slot < 2; slot += 1) {
      const station = sortedStations[slot % sortedStations.length];
      pushTie("SEMI", slot, station.id, null, null, 2);
    }

    pushTie("FINAL", 0, primaryStation.id, null, null, 3);
  } else if (bracketSize === 4) {
    firstStagePairs.forEach(([home, away], slot) => {
      const station = sortedStations[slot % sortedStations.length];
      pushTie("SEMI", slot, station.id, home.participantId, away.participantId, 1);
    });

    pushTie("FINAL", 0, primaryStation.id, null, null, 2);
  } else {
    const [home, away] = firstStagePairs[0];
    pushTie("FINAL", 0, primaryStation.id, home.participantId, away.participantId, 1);
  }

  return output;
}

/**
 * Evaluates a single knockout tie (1 or 2 legs), computing aggregate score
 * (no away goals rule; aggregate ties require extraTimeWinnerId).
 */
export function evaluateKnockoutTie(
  stage: Exclude<MatchStage, "GROUP">,
  bracketSlot: number,
  tieMatches: readonly TieMatchInput[],
  twoLegged: boolean
): TieEvaluation {
  const leg1 = tieMatches.find((m) => m.leg === 1) ?? null;
  const leg2 = twoLegged ? (tieMatches.find((m) => m.leg === 2) ?? null) : null;

  const homeTeamId = leg1?.homeParticipantId ?? null;
  const awayTeamId = leg1?.awayParticipantId ?? null;

  if (!homeTeamId || !awayTeamId || !leg1) {
    return {
      stage,
      bracketSlot,
      homeTeamId,
      awayTeamId,
      leg1,
      leg2,
      aggregateHome: null,
      aggregateAway: null,
      isComplete: false,
      isTiedAggregate: false,
      needsExtraTimeWinner: false,
      winnerId: null,
    };
  }

  const leg1Done =
    leg1.status === "COMPLETED" &&
    leg1.homeScore !== null &&
    leg1.awayScore !== null;

  if (!twoLegged) {
    if (!leg1Done) {
      return {
        stage,
        bracketSlot,
        homeTeamId,
        awayTeamId,
        leg1,
        leg2: null,
        aggregateHome: leg1.homeScore,
        aggregateAway: leg1.awayScore,
        isComplete: false,
        isTiedAggregate: false,
        needsExtraTimeWinner: false,
        winnerId: null,
      };
    }

    const hs = leg1.homeScore!;
    const as = leg1.awayScore!;
    if (hs > as) {
      return {
        stage,
        bracketSlot,
        homeTeamId,
        awayTeamId,
        leg1,
        leg2: null,
        aggregateHome: hs,
        aggregateAway: as,
        isComplete: true,
        isTiedAggregate: false,
        needsExtraTimeWinner: false,
        winnerId: homeTeamId,
      };
    }
    if (as > hs) {
      return {
        stage,
        bracketSlot,
        homeTeamId,
        awayTeamId,
        leg1,
        leg2: null,
        aggregateHome: hs,
        aggregateAway: as,
        isComplete: true,
        isTiedAggregate: false,
        needsExtraTimeWinner: false,
        winnerId: awayTeamId,
      };
    }

    const validExtraWinner =
      leg1.extraTimeWinnerId === homeTeamId ||
      leg1.extraTimeWinnerId === awayTeamId
        ? leg1.extraTimeWinnerId
        : null;

    return {
      stage,
      bracketSlot,
      homeTeamId,
      awayTeamId,
      leg1,
      leg2: null,
      aggregateHome: hs,
      aggregateAway: as,
      isComplete: Boolean(validExtraWinner),
      isTiedAggregate: true,
      needsExtraTimeWinner: !validExtraWinner,
      winnerId: validExtraWinner,
    };
  }

  // Two-legged tie (no away goals rule; leg2 has swapped home/away)
  const leg2Done =
    leg2 !== null &&
    leg2.status === "COMPLETED" &&
    leg2.homeScore !== null &&
    leg2.awayScore !== null;

  const partialHome =
    (leg1Done ? leg1.homeScore! : 0) + (leg2Done ? leg2.awayScore! : 0);
  const partialAway =
    (leg1Done ? leg1.awayScore! : 0) + (leg2Done ? leg2.homeScore! : 0);

  if (!leg1Done || !leg2Done) {
    return {
      stage,
      bracketSlot,
      homeTeamId,
      awayTeamId,
      leg1,
      leg2,
      aggregateHome: leg1Done ? partialHome : null,
      aggregateAway: leg1Done ? partialAway : null,
      isComplete: false,
      isTiedAggregate: false,
      needsExtraTimeWinner: false,
      winnerId: null,
    };
  }

  if (partialHome > partialAway) {
    return {
      stage,
      bracketSlot,
      homeTeamId,
      awayTeamId,
      leg1,
      leg2,
      aggregateHome: partialHome,
      aggregateAway: partialAway,
      isComplete: true,
      isTiedAggregate: false,
      needsExtraTimeWinner: false,
      winnerId: homeTeamId,
    };
  }

  if (partialAway > partialHome) {
    return {
      stage,
      bracketSlot,
      homeTeamId,
      awayTeamId,
      leg1,
      leg2,
      aggregateHome: partialHome,
      aggregateAway: partialAway,
      isComplete: true,
      isTiedAggregate: false,
      needsExtraTimeWinner: false,
      winnerId: awayTeamId,
    };
  }

  const candidateExtra =
    leg2.extraTimeWinnerId ?? leg1.extraTimeWinnerId ?? null;
  const validExtraWinner =
    candidateExtra === homeTeamId || candidateExtra === awayTeamId
      ? candidateExtra
      : null;

  return {
    stage,
    bracketSlot,
    homeTeamId,
    awayTeamId,
    leg1,
    leg2,
    aggregateHome: partialHome,
    aggregateAway: partialAway,
    isComplete: Boolean(validExtraWinner),
    isTiedAggregate: true,
    needsExtraTimeWinner: !validExtraWinner,
    winnerId: validExtraWinner,
  };
}

export function getNextKnockoutStage(
  stage: Exclude<MatchStage, "GROUP">
): Exclude<MatchStage, "GROUP"> | null {
  switch (stage) {
    case "QUARTER":
      return "SEMI";
    case "SEMI":
      return "FINAL";
    case "FINAL":
      return null;
  }
}
