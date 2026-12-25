export interface DrawParticipantInput {
  id: string;
  playerName: string;
}

export interface DrawStationInput {
  id: string;
  name: string;
  sortOrder: number;
}

export interface DrawAssignmentResult {
  participantId: string;
  playerName: string;
  assignedTeam: string;
  groupName: string;
  stationId: string;
  stationName: string;
  rerollUsed: boolean;
}

export interface GroupAllocation {
  groupName: string;
  stationId: string;
  stationName: string;
  participantIds: string[];
}

export interface DrawOutput {
  assignments: DrawAssignmentResult[];
  groups: GroupAllocation[];
}

/**
 * Fisher-Yates unbiased shuffle returning a new array.
 */
export function shuffleArray<T>(
  items: readonly T[],
  rng: () => number = Math.random
): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getGroupLabel(index: number): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  if (index < alphabet.length) {
    return `Grupo ${alphabet[index]}`;
  }
  return `Grupo ${index + 1}`;
}

/**
 * Computes how many groups should be created for the given players & stations.
 * Guarantees at least 2 players per group whenever there are >= 2 players.
 */
export function computeGroupCount(
  participantCount: number,
  stationCount: number
): number {
  if (participantCount <= 0 || stationCount <= 0) {
    throw new Error("Debe haber al menos 1 participante y 1 estación.");
  }
  if (participantCount < 4) {
    return 1;
  }
  const maxGroupsWithAtLeastTwo = Math.floor(participantCount / 2);
  return Math.max(1, Math.min(stationCount, maxGroupsWithAtLeastTwo));
}

/**
 * Assigns a unique random team from `teamPool` to each participant and
 * distributes participants evenly into groups mapped 1-to-1 to stations.
 */
export function performInitialDraw(input: {
  participants: readonly DrawParticipantInput[];
  stations: readonly DrawStationInput[];
  teamPool: readonly string[];
  rng?: () => number;
}): DrawOutput {
  const rng = input.rng ?? Math.random;
  const uniqueTeams = Array.from(
    new Set(input.teamPool.map((t) => t.trim()).filter(Boolean))
  );

  if (input.participants.length < 2) {
    throw new Error("Se necesitan al menos 2 participantes para el sorteo.");
  }
  if (input.stations.length < 1) {
    throw new Error("Se necesita al menos 1 estación/consola.");
  }
  if (uniqueTeams.length < input.participants.length) {
    throw new Error(
      `El bombo tiene ${uniqueTeams.length} equipos, pero hay ${input.participants.length} participantes.`
    );
  }

  const sortedStations = [...input.stations].sort(
    (a, b) => a.sortOrder - b.sortOrder
  );
  const shuffledTeams = shuffleArray(uniqueTeams, rng);
  const shuffledParticipants = shuffleArray(input.participants, rng);

  const numGroups = computeGroupCount(
    shuffledParticipants.length,
    sortedStations.length
  );

  const baseSize = Math.floor(shuffledParticipants.length / numGroups);
  const remainder = shuffledParticipants.length % numGroups;

  const groups: GroupAllocation[] = [];
  const assignmentById = new Map<string, DrawAssignmentResult>();

  let cursor = 0;
  for (let g = 0; g < numGroups; g += 1) {
    const size = baseSize + (g < remainder ? 1 : 0);
    const station = sortedStations[g];
    const groupName = getGroupLabel(g);
    const groupParticipants = shuffledParticipants.slice(cursor, cursor + size);

    const participantIds: string[] = [];
    for (let i = 0; i < groupParticipants.length; i += 1) {
      const p = groupParticipants[i];
      const team = shuffledTeams[cursor + i];
      participantIds.push(p.id);
      assignmentById.set(p.id, {
        participantId: p.id,
        playerName: p.playerName,
        assignedTeam: team,
        groupName,
        stationId: station.id,
        stationName: station.name,
        rerollUsed: false,
      });
    }

    groups.push({
      groupName,
      stationId: station.id,
      stationName: station.name,
      participantIds,
    });

    cursor += size;
  }

  const assignments = input.participants.map((p) => {
    const found = assignmentById.get(p.id);
    if (!found) {
      throw new Error(`No se pudo asignar equipo a ${p.playerName}.`);
    }
    return found;
  });

  return { assignments, groups };
}

/**
 * Performs a single optional re-roll for a participant before draw confirmation.
 * Picks randomly from teams in `teamPool` not currently assigned to any player.
 */
export function rerollParticipantTeam(input: {
  participantId: string;
  participants: readonly {
    id: string;
    assignedTeam: string | null;
    rerollUsed: boolean;
  }[];
  teamPool: readonly string[];
  rng?: () => number;
}): { newTeam: string } {
  const rng = input.rng ?? Math.random;
  const target = input.participants.find((p) => p.id === input.participantId);
  if (!target) {
    throw new Error("Participante no encontrado.");
  }
  if (target.rerollUsed) {
    throw new Error("Este jugador ya utilizó su único re-roll.");
  }

  const currentlyAssigned = new Set(
    input.participants
      .map((p) => p.assignedTeam?.trim())
      .filter((t): t is string => Boolean(t))
  );

  const spareTeams = Array.from(
    new Set(input.teamPool.map((t) => t.trim()).filter(Boolean))
  ).filter((team) => !currentlyAssigned.has(team));

  if (spareTeams.length === 0) {
    throw new Error(
      "No hay equipos libres en el bombo para hacer re-roll. Agrega equipos adicionales al bombo."
    );
  }

  const chosen = spareTeams[Math.floor(rng() * spareTeams.length)];
  return { newTeam: chosen };
}
