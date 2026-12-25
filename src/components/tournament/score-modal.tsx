"use client";

import { useState } from "react";
import { Check, Dices, Minus, Play, Plus, Trophy } from "lucide-react";
import type {
  MatchRow,
  ParticipantRow,
  TeamAssignmentMode,
} from "@/db/schema";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { TeamCrest } from "./team-crest";
import { cn } from "@/lib/utils";

interface ScoreModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  match: MatchRow | null;
  participantsById: Map<string, ParticipantRow>;
  stationName?: string;
  twoLeggedKnockout?: boolean;
  teamAssignmentMode?: TeamAssignmentMode;
  partnerLegMatch?: MatchRow | null;
  onSave: (payload: {
    matchId: string;
    status: "PENDING" | "IN_PROGRESS" | "COMPLETED";
    homeScore: number | null;
    awayScore: number | null;
    extraTimeWinnerId: string | null;
  }) => Promise<void>;
  onAssignMatchTeams?: (matchId: string) => Promise<void>;
}

export function ScoreModal({
  open,
  onOpenChange,
  match,
  participantsById,
  stationName,
  twoLeggedKnockout = false,
  teamAssignmentMode = "PRE_DRAW",
  partnerLegMatch = null,
  onSave,
  onAssignMatchTeams,
}: ScoreModalProps) {
  if (!match) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <ScoreModalBody
        key={match.id}
        match={match}
        participantsById={participantsById}
        stationName={stationName}
        twoLeggedKnockout={twoLeggedKnockout}
        teamAssignmentMode={teamAssignmentMode}
        partnerLegMatch={partnerLegMatch}
        onOpenChange={onOpenChange}
        onSave={onSave}
        onAssignMatchTeams={onAssignMatchTeams}
      />
    </Dialog>
  );
}

