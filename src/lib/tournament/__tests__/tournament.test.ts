import { describe, expect, it } from "vitest";
import {
  assignMatchTeams,
  performGroupOnlyDraw,
  performInitialDraw,
  rerollParticipantTeam,
} from "../draw";
import {
  generateGroupSchedule,
  hasThreeConsecutiveMatches,
} from "../scheduler";
import { computeQualificationSummary } from "../standings";
import {
  evaluateKnockoutTie,
  generateKnockoutBracket,
} from "../knockout";
import { FC26_4_5_STAR_TEAMS } from "../teams";
import {
  computeChampionDiplomaData,
  computePodiumDiplomas,
} from "../diploma";
import { sanitizeTournamentHtml } from "@/lib/sanitize-html";
import {
  createTournamentSchema,
  publicRegisterParticipantSchema,
  saveDraftSchema,
} from "@/lib/validators/tournament";

describe("Tournament Draw & Balancing", () => {
  it("distributes 15 players evenly across 3 stations with unique teams", () => {
    const participants = Array.from({ length: 15 }, (_, i) => ({
      id: `p-${i + 1}`,
      playerName: `Jugador ${i + 1}`,
    }));
    const stations = [
      { id: "s-1", name: "Estación 1: PS5", sortOrder: 0 },
      { id: "s-2", name: "Estación 2: PC Steam 1", sortOrder: 1 },
      { id: "s-3", name: "Estación 3: PC Steam 2", sortOrder: 2 },
    ];
    const teamPool = FC26_4_5_STAR_TEAMS.map((t) => t.name);

    const result = performInitialDraw({ participants, stations, teamPool });

    expect(result.assignments).toHaveLength(15);
    expect(result.groups).toHaveLength(3);
    for (const g of result.groups) {
      expect(g.participantIds).toHaveLength(5);
    }

    const assignedTeams = new Set(result.assignments.map((a) => a.assignedTeam));
    expect(assignedTeams.size).toBe(15);
  });

  it("allows 1 reroll per player from spare teams and blocks a second reroll", () => {
    const participants = [
      { id: "p-1", assignedTeam: "Chelsea", rerollUsed: false },
      { id: "p-2", assignedTeam: "Napoli", rerollUsed: false },
    ];
    const teamPool = ["Chelsea", "Napoli", "Juventus"];

    const { newTeam } = rerollParticipantTeam({
      participantId: "p-1",
      participants,
      teamPool,
    });
    expect(newTeam).toBe("Juventus");

    expect(() =>
      rerollParticipantTeam({
        participantId: "p-1",
        participants: [
          { id: "p-1", assignedTeam: newTeam, rerollUsed: true },
          participants[1],
        ],
        teamPool,
      })
    ).toThrow(/único re-roll/i);
  });

  it("supports group-only draw and assigns distinct match teams from the chosen pool", () => {
    const participants = Array.from({ length: 15 }, (_, i) => ({
      id: `p-${i + 1}`,
      playerName: `Jugador ${i + 1}`,
    }));
    const stations = [
      { id: "s-1", name: "PS5", sortOrder: 0 },
      { id: "s-2", name: "PC 1", sortOrder: 1 },
      { id: "s-3", name: "PC 2", sortOrder: 2 },
    ];

    const groupDraw = performGroupOnlyDraw({ participants, stations });
    expect(groupDraw.groups).toHaveLength(3);
    expect(groupDraw.assignments.every((a) => a.assignedTeam === null)).toBe(true);

    const teamPool = ["Bournemouth", "Brentford", "Girona", "Villarreal"];
    const picked = assignMatchTeams({
      matchId: "m-2",
      homeParticipantId: "p-1",
      awayParticipantId: "p-2",
      teamPool,
      existingMatches: [
        {
          id: "m-1",
          homeParticipantId: "p-1",
          awayParticipantId: "p-3",
          homeTeam: "Bournemouth",
          awayTeam: "Brentford",
          status: "IN_PROGRESS",
        },
      ],
    });

    expect(picked.homeTeam).not.toBe(picked.awayTeam);
    expect(teamPool).toContain(picked.homeTeam);
    expect(teamPool).toContain(picked.awayTeam);
    expect(["Girona", "Villarreal"]).toContain(picked.homeTeam);
    expect(["Girona", "Villarreal"]).toContain(picked.awayTeam);
  });
});

