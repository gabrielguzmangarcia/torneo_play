"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  Gamepad2,
  Globe,
  Lock,
  Monitor,
  Plus,
  RefreshCw,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  UserPlus,
  Users,
  Wand2,
} from "lucide-react";
import type { TeamAssignmentMode, TeamTierType } from "@/db/schema";
import type { TournamentDraftData } from "@/lib/tournament/service";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { RichHtmlEditor } from "@/components/ui/rich-html-editor";
import {
  RegisterParticipantForm,
  type RegisteredParticipantResult,
} from "./register-participant-form";
import { TeamCrest } from "./team-crest";

interface PlayerDraftEntry {
  playerName: string;
  nationalId: string;
}

function normalizeNationalId(value: string) {
  return value.trim().replace(/[\s-]+/g, "").toLowerCase();
}

const DEFAULT_STATIONS = [
  "Estación 1: PS5",
  "Estación 2: PC Steam 1",
  "Estación 3: PC Steam 2",
];

export function CreateTournamentWizard({
  initialDraft = null,
}: {
  initialDraft?: TournamentDraftData | null;
}) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [draftId, setDraftId] = useState<string | null>(
    initialDraft?.id ?? null
  );
  const [savingDraft, setSavingDraft] = useState(false);
  const [draftSavedNotice, setDraftSavedNotice] = useState<string | null>(null);

  // Step 1: General & Stations
  const [name, setName] = useState(
    initialDraft?.name ?? "Copa FC 26 — Noche Presencial"
  );
  const [gameName, setGameName] = useState(
    initialDraft?.gameName ?? "EA SPORTS FC 26"
  );
  const [rulesHtml, setRulesHtml] = useState(
    initialDraft?.rulesHtml ??
      "<h3>Reglas Generales</h3><ul><li>Duración estándar sin pausa excesiva.</li><li>Empate en fase final se define por tiempo extra y penales.</li></ul>"
  );
  const [matchDuration, setMatchDuration] = useState(
    initialDraft?.matchDuration ?? 5
  );
  const [twoLeggedKnockout, setTwoLeggedKnockout] = useState(
    initialDraft?.twoLeggedKnockout ?? true
  );
  const [isPublished, setIsPublished] = useState(
    initialDraft?.isPublished ?? false
  );
  const [stations, setStations] = useState<string[]>(
    initialDraft?.stations && initialDraft.stations.length > 0
      ? initialDraft.stations
      : DEFAULT_STATIONS
  );

  // Step 2: Participants
  const initialPlayersList: PlayerDraftEntry[] =
    initialDraft?.participants && initialDraft.participants.length > 0
      ? initialDraft.participants
      : Array.from({ length: 15 }, () => ({
          playerName: "",
          nationalId: "",
        }));
  const [playerCount, setPlayerCount] = useState(initialPlayersList.length);
  const [players, setPlayers] = useState<PlayerDraftEntry[]>(initialPlayersList);
  const [bulkInputOpen, setBulkInputOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [copiedInviteLink, setCopiedInviteLink] = useState(false);
  const [syncingParticipants, setSyncingParticipants] = useState(false);
  const [publishingForInvite, setPublishingForInvite] = useState(false);
  const [serverRegisteredCount, setServerRegisteredCount] = useState(
    initialDraft?.participants?.length ?? 0
  );

  // Step 3: Team Pool
  const [teamTierType, setTeamTierType] = useState<TeamTierType>(
    initialDraft?.teamTierType ?? "4_5_STARS"
  );
  const [teamAssignmentMode, setTeamAssignmentMode] =
    useState<TeamAssignmentMode>(initialDraft?.teamAssignmentMode ?? "ON_MATCH");
  const [selectedTeams, setSelectedTeams] = useState<string[]>(() =>
    initialDraft?.teamPool && initialDraft.teamPool.length > 0
      ? initialDraft.teamPool
      : FC26_4_5_STAR_TEAMS.map((t) => t.name)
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
          ...Array.from({ length: clamped - prev.length }, () => ({
            playerName: "",
            nationalId: "",
          })),
        ];
      }
      return prev.slice(0, clamped);
    });
  };

  const handleApplyBulkPlayers = () => {
    const rawLines = bulkText
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean);

    let parsed: PlayerDraftEntry[] = [];
    if (rawLines.length === 1 && rawLines[0].includes(",") && !rawLines[0].includes("|")) {
      parsed = rawLines[0]
        .split(/[,;]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((playerName) => ({ playerName, nationalId: "" }));
    } else {
      parsed = rawLines.map((line) => {
        const parts = line.split(/[,;|\t]+/).map((p) => p.trim());
        return {
          playerName: parts[0] ?? "",
          nationalId: parts[1] ?? "",
        };
      });
    }

    parsed = parsed.filter((p) => p.playerName).slice(0, 32);

    if (parsed.length < 2) {
      setError(
        "Pega al menos 2 participantes (formato: Nombre, Cédula uno por línea)."
      );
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
      prev.map((entry, idx) => ({
        playerName: entry.playerName.trim()
          ? entry.playerName
          : `Jugador ${idx + 1}`,
        nationalId: entry.nationalId.trim()
          ? entry.nationalId
          : String(900000000 + idx + 1).padStart(10, "0"),
      }))
    );
  };

  const mergeServerParticipants = (
    incoming: RegisteredParticipantResult[]
  ) => {
    if (incoming.length === 0) return;

    setPlayers((prev) => {
      const next = prev.map((p) => ({ ...p }));
      const existingNames = new Set(
        next
          .map((p) => p.playerName.trim().toLowerCase())
          .filter(Boolean)
      );
      const existingIds = new Set(
        next
          .map((p) => normalizeNationalId(p.nationalId))
          .filter(Boolean)
      );

      for (const item of incoming) {
        const cleanName = item.playerName.trim();
        const cleanId = item.nationalId.trim();
        const normName = cleanName.toLowerCase();
        const normId = normalizeNationalId(cleanId);

        if (
          existingNames.has(normName) ||
          (normId && existingIds.has(normId))
        ) {
          continue;
        }

        const blankIndex = next.findIndex(
          (p) => !p.playerName.trim() && !p.nationalId.trim()
        );
        if (blankIndex >= 0) {
          next[blankIndex] = { playerName: cleanName, nationalId: cleanId };
        } else if (next.length < 32) {
          next.push({ playerName: cleanName, nationalId: cleanId });
        }

        existingNames.add(normName);
        if (normId) existingIds.add(normId);
      }

      setPlayerCount(next.length);
      return next;
    });
  };

  const fetchServerParticipants = async (targetTournamentId: string) => {
    setSyncingParticipants(true);
    try {
      const res = await fetch(
        `/api/tournaments/${targetTournamentId}/register-participant`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = await res.json();
      setServerRegisteredCount(Number(data.participantCount ?? 0));
      if (Array.isArray(data.participants)) {
        mergeServerParticipants(data.participants);
      }
    } finally {
      setSyncingParticipants(false);
    }
  };

  const handleOpenInviteModal = async () => {
    setError(null);
    let currentId = draftId;
    if (!currentId) {
      if (!validateStep(2)) return;
      setSavingDraft(true);
      try {
        currentId = await persistDraft({
          includeParticipants: false,
          finalizeToDraw: false,
        });
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "No se pudo preparar el torneo para invitar participantes."
        );
        return;
      } finally {
        setSavingDraft(false);
      }
    }

    setInviteModalOpen(true);
    if (currentId) {
      void fetchServerParticipants(currentId);
    }
  };

  const handlePublishNowForInvite = async () => {
    if (!draftId) return;
    setPublishingForInvite(true);
    setError(null);
    try {
      const res = await fetch(`/api/tournaments/${draftId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudo publicar el torneo.");
      }
      setIsPublished(true);
      setDraftSavedNotice("Torneo publicado para inscripciones");
      setTimeout(() => setDraftSavedNotice(null), 2500);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al publicar el torneo."
      );
    } finally {
      setPublishingForInvite(false);
    }
  };

  const handleCopyInviteLink = async () => {
    if (!draftId || typeof window === "undefined") return;
    const url = `${window.location.origin}/registro/${draftId}`;
    await navigator.clipboard.writeText(url);
    setCopiedInviteLink(true);
    setTimeout(() => setCopiedInviteLink(false), 2000);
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
      if (!gameName.trim()) {
        setError("Ingresa el nombre del juego.");
        return false;
      }
      if (stations.some((s) => !s.trim())) {
        setError("Todas las estaciones deben tener nombre.");
        return false;
      }
    }
    if (targetStep >= 3) {
      const cleaned = players.map((p) => ({
        playerName: p.playerName.trim(),
        nationalId: p.nationalId.trim(),
      }));
      if (cleaned.some((p) => !p.playerName)) {
        setError(
          "Completa todos los nombres de los jugadores (o usa Autocompletar)."
        );
        return false;
      }
      if (cleaned.some((p) => !p.nationalId)) {
        setError(
          "Completa el número de cédula de todos los participantes (o usa Autocompletar)."
        );
        return false;
      }
      const uniqueNames = new Set(
        cleaned.map((p) => p.playerName.toLowerCase())
      );
      if (uniqueNames.size !== cleaned.length) {
        setError("Hay nombres de jugadores repetidos. Cada uno debe ser único.");
        return false;
      }
      const uniqueIds = new Set(
        cleaned.map((p) => normalizeNationalId(p.nationalId))
      );
      if (uniqueIds.size !== cleaned.length) {
        setError(
          "Hay números de cédula repetidos. Cada participante debe tener una cédula única."
        );
        return false;
      }
    }
    return true;
  };

  const persistDraft = async (opts: {
    includeParticipants?: boolean;
    finalizeToDraw?: boolean;
  }): Promise<string> => {
    const payload = {
      name: name.trim(),
      gameName: gameName.trim(),
      rulesHtml,
      matchDuration,
      twoLeggedKnockout,
      isPublished,
      teamTierType,
      teamAssignmentMode,
      teamPool: selectedTeams,
      stations: stations.map((s) => s.trim()),
      ...(opts.includeParticipants
        ? {
            participants: players.map((p) => ({
              playerName: p.playerName.trim(),
              nationalId: p.nationalId.trim(),
            })),
          }
        : {}),
      ...(opts.finalizeToDraw ? { finalizeToDraw: true } : {}),
    };

    const url = draftId
      ? `/api/tournaments/${draftId}/draft`
      : "/api/tournaments/draft";
    const method = draftId ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "No se pudo guardar el borrador.");
    }

    const savedId = data.tournament.id as string;
    setDraftId(savedId);
    if (!opts.finalizeToDraw) {
      setDraftSavedNotice("Borrador guardado");
      setTimeout(() => setDraftSavedNotice(null), 2500);
    }
    return savedId;
  };

  const handleGoToStep2 = async () => {
    if (!validateStep(2)) return;
    setSavingDraft(true);
    setError(null);
    try {
      await persistDraft({ includeParticipants: false, finalizeToDraw: false });
      setStep(2);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al guardar el borrador."
      );
    } finally {
      setSavingDraft(false);
    }
  };

  const handleGoToStep3 = async () => {
    if (!validateStep(3)) return;
    setSavingDraft(true);
    setError(null);
    try {
      await persistDraft({ includeParticipants: true, finalizeToDraw: false });
      setStep(3);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al guardar participantes."
      );
    } finally {
      setSavingDraft(false);
    }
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
      if (draftId) {
        const finalizedId = await persistDraft({
          includeParticipants: true,
          finalizeToDraw: true,
        });
        router.push(`/torneos/${finalizedId}`);
        return;
      }

      const res = await fetch("/api/tournaments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          gameName: gameName.trim(),
          rulesHtml,
          matchDuration,
          twoLeggedKnockout,
          isPublished,
          teamTierType,
          teamAssignmentMode,
          participants: players.map((p) => ({
            playerName: p.playerName.trim(),
            nationalId: p.nationalId.trim(),
          })),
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

      {draftSavedNotice && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300">
          <span>{draftSavedNotice} en Neon PostgreSQL</span>
          {draftId && (
            <span className="font-mono text-[10px] text-emerald-400/80">
              ID: {draftId.slice(0, 8)}
            </span>
          )}
        </div>
      )}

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
              <div className="space-y-2">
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
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Nombre del Juego
                </label>
                <Input
                  value={gameName}
                  onChange={(e) => setGameName(e.target.value)}
                  placeholder="Ej: EA SPORTS FC 26, eFootball..."
                />
              </div>

              <div className="space-y-2 sm:col-span-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Reglas del Juego / Torneo (HTML)
                </label>
                <RichHtmlEditor
                  value={rulesHtml}
                  onChange={setRulesHtml}
                  placeholder="Escribe las reglas del torneo (formato HTML enriquecido)..."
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

            <div className="space-y-3 border-t border-slate-800/80 pt-5">
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-4 transition-colors hover:bg-emerald-500/10">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-emerald-500 cursor-pointer"
                />
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-white">
                    Publicar evento en la página inicial
                  </div>
                  <p className="text-xs text-slate-400">
                    Si se marca, este torneo aparecerá públicamente en la pantalla de inicio para que cualquiera vea marcadores, tablas y estadísticas sin iniciar sesión. Si no, quedará guardado como borrador oculto.
                  </p>
                </div>
              </label>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                type="button"
                size="lg"
                disabled={savingDraft}
                onClick={handleGoToStep2}
              >
                {savingDraft
                  ? "Guardando borrador..."
                  : "Siguiente: Participantes"}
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
                  Pega los participantes (uno por línea, opcionalmente con cédula: Nombre, Cédula):
                </p>
                <textarea
                  rows={4}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={"Carlos Mendoza, 0912345678\nMateo López, 0987654321\nLucía Pérez, 1712345678"}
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

            <div className="grid gap-3 md:grid-cols-2">
              {players.map((player, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-800 bg-slate-950/50 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-emerald-400">
                      Participante #{idx + 1}
                    </span>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-[1fr_170px]">
                    <Input
                      value={player.playerName}
                      onChange={(e) => {
                        const copy = [...players];
                        copy[idx] = {
                          ...copy[idx],
                          playerName: e.target.value,
                        };
                        setPlayers(copy);
                      }}
                      placeholder={`Nombres (Jugador ${idx + 1})`}
                      maxLength={60}
                    />
                    <div className="relative">
                      <CreditCard className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                      <Input
                        value={player.nationalId}
                        onChange={(e) => {
                          const copy = [...players];
                          copy[idx] = {
                            ...copy[idx],
                            nationalId: e.target.value,
                          };
                          setPlayers(copy);
                        }}
                        placeholder="Nro. de cédula"
                        maxLength={30}
                        className="pl-8 font-mono text-xs"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep(1)}
              >
                Atrás
              </Button>
              <div className="flex flex-wrap items-center gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  disabled={savingDraft}
                  onClick={handleOpenInviteModal}
                >
                  <UserPlus className="h-4 w-4 text-emerald-400" />
                  Invitar a participantes
                </Button>
                <Button
                  type="button"
                  size="lg"
                  disabled={savingDraft}
                  onClick={handleGoToStep3}
                >
                  {savingDraft
                    ? "Guardando borrador..."
                    : "Siguiente: Bombo de Equipos"}
                </Button>
              </div>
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

            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-xs text-slate-200 hover:border-emerald-500/40">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="h-4 w-4 accent-emerald-500 cursor-pointer"
              />
              <span>
                <strong>Publicar evento en la página inicial</strong> (visible para espectadores sin login)
              </span>
            </label>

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

      <Dialog open={inviteModalOpen} onOpenChange={setInviteModalOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-emerald-400" />
              Invitar a Participantes
            </DialogTitle>
            <DialogDescription>
              Formulario corto de inscripción vinculado al torneo{" "}
              <strong className="text-slate-200">{name}</strong>.
            </DialogDescription>
          </DialogHeader>

          {draftId && (
            <div className="space-y-4">
              {!isPublished ? (
                <div className="space-y-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-sm text-amber-100">
                  <div className="flex items-start gap-2.5">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <div className="space-y-1">
                      <p className="font-bold text-white">
                        El torneo aún no está publicado
                      </p>
                      <p className="text-xs text-amber-200/90 leading-relaxed">
                        Para que los jugadores puedan registrarse como
                        participantes (mediante este formulario o el enlace
                        público), primero debes publicar el evento.
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handlePublishNowForInvite}
                    disabled={publishingForInvite}
                    className="w-full"
                  >
                    <Globe className="h-4 w-4" />
                    {publishingForInvite
                      ? "Publicando evento..."
                      : "Publicar evento ahora para habilitar registro"}
                  </Button>
                </div>
              ) : (
                <>
                  <div className="rounded-xl border border-emerald-500/25 bg-slate-950/70 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                        Enlace público de inscripción
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => fetchServerParticipants(draftId)}
                        disabled={syncingParticipants}
                        className="h-7 px-2 text-xs"
                      >
                        <RefreshCw
                          className={cn(
                            "h-3.5 w-3.5",
                            syncingParticipants && "animate-spin"
                          )}
                        />
                        Sincronizar inscritos
                      </Button>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        readOnly
                        value={
                          typeof window !== "undefined"
                            ? `${window.location.origin}/registro/${draftId}`
                            : `/registro/${draftId}`
                        }
                        className="h-9 font-mono text-xs text-slate-300"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleCopyInviteLink}
                      >
                        {copiedInviteLink ? (
                          <Check className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </Button>
                      <Button asChild variant="outline" size="sm">
                        <a
                          href={`/registro/${draftId}`}
                          target="_blank"
                          rel="noreferrer"
                          title="Abrir formulario en nueva pestaña"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      </Button>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                    <RegisterParticipantForm
                      tournamentId={draftId}
                      tournamentName={name}
                      isPublished={isPublished}
                      status="DRAFT"
                      initialCount={serverRegisteredCount}
                      compact
                      onRegistered={(participant, nextCount) => {
                        setServerRegisteredCount(nextCount);
                        mergeServerParticipants([participant]);
                      }}
                    />
                  </div>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
