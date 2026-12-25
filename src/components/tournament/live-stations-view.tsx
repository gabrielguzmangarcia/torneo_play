"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Clock,
  Dices,
  Edit3,
  Monitor,
  Play,
  Radio,
  RefreshCw,
  Zap,
} from "lucide-react";
import type {
  MatchRow,
  ParticipantRow,
  StationRow,
  TeamAssignmentMode,
} from "@/db/schema";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TeamCrest } from "./team-crest";

interface LiveStationsViewProps {
  stations: StationRow[];
  matches: MatchRow[];
  participantsById: Map<string, ParticipantRow>;
  twoLeggedKnockout: boolean;
  teamAssignmentMode: TeamAssignmentMode;
  canEdit?: boolean;
  onOpenScoreModal: (match: MatchRow) => void;
  onQuickStartMatch: (match: MatchRow) => void;
  onAssignMatchTeams: (matchId: string) => Promise<void>;
  onSimulateStage?: () => Promise<void>;
}

function getStageBadgeText(
  match: MatchRow,
  twoLeggedKnockout: boolean
): string {
  if (match.stage === "GROUP") {
    return `${match.groupName ?? "Grupo"} • J${match.roundNumber}`;
  }
  const legText = twoLeggedKnockout
    ? match.leg === 1
      ? " • Ida"
      : " • Vuelta"
    : "";
  if (match.stage === "QUARTER") return `Cuartos${legText}`;
  if (match.stage === "SEMI") return `Semifinal${legText}`;
  return `Gran Final${legText}`;
}