function ScoreModalBody({
  match,
  participantsById,
  stationName,
  twoLeggedKnockout,
  teamAssignmentMode,
  partnerLegMatch,
  onOpenChange,
  onSave,
  onAssignMatchTeams,
}: Omit<ScoreModalProps, "open" | "match"> & { match: MatchRow }) {
  const [homeScore, setHomeScore] = useState<number>(match.homeScore ?? 0);
  const [awayScore, setAwayScore] = useState<number>(match.awayScore ?? 0);
  const [extraTimeWinnerId, setExtraTimeWinnerId] = useState<string | null>(
    match.extraTimeWinnerId ?? null
  );
  const [saving, setSaving] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const handleAssign = async () => {
    if (!onAssignMatchTeams) return;
    setError(null);
    setAssigning(true);
    try {
      await onAssignMatchTeams(match.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudieron asignar equipos."
      );
    } finally {
      setAssigning(false);
    }
  };

  // Determine whether this knockout match requires an extra-time/penalties winner check
  const isKnockout = match.stage !== "GROUP";
  let isTiedOnCompletion = false;
  let projectedAggHome = homeScore;
  let projectedAggAway = awayScore;

  if (isKnockout) {
    if (!twoLeggedKnockout) {
      isTiedOnCompletion = homeScore === awayScore;
    } else if (
      partnerLegMatch &&
      partnerLegMatch.status === "COMPLETED" &&
      partnerLegMatch.homeScore !== null &&
      partnerLegMatch.awayScore !== null
    ) {
      // partnerLeg has swapped home/away
      projectedAggHome = homeScore + partnerLegMatch.awayScore;
      projectedAggAway = awayScore + partnerLegMatch.homeScore;
      isTiedOnCompletion = projectedAggHome === projectedAggAway;
    }
  }

  const handleSubmit = async (
    targetStatus: "IN_PROGRESS" | "COMPLETED"
  ) => {
    setError(null);

    if (targetStatus === "COMPLETED" && isTiedOnCompletion && !extraTimeWinnerId) {
      setError(
        "El marcador queda empatado. Selecciona quién ganó en Tiempo Extra / Penales."
      );
      return;
    }

    setSaving(true);
    try {
      await onSave({
        matchId: match.id,
        status: targetStatus,
        homeScore: targetStatus === "COMPLETED" ? homeScore : match.homeScore,
        awayScore: targetStatus === "COMPLETED" ? awayScore : match.awayScore,
        extraTimeWinnerId: isTiedOnCompletion ? extraTimeWinnerId : null,
      });
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo guardar el marcador."
      );
    } finally {
      setSaving(false);
    }
  };

  const stageLabel =
    match.stage === "GROUP"
      ? `${match.groupName ?? "Grupos"} • Partido ${match.roundNumber}`
      : match.stage === "QUARTER"
        ? `Cuartos de Final${twoLeggedKnockout ? ` (${match.leg === 1 ? "Ida" : "Vuelta"})` : ""}`
        : match.stage === "SEMI"
          ? `Semifinal${twoLeggedKnockout ? ` (${match.leg === 1 ? "Ida" : "Vuelta"})` : ""}`
          : `Gran Final${twoLeggedKnockout ? ` (${match.leg === 1 ? "Ida" : "Vuelta"})` : ""}`;

  return (
    <DialogContent className="max-w-xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 pr-8">
            <Badge variant="default">{stageLabel}</Badge>
            {stationName && <Badge variant="blue">{stationName}</Badge>}
          </div>
          <DialogTitle className="pt-1 text-xl">
            Registrar Marcador
          </DialogTitle>
          <DialogDescription>
            Ajusta los goles y guarda el resultado para actualizar las tablas al instante.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-300">
            {error}
          </div>
        )}

        {teamAssignmentMode === "ON_MATCH" &&
          onAssignMatchTeams &&
          match.status !== "COMPLETED" && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5">
              <span className="text-xs font-medium text-amber-200">
                {missingTeams
                  ? "Equipos aún no asignados para este partido."
                  : "Equipos asignados desde el bombo."}
              </span>
              <Button
                type="button"
                variant={missingTeams ? "gold" : "outline"}
                size="sm"
                disabled={assigning || saving}
                onClick={handleAssign}
              >
                <Dices
                  className={cn("h-3.5 w-3.5", assigning && "animate-spin")}
                />
                {assigning
                  ? "Asignando..."
                  : missingTeams
                    ? "Asignar Equipos"
                    : "Re-asignar Equipos"}
              </Button>
            </div>
          )}

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-2xl border border-slate-800 bg-slate-950/80 p-4">
          {/* Home */}
          <div className="flex flex-col items-center gap-2 text-center">
            <TeamCrest teamName={homeTeam} size="lg" />
            <div>
              <div className="text-sm font-bold text-white">
                {home.playerName}
              </div>
              <div className="text-xs text-emerald-400">
                {homeTeam ?? "Sin equipo"}
              </div>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setHomeScore((v) => Math.max(0, v - 1))}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <input
                type="number"
                min={0}
                max={99}
                value={homeScore}
                onChange={(e) =>
                  setHomeScore(Math.max(0, Math.min(99, Number(e.target.value) || 0)))
                }
                className="h-12 w-16 rounded-xl border border-slate-700 bg-slate-900 text-center font-mono text-2xl font-black text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setHomeScore((v) => Math.min(99, v + 1))}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="text-center font-mono text-sm font-black text-slate-500">
            VS
          </div>

          {/* Away */}
          <div className="flex flex-col items-center gap-2 text-center">
            <TeamCrest teamName={awayTeam} size="lg" />
            <div>
              <div className="text-sm font-bold text-white">
                {away.playerName}
              </div>
              <div className="text-xs text-emerald-400">
                {awayTeam ?? "Sin equipo"}
              </div>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setAwayScore((v) => Math.max(0, v - 1))}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <input
                type="number"
                min={0}
                max={99}
                value={awayScore}
                onChange={(e) =>
                  setAwayScore(Math.max(0, Math.min(99, Number(e.target.value) || 0)))
                }
                className="h-12 w-16 rounded-xl border border-slate-700 bg-slate-900 text-center font-mono text-2xl font-black text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setAwayScore((v) => Math.min(99, v + 1))}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Aggregate preview for two-legged */}
        {isKnockout && twoLeggedKnockout && partnerLegMatch?.status === "COMPLETED" && (
          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-2.5 text-xs">
            <span className="text-slate-400">Marcador Global Proyectado:</span>
            <span className="font-mono text-sm font-bold text-white tabular-nums">
              {home.playerName} {projectedAggHome} - {projectedAggAway}{" "}
              {away.playerName}
            </span>
          </div>
        )}

        {/* Extra time / Penalties selector */}
        {isTiedOnCompletion && (
          <div className="space-y-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Trophy className="h-4 w-4" />
              Empate en la llave — Ganador por Tiempo Extra / Penales
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[home, away].map((player) => {
                const selected = extraTimeWinnerId === player.id;
                return (
                  <button
                    key={player.id}
                    type="button"
                    onClick={() => setExtraTimeWinnerId(player.id)}
                    className={cn(
                      "flex items-center gap-2 rounded-xl border p-2.5 text-left transition-all cursor-pointer",
                      selected
                        ? "border-amber-400 bg-amber-400/20 text-white"
                        : "border-slate-700 bg-slate-950/70 text-slate-300 hover:border-slate-600"
                    )}
                  >
                    <TeamCrest
                      teamName={
                        player.id === home.id ? homeTeam : awayTeam
                      }
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold">
                        {player.playerName}
                      </div>
                      <div className="truncate text-[11px] text-slate-400">
                        {(player.id === home.id ? homeTeam : awayTeam) ??
                          "Sin equipo"}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {match.status !== "IN_PROGRESS" ? (
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => handleSubmit("IN_PROGRESS")}
            >
              <Play className="h-4 w-4 text-emerald-400" />
              Marcar En Juego
            </Button>
          ) : (
            <Badge variant="live" className="py-1.5 px-3">
              <span className="h-2 w-2 rounded-full bg-red-400 animate-broadcast" />
              En Juego Ahora
            </Badge>
          )}

          <Button
            type="button"
            size="lg"
            disabled={saving}
            onClick={() => handleSubmit("COMPLETED")}
          >
            <Check className="h-4 w-4" />
            {saving ? "Guardando..." : "Finalizar y Guardar"}
          </Button>
        </div>
      </DialogContent>
  );
}
