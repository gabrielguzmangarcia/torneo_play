"use client";

import { useEffect, useState } from "react";
import confetti from "canvas-confetti";
import {
  CheckCircle2,
  Dices,
  Monitor,
  RefreshCw,
  RotateCcw,
  Shield,
  Sparkles,
  Users,
} from "lucide-react";
import type { TournamentSnapshot } from "@/lib/tournament/service";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TeamCrest } from "./team-crest";
import { cn } from "@/lib/utils";

interface DrawCeremonyProps {
  snapshot: TournamentSnapshot;
  onSnapshotUpdate: (next: TournamentSnapshot) => void;
  canEdit?: boolean;
  onRequestReset?: () => void;
}

export function DrawCeremony({
  snapshot,
  onSnapshotUpdate,
  canEdit = true,
  onRequestReset,
}: DrawCeremonyProps) {
  const [spinning, setSpinning] = useState(false);
  const [rouletteTeam, setRouletteTeam] = useState<string>(
    snapshot.tournament.teamPool[0] ?? "Chelsea"
  );
  const [roulettePlayer, setRoulettePlayer] = useState<string>(
    snapshot.participants[0]?.playerName ?? ""
  );
  const [rerollingId, setRerollingId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isOnMatchMode = snapshot.tournament.teamAssignmentMode === "ON_MATCH";

  const hasDrawn = snapshot.participants.every(
    (p) => Boolean(p.groupName) && (isOnMatchMode || Boolean(p.assignedTeam))
  );

  const assignedSet = new Set(
    snapshot.participants
      .map((p) => p.assignedTeam)
      .filter((t): t is string => Boolean(t))
  );
  const spareTeams = snapshot.tournament.teamPool.filter(
    (t) => !assignedSet.has(t)
  );

  useEffect(() => {
    if (!spinning) return;
    const pool = snapshot.tournament.teamPool;
    const players = snapshot.participants;
    const interval = setInterval(() => {
      if (pool.length > 0) {
        setRouletteTeam(pool[Math.floor(Math.random() * pool.length)]);
      }
      if (players.length > 0) {
        setRoulettePlayer(
          players[Math.floor(Math.random() * players.length)].playerName
        );
      }
    }, 85);
    return () => clearInterval(interval);
  }, [spinning, snapshot.tournament.teamPool, snapshot.participants]);

  const handleRunDraw = async () => {
    setError(null);
    setSpinning(true);

    try {
      const [res] = await Promise.all([
        fetch(`/api/tournaments/${snapshot.tournament.id}/draw`, {
          method: "POST",
        }),
        new Promise((resolve) => setTimeout(resolve, 1600)),
      ]);

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Error al ejecutar el sorteo.");
      }

      setSpinning(false);
      onSnapshotUpdate(data);
      confetti({
        particleCount: 90,
        spread: 75,
        origin: { y: 0.6 },
      });
    } catch (err) {
      setSpinning(false);
      setError(err instanceof Error ? err.message : "Error en el sorteo.");
    }
  };

  const handleReroll = async (participantId: string) => {
    setError(null);
    setRerollingId(participantId);
    try {
      const res = await fetch(
        `/api/tournaments/${snapshot.tournament.id}/reroll`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ participantId }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudo realizar el re-roll.");
      }
      onSnapshotUpdate(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error en re-roll.");
    } finally {
      setRerollingId(null);
    }
  };

  const handleConfirmDraw = async () => {
    setError(null);
    setConfirming(true);
    try {
      const res = await fetch(
        `/api/tournaments/${snapshot.tournament.id}/confirm-draw`,
        { method: "POST" }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudo confirmar el sorteo.");
      }
      onSnapshotUpdate(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al confirmar.");
      setConfirming(false);
    }
  };

  // Group participants by station / group if drawn
  const groupNames = Array.from(
    new Set(
      snapshot.participants
        .map((p) => p.groupName)
        .filter((g): g is string => Boolean(g))
    )
  ).sort((a, b) => a.localeCompare(b, "es"));

  const stationById = new Map(snapshot.stations.map((s) => [s.id, s]));

  return (
    <div className="space-y-6">
      {/* Roulette Hero Card */}
      <Card className="overflow-hidden border-emerald-500/30 bg-gradient-to-br from-[#0d1526] via-[#0a111f] to-[#081a16]">
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <Badge className="mb-2">Fase 1 • Ceremonia de Sorteo</Badge>
              <CardTitle className="text-2xl sm:text-3xl">
                {hasDrawn
                  ? isOnMatchMode
                    ? "Grupos y Consolas Sorteados"
                    : "Equipos y Grupos Sorteados"
                  : isOnMatchMode
                    ? "Sorteo de Grupos y Estaciones"
                    : "Sorteo Oficial del Bombo"}
              </CardTitle>
              <CardDescription className="mt-1">
                {snapshot.participants.length} jugadores •{" "}
                {snapshot.stations.length} estaciones •{" "}
                {snapshot.tournament.teamPool.length} equipos en bombo
                {isOnMatchMode
                  ? " • Los equipos se asignarán al momento de cada partido"
                  : hasDrawn
                    ? ` • ${spareTeams.length} equipo(s) disponible(s) para re-roll`
                    : ""}
              </CardDescription>
            </div>
            {canEdit ? (
              <div className="flex flex-wrap gap-2.5">
                {onRequestReset && (
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={onRequestReset}
                    disabled={spinning || confirming}
                    className="border-amber-500/40 text-amber-200 hover:bg-amber-500/10"
                  >
                    <RotateCcw className="h-4 w-4 text-amber-400" />
                    Resetear y volver a configuración
                  </Button>
                )}
                <Button
                  type="button"
                  variant={hasDrawn ? "outline" : "default"}
                  size="lg"
                  onClick={handleRunDraw}
                  disabled={spinning || confirming}
                >
                  <Dices className={cn("h-5 w-5", spinning && "animate-spin")} />
                  {spinning
                    ? "Sorteando..."
                    : hasDrawn
                      ? "Volver a Sortear Todo"
                      : "Iniciar Sorteo en Vivo"}
                </Button>
                {hasDrawn && (
                  <Button
                    type="button"
                    size="lg"
                    onClick={handleConfirmDraw}
                    disabled={spinning || confirming}
                  >
                    <CheckCircle2 className="h-5 w-5" />
                    {confirming
                      ? "Generando Fixture..."
                      : "Confirmar y Generar Fixture"}
                  </Button>
                )}
              </div>
            ) : (
              <Badge variant="secondary">
                Solo el organizador puede ejecutar el sorteo
              </Badge>
            )}
          </div>
        </CardHeader>

        {spinning && (
          <CardContent>
            <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-emerald-500/40 bg-slate-950/90 py-10 px-6 text-center shadow-inner">
              <div className="text-xs font-bold uppercase tracking-[0.25em] text-emerald-400">
                {isOnMatchMode
                  ? "Sorteando Grupos y Estaciones"
                  : "Girando Bombo FC 26"}
              </div>
              <div className="flex items-center gap-4 animate-roulette-pop">
                {!isOnMatchMode && (
                  <TeamCrest teamName={rouletteTeam} size="lg" />
                )}
                <div className={isOnMatchMode ? "text-center" : "text-left"}>
                  <div className="text-2xl font-black text-white">
                    {roulettePlayer}
                  </div>
                  <div className="text-lg font-bold text-emerald-400">
                    {isOnMatchMode
                      ? "Asignando grupo y consola..."
                      : rouletteTeam}
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        )}
      </Card>

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300">
          {error}
        </div>
      )}

      {/* Before draw: show waiting roster & team pool */}
      {!hasDrawn && !spinning && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="h-4 w-4 text-emerald-400" />
                Jugadores Inscritos ({snapshot.participants.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {snapshot.participants.map((p, idx) => (
                  <div
                    key={p.id}
                    className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-sm"
                  >
                    <span className="font-mono text-xs text-slate-500">
                      #{idx + 1}
                    </span>
                    <span className="truncate font-semibold text-slate-200">
                      {p.playerName}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Shield className="h-4 w-4 text-amber-400" />
                Bombo Activo ({snapshot.tournament.teamPool.length} equipos)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {snapshot.tournament.teamPool.map((team) => (
                  <div
                    key={team}
                    className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-xs font-semibold text-slate-200"
                  >
                    <TeamCrest teamName={team} size="sm" />
                    <span>{team}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* After draw: show grouped assignments + 1 optional re-roll per player */}
      {hasDrawn && !spinning && (
        <div
          className={cn(
            "grid gap-5",
            groupNames.length === 1 && "grid-cols-1",
            groupNames.length === 2 && "lg:grid-cols-2",
            groupNames.length >= 3 && "lg:grid-cols-3"
          )}
        >
          {groupNames.map((groupName) => {
            const members = snapshot.participants.filter(
              (p) => p.groupName === groupName
            );
            const station = members[0]?.stationId
              ? stationById.get(members[0].stationId)
              : null;

            return (
              <Card key={groupName} className="border-slate-800">
                <CardHeader className="border-b border-slate-800/80 pb-4">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-lg text-emerald-400">
                      {groupName}
                    </CardTitle>
                    {station && (
                      <Badge variant="blue">
                        <Monitor className="h-3 w-3" />
                        {station.name}
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="divide-y divide-slate-800/60 pt-2">
                  {members.map((player) => (
                    <div
                      key={player.id}
                      className="flex items-center justify-between gap-3 py-3 animate-roulette-pop"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <TeamCrest teamName={player.assignedTeam} size="md" />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-white">
                            {player.playerName}
                          </div>
                          <div className="truncate text-xs font-medium text-emerald-300">
                            {isOnMatchMode
                              ? "Equipo por asignar al jugar"
                              : player.assignedTeam}
                          </div>
                        </div>
                      </div>

                      {isOnMatchMode ? (
                        <Badge variant="secondary" className="shrink-0">
                          Al jugar
                        </Badge>
                      ) : player.rerollUsed ? (
                        <Badge variant="muted" className="shrink-0">
                          Re-roll usado
                        </Badge>
                      ) : canEdit ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={
                            spareTeams.length === 0 ||
                            rerollingId !== null ||
                            confirming
                          }
                          onClick={() => handleReroll(player.id)}
                          title={
                            spareTeams.length === 0
                              ? "No quedan equipos libres en el bombo"
                              : "Cambiar equipo aleatoriamente (1 uso)"
                          }
                          className="shrink-0"
                        >
                          <RefreshCw
                            className={cn(
                              "h-3.5 w-3.5",
                              rerollingId === player.id && "animate-spin"
                            )}
                          />
                          Re-roll
                        </Button>
                      ) : null}
                    </div>
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {hasDrawn && !isOnMatchMode && spareTeams.length > 0 && !spinning && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-xs text-slate-400">
          <Sparkles className="h-4 w-4 text-amber-400" />
          <span>Equipos restantes en el bombo disponibles para re-roll:</span>
          <span className="font-semibold text-slate-200">
            {spareTeams.join(", ")}
          </span>
        </div>
      )}
    </div>
  );
}