describe("Anti-Fatigue Round-Robin Scheduler", () => {
  it("never schedules 3 consecutive matches for any player in groups of 4, 5, 6, or 8", () => {
    for (const size of [3, 4, 5, 6, 7, 8]) {
      const ids = Array.from({ length: size }, (_, i) => `p-${i + 1}`);
      const schedule = generateGroupSchedule({
        groupName: "Grupo A",
        stationId: "s-1",
        participantIds: ids,
      });

      const expectedMatches = (size * (size - 1)) / 2;
      expect(schedule).toHaveLength(expectedMatches);
      expect(hasThreeConsecutiveMatches(schedule)).toBe(false);

      // Verify all unique pairs exist
      const pairKeys = new Set(
        schedule.map((m) =>
          [m.homeParticipantId, m.awayParticipantId].sort().join("::")
        )
      );
      expect(pairKeys.size).toBe(expectedMatches);
    }
  });
});

describe("Standings, Head-to-Head Tiebreaker & Best Thirds", () => {
  it("breaks exact PTS/DG/GF ties using head-to-head results", () => {
    const participants = [
      { id: "a", playerName: "Ana", assignedTeam: "Chelsea", groupName: "Grupo A", stationId: "s1" },
      { id: "b", playerName: "Beto", assignedTeam: "Napoli", groupName: "Grupo A", stationId: "s1" },
      { id: "c", playerName: "Cris", assignedTeam: "Roma", groupName: "Grupo A", stationId: "s1" },
    ];
    // Ana beats Beto 1-0, Cris beats Ana 1-0, Beto beats Cris 1-0 -> wait, let's test 2-way tie:
    // Ana beats Beto 2-1; Ana loses to Cris 0-1 -> Ana 3 pts, GF 2, GC 2, DG 0
    // Beto beats Cris 1-0 -> Beto 3 pts, GF 2, GC 2, DG 0
    // Cris loses 0-1 to Beto, beats Ana 1-0 -> Cris 3 pts, GF 1, GC 1, DG 0 (Cris has fewer GF -> 3rd)
    // Ana and Beto both have 3 pts, DG 0, GF 2 -> H2H: Ana beat Beto 2-1 -> Ana 1st, Beto 2nd!
    const matches = [
      { id: "m1", stage: "GROUP" as const, groupName: "Grupo A", homeParticipantId: "a", awayParticipantId: "b", homeScore: 2, awayScore: 1, status: "COMPLETED" as const },
      { id: "m2", stage: "GROUP" as const, groupName: "Grupo A", homeParticipantId: "a", awayParticipantId: "c", homeScore: 0, awayScore: 1, status: "COMPLETED" as const },
      { id: "m3", stage: "GROUP" as const, groupName: "Grupo A", homeParticipantId: "b", awayParticipantId: "c", homeScore: 1, awayScore: 0, status: "COMPLETED" as const },
    ];

    const summary = computeQualificationSummary({ participants, matches });
    const table = summary.groups[0].standings;
    expect(table.map((r) => r.playerName)).toEqual(["Ana", "Beto", "Cris"]);
  });

  it("selects top 2 per group + top 2 best thirds for 3 groups of 5", () => {
    const participants = Array.from({ length: 15 }, (_, i) => {
      const groupIdx = Math.floor(i / 5);
      const groupName = ["Grupo A", "Grupo B", "Grupo C"][groupIdx];
      return {
        id: `p-${i}`,
        playerName: `Player ${i}`,
        assignedTeam: FC26_4_5_STAR_TEAMS[i].name,
        groupName,
        stationId: `s-${groupIdx}`,
      };
    });

    const summary = computeQualificationSummary({ participants, matches: [] });
    expect(summary.targetKnockoutSize).toBe(8);
    expect(summary.qualifiers).toHaveLength(8);
    expect(summary.wildcardCandidates).toHaveLength(3);
    expect(
      summary.qualifiers.filter((q) => q.qualificationStatus === "WILDCARD")
    ).toHaveLength(2);
  });
});

