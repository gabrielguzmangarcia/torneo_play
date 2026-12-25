import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import {
  getDb,
  matches,
  participants,
  tournaments,
  type MatchStage,
} from "@/db";
import { requireApiSession } from "@/lib/auth/server";
import { assignMatchTeams } from "@/lib/tournament/draw";
import {
  evaluateKnockoutTie,
  getNextKnockoutStage,
} from "@/lib/tournament/knockout";
import { getTournamentSnapshot } from "@/lib/tournament/service";

function randomScore(): number {
  const weights = [0, 1, 1, 2, 2, 3, 4];
  return weights[Math.floor(Math.random() * weights.length)];
}

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const db = getDb();

    const [tournament] = await db
      .select()
      .from(tournaments)
      .where(eq(tournaments.id, id));

    if (!tournament) {
      return NextResponse.json(
        { error: "Torneo no encontrado." },
        { status: 404 }
      );
    }

    if (tournament.status === "DRAW") {
      return NextResponse.json(
        { error: "Confirma el sorteo antes de simular partidos." },
        { status: 400 }
      );
    }

    if (tournament.status === "COMPLETED") {
      return NextResponse.json(
        { error: "Este torneo ya finalizó." },
        { status: 400 }
      );
    }

    const [participantRows, matchRows] = await Promise.all([
      db
        .select()
        .from(participants)
        .where(eq(participants.tournamentId, id)),
      db
        .select()
        .from(matches)
        .where(eq(matches.tournamentId, id))
        .orderBy(asc(matches.roundNumber), asc(matches.leg)),
    ]);

    const teamByParticipantId = new Map(
      participantRows.map((p) => [p.id, p.assignedTeam ?? null])
    );

    if (tournament.status === "GROUP_STAGE") {
      const pendingGroupMatches = matchRows.filter(
        (m) => m.stage === "GROUP" && m.status !== "COMPLETED"
      );

      if (pendingGroupMatches.length === 0) {
        return NextResponse.json(
          { error: "Todos los partidos de grupos ya están finalizados." },
          { status: 400 }
        );
      }

      const workingMatches = [...matchRows];

      for (const m of pendingGroupMatches) {
        let homeTeam = m.homeTeam;
        let awayTeam = m.awayTeam;

        if (
          tournament.teamAssignmentMode === "ON_MATCH" &&
          (!homeTeam || !awayTeam) &&
          m.homeParticipantId &&
          m.awayParticipantId
        ) {
          const picked = assignMatchTeams({
            matchId: m.id,
            homeParticipantId: m.homeParticipantId,
            awayParticipantId: m.awayParticipantId,
            teamPool: tournament.teamPool,
            existingMatches: workingMatches,
          });
          homeTeam = picked.homeTeam;
          awayTeam = picked.awayTeam;
        } else if (tournament.teamAssignmentMode === "PRE_DRAW") {
          homeTeam =
            homeTeam ??
            (m.homeParticipantId
              ? (teamByParticipantId.get(m.homeParticipantId) ?? null)
              : null);
          awayTeam =
            awayTeam ??
            (m.awayParticipantId
              ? (teamByParticipantId.get(m.awayParticipantId) ?? null)
              : null);
        }

        const homeScore = randomScore();
        const awayScore = randomScore();

        await db
          .update(matches)
          .set({
            homeTeam,
            awayTeam,
            homeScore,
            awayScore,
            status: "COMPLETED",
          })
          .where(and(eq(matches.id, m.id), eq(matches.tournamentId, id)));

        const idx = workingMatches.findIndex((x) => x.id === m.id);
        if (idx !== -1) {
          workingMatches[idx] = {
            ...workingMatches[idx],
            homeTeam,
            awayTeam,
            homeScore,
            awayScore,
            status: "COMPLETED",
          };
        }
      }

      const snapshot = await getTournamentSnapshot(id);
      return NextResponse.json(snapshot);
    }

    // KNOCKOUT: simulate the earliest stage with ready & uncompleted matches
    const knockoutOrder: Exclude<MatchStage, "GROUP">[] = [
      "QUARTER",
      "SEMI",
      "FINAL",
    ];
    const targetStage = knockoutOrder.find((stage) =>
      matchRows.some(
        (m) =>
          m.stage === stage &&
          m.status !== "COMPLETED" &&
          m.homeParticipantId !== null &&
          m.awayParticipantId !== null
      )
    );

    if (!targetStage) {
      return NextResponse.json(
        { error: "No hay partidos pendientes listos para simular en fase final." },
        { status: 400 }
      );
    }

    const stageMatches = matchRows.filter(
      (m) =>
        m.stage === targetStage &&
        m.homeParticipantId !== null &&
        m.awayParticipantId !== null
    );

    const workingMatches = [...matchRows];
    const slotsToEvaluate = new Set<number>();

    for (const m of stageMatches) {
      if (m.bracketSlot !== null) {
        slotsToEvaluate.add(m.bracketSlot);
      }
      if (m.status === "COMPLETED") continue;

      let homeTeam = m.homeTeam;
      let awayTeam = m.awayTeam;
      if (
        tournament.teamAssignmentMode === "ON_MATCH" &&
        (!homeTeam || !awayTeam)
      ) {
        const picked = assignMatchTeams({
          matchId: m.id,
          homeParticipantId: m.homeParticipantId!,
          awayParticipantId: m.awayParticipantId!,
          teamPool: tournament.teamPool,
          existingMatches: workingMatches,
        });
        homeTeam = picked.homeTeam;
        awayTeam = picked.awayTeam;
      }

      const homeScore = randomScore();
      const awayScore = randomScore();

      await db
        .update(matches)
        .set({
          homeTeam,
          awayTeam,
          homeScore,
          awayScore,
          status: "COMPLETED",
        })
        .where(eq(matches.id, m.id));

      const idx = workingMatches.findIndex((x) => x.id === m.id);
      if (idx !== -1) {
        workingMatches[idx] = {
          ...workingMatches[idx],
          homeTeam,
          awayTeam,
          homeScore,
          awayScore,
          status: "COMPLETED",
        };
      }
    }

    // Resolve ties & extra-time winners if tied
    for (const slot of slotsToEvaluate) {
      const tieMatches = workingMatches.filter(
        (m) => m.stage === targetStage && m.bracketSlot === slot
      );
      let evaluation = evaluateKnockoutTie(
        targetStage,
        slot,
        tieMatches,
        tournament.twoLeggedKnockout
      );

      if (evaluation.needsExtraTimeWinner && evaluation.homeTeamId && evaluation.awayTeamId) {
        const decisiveLeg = evaluation.leg2 ?? evaluation.leg1;
        if (decisiveLeg) {
          const pickedWinner =
            Math.random() < 0.5
              ? evaluation.homeTeamId
              : evaluation.awayTeamId;
          await db
            .update(matches)
            .set({ extraTimeWinnerId: pickedWinner })
            .where(eq(matches.id, decisiveLeg.id));

          const idx = workingMatches.findIndex((x) => x.id === decisiveLeg.id);
          if (idx !== -1) {
            workingMatches[idx] = {
              ...workingMatches[idx],
              extraTimeWinnerId: pickedWinner,
            };
          }
          evaluation = evaluateKnockoutTie(
            targetStage,
            slot,
            workingMatches.filter(
              (m) => m.stage === targetStage && m.bracketSlot === slot
            ),
            tournament.twoLeggedKnockout
          );
        }
      }

      const nextStage = getNextKnockoutStage(targetStage);
      if (nextStage && evaluation.winnerId) {
        const nextSlot = Math.floor(slot / 2);
        const isTopFeed = slot % 2 === 0;
        const nextMatches = workingMatches.filter(
          (m) => m.stage === nextStage && m.bracketSlot === nextSlot
        );
        const winnerTeam =
          tournament.teamAssignmentMode === "PRE_DRAW"
            ? (teamByParticipantId.get(evaluation.winnerId) ?? null)
            : null;

        for (const nm of nextMatches) {
          const updateHome =
            (nm.leg === 1 && isTopFeed) || (nm.leg === 2 && !isTopFeed);
          await db
            .update(matches)
            .set(
              updateHome
                ? {
                    homeParticipantId: evaluation.winnerId,
                    ...(tournament.teamAssignmentMode === "PRE_DRAW"
                      ? { homeTeam: winnerTeam }
                      : {}),
                  }
                : {
                    awayParticipantId: evaluation.winnerId,
                    ...(tournament.teamAssignmentMode === "PRE_DRAW"
                      ? { awayTeam: winnerTeam }
                      : {}),
                  }
            )
            .where(eq(matches.id, nm.id));
        }
      } else if (targetStage === "FINAL" && evaluation.winnerId) {
        await db
          .update(tournaments)
          .set({ status: "COMPLETED" })
          .where(eq(tournaments.id, id));
      }
    }

    const snapshot = await getTournamentSnapshot(id);
    return NextResponse.json(snapshot);
  } catch (error) {
    console.error("POST /api/tournaments/[id]/simulate error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error al simular los partidos.",
      },
      { status: 500 }
    );
  }
}
