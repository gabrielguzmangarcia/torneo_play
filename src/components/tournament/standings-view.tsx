"use client";

import { useState } from "react";
import { Award, CheckCircle2, Info, Trophy } from "lucide-react";
import type { TournamentSnapshot } from "@/lib/tournament/service";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { TeamCrest } from "./team-crest";

interface StandingsViewProps {
  snapshot: TournamentSnapshot;
  canEdit?: boolean;
  onSnapshotUpdate: (next: TournamentSnapshot) => void;
  onGoToBracket: () => void;
}

export function StandingsView({
  snapshot,
  canEdit = true,
  onSnapshotUpdate,
  onGoToBracket,
}: StandingsViewProps) {
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { qualification, tournament } = snapshot;

  const handleGenerateKnockout = async () => {
    setError(null);
    setGenerating(true);
    try {
      const res = await fetch(`/api/tournaments/${tournament.id}/knockout`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Error al generar la fase final.");
      }
      onSnapshotUpdate(data);
      onGoToBracket();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Ready for Knockout CTA */}
      {canEdit &&
        tournament.status === "GROUP_STAGE" &&
        qualification.allGroupMatchesCompleted && (
          <Card className="border-emerald-500/50 bg-gradient-to-r from-emerald-500/15 via-slate-900 to-amber-500/10">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-base font-bold text-white">
                  <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                  Fase de Grupos Completada
                </div>
                <p className="text-sm text-slate-300">
                  Los {qualification.qualifiers.length} clasificados están listos para las llaves de Fase Final
                  {tournament.twoLeggedKnockout
                    ? " (Ida y Vuelta)."
                    : " (Partido Único)."}
                </p>
              </div>
              <Button
                type="button"
                size="lg"
                onClick={handleGenerateKnockout}
                disabled={generating}
              >
                <Trophy className="h-5 w-5" />
                {generating ? "Generando Llaves..." : "Generar Fase Final"}
              </Button>
            </CardContent>
          </Card>
        )}

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300">
          {error}
        </div>
      )}

      {/* Group Tables */}
      <div
        className={cn(
          "grid gap-5",
          qualification.groups.length === 1 && "grid-cols-1",
          qualification.groups.length >= 2 && "xl:grid-cols-2"
        )}
      >
        {qualification.groups.map((group) => (
          <Card key={group.groupName} className="overflow-hidden">
            <CardHeader className="border-b border-slate-800/80 bg-slate-950/50 pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-lg text-emerald-400">
                  {group.groupName}
                </CardTitle>
                <Badge variant="secondary" className="tabular-nums">
                  {group.completedMatches} / {group.totalMatches} PJ
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-800/80 bg-slate-950/40 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="py-2.5 pl-4 pr-2 w-8">#</th>
                      <th className="py-2.5 px-2">Jugador / Equipo</th>
                      <th className="py-2.5 px-2 text-center">PJ</th>
                      <th className="py-2.5 px-2 text-center hidden sm:table-cell">G</th>
                      <th className="py-2.5 px-2 text-center hidden sm:table-cell">E</th>
                      <th className="py-2.5 px-2 text-center hidden sm:table-cell">P</th>
                      <th className="py-2.5 px-2 text-center hidden md:table-cell">GF</th>
                      <th className="py-2.5 px-2 text-center hidden md:table-cell">GC</th>
                      <th className="py-2.5 px-2 text-center">DG</th>
                      <th className="py-2.5 pl-2 pr-4 text-right text-white">PTS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {group.standings.map((row) => {
                      const isDirect = row.qualificationStatus === "DIRECT";
                      const isWildcard =
                        row.qualificationStatus === "WILDCARD";

                      return (
                        <tr
                          key={row.participantId}
                          className={cn(
                            "transition-colors hover:bg-slate-900/60",
                            isDirect &&
                              "border-l-4 border-l-emerald-500 bg-emerald-500/[0.04]",
                            isWildcard &&
                              "border-l-4 border-l-amber-400 bg-amber-400/[0.05]",
                            !isDirect &&
                              !isWildcard &&
                              "border-l-4 border-l-transparent"
                          )}
                        >
                          <td className="py-3 pl-3 pr-2 font-mono text-xs font-bold text-slate-400 tabular-nums">
                            {row.position}
                          </td>
                          <td className="py-2.5 px-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <TeamCrest
                                teamName={row.assignedTeam}
                                size="sm"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate font-bold text-white">
                                    {row.playerName}
                                  </span>
                                  {isDirect && (
                                    <span className="hidden sm:inline-block rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                                      Q
                                    </span>
                                  )}
                                  {isWildcard && (
                                    <span className="hidden sm:inline-block rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                                      3° Q
                                    </span>
                                  )}
                                </div>
                                <div className="truncate text-[11px] text-slate-400">
                                  {row.assignedTeam ?? "Equipo por partido"}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono text-slate-300 tabular-nums">
                            {row.pj}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono text-slate-300 tabular-nums hidden sm:table-cell">
                            {row.g}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono text-slate-300 tabular-nums hidden sm:table-cell">
                            {row.e}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono text-slate-300 tabular-nums hidden sm:table-cell">
                            {row.p}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono text-slate-300 tabular-nums hidden md:table-cell">
                            {row.gf}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono text-slate-300 tabular-nums hidden md:table-cell">
                            {row.gc}
                          </td>
                          <td
                            className={cn(
                              "py-2.5 px-2 text-center font-mono font-semibold tabular-nums",
                              row.dg > 0 && "text-emerald-400",
                              row.dg < 0 && "text-red-400",
                              row.dg === 0 && "text-slate-400"
                            )}
                          >
                            {row.dg > 0 ? `+${row.dg}` : row.dg}
                          </td>
                          <td className="py-2.5 pl-2 pr-4 text-right font-mono text-sm font-black text-white tabular-nums">
                            {row.pts}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Comparative Wildcards / Best Thirds Table */}
      {qualification.wildcardCandidates.length > 0 && (
        <Card className="border-amber-500/30">
          <CardHeader className="border-b border-slate-800/80 pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base text-amber-300">
                  <Award className="h-4 w-4" />
                  {qualification.wildcardRankLabel}
                </CardTitle>
                <CardDescription className="text-xs">
                  Tabla general comparativa para definir los cupos adicionales a Fase Final.
                  {qualification.groupSizesDiffer &&
                    " (Grupos de distinto tamaño: se compara por Puntos por Partido / PPG)."}
                </CardDescription>
              </div>
              <Badge variant="gold">
                Clasifican top {qualification.wildcardSlots}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-800/80 bg-slate-950/40 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 pl-4 pr-2 w-8">#</th>
                    <th className="py-2.5 px-2">Jugador / Equipo</th>
                    <th className="py-2.5 px-2">Grupo</th>
                    <th className="py-2.5 px-2 text-center">PJ</th>
                    <th className="py-2.5 px-2 text-center">DG</th>
                    <th className="py-2.5 px-2 text-center">GF</th>
                    {qualification.groupSizesDiffer && (
                      <th className="py-2.5 px-2 text-center">PPG</th>
                    )}
                    <th className="py-2.5 px-2 text-center">PTS</th>
                    <th className="py-2.5 pl-2 pr-4 text-right">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {qualification.wildcardCandidates.map((row, idx) => {
                    const qualifies = row.qualificationStatus === "WILDCARD";
                    return (
                      <tr
                        key={row.participantId}
                        className={cn(
                          qualifies
                            ? "border-l-4 border-l-amber-400 bg-amber-400/[0.06]"
                            : "border-l-4 border-l-transparent opacity-70"
                        )}
                      >
                        <td className="py-3 pl-3 pr-2 font-mono font-bold text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="flex items-center gap-2">
                            <TeamCrest teamName={row.assignedTeam} size="sm" />
                            <div>
                              <div className="font-bold text-white">
                                {row.playerName}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {row.assignedTeam ?? "Equipo por partido"}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-xs text-slate-300">
                          {row.groupName}
                        </td>
                        <td className="py-2.5 px-2 text-center font-mono tabular-nums">
                          {row.pj}
                        </td>
                        <td className="py-2.5 px-2 text-center font-mono tabular-nums">
                          {row.dg > 0 ? `+${row.dg}` : row.dg}
                        </td>
                        <td className="py-2.5 px-2 text-center font-mono tabular-nums">
                          {row.gf}
                        </td>
                        {qualification.groupSizesDiffer && (
                          <td className="py-2.5 px-2 text-center font-mono font-bold text-amber-300 tabular-nums">
                            {row.ppg.toFixed(2)}
                          </td>
                        )}
                        <td className="py-2.5 px-2 text-center font-mono font-black text-white tabular-nums">
                          {row.pts}
                        </td>
                        <td className="py-2.5 pl-2 pr-4 text-right">
                          {qualifies ? (
                            <Badge variant="gold">Clasifica</Badge>
                          ) : (
                            <Badge variant="muted">Eliminado</Badge>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-950/50 px-4 py-3 text-xs text-slate-400">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            Clasificación directa
          </span>
          {qualification.wildcardSlots > 0 && (
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              Mejor tercero ({qualification.wildcardSlots} cupos)
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <Info className="h-3.5 w-3.5 text-slate-500" />
          <span>
            Desempate: 1. PTS → 2. DG → 3. GF → 4. Enfrentamiento directo
          </span>
        </div>
      </div>
    </div>
  );
}