describe("Knockout Bracket & Two-Legged Tie Evaluation", () => {
  it("assigns the Final strictly to the primary station and computes aggregate without away-goals rule", () => {
    const participants = Array.from({ length: 15 }, (_, i) => {
      const groupIdx = Math.floor(i / 5);
      const groupName = ["Grupo A", "Grupo B", "Grupo C"][groupIdx];
      return {
        id: `p-${i}`,
        playerName: `Player ${i}`,
        assignedTeam: FC26_4_5_STAR_TEAMS[i].name,
        groupName,
        stationId: `s-${groupIdx}`,
      };
    });
    const summary = computeQualificationSummary({ participants, matches: [] });
    const stations = [
      { id: "ps5", name: "Estación 1: PS5", sortOrder: 0 },
      { id: "pc1", name: "Estación 2: PC 1", sortOrder: 1 },
      { id: "pc2", name: "Estación 3: PC 2", sortOrder: 2 },
    ];

    const bracket = generateKnockoutBracket({
      qualifiers: summary.qualifiers,
      stations,
      twoLegged: true,
    });

    const finalMatches = bracket.filter((m) => m.stage === "FINAL");
    expect(finalMatches).toHaveLength(2);
    expect(finalMatches.every((m) => m.stationId === "ps5")).toBe(true);

    // Away-goal tie test: Leg 1: A 2 - 1 B, Leg 2: B 1 - 0 A -> Aggregate 2-2!
    // Must require extraTimeWinnerId (no away goal advantage!)
    const evalTied = evaluateKnockoutTie(
      "QUARTER",
      0,
      [
        {
          id: "l1",
          stage: "QUARTER",
          leg: 1,
          bracketSlot: 0,
          stationId: "ps5",
          homeParticipantId: "A",
          awayParticipantId: "B",
          homeScore: 2,
          awayScore: 1,
          extraTimeWinnerId: null,
          status: "COMPLETED",
        },
        {
          id: "l2",
          stage: "QUARTER",
          leg: 2,
          bracketSlot: 0,
          stationId: "ps5",
          homeParticipantId: "B",
          awayParticipantId: "A",
          homeScore: 1,
          awayScore: 0,
          extraTimeWinnerId: null,
          status: "COMPLETED",
        },
      ],
      true
    );

    expect(evalTied.aggregateHome).toBe(2);
    expect(evalTied.aggregateAway).toBe(2);
    expect(evalTied.isTiedAggregate).toBe(true);
    expect(evalTied.needsExtraTimeWinner).toBe(true);
    expect(evalTied.winnerId).toBeNull();
  });

  it("computes champion diploma data including Final match team in ON_MATCH mode", () => {
    const finalMatch = {
      id: "final-1",
      tournamentId: "t-1",
      stationId: "s-1",
      stage: "FINAL" as const,
      groupName: null,
      roundNumber: 1,
      leg: 1,
      bracketSlot: 0,
      homeParticipantId: "p-1",
      awayParticipantId: "p-2",
      homeTeam: "Real Betis",
      awayTeam: "Villarreal",
      homeScore: 3,
      awayScore: 1,
      extraTimeWinnerId: null,
      status: "COMPLETED" as const,
    };

    const diploma = computeChampionDiplomaData({
      tournament: {
        id: "t-1",
        name: "Copa FC 26 Feriado",
        gameName: "EA SPORTS FC 26",
        rulesHtml: "<p>Sin pausas</p>",
        status: "COMPLETED",
        isPublished: true,
        matchDuration: 5,
        twoLeggedKnockout: false,
        teamTierType: "4_STARS",
        teamAssignmentMode: "ON_MATCH",
        teamPool: ["Real Betis", "Villarreal"],
        createdByUserId: null,
        createdAt: new Date("2026-12-25T12:00:00Z"),
      },
      stations: [{ id: "s-1", tournamentId: "t-1", name: "PS5", sortOrder: 0 }],
      participants: [
        {
          id: "p-1",
          tournamentId: "t-1",
          stationId: "s-1",
          groupName: "Grupo A",
          playerName: "Gabriel",
          nationalId: null,
          assignedTeam: null,
          rerollUsed: false,
        },
        {
          id: "p-2",
          tournamentId: "t-1",
          stationId: "s-1",
          groupName: "Grupo A",
          playerName: "Carlos",
          nationalId: null,
          assignedTeam: null,
          rerollUsed: false,
        },
      ],
      matches: [finalMatch],
      qualification: {
        groups: [],
        wildcardCandidates: [],
        qualifiers: [],
        targetKnockoutSize: 2,
        directPerGroup: 2,
        wildcardSlots: 0,
        wildcardRankLabel: null,
        groupSizesDiffer: false,
        allGroupMatchesCompleted: true,
      },
      knockoutTies: [
        {
          stage: "FINAL",
          bracketSlot: 0,
          homeTeamId: "p-1",
          awayTeamId: "p-2",
          leg1: finalMatch,
          leg2: null,
          aggregateHome: 3,
          aggregateAway: 1,
          isComplete: true,
          isTiedAggregate: false,
          needsExtraTimeWinner: false,
          winnerId: "p-1",
        },
      ],
      championId: "p-1",
    });

    expect(diploma).not.toBeNull();
    expect(diploma?.playerName).toBe("Gabriel");
    expect(diploma?.teamName).toBe("Real Betis");
    expect(diploma?.opponentSummary).toContain("Carlos");
    expect(diploma?.opponentSummary).toContain("3 - 1");
    expect(diploma?.matchesPlayed).toBe(1);
    expect(diploma?.wins).toBe(1);
    expect(diploma?.goalsScored).toBe(3);
  });

  it("generates podium diplomas for 1st, 2nd, 3rd, and 4th place", () => {
    const semi1 = {
      id: "sf-1",
      tournamentId: "t-2",
      stationId: "s-1",
      stage: "SEMI" as const,
      groupName: null,
      roundNumber: 1,
      leg: 1,
      bracketSlot: 0,
      homeParticipantId: "p-1",
      awayParticipantId: "p-3",
      homeTeam: "Chelsea",
      awayTeam: "Napoli",
      homeScore: 2,
      awayScore: 1,
      extraTimeWinnerId: null,
      status: "COMPLETED" as const,
    };
    const semi2 = {
      id: "sf-2",
      tournamentId: "t-2",
      stationId: "s-2",
      stage: "SEMI" as const,
      groupName: null,
      roundNumber: 1,
      leg: 1,
      bracketSlot: 1,
      homeParticipantId: "p-2",
      awayParticipantId: "p-4",
      homeTeam: "Juventus",
      awayTeam: "AS Roma",
      homeScore: 3,
      awayScore: 0,
      extraTimeWinnerId: null,
      status: "COMPLETED" as const,
    };
    const finalMatch = {
      id: "fn-1",
      tournamentId: "t-2",
      stationId: "s-1",
      stage: "FINAL" as const,
      groupName: null,
      roundNumber: 2,
      leg: 1,
      bracketSlot: 0,
      homeParticipantId: "p-1",
      awayParticipantId: "p-2",
      homeTeam: "Chelsea",
      awayTeam: "Juventus",
      homeScore: 2,
      awayScore: 0,
      extraTimeWinnerId: null,
      status: "COMPLETED" as const,
    };

    const podium = computePodiumDiplomas({
      tournament: {
        id: "t-2",
        name: "Copa FC 26",
        gameName: "EA SPORTS FC 26",
        rulesHtml: "",
        status: "COMPLETED",
        isPublished: true,
        matchDuration: 5,
        twoLeggedKnockout: false,
        teamTierType: "4_5_STARS",
        teamAssignmentMode: "ON_MATCH",
        teamPool: ["Chelsea", "Juventus", "Napoli", "AS Roma"],
        createdByUserId: null,
        createdAt: new Date("2026-12-25T12:00:00Z"),
      },
      stations: [
        { id: "s-1", tournamentId: "t-2", name: "PS5", sortOrder: 0 },
        { id: "s-2", tournamentId: "t-2", name: "PC 1", sortOrder: 1 },
      ],
      participants: [
        { id: "p-1", tournamentId: "t-2", stationId: "s-1", groupName: "Grupo A", playerName: "Mateo", nationalId: null, assignedTeam: null, rerollUsed: false },
        { id: "p-2", tournamentId: "t-2", stationId: "s-2", groupName: "Grupo B", playerName: "Lucas", nationalId: null, assignedTeam: null, rerollUsed: false },
        { id: "p-3", tournamentId: "t-2", stationId: "s-1", groupName: "Grupo A", playerName: "Diego", nationalId: null, assignedTeam: null, rerollUsed: false },
        { id: "p-4", tournamentId: "t-2", stationId: "s-2", groupName: "Grupo B", playerName: "Santi", nationalId: null, assignedTeam: null, rerollUsed: false },
      ],
      matches: [semi1, semi2, finalMatch],
      qualification: {
        groups: [],
        wildcardCandidates: [],
        qualifiers: [],
        targetKnockoutSize: 4,
        directPerGroup: 2,
        wildcardSlots: 0,
        wildcardRankLabel: null,
        groupSizesDiffer: false,
        allGroupMatchesCompleted: true,
      },
      knockoutTies: [
        { stage: "SEMI", bracketSlot: 0, homeTeamId: "p-1", awayTeamId: "p-3", leg1: semi1, leg2: null, aggregateHome: 2, aggregateAway: 1, isComplete: true, isTiedAggregate: false, needsExtraTimeWinner: false, winnerId: "p-1" },
        { stage: "SEMI", bracketSlot: 1, homeTeamId: "p-2", awayTeamId: "p-4", leg1: semi2, leg2: null, aggregateHome: 3, aggregateAway: 0, isComplete: true, isTiedAggregate: false, needsExtraTimeWinner: false, winnerId: "p-2" },
        { stage: "FINAL", bracketSlot: 0, homeTeamId: "p-1", awayTeamId: "p-2", leg1: finalMatch, leg2: null, aggregateHome: 2, aggregateAway: 0, isComplete: true, isTiedAggregate: false, needsExtraTimeWinner: false, winnerId: "p-1" },
      ],
      championId: "p-1",
    });

    expect(podium).toHaveLength(4);
    expect(podium.map((p) => [p.place, p.placeTitle, p.playerName, p.teamName])).toEqual([
      [1, "CAMPEÓN", "Mateo", "Chelsea"],
      [2, "VICECAMPEÓN", "Lucas", "Juventus"],
      [3, "TERCER LUGAR", "Diego", "Napoli"],
      [4, "CUARTO LUGAR", "Santi", "AS Roma"],
    ]);
  });

  it("sanitizes HTML rules stripping scripts and unsafe attributes", () => {
    const clean = sanitizeTournamentHtml(
      '<h3>Reglas</h3><script>alert(1)</script><p onclick="evil()"><b>Fair play</b></p>'
    );
    expect(clean).toBe("<h3>Reglas</h3><p><b>Fair play</b></p>");
  });

  it("validates participant names and unique national IDs in tournament & invite schemas", () => {
    const dupIdResult = createTournamentSchema.safeParse({
      name: "Copa Test",
      gameName: "EA SPORTS FC 26",
      rulesHtml: "",
      matchDuration: 5,
      twoLeggedKnockout: false,
      isPublished: true,
      teamTierType: "4_5_STARS",
      teamAssignmentMode: "ON_MATCH",
      stations: ["PS5"],
      teamPool: ["Chelsea", "Juventus"],
      participants: [
        { playerName: "Carlos", nationalId: "0912345678" },
        { playerName: "Mateo", nationalId: "0912345678" },
      ],
    });
    expect(dupIdResult.success).toBe(false);

    const validInvite = publicRegisterParticipantSchema.safeParse({
      playerName: "Carlos Mendoza",
      nationalId: "0912345678",
    });
    expect(validInvite.success).toBe(true);

    const missingIdInvite = publicRegisterParticipantSchema.safeParse({
      playerName: "Carlos Mendoza",
      nationalId: "12",
    });
    expect(missingIdInvite.success).toBe(false);

    const bloatedRules = `<p style="${"color:red;".repeat(4000)}">Regla 1</p>`;
    expect(bloatedRules.length).toBeGreaterThan(20000);
    const draftParsed = saveDraftSchema.safeParse({
      name: "Copa Reglas Largas",
      gameName: "EA SPORTS FC 26",
      rulesHtml: bloatedRules,
      matchDuration: 5,
      twoLeggedKnockout: false,
      isPublished: false,
      stations: ["PS5"],
    });
    expect(draftParsed.success).toBe(true);
    if (draftParsed.success) {
      expect(draftParsed.data.rulesHtml).toBe("<p>Regla 1</p>");
    }
  });
});
