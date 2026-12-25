"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Clock,
  Gamepad2,
  Monitor,
  Plus,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  Users,
  Wand2,
} from "lucide-react";
import type { TeamAssignmentMode, TeamTierType } from "@/db/schema";
import {
  ALL_PRELOADED_TEAMS,
  FC26_4_5_STAR_TEAMS,
  getPresetTeamsByTier,
  TIER_LABELS,
} from "@/lib/tournament/teams";
import { computeGroupCount } from "@/lib/tournament/draw";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { TeamCrest } from "./team-crest";

const DEFAULT_STATIONS = [
  "Estación 1: PS5",
  "Estación 2: PC Steam 1",
  "Estación 3: PC Steam 2",
];

export function CreateTournamentWizard() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: General & Stations
  const [name, setName] = useState("Copa FC 26 — Noche Presencial");
  const [matchDuration, setMatchDuration] = useState(5);
  const [twoLeggedKnockout, setTwoLeggedKnockout] = useState(true);
  const [stations, setStations] = useState<string[]>(DEFAULT_STATIONS);

  // Step 2: Participants
  const [playerCount, setPlayerCount] = useState(15);
  const [players, setPlayers] = useState<string[]>(() =>
    Array.from({ length: 15 }, () => "")
  );
  const [bulkInputOpen, setBulkInputOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");

  // Step 3: Team Pool
  const [teamTierType, setTeamTierType] = useState<TeamTierType>("4_5_STARS");
  const [teamAssignmentMode, setTeamAssignmentMode] =
    useState<TeamAssignmentMode>("ON_MATCH");
  const [selectedTeams, setSelectedTeams] = useState<string[]>(() =>
    FC26_4_5_STAR_TEAMS.map((t) => t.name)
  );
  const [customTeamName, setCustomTeamName] = useState("");

  // Submission
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePlayerCountChange = (nextCount: number) => {
    const clamped = Math.max(2, Math.min(32, nextCount));
    setPlayerCount(clamped);
    setPlayers((prev) => {
      if (clamped > prev.length) {
        return [
          ...prev,
          ...Array.from({ length: clamped - prev.length }, () => ""),
        ];
      }
      return prev.slice(0, clamped);
    });
  };

  const handleApplyBulkPlayers = () => {
    const parsed = bulkText
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 32);

    if (parsed.length < 2) {
      setError("Pega al menos 2 nombres separados por salto de línea o coma.");
      return;
    }

    setError(null);
    setPlayerCount(parsed.length);
    setPlayers(parsed);
    setBulkInputOpen(false);
    setBulkText("");
  };

  const handleAutofillEmptyPlayers = () => {
    setPlayers((prev) =>
      prev.map((val, idx) => (val.trim() ? val : `Jugador ${idx + 1}`))
    );
  };

  const handleAddStation = () => {
    if (stations.length >= 8) return;
    setStations((prev) => [...prev, `Estación ${prev.length + 1}`]);
  };

  const handleRemoveStation = (idx: number) => {
    if (stations.length <= 1) return;
    setStations((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleTierChange = (tier: TeamTierType) => {
    setTeamTierType(tier);
    if (tier !== "CUSTOM") {
      setSelectedTeams(getPresetTeamsByTier(tier).map((t) => t.name));
    }
  };

  const toggleTeam = (teamName: string) => {
    setSelectedTeams((prev) =>
      prev.includes(teamName)
        ? prev.filter((t) => t !== teamName)
        : [...prev, teamName]
    );
  };

  const handleAddCustomTeam = () => {
    const trimmed = customTeamName.trim();
    if (!trimmed) return;
    if (
      !selectedTeams.some((t) => t.toLowerCase() === trimmed.toLowerCase())
    ) {
      setSelectedTeams((prev) => [...prev, trimmed]);
    }
    setCustomTeamName("");
  };

  const catalogToShow =
    teamTierType === "CUSTOM"
      ? ALL_PRELOADED_TEAMS
      : getPresetTeamsByTier(teamTierType);

  const customOnlyTeams = selectedTeams.filter(
    (name) =>
      !catalogToShow.some((c) => c.name.toLowerCase() === name.toLowerCase())
  );

  const estimatedGroups = computeGroupCount(
    playerCount,
    Math.max(1, stations.length)
  );
  const minRequiredTeams =
    teamAssignmentMode === "PRE_DRAW" ? playerCount : 2;
  const spareTeamsCount = selectedTeams.length - playerCount;

  const validateStep = (targetStep: 1 | 2 | 3): boolean => {
    setError(null);
    if (targetStep >= 2) {
      if (name.trim().length < 2) {
        setError("Ingresa un nombre válido para el torneo.");
        return false;
      }
      if (stations.some((s) => !s.trim())) {
        setError("Todas las estaciones deben tener nombre.");
        return false;
      }
    }
    if (targetStep >= 3) {
      const cleaned = players.map((p) => p.trim());
      if (cleaned.some((p) => !p)) {
        setError(
          "Completa todos los nombres de los jugadores (o usa Autocompletar)."
        );
        return false;
      }
      const unique = new Set(cleaned.map((p) => p.toLowerCase()));
      if (unique.size !== cleaned.length) {
        setError("Hay nombres de jugadores repetidos. Cada uno debe ser único.");
        return false;
      }
    }
    return true;
  };

  const handleSubmit = async () => {
    if (!validateStep(3)) return;
    if (selectedTeams.length < minRequiredTeams) {
      setError(
        `El bombo debe tener al menos ${minRequiredTeams} equipos (tienes ${selectedTeams.length}).`
      );
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/tournaments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          matchDuration,
          twoLeggedKnockout,
          teamTierType,
          teamAssignmentMode,
          participants: players.map((p) => p.trim()),
          stations: stations.map((s) => s.trim()),
          teamPool: selectedTeams,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudo crear el torneo.");
      }

      router.push(`/torneos/${data.tournament.id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error inesperado al crear."
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Stepper Header */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-800 bg-slate-950/70 p-2">
        {[
          { num: 1 as const, label: "Torneo y Consolas", icon: Monitor },
          { num: 2 as const, label: "Participantes", icon: Users },
          { num: 3 as const, label: "Bombo de Equipos", icon: Shield },
        ].map((item) => {
          const Icon = item.icon;
          const active = step === item.num;
          const completed = step > item.num;
          return (
            <button
              key={item.num}
              type="button"
              onClick={() => {
                if (item.num < step || validateStep(item.num)) {
                  setStep(item.num);
                }
              }}
              className={cn(
                "flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-semibold transition-all cursor-pointer",
                active &&
                  "bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20",
                completed &&
                  "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30",
                !active &&
                  !completed &&
                  "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
              )}
            >
              {completed ? (
                <Check className="h-4 w-4 shrink-0" />
              ) : (
                <Icon className="h-4 w-4 shrink-0" />
              )}
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300">
          {error}
        </div>
      )}

      {/* STEP 1 */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <Gamepad2 className="h-5 w-5 text-emerald-400" />
              Configuración General y Estaciones
            </CardTitle>
            <CardDescription>
              Define las reglas del torneo y las consolas/PC disponibles en el lugar.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Nombre del Torneo
                </label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej: Copa Champions Viernes Night"
                />
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <Clock className="h-3.5 w-3.5 text-emerald-400" />
                  Duración por tiempo (minutos)
                </label>
                <div className="flex flex-wrap gap-2">
                  {[3, 4, 5, 6, 8, 10].map((min) => (
                    <button
                      key={min}
                      type="button"
                      onClick={() => setMatchDuration(min)}
                      className={cn(
                        "rounded-lg border px-3.5 py-2 text-sm font-bold transition-all cursor-pointer tabular-nums",
                        matchDuration === min
                          ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                          : "border-slate-700 bg-slate-900 text-slate-400 hover:border-slate-600 hover:text-white"
                      )}
                    >
                      {min} min
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <div className="space-y-1 pr-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Swords className="h-4 w-4 text-amber-400" />
                    Fase Final a Ida y Vuelta
                  </div>
                  <p className="text-xs text-slate-400">
                    Sin gol de visitante. Empate global se define en tiempo extra / penales.
                  </p>
                </div>
                <Switch
                  checked={twoLeggedKnockout}
                  onCheckedChange={setTwoLeggedKnockout}
                />
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-800/80 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-white">
                    Estaciones / Consolas Disponibles ({stations.length})
                  </h4>
                  <p className="text-xs text-slate-400">
                    La Estación 1 será la consola principal donde se disputará la Gran Final.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddStation}
                  disabled={stations.length >= 8}
                >
                  <Plus className="h-4 w-4" />
                  Agregar Estación
                </Button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {stations.map((station, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-2.5"
                  >
                    <Badge
                      variant={idx === 0 ? "gold" : "secondary"}
                      className="shrink-0"
                    >
                      {idx === 0 ? "Principal" : `#${idx + 1}`}
                    </Badge>
                    <Input
                      value={station}
                      onChange={(e) => {
                        const copy = [...stations];
                        copy[idx] = e.target.value;
                        setStations(copy);
                      }}
                      placeholder={`Estación ${idx + 1}`}
                      className="h-9 border-slate-800 bg-slate-900/70"
                    />
                    {stations.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveStation(idx)}
                        className="shrink-0 text-slate-400 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                type="button"
                size="lg"
                onClick={() => {
                  if (validateStep(2)) setStep(2);
                }}
              >
                Siguiente: Participantes
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 2 */}
      {step === 2 && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-xl">
                  <Users className="h-5 w-5 text-emerald-400" />
                  Participantes ({playerCount})
                </CardTitle>
                <CardDescription>
                  Se repartirán equitativamente en{" "}
                  <span className="font-semibold text-emerald-400">
                    {estimatedGroups} grupo{estimatedGroups > 1 ? "s" : ""}
                  </span>{" "}
                  según tus {stations.length} consola{stations.length > 1 ? "s" : ""}.
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setBulkInputOpen((v) => !v)}
                >
                  Pegar lista
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleAutofillEmptyPlayers}
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  Autocompletar vacíos
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Cantidad:
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handlePlayerCountChange(playerCount - 1)}
                  disabled={playerCount <= 2}
                >
                  -
                </Button>
                <Input
                  type="number"
                  min={2}
                  max={32}
                  value={playerCount}
                  onChange={(e) =>
                    handlePlayerCountChange(Number(e.target.value) || 2)
                  }
                  className="h-8 w-20 text-center font-bold tabular-nums"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handlePlayerCountChange(playerCount + 1)}
                  disabled={playerCount >= 32}
                >
                  +
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5 sm:ml-auto">
                {[8, 10, 12, 15, 16].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handlePlayerCountChange(preset)}
                    className={cn(
                      "rounded-md border px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer tabular-nums",
                      playerCount === preset
                        ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                        : "border-slate-700 bg-slate-900 text-slate-400 hover:text-white"
                    )}
                  >
                    {preset} jug.
                  </button>
                ))}
              </div>
            </div>

            {bulkInputOpen && (
              <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4">
                <p className="text-xs text-emerald-200">
                  Pega los nombres (uno por línea o separados por comas):
                </p>
                <textarea
                  rows={4}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={"Carlos\nMateo\nLucía\nSanti..."}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setBulkInputOpen(false)}
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleApplyBulkPlayers}
                  >
                    Aplicar lista
                  </Button>
                </div>
              </div>
            )}

            <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
              {players.map((player, idx) => (
                <div key={idx} className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-slate-500">
                    #{idx + 1}
                  </span>
                  <Input
                    value={player}
                    onChange={(e) => {
                      const copy = [...players];
                      copy[idx] = e.target.value;
                      setPlayers(copy);
                    }}
                    placeholder={`Jugador ${idx + 1}`}
                    className="pl-10"
                  />
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep(1)}
              >
                Atrás
              </Button>
              <Button
                type="button"
                size="lg"
                onClick={() => {
                  if (validateStep(3)) setStep(3);
                }}
              >
                Siguiente: Bombo de Equipos
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 3 */}
      {step === 3 && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-xl">
                  <Shield className="h-5 w-5 text-emerald-400" />
                  Bombo de Equipos (Clubes / Selecciones)
                </CardTitle>
                <CardDescription>
                  Selecciona el nivel permitido y personaliza qué equipos entran al sorteo.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={
                    selectedTeams.length >= minRequiredTeams ? "default" : "live"
                  }
                >
                  {selectedTeams.length} en bombo / {minRequiredTeams} mín.
                </Badge>
                {teamAssignmentMode === "PRE_DRAW" && spareTeamsCount > 0 && (
                  <Badge variant="gold">
                    +{spareTeamsCount} extra para Re-roll
                  </Badge>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Assignment Mode Selector */}
            <div className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                ¿Cuándo se asignan los equipos del bombo?
              </span>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setTeamAssignmentMode("ON_MATCH")}
                  className={cn(
                    "rounded-xl border p-3.5 text-left transition-all cursor-pointer",
                    teamAssignmentMode === "ON_MATCH"
                      ? "border-emerald-400 bg-emerald-500/15"
                      : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-white">
                      Al momento de jugar
                    </span>
                    <Badge variant="default" className="text-[10px]">
                      Por partido
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    Se sortean primero los grupos y consolas. Cuando toque cada
                    partido, presionas &ldquo;Asignar Equipos&rdquo; usando este bombo.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setTeamAssignmentMode("PRE_DRAW")}
                  className={cn(
                    "rounded-xl border p-3.5 text-left transition-all cursor-pointer",
                    teamAssignmentMode === "PRE_DRAW"
                      ? "border-emerald-400 bg-emerald-500/15"
                      : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-white">
                      En el sorteo inicial
                    </span>
                    <Badge variant="secondary" className="text-[10px]">
                      Equipo fijo
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    Todos reciben su equipo único desde el inicio (con 1 re-roll
                    opcional antes de empezar).
                  </p>
                </button>
              </div>
            </div>

            {/* Tier selector */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {(Object.keys(TIER_LABELS) as TeamTierType[]).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => handleTierChange(tier)}
                  className={cn(
                    "rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-all cursor-pointer",
                    teamTierType === tier
                      ? "border-emerald-400 bg-emerald-500/15 text-emerald-300"
                      : "border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                  )}
                >
                  {TIER_LABELS[tier]}
                </button>
              ))}
            </div>

            {/* Add custom team */}
            <div className="flex gap-2">
              <Input
                value={customTeamName}
                onChange={(e) => setCustomTeamName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddCustomTeam();
                  }
                }}
                placeholder="Agregar otro club o selección personalizada (ej: Benfica, Porto, Ajax...)"
              />
              <Button
                type="button"
                variant="secondary"
                onClick={handleAddCustomTeam}
              >
                <Plus className="h-4 w-4" />
                Agregar
              </Button>
            </div>

            {/* Custom teams added */}
            {customOnlyTeams.length > 0 && (
              <div className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Equipos agregados manualmente
                </span>
                <div className="flex flex-wrap gap-2">
                  {customOnlyTeams.map((team) => (
                    <button
                      key={team}
                      type="button"
                      onClick={() => toggleTeam(team)}
                      className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-red-500/15 hover:border-red-500/40 hover:text-red-200 transition-colors cursor-pointer"
                    >
                      <TeamCrest teamName={team} size="sm" />
                      <span>{team}</span>
                      <span className="text-slate-400">×</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Catalog grid */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Catálogo FC 26 (clic para incluir o quitar)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedTeams(catalogToShow.map((t) => t.name))
                    }
                    className="text-xs font-semibold text-emerald-400 hover:underline cursor-pointer"
                  >
                    Seleccionar todos
                  </button>
                  <span className="text-slate-600">•</span>
                  <button
                    type="button"
                    onClick={() => setSelectedTeams([])}
                    className="text-xs font-semibold text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    Limpiar
                  </button>
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                {catalogToShow.map((team) => {
                  const isSelected = selectedTeams.includes(team.name);
                  return (
                    <button
                      key={team.name}
                      type="button"
                      onClick={() => toggleTeam(team.name)}
                      className={cn(
                        "flex items-center gap-3 rounded-xl border p-2.5 text-left transition-all cursor-pointer",
                        isSelected
                          ? "border-emerald-500/50 bg-emerald-500/10 text-white"
                          : "border-slate-800/80 bg-slate-950/50 text-slate-400 opacity-60 hover:opacity-100"
                      )}
                    >
                      <TeamCrest teamName={team.name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold">
                          {team.name}
                        </div>
                        <div className="truncate text-[11px] text-slate-400">
                          {team.league} • {team.stars}★
                        </div>
                      </div>
                      <div
                        className={cn(
                          "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
                          isSelected
                            ? "border-emerald-400 bg-emerald-500 text-slate-950"
                            : "border-slate-700"
                        )}
                      >
                        {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {teamAssignmentMode === "PRE_DRAW" && spareTeamsCount === 0 && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
                Tip: Tienes exactamente {playerCount} equipos para {playerCount}{" "}
                jugadores. Si deseas habilitar el <strong>Re-roll opcional</strong> en el sorteo, agrega al menos 1 equipo extra al bombo.
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep(2)}
                disabled={submitting}
              >
                Atrás
              </Button>
              <Button
                type="button"
                size="lg"
                onClick={handleSubmit}
                disabled={submitting || selectedTeams.length < minRequiredTeams}
              >
                <Sparkles className="h-4 w-4" />
                {submitting
                  ? "Creando Torneo..."
                  : "Crear Torneo e Ir al Sorteo"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