export function LiveStationsView({
  stations,
  matches,
  participantsById,
  twoLeggedKnockout,
  teamAssignmentMode,
  canEdit = true,
  onOpenScoreModal,
  onQuickStartMatch,
  onAssignMatchTeams,
  onSimulateStage,
}: LiveStationsViewProps) {
  const [mobileStationId, setMobileStationId] = useState<string>("ALL");
  const [assigningMatchId, setAssigningMatchId] = useState<string | null>(null);
  const [simulating, setSimulating] = useState(false);

  const pendingOrActiveCount = matches.filter(
    (m) =>
      m.status !== "COMPLETED" &&
      m.homeParticipantId !== null &&
      m.awayParticipantId !== null
  ).length;

  const handleSimulate = async () => {
    if (!onSimulateStage || pendingOrActiveCount === 0) return;
    if (
      !confirm(
        `¿Simular marcadores aleatorios para los ${pendingOrActiveCount} partido(s) pendientes de esta fase?`
      )
    ) {
      return;
    }
    setSimulating(true);
    try {
      await onSimulateStage();
    } finally {
      setSimulating(false);
    }
  };

  const handleAssign = async (matchId: string) => {
    setAssigningMatchId(matchId);
    try {
      await onAssignMatchTeams(matchId);
    } finally {
      setAssigningMatchId(null);
    }
  };

  const visibleStations =
    mobileStationId === "ALL"
      ? stations
      : stations.filter((s) => s.id === mobileStationId);

  return (
    <div className="space-y-4">
      {/* Quick station filter & test simulation toolbar */}
      {(stations.length > 1 || (onSimulateStage && pendingOrActiveCount > 0)) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {stations.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setMobileStationId("ALL")}
                  className={cn(
                    "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                    mobileStationId === "ALL"
                      ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                      : "border-slate-800 bg-slate-900/70 text-slate-400 hover:text-white"
                  )}
                >
                  Todas las consolas ({stations.length})
                </button>
                {stations.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setMobileStationId(s.id)}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                      mobileStationId === s.id
                        ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                        : "border-slate-800 bg-slate-900/70 text-slate-400 hover:text-white"
                    )}
                  >
                    {s.name}
                  </button>
                ))}
              </>
            )}
          </div>

          {canEdit && onSimulateStage && pendingOrActiveCount > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={simulating}
              onClick={handleSimulate}
              className="border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20 hover:text-amber-100"
            >
              <Zap className={cn("h-3.5 w-3.5 text-amber-400", simulating && "animate-pulse")} />
              {simulating
                ? "Simulando partidos..."
                : `Simular partidos (${pendingOrActiveCount})`}
            </Button>
          )}
        </div>
      )}

      <div
        className={cn(
          "grid gap-5",
          visibleStations.length === 1 && "grid-cols-1",
          visibleStations.length === 2 && "lg:grid-cols-2",
          visibleStations.length >= 3 && "lg:grid-cols-3"
        )}
      >
        {visibleStations.map((station, idx) => {
          const stationMatches = matches.filter(
            (m) =>
              m.stationId === station.id &&
              m.homeParticipantId &&
              m.awayParticipantId
          );

          const activeMatch =
            stationMatches.find((m) => m.status === "IN_PROGRESS") ?? null;
          const pendingMatches = stationMatches.filter(
            (m) => m.status === "PENDING"
          );
          const currentMatch = activeMatch ?? pendingMatches[0] ?? null;
          const nextMatch = activeMatch
            ? pendingMatches[0] ?? null
            : pendingMatches[1] ?? null;

          const completedCount = stationMatches.filter(
            (m) => m.status === "COMPLETED"
          ).length;

          return (
            <Card
              key={station.id}
              className="flex flex-col border-slate-800/90 overflow-hidden"
            >
              <CardHeader className="border-b border-slate-800/80 bg-slate-950/60 pb-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                      <Monitor className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <CardTitle className="truncate text-base">
                        {station.name}
                      </CardTitle>
                      <div className="text-[11px] text-slate-400 tabular-nums">
                        {completedCount} / {stationMatches.length} partidos
                        completados
                      </div>
                    </div>
                  </div>
                  {idx === 0 && (
                    <Badge variant="gold" className="shrink-0">
                      Principal
                    </Badge>
                  )}
                </div>
              </CardHeader>

              <CardContent className="flex-1 space-y-4 pt-4">
                {/* CURRENT / LIVE MATCH */}
                {currentMatch ? (
                  <CurrentMatchSpotlight
                    stationName={station.name}
                    match={currentMatch}
                    isLive={currentMatch.status === "IN_PROGRESS"}
                    twoLeggedKnockout={twoLeggedKnockout}
                    teamAssignmentMode={teamAssignmentMode}
                    canEdit={canEdit}
                    assigning={assigningMatchId === currentMatch.id}
                    participantsById={participantsById}
                    onOpenScoreModal={onOpenScoreModal}
                    onQuickStartMatch={onQuickStartMatch}
                    onAssignTeams={() => handleAssign(currentMatch.id)}
                  />
                ) : (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center">
                    <CheckCircle2 className="mx-auto mb-2 h-7 w-7 text-emerald-400" />
                    <div className="text-sm font-bold text-emerald-200">
                      Estación al día
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      No hay más partidos asignados por jugar en esta consola.
                    </p>
                  </div>
                )}

                {/* NEXT UP */}
                {nextMatch && (
                  <NextUpCard
                    match={nextMatch}
                    twoLeggedKnockout={twoLeggedKnockout}
                    teamAssignmentMode={teamAssignmentMode}
                    canEdit={canEdit}
                    assigning={assigningMatchId === nextMatch.id}
                    participantsById={participantsById}
                    onOpenScoreModal={onOpenScoreModal}
                    onAssignTeams={() => handleAssign(nextMatch.id)}
                  />
                )}

                {/* FULL QUEUE FOR THIS STATION */}
                {stationMatches.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <span>Calendario de Consola</span>
                      {canEdit && <span>Clic para editar</span>}
                    </div>
                    <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                      {stationMatches.map((m) => {
                        const home = m.homeParticipantId
                          ? participantsById.get(m.homeParticipantId)
                          : null;
                        const away = m.awayParticipantId
                          ? participantsById.get(m.awayParticipantId)
                          : null;
                        if (!home || !away) return null;

                        const isCurrent = currentMatch?.id === m.id;
                        const isDone = m.status === "COMPLETED";

                        return (
                          <button
                            key={m.id}
                            type="button"
                            disabled={!canEdit}
                            onClick={() => canEdit && onOpenScoreModal(m)}
                            className={cn(
                              "flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-all",
                              canEdit ? "cursor-pointer" : "cursor-default",
                              isCurrent &&
                                "border-emerald-500/50 bg-emerald-500/10",
                              isDone &&
                                !isCurrent &&
                                "border-slate-800/70 bg-slate-950/40 text-slate-300",
                              canEdit && isDone && !isCurrent && "hover:border-slate-700",
                              !isCurrent &&
                                !isDone &&
                                "border-slate-800 bg-slate-900/50",
                              canEdit && !isCurrent && !isDone && "hover:border-slate-700"
                            )}
                          >
                            <div className="flex min-w-0 flex-1 items-center gap-2">
                              <span className="w-7 shrink-0 font-mono text-[10px] font-bold text-slate-500">
                                {m.stage === "GROUP"
                                  ? `#${m.roundNumber}`
                                  : m.stage.slice(0, 2)}
                              </span>
                              <span className="truncate font-semibold text-slate-200">
                                {home.playerName}
                              </span>
                              <span className="text-slate-500">vs</span>
                              <span className="truncate font-semibold text-slate-200">
                                {away.playerName}
                              </span>
                            </div>

                            {isDone ? (
                              <span className="shrink-0 rounded-md bg-slate-800 px-2 py-0.5 font-mono text-xs font-black text-emerald-300 tabular-nums">
                                {m.homeScore} - {m.awayScore}
                              </span>
                            ) : m.status === "IN_PROGRESS" ? (
                              <Badge variant="live" className="shrink-0 py-0 text-[10px]">
                                LIVE
                              </Badge>
                            ) : canEdit ? (
                              <Edit3 className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                            ) : (
                              <span className="text-[10px] text-slate-500">Pend.</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function CurrentMatchSpotlight({
  stationName,
  match,
  isLive,
  twoLeggedKnockout,
  teamAssignmentMode,
  canEdit,
  assigning,
  participantsById,
  onOpenScoreModal,
  onQuickStartMatch,
  onAssignTeams,
}: {
  stationName: string;
  match: MatchRow;
  isLive: boolean;
  twoLeggedKnockout: boolean;
  teamAssignmentMode: TeamAssignmentMode;
  canEdit: boolean;
  assigning: boolean;
  participantsById: Map<string, ParticipantRow>;
  onOpenScoreModal: (match: MatchRow) => void;
  onQuickStartMatch: (match: MatchRow) => void;
  onAssignTeams: () => void;
}) {
  const home = match.homeParticipantId
    ? participantsById.get(match.homeParticipantId)
    : null;
  const away = match.awayParticipantId
    ? participantsById.get(match.awayParticipantId)
    : null;
  if (!home || !away) return null;

  const homeTeam = match.homeTeam ?? home.assignedTeam;
  const awayTeam = match.awayTeam ?? away.assignedTeam;
  const missingTeams = !homeTeam || !awayTeam;

  return (
    <div
      className={cn(
        "rounded-2xl border p-4 transition-all",
        isLive
          ? "border-emerald-500/60 bg-gradient-to-br from-emerald-500/15 via-slate-900 to-slate-950 shadow-lg shadow-emerald-500/10"
          : "border-slate-700/80 bg-slate-950/80"
      )}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {isLive ? (
          <Badge variant="live">
            <Radio className="h-3 w-3 animate-broadcast" />
            En juego en {stationName}
          </Badge>
        ) : (
          <Badge variant="secondary">
            <Clock className="h-3 w-3" />
            Listo para iniciar
          </Badge>
        )}
        <span className="text-[11px] font-semibold text-slate-400">
          {getStageBadgeText(match, twoLeggedKnockout)}
        </span>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-1">
        <div className="flex flex-col items-center text-center gap-1.5 min-w-0">
          <TeamCrest teamName={homeTeam} size="md" />
          <div className="w-full truncate text-sm font-bold text-white">
            {home.playerName}
          </div>
          <div
            className={cn(
              "w-full truncate text-[11px] font-medium",
              homeTeam ? "text-emerald-300" : "text-amber-300/80 italic"
            )}
          >
            {homeTeam ?? "Sin equipo"}
          </div>
        </div>

        <div className="px-2 text-center font-mono text-sm font-black text-slate-500">
          VS
        </div>

        <div className="flex flex-col items-center text-center gap-1.5 min-w-0">
          <TeamCrest teamName={awayTeam} size="md" />
          <div className="w-full truncate text-sm font-bold text-white">
            {away.playerName}
          </div>
          <div
            className={cn(
              "w-full truncate text-[11px] font-medium",
              awayTeam ? "text-emerald-300" : "text-amber-300/80 italic"
            )}
          >
            {awayTeam ?? "Sin equipo"}
          </div>
        </div>
      </div>

      {canEdit && (
        <div className="mt-4 flex flex-wrap gap-2">
          {canEdit && teamAssignmentMode === "ON_MATCH" && missingTeams && (
            <Button
              type="button"
              variant="gold"
              size="sm"
              className="w-full"
              disabled={assigning}
              onClick={onAssignTeams}
            >
              <Dices className={cn("h-4 w-4", assigning && "animate-spin")} />
              {assigning ? "Asignando Equipos..." : "Asignar Equipos"}
            </Button>
          )}

          {teamAssignmentMode === "ON_MATCH" &&
            !missingTeams &&
            match.status !== "COMPLETED" && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={assigning}
                onClick={onAssignTeams}
                title="Volver a sortear equipos para este partido"
              >
                <RefreshCw
                  className={cn("h-3.5 w-3.5", assigning && "animate-spin")}
                />
                Re-asignar
              </Button>
            )}

          {!isLive && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={() => onQuickStartMatch(match)}
            >
              <Play className="h-3.5 w-3.5 text-emerald-400" />
              Iniciar
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            className="flex-1"
            onClick={() => onOpenScoreModal(match)}
          >
            Registrar Marcador
          </Button>
        </div>
      )}
    </div>
  );
}

function NextUpCard({
  match,
  twoLeggedKnockout,
  teamAssignmentMode,
  canEdit,
  assigning,
  participantsById,
  onOpenScoreModal,
  onAssignTeams,
}: {
  match: MatchRow;
  twoLeggedKnockout: boolean;
  teamAssignmentMode: TeamAssignmentMode;
  canEdit: boolean;
  assigning: boolean;
  participantsById: Map<string, ParticipantRow>;
  onOpenScoreModal: (match: MatchRow) => void;
  onAssignTeams: () => void;
}) {
  const home = match.homeParticipantId
    ? participantsById.get(match.homeParticipantId)
    : null;
  const away = match.awayParticipantId
    ? participantsById.get(match.awayParticipantId)
    : null;
  if (!home || !away) return null;

  const homeTeam = match.homeTeam ?? home.assignedTeam;
  const awayTeam = match.awayTeam ?? away.assignedTeam;
  const missingTeams = !homeTeam || !awayTeam;

  return (
    <div
      onClick={() => canEdit && onOpenScoreModal(match)}
      className={cn(
        "rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 transition-colors",
        canEdit && "cursor-pointer hover:bg-amber-500/10"
      )}
    >
      <div className="mb-1.5 flex items-center justify-between text-[11px]">
        <span className="font-bold uppercase tracking-wider text-amber-300">
          Siguiente en consola
        </span>
        <span className="text-slate-400">
          {getStageBadgeText(match, twoLeggedKnockout)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex min-w-0 items-center gap-1.5">
          <TeamCrest teamName={homeTeam} size="sm" />
          <div className="min-w-0">
            <div className="truncate font-semibold text-white">
              {home.playerName}
            </div>
            {homeTeam && (
              <div className="truncate text-[10px] text-emerald-300">
                {homeTeam}
              </div>
            )}
          </div>
        </div>
        <span className="font-mono text-[10px] font-bold text-slate-500">
          VS
        </span>
        <div className="flex min-w-0 items-center gap-1.5 text-right">
          <div className="min-w-0">
            <div className="truncate font-semibold text-white">
              {away.playerName}
            </div>
            {awayTeam && (
              <div className="truncate text-[10px] text-emerald-300">
                {awayTeam}
              </div>
            )}
          </div>
          <TeamCrest teamName={awayTeam} size="sm" />
        </div>
      </div>

      {canEdit && teamAssignmentMode === "ON_MATCH" && missingTeams && (
        <Button
          type="button"
          variant="gold"
          size="sm"
          disabled={assigning}
          onClick={(e) => {
            e.stopPropagation();
            onAssignTeams();
          }}
          className="mt-2.5 w-full h-8 text-xs"
        >
          <Dices className={cn("h-3.5 w-3.5", assigning && "animate-spin")} />
          {assigning ? "Asignando..." : "Asignar Equipos"}
        </Button>
      )}
    </div>
  );
}
