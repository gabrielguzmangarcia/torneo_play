"use client";

import { useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import {
  Award,
  Crown,
  Dices,
  Monitor,
  Sparkles,
  Swords,
  Trophy,
} from "lucide-react";
import type {
  MatchRow,
  ParticipantRow,
  StationRow,
  TeamAssignmentMode,
} from "@/db/schema";
import type {
  PodiumDiplomaData,
  PodiumPlace,
} from "@/lib/tournament/diploma";
import type { TieEvaluation } from "@/lib/tournament/knockout";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TeamCrest } from "./team-crest";

interface KnockoutBracketViewProps {
  ties: TieEvaluation[];
  twoLeggedKnockout: boolean;
  teamAssignmentMode: TeamAssignmentMode;
  participantsById: Map<string, ParticipantRow>;
  stationsById: Map<string, StationRow>;
  championId: string | null;
  championTeam?: string | null;
  podiumDiplomas?: PodiumDiplomaData[];
  allGroupMatchesCompleted: boolean;
  tournamentStatus: string;
  canEdit?: boolean;
  onGenerateKnockout: () => void;
  onOpenScoreModal: (match: MatchRow, partnerLeg: MatchRow | null) => void;
  onAssignMatchTeams: (matchId: string) => Promise<void>;
  onOpenDiploma?: (place?: PodiumPlace) => void;
}

const STAGE_TITLES = {
  QUARTER: "Cuartos de Final",
  SEMI: "Semifinales",
  FINAL: "Gran Final",
} as const;

