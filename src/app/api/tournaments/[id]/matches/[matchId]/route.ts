import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { getDb, matches, participants, tournaments } from "@/db";
import { requireApiSession } from "@/lib/auth/server";
import {
  evaluateKnockoutTie,
  getNextKnockoutStage,
} from "@/lib/tournament/knockout";
import { getTournamentSnapshot } from "@/lib/tournament/service";
import { updateMatchSchema } from "@/lib/validators/tournament";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string; matchId: string }> }
) {
  const auth = await requireApiSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id, matchId } = await context.params;
    const body = await req.json();
    const parsed = updateMatchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Datos de marcador inválidos." },
        { status: 400 }
      );
    }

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

    const [match] = await db
      .select()
      .from(matches)
      .where(and(eq(matches.id, matchId), eq(matches.tournamentId, id)));

    if (!match) {
      return NextResponse.json(
        { error: "Partido no encontrado." },
        { status: 404 }
      );
    }

    const nextStatus = parsed.data.status ?? match.status;
    const nextHomeScore =
      parsed.data.homeScore !== undefined
        ? parsed.data.homeScore
        : match.homeScore;
    const nextAwayScore =
      parsed.data.awayScore !== undefined
        ? parsed.data.awayScore
        : match.awayScore;
    const nextExtraWinner =
      parsed.data.extraTimeWinnerId !== undefined
        ? parsed.data.extraTimeWinnerId
        : match.extraTimeWinnerId;

    await db
      .update(matches)
      .set({
        status: nextStatus,
        homeScore: nextHomeScore,
        awayScore: nextAwayScore,
        extraTimeWinnerId: nextExtraWinner,
      })
      .where(eq(matches.id, matchId));

    // If completing a group match, auto-promote the next PENDING match on the same station to IN_PROGRESS if none is active
    if (match.stage === "GROUP" && nextStatus === "COMPLETED" && match.stationId) {
      const stationMatches = await db
        .select()
        .from(matches)
        .where(
          and(
            eq(matches.tournamentId, id),
            eq(matches.stage, "GROUP"),
            eq(matches.stationId, match.stationId)
          )
        )
        .orderBy(asc(matches.roundNumber));

      const hasActive = stationMatches.some((m) => m.status === "IN_PROGRESS");
      if (!hasActive) {
        const nextPending = stationMatches.find((m) => m.status === "PENDING");
        if (nextPending) {
          await db
            .update(matches)
            .set({ status: "IN_PROGRESS" })
            .where(eq(matches.id, nextPending.id));
        }
      }
    }

    // Handle knockout bracket progression
    if (match.stage !== "GROUP" && match.bracketSlot !== null) {
      const allKnockoutMatches = await db
        .select()
        .from(matches)
        .where(eq(matches.tournamentId, id));

      const tieMatches = allKnockoutMatches.filter(
        (m) => m.stage === match.stage && m.bracketSlot === match.bracketSlot
      );

      const evaluation = evaluateKnockoutTie(
        match.stage,
        match.bracketSlot,
        tieMatches,
        tournament.twoLeggedKnockout
      );

      const nextStage = getNextKnockoutStage(match.stage);
      if (nextStage) {
        const nextSlot = Math.floor(match.bracketSlot / 2);
        const isTopFeed = match.bracketSlot % 2 === 0;
        const nextMatches = allKnockoutMatches.filter(
          (m) => m.stage === nextStage && m.bracketSlot === nextSlot
        );

        let winnerTeam: string | null = null;
        if (
          tournament.teamAssignmentMode === "PRE_DRAW" &&
          evaluation.winnerId
        ) {
          const [winnerRow] = await db
            .select({ assignedTeam: participants.assignedTeam })
            .from(participants)
            .where(eq(participants.id, evaluation.winnerId));
          winnerTeam = winnerRow?.assignedTeam ?? null;
        }

        for (const nm of nextMatches) {
          // Leg 1: top feed is home, bottom feed is away. Leg 2 swaps them.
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
      } else if (match.stage === "FINAL") {
        await db
          .update(tournaments)
          .set({
            status: evaluation.winnerId ? "COMPLETED" : "KNOCKOUT",
          })
          .where(eq(tournaments.id, id));
      }
    }

    const snapshot = await getTournamentSnapshot(id);
    return NextResponse.json(snapshot);
  } catch (error) {
    console.error("PATCH /api/tournaments/[id]/matches/[matchId] error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error al actualizar el partido.",
      },
      { status: 500 }
    );
  }
}
