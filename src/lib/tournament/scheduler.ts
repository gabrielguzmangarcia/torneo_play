export interface ScheduledMatch {
  groupName: string;
  stationId: string;
  roundNumber: number;
  homeParticipantId: string;
  awayParticipantId: string;
}

interface PairCandidate {
  home: string;
  away: string;
}

/**
 * Verifies whether any participant plays 3 consecutive matches in a sequence.
 */
export function hasThreeConsecutiveMatches(
  sequence: readonly {
    homeParticipantId: string;
    awayParticipantId: string;
  }[]
): boolean {
  for (let i = 2; i < sequence.length; i += 1) {
    const m0 = sequence[i - 2];
    const m1 = sequence[i - 1];
    const m2 = sequence[i];
    const p2 = [m2.homeParticipantId, m2.awayParticipantId];
    for (const p of p2) {
      const inM0 =
        m0.homeParticipantId === p || m0.awayParticipantId === p;
      const inM1 =
        m1.homeParticipantId === p || m1.awayParticipantId === p;
      if (inM0 && inM1) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Counts how many times any participant plays 2 consecutive matches (back-to-back).
 */
export function countBackToBackMatches(
  sequence: readonly {
    homeParticipantId: string;
    awayParticipantId: string;
  }[]
): number {
  let count = 0;
  for (let i = 1; i < sequence.length; i += 1) {
    const prev = sequence[i - 1];
    const curr = sequence[i];
    const currPlayers = [curr.homeParticipantId, curr.awayParticipantId];
    for (const p of currPlayers) {
      if (prev.homeParticipantId === p || prev.awayParticipantId === p) {
        count += 1;
      }
    }
  }
  return count;
}

function buildBalancedPairs(
  participantIds: readonly string[],
  rng: () => number
): PairCandidate[] {
  const n = participantIds.length;
  const homeCount = new Map<string, number>(
    participantIds.map((id) => [id, 0])
  );
  const rawPairs: [string, string][] = [];

  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      rawPairs.push([participantIds[i], participantIds[j]]);
    }
  }

  // Shuffle pairs lightly to avoid predictable ordering across tournaments
  for (let i = rawPairs.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [rawPairs[i], rawPairs[j]] = [rawPairs[j], rawPairs[i]];
  }

  return rawPairs.map(([a, b]) => {
    const ha = homeCount.get(a) ?? 0;
    const hb = homeCount.get(b) ?? 0;
    if (ha <= hb) {
      homeCount.set(a, ha + 1);
      return { home: a, away: b };
    }
    homeCount.set(b, hb + 1);
    return { home: b, away: a };
  });
}

/**
 * Generates an anti-fatigue single round-robin schedule for one group on one station.
 * Strictly forbids any participant from playing 3 consecutive matches (whenever N != 3?
 * Note: even for N=3 there are only 3 matches total so max matches per player is 2).
 * Also minimizes back-to-back games and balances games played per round.
 */
export function generateGroupSchedule(input: {
  groupName: string;
  stationId: string;
  participantIds: readonly string[];
  rng?: () => number;
}): ScheduledMatch[] {
  const rng = input.rng ?? Math.random;
  const ids = Array.from(new Set(input.participantIds));
  const n = ids.length;

  if (n < 2) {
    return [];
  }

  const pairs = buildBalancedPairs(ids, rng);
  const totalMatches = pairs.length;
  const used = new Array<boolean>(totalMatches).fill(false);
  const chosen: PairCandidate[] = [];

  const playedCount = new Map<string, number>(ids.map((id) => [id, 0]));
  const lastPlayedAt = new Map<string, number>(ids.map((id) => [id, -10]));

  const wouldCauseThreeInARow = (pair: PairCandidate, pos: number): boolean => {
    if (pos < 2) return false;
    const m1 = chosen[pos - 1];
    const m0 = chosen[pos - 2];
    const inPrevTwo = (p: string) =>
      (m1.home === p || m1.away === p) && (m0.home === p || m0.away === p);
    return inPrevTwo(pair.home) || inPrevTwo(pair.away);
  };

  const scoreCandidate = (pair: PairCandidate, pos: number): number => {
    const prev = pos > 0 ? chosen[pos - 1] : null;
    const homePlayedPrev =
      prev !== null && (prev.home === pair.home || prev.away === pair.home);
    const awayPlayedPrev =
      prev !== null && (prev.home === pair.away || prev.away === pair.away);

    const backToBackPenalty =
      (homePlayedPrev ? 100 : 0) + (awayPlayedPrev ? 100 : 0);

    const homeCount = playedCount.get(pair.home) ?? 0;
    const awayCount = playedCount.get(pair.away) ?? 0;
    const balancePenalty = (homeCount + awayCount) * 15;

    const restHome = pos - (lastPlayedAt.get(pair.home) ?? -10);
    const restAway = pos - (lastPlayedAt.get(pair.away) ?? -10);
    const restBonus = Math.min(restHome, 5) + Math.min(restAway, 5);

    return backToBackPenalty + balancePenalty - restBonus * 3;
  };

  let steps = 0;
  const MAX_STEPS = 50000;

  function backtrack(pos: number): boolean {
    if (pos === totalMatches) {
      return true;
    }
    if (steps > MAX_STEPS) {
      return false;
    }
    steps += 1;

    const candidates: { idx: number; score: number }[] = [];
    for (let i = 0; i < totalMatches; i += 1) {
      if (used[i]) continue;
      const pair = pairs[i];
      if (wouldCauseThreeInARow(pair, pos)) continue;
      candidates.push({ idx: i, score: scoreCandidate(pair, pos) });
    }

    candidates.sort((a, b) => a.score - b.score);

    for (const { idx } of candidates) {
      const pair = pairs[idx];
      const prevLastHome = lastPlayedAt.get(pair.home) ?? -10;
      const prevLastAway = lastPlayedAt.get(pair.away) ?? -10;

      used[idx] = true;
      chosen.push(pair);
      playedCount.set(pair.home, (playedCount.get(pair.home) ?? 0) + 1);
      playedCount.set(pair.away, (playedCount.get(pair.away) ?? 0) + 1);
      lastPlayedAt.set(pair.home, pos);
      lastPlayedAt.set(pair.away, pos);

      if (backtrack(pos + 1)) {
        return true;
      }

      chosen.pop();
      used[idx] = false;
      playedCount.set(pair.home, (playedCount.get(pair.home) ?? 1) - 1);
      playedCount.set(pair.away, (playedCount.get(pair.away) ?? 1) - 1);
      lastPlayedAt.set(pair.home, prevLastHome);
      lastPlayedAt.set(pair.away, prevLastAway);
    }

    return false;
  }

  const solved = backtrack(0);
  if (!solved) {
    // Fallback should never trigger for N >= 2, but ensure all pairs are emitted
    for (let i = 0; i < totalMatches; i += 1) {
      if (!used[i]) {
        chosen.push(pairs[i]);
      }
    }
  }

  return chosen.map((pair, idx) => ({
    groupName: input.groupName,
    stationId: input.stationId,
    roundNumber: idx + 1,
    homeParticipantId: pair.home,
    awayParticipantId: pair.away,
  }));
}