export function KnockoutBracketView({
  ties,
  twoLeggedKnockout,
  teamAssignmentMode,
  participantsById,
  stationsById,
  championId,
  championTeam = null,
  podiumDiplomas = [],
  allGroupMatchesCompleted,
  tournamentStatus,
  canEdit = true,
  onGenerateKnockout,
  onOpenScoreModal,
  onAssignMatchTeams,
  onOpenDiploma,
}: KnockoutBracketViewProps) {
  const celebratedRef = useRef<string | null>(null);
  const champion = championId ? participantsById.get(championId) : null;

  useEffect(() => {
    if (champion && celebratedRef.current !== champion.id) {
      celebratedRef.current = champion.id;
      confetti({
        particleCount: 120,
        spread: 85,
        origin: { y: 0.55 },
      });
    }
  }, [champion]);

  if (ties.length === 0) {
    return (
      <Card className="border-slate-800">
        <CardContent className="flex flex-col items-center justify-center gap-4 py-14 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-300">
            <Trophy className="h-7 w-7" />
          </div>
          <div className="space-y-1 max-w-md">
            <h3 className="text-lg font-bold text-white">
              Fase Final aún no generada
            </h3>
            <p className="text-sm text-slate-400">
              {allGroupMatchesCompleted
                ? "Todos los partidos de grupos terminaron. Ya puedes generar el cuadro eliminatorio."
                : "Completa todos los partidos de la fase de grupos para desbloquear y sembrar las llaves eliminatorias."}
            </p>
          </div>
          {canEdit &&
            allGroupMatchesCompleted &&
            tournamentStatus === "GROUP_STAGE" && (
              <Button type="button" size="lg" onClick={onGenerateKnockout}>
                <Sparkles className="h-4 w-4" />
                Generar Fase Final
              </Button>
            )}
        </CardContent>
      </Card>
    );
  }

  const stagesPresent = (["QUARTER", "SEMI", "FINAL"] as const).filter(
    (stage) => ties.some((t) => t.stage === stage)
  );

  return (
    <div className="space-y-6">
      {/* Champion Celebration Banner */}
      {champion && (
        <Card className="overflow-hidden border-amber-400/60 bg-gradient-to-r from-amber-500/20 via-slate-900 to-emerald-500/20 shadow-2xl shadow-amber-500/10">
          <CardContent className="flex flex-col items-center justify-between gap-4 p-6 sm:flex-row">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-slate-950 shadow-lg shadow-amber-400/30">
                <Crown className="h-8 w-8" />
              </div>
              <div>
                <div className="text-xs font-extrabold uppercase tracking-[0.2em] text-amber-300">
                  Campeón del Torneo
                </div>
                <div className="text-2xl sm:text-3xl font-black text-white">
                  {champion.playerName}
                </div>
                <div className="text-sm font-semibold text-emerald-300">
                  {championTeam ?? champion.assignedTeam ?? "Campeón"}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {(championTeam ?? champion.assignedTeam) && (
                <TeamCrest
                  teamName={championTeam ?? champion.assignedTeam}
                  size="lg"
                />
              )}
              {onOpenDiploma && (
                <Button
                  type="button"
                  variant="gold"
                  size="lg"
                  onClick={() => onOpenDiploma(1)}
                >
                  <Award className="h-5 w-5" />
                  Ver Diplomas / PDF
                </Button>
              )}
            </div>
          </CardContent>

          {podiumDiplomas.length > 1 && onOpenDiploma && (
            <div className="grid grid-cols-2 gap-2 border-t border-amber-400/25 bg-slate-950/60 px-6 py-3 sm:grid-cols-4">
              {podiumDiplomas.map((item) => (
                <button
                  key={item.place}
                  type="button"
                  onClick={() => onOpenDiploma(item.place)}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2 text-left text-xs transition-colors hover:border-amber-400/60 hover:bg-slate-900 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-amber-300">
                      {item.placeBadge} • {item.placeTitle}
                    </div>
                    <div className="truncate font-semibold text-white">
                      {item.playerName}
                    </div>
                  </div>
                  <Award className="h-4 w-4 shrink-0 text-emerald-400" />
                </button>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Bracket Columns */}
      <div
        className={cn(
          "grid gap-6",
          stagesPresent.length === 1 && "grid-cols-1 max-w-xl mx-auto",
          stagesPresent.length === 2 && "lg:grid-cols-2",
          stagesPresent.length === 3 && "xl:grid-cols-3"
        )}
      >
        {stagesPresent.map((stage) => {
          const stageTies = ties.filter((t) => t.stage === stage);
          return (
            <div key={stage} className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <h3 className="flex items-center gap-2 text-base font-extrabold uppercase tracking-wider text-white">
                  {stage === "FINAL" ? (
                    <Trophy className="h-4 w-4 text-amber-400" />
                  ) : (
                    <Swords className="h-4 w-4 text-emerald-400" />
                  )}
                  {STAGE_TITLES[stage]}
                </h3>
                <Badge variant={stage === "FINAL" ? "gold" : "secondary"}>
                  {twoLeggedKnockout ? "Ida y Vuelta" : "Partido Único"}
                </Badge>
              </div>

              <div className="space-y-4">
                {stageTies.map((tie) => (
                  <TieCard
                    key={`${tie.stage}-${tie.bracketSlot}`}
                    tie={tie}
                    twoLeggedKnockout={twoLeggedKnockout}
                    teamAssignmentMode={teamAssignmentMode}
                    canEdit={canEdit}
                    participantsById={participantsById}
                    stationsById={stationsById}
                    onOpenScoreModal={onOpenScoreModal}
                    onAssignMatchTeams={onAssignMatchTeams}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TieCard({
  tie,
  twoLeggedKnockout,
  teamAssignmentMode,
  canEdit,
  participantsById,
  stationsById,
  onOpenScoreModal,
  onAssignMatchTeams,
}: {
  tie: TieEvaluation;
  twoLeggedKnockout: boolean;
  teamAssignmentMode: TeamAssignmentMode;
  canEdit: boolean;
  participantsById: Map<string, ParticipantRow>;
  stationsById: Map<string, StationRow>;
  onOpenScoreModal: (match: MatchRow, partnerLeg: MatchRow | null) => void;
  onAssignMatchTeams: (matchId: string) => Promise<void>;
}) {
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const home = tie.homeTeamId ? participantsById.get(tie.homeTeamId) : null;
  const away = tie.awayTeamId ? participantsById.get(tie.awayTeamId) : null;

  const stationId = tie.leg1?.stationId ?? tie.leg2?.stationId ?? null;
  const station = stationId ? stationsById.get(stationId) : null;
  const isFinal = tie.stage === "FINAL";
  const readyToPlay = Boolean(home && away && tie.leg1);

  const leg1AsMatch = tie.leg1 as MatchRow | null;
  const leg2AsMatch = tie.leg2 as MatchRow | null;

  const leg1HomeTeam = leg1AsMatch?.homeTeam ?? home?.assignedTeam ?? null;
  const leg1AwayTeam = leg1AsMatch?.awayTeam ?? away?.assignedTeam ?? null;

  const handleAssign = async (matchId: string) => {
    setAssigningId(matchId);
    try {
      await onAssignMatchTeams(matchId);
    } finally {
      setAssigningId(null);
    }
  };

  return (
    <Card
      className={cn(
        "overflow-hidden transition-all",
        isFinal
          ? "border-amber-400/50 bg-gradient-to-b from-amber-500/[0.08] to-[#0d1322]"
          : "border-slate-800"
      )}
    >
      <div className="flex items-center justify-between border-b border-slate-800/80 bg-slate-950/60 px-4 py-2 text-xs">
        <span className="font-bold text-slate-400">
          {isFinal ? "FINAL ÚNICA ESTACIÓN" : `Llave #${tie.bracketSlot + 1}`}
        </span>
        {station && (
          <Badge variant={isFinal ? "gold" : "blue"} className="text-[10px]">
            <Monitor className="h-3 w-3" />
            {station.name}
          </Badge>
        )}
      </div>

      <CardContent className="space-y-3 p-4">
        {/* Team Rows */}
        {[
          {
            player: home,
            team: leg1HomeTeam,
            agg: tie.aggregateHome,
            slotLabel: "Por definir",
          },
          {
            player: away,
            team: leg1AwayTeam,
            agg: tie.aggregateAway,
            slotLabel: "Por definir",
          },
        ].map((entry, i) => {
          const isWinner =
            entry.player && tie.winnerId === entry.player.id;
          return (
            <div
              key={i}
              className={cn(
                "flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5",
                isWinner
                  ? "border-emerald-500/60 bg-emerald-500/15"
                  : "border-slate-800/80 bg-slate-950/60"
              )}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <TeamCrest teamName={entry.team} size="sm" />
                <div className="min-w-0">
                  <div
                    className={cn(
                      "truncate text-sm font-bold",
                      entry.player ? "text-white" : "text-slate-500 italic"
                    )}
                  >
                    {entry.player ? entry.player.playerName : entry.slotLabel}
                  </div>
                  {entry.player && (
                    <div className="truncate text-[11px] text-slate-400">
                      {entry.team ?? "Equipo por asignar"}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {isWinner && tie.isTiedAggregate && (
                  <Badge variant="gold" className="text-[10px]">
                    TE/Pen
                  </Badge>
                )}
                <span className="min-w-[2rem] rounded-lg bg-slate-900 px-2.5 py-1 text-center font-mono text-sm font-black text-white tabular-nums">
                  {entry.agg !== null ? entry.agg : "-"}
                </span>
              </div>
            </div>
          );
        })}

        {/* Leg Actions */}
        {readyToPlay && leg1AsMatch && (
          <div className="space-y-2 pt-1">
            {canEdit &&
              teamAssignmentMode === "ON_MATCH" &&
              leg1AsMatch.status !== "COMPLETED" &&
              (!leg1AsMatch.homeTeam || !leg1AsMatch.awayTeam) && (
                <Button
                  type="button"
                  variant="gold"
                  size="sm"
                  className="w-full"
                  disabled={assigningId === leg1AsMatch.id}
                  onClick={() => handleAssign(leg1AsMatch.id)}
                >
                  <Dices
                    className={cn(
                      "h-3.5 w-3.5",
                      assigningId === leg1AsMatch.id && "animate-spin"
                    )}
                  />
                  {twoLeggedKnockout
                    ? "Asignar Equipos (Ida)"
                    : "Asignar Equipos"}
                </Button>
              )}

            {canEdit &&
              teamAssignmentMode === "ON_MATCH" &&
              twoLeggedKnockout &&
              leg2AsMatch &&
              leg1AsMatch.status === "COMPLETED" &&
              leg2AsMatch.status !== "COMPLETED" &&
              (!leg2AsMatch.homeTeam || !leg2AsMatch.awayTeam) && (
                <Button
                  type="button"
                  variant="gold"
                  size="sm"
                  className="w-full"
                  disabled={assigningId === leg2AsMatch.id}
                  onClick={() => handleAssign(leg2AsMatch.id)}
                >
                  <Dices
                    className={cn(
                      "h-3.5 w-3.5",
                      assigningId === leg2AsMatch.id && "animate-spin"
                    )}
                  />
                  Asignar Equipos (Vuelta)
                </Button>
              )}

            {canEdit ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant={leg1AsMatch.status === "COMPLETED" ? "outline" : "default"}
                  size="sm"
                  className="flex-1"
                  onClick={() => onOpenScoreModal(leg1AsMatch, leg2AsMatch)}
                >
                  {twoLeggedKnockout ? "Ida" : "Marcador"}
                  {leg1AsMatch.status === "COMPLETED" &&
                    ` (${leg1AsMatch.homeScore}-${leg1AsMatch.awayScore})`}
                </Button>

                {twoLeggedKnockout && leg2AsMatch && (
                  <Button
                    type="button"
                    variant={
                      leg2AsMatch.status === "COMPLETED"
                        ? "outline"
                        : leg1AsMatch.status === "COMPLETED"
                          ? "default"
                          : "secondary"
                    }
                    size="sm"
                    className="flex-1"
                    onClick={() => onOpenScoreModal(leg2AsMatch, leg1AsMatch)}
                  >
                    Vuelta
                    {leg2AsMatch.status === "COMPLETED" &&
                      ` (${leg2AsMatch.homeScore}-${leg2AsMatch.awayScore})`}
                  </Button>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2 text-[11px] font-mono text-slate-300">
                <span className="flex-1 rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-center">
                  {twoLeggedKnockout ? "Ida: " : "Partido: "}
                  {leg1AsMatch.status === "COMPLETED"
                    ? `${leg1AsMatch.homeScore} - ${leg1AsMatch.awayScore}`
                    : "Pendiente"}
                </span>
                {twoLeggedKnockout && leg2AsMatch && (
                  <span className="flex-1 rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-center">
                    Vuelta:{" "}
                    {leg2AsMatch.status === "COMPLETED"
                      ? `${leg2AsMatch.homeScore} - ${leg2AsMatch.awayScore}`
                      : "Pendiente"}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
