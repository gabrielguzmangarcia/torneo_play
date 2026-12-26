"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Award,
  BookOpen,
  Check,
  Clock,
  Eye,
  EyeOff,
  Gamepad2,
  LogIn,
  Monitor,
  Radio,
  RefreshCw,
  RotateCcw,
  Share2,
  Table2,
  Trophy,
  Tv,
} from "lucide-react";
import type { MatchRow } from "@/db/schema";
import { sanitizeTournamentHtml } from "@/lib/sanitize-html";
import type { TournamentSnapshot } from "@/lib/tournament/service";
import {
  computePodiumDiplomas,
  type PodiumPlace,
} from "@/lib/tournament/diploma";
import { TIER_LABELS } from "@/lib/tournament/teams";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DrawCeremony } from "./draw-ceremony";
import { LiveStationsView } from "./live-stations-view";
import { StandingsView } from "./standings-view";
import { KnockoutBracketView } from "./knockout-bracket-view";
import { ScoreModal } from "./score-modal";
import { ChampionDiplomaModal } from "./champion-diploma-modal";
import { ResetTournamentDialog } from "./reset-tournament-dialog";

interface TournamentDashboardProps {
  initialSnapshot: TournamentSnapshot;
  isAuthenticated: boolean;
}

export function TournamentDashboard({
  initialSnapshot,
  isAuthenticated,
}: TournamentDashboardProps) {
  const [snapshot, setSnapshot] = useState<TournamentSnapshot>(initialSnapshot);
  const [activeTab, setActiveTab] = useState<string>(() =>
    initialSnapshot.tournament.status === "KNOCKOUT" ||
    initialSnapshot.tournament.status === "COMPLETED"
      ? "bracket"
      : "live"
  );
  const [tvMode, setTvMode] = useState(false);
  const [autoSync, setAutoSync] = useState(true);
  const [copied, setCopied] = useState(false);

  // Score modal state
  const [editingMatch, setEditingMatch] = useState<MatchRow | null>(null);
  const [partnerLegMatch, setPartnerLegMatch] = useState<MatchRow | null>(null);
  const [diplomaOpen, setDiplomaOpen] = useState(false);
  const [diplomaPlace, setDiplomaPlace] = useState<PodiumPlace>(1);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [togglingPublish, setTogglingPublish] = useState(false);

  const handleTogglePublish = async () => {
    if (!isAuthenticated) return;
    setTogglingPublish(true);
    try {
      const nextPub = !snapshot.tournament.isPublished;
      const res = await fetch(`/api/tournaments/${snapshot.tournament.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: nextPub }),
      });
      if (res.ok) {
        setSnapshot((prev) => ({
          ...prev,
          tournament: { ...prev.tournament, isPublished: nextPub },
        }));
      }
    } finally {
      setTogglingPublish(false);
    }
  };

  const sanitizedRulesHtml = useMemo(
    () => sanitizeTournamentHtml(snapshot.tournament.rulesHtml ?? ""),
    [snapshot.tournament.rulesHtml]
  );

  const podiumDiplomas = useMemo(
    () => computePodiumDiplomas(snapshot),
    [snapshot]
  );
  const championDiploma = podiumDiplomas.find((d) => d.place === 1) ?? null;

  const handleOpenDiploma = (place: PodiumPlace = 1) => {
    setDiplomaPlace(place);
    setDiplomaOpen(true);
  };

  const participantsById = useMemo(
    () => new Map(snapshot.participants.map((p) => [p.id, p])),
    [snapshot.participants]
  );

  const stationsById = useMemo(
    () => new Map(snapshot.stations.map((s) => [s.id, s])),
    [snapshot.stations]
  );

  const refreshSnapshot = useCallback(async () => {
    try {
      const res = await fetch(`/api/tournaments/${snapshot.tournament.id}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const next: TournamentSnapshot = await res.json();
      setSnapshot(next);
    } catch {
      // Ignore transient network errors on background poll
    }
  }, [snapshot.tournament.id]);

  useEffect(() => {
    if (!autoSync || editingMatch) return;
    const timer = setInterval(refreshSnapshot, 5000);
    return () => clearInterval(timer);
  }, [autoSync, editingMatch, refreshSnapshot]);

  const handleSaveMatch = async (payload: {
    matchId: string;
    status: "PENDING" | "IN_PROGRESS" | "COMPLETED";
    homeScore: number | null;
    awayScore: number | null;
    extraTimeWinnerId: string | null;
  }) => {
    const res = await fetch(
      `/api/tournaments/${snapshot.tournament.id}/matches/${payload.matchId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: payload.status,
          homeScore: payload.homeScore,
          awayScore: payload.awayScore,
          extraTimeWinnerId: payload.extraTimeWinnerId,
        }),
      }
    );

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Error al guardar el partido.");
    }
    setSnapshot(data);
  };

  const handleQuickStartMatch = async (match: MatchRow) => {
    await handleSaveMatch({
      matchId: match.id,
      status: "IN_PROGRESS",
      homeScore: match.homeScore,
      awayScore: match.awayScore,
      extraTimeWinnerId: match.extraTimeWinnerId,
    });
  };

  const handleOpenScoreModal = (match: MatchRow, partnerLeg: MatchRow | null = null) => {
    if (!isAuthenticated) return;
    if (match.stage !== "GROUP" && !partnerLeg && snapshot.tournament.twoLeggedKnockout) {
      const foundPartner =
        snapshot.matches.find(
          (m) =>
            m.stage === match.stage &&
            m.bracketSlot === match.bracketSlot &&
            m.id !== match.id
        ) ?? null;
      setPartnerLegMatch(foundPartner);
    } else {
      setPartnerLegMatch(partnerLeg);
    }
    setEditingMatch(match);
  };

  const handleGenerateKnockout = async () => {
    const res = await fetch(
      `/api/tournaments/${snapshot.tournament.id}/knockout`,
      { method: "POST" }
    );
    const data = await res.json();
    if (res.ok) {
      setSnapshot(data);
      setActiveTab("bracket");
    }
  };

  const handleAssignMatchTeams = async (matchId: string) => {
    const res = await fetch(
      `/api/tournaments/${snapshot.tournament.id}/matches/${matchId}/assign-teams`,
      { method: "POST" }
    );
    const data: TournamentSnapshot & { error?: string } = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "No se pudieron asignar los equipos.");
    }
    setSnapshot(data);
    setEditingMatch((prev) =>
      prev && prev.id === matchId
        ? (data.matches.find((m) => m.id === matchId) ?? prev)
        : prev
    );
  };

  const handleSimulateStage = async () => {
    const res = await fetch(
      `/api/tournaments/${snapshot.tournament.id}/simulate`,
      { method: "POST" }
    );
    const data: TournamentSnapshot & { error?: string } = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "No se pudieron simular los partidos.");
    }
    setSnapshot(data);
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const statusBadge = (() => {
    switch (snapshot.tournament.status) {
      case "DRAFT":
        return <Badge variant="muted">Borrador</Badge>;
      case "DRAW":
        return <Badge variant="gold">En Sorteo</Badge>;
      case "GROUP_STAGE":
        return (
          <Badge variant="live">
            <Radio className="h-3 w-3 animate-broadcast" />
            Fase de Grupos En Vivo
          </Badge>
        );
      case "KNOCKOUT":
        return (
          <Badge variant="live">
            <Trophy className="h-3 w-3" />
            Fase Final En Vivo
          </Badge>
        );
      case "COMPLETED":
        return <Badge variant="gold">Torneo Finalizado</Badge>;
    }
  })();

  const activeMatches = useMemo(() => {
    if (snapshot.tournament.status === "GROUP_STAGE") {
      return snapshot.matches.filter((m) => m.stage === "GROUP");
    }
    return snapshot.matches.filter((m) => m.stage !== "GROUP");
  }, [snapshot.matches, snapshot.tournament.status]);

  return (
    <div
      className={cn(
        "min-h-screen w-full transition-all",
        tvMode ? "px-4 py-4 sm:px-8" : "mx-auto max-w-7xl px-4 py-6 sm:px-6"
      )}
    >
      {/* Top Broadcast Header */}
      <header className="mb-6 flex flex-col gap-4 rounded-2xl border border-slate-800/90 bg-[#0d1322]/90 p-4 sm:p-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {!tvMode && (
              <Button asChild variant="outline" size="icon" className="shrink-0">
                <Link href="/" title="Volver al inicio">
                  <ArrowLeft className="h-4 w-4" />
                </Link>
              </Button>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                {statusBadge}
                <Badge variant="default">
                  <Gamepad2 className="h-3 w-3" />
                  {snapshot.tournament.gameName}
                </Badge>
                <Badge variant="secondary">
                  <Clock className="h-3 w-3" />
                  {snapshot.tournament.matchDuration} min / tiempo
                </Badge>
                <Badge variant="secondary" className="hidden sm:inline-flex">
                  {TIER_LABELS[snapshot.tournament.teamTierType]}
                </Badge>
              </div>
              <h1 className="mt-1.5 truncate text-xl sm:text-2xl font-black tracking-tight text-white">
                {snapshot.tournament.name}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAuthenticated ? (
              <Button
                type="button"
                variant={snapshot.tournament.isPublished ? "default" : "outline"}
                size="sm"
                disabled={togglingPublish}
                onClick={handleTogglePublish}
                title={
                  snapshot.tournament.isPublished
                    ? "Visible en página inicial (clic para ocultar)"
                    : "Oculto (clic para publicar en página inicial)"
                }
              >
                {snapshot.tournament.isPublished ? (
                  <Eye className="h-3.5 w-3.5" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5" />
                )}
                {snapshot.tournament.isPublished ? "Publicado" : "Oculto"}
              </Button>
            ) : (
              <Button asChild size="sm">
                <Link href={`/login?next=/torneos/${snapshot.tournament.id}`}>
                  <LogIn className="h-3.5 w-3.5" />
                  Iniciar sesión para editar
                </Link>
              </Button>
            )}

            {isAuthenticated && snapshot.tournament.status !== "DRAFT" && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setResetDialogOpen(true)}
                title="Resetear torneo y volver a la configuración sin borrar participantes ni estaciones"
                className="border-amber-500/40 text-amber-200 hover:bg-amber-500/10"
              >
                <RotateCcw className="h-3.5 w-3.5 text-amber-400" />
                <span>Resetear y configurar</span>
              </Button>
            )}

            {sanitizedRulesHtml && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRulesOpen(true)}
              >
                <BookOpen className="h-3.5 w-3.5 text-emerald-400" />
                Reglas
              </Button>
            )}

            {podiumDiplomas.length > 0 && (
              <Button
                type="button"
                variant="gold"
                size="sm"
                onClick={() => handleOpenDiploma(1)}
              >
                <Award className="h-3.5 w-3.5" />
                Diplomas Podio
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAutoSync((v) => !v)}
              title="Sincronización automática cada 5 segundos"
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", autoSync && "text-emerald-400")}
              />
              <span className="hidden sm:inline">
                {autoSync ? "Auto-Sync ON" : "Auto-Sync OFF"}
              </span>
            </Button>

            <Button
              type="button"
              variant={tvMode ? "default" : "outline"}
              size="sm"
              onClick={() => setTvMode((v) => !v)}
            >
              <Tv className="h-3.5 w-3.5" />
              {tvMode ? "Salir Modo TV" : "Modo TV"}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyShareLink}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Share2 className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {copied ? "Copiado" : "Compartir"}
              </span>
            </Button>
          </div>
        </div>
      </header>

      {/* Phase Content */}
      {snapshot.tournament.status === "DRAW" ||
      snapshot.tournament.status === "DRAFT" ? (
        <DrawCeremony
          snapshot={snapshot}
          onSnapshotUpdate={setSnapshot}
          canEdit={isAuthenticated}
          onRequestReset={() => setResetDialogOpen(true)}
        />
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <TabsList className="w-full sm:w-auto overflow-x-auto">
              <TabsTrigger value="live" className="flex-1 sm:flex-initial">
                <Monitor className="h-4 w-4" />
                Consolas en Vivo
              </TabsTrigger>
              <TabsTrigger value="standings" className="flex-1 sm:flex-initial">
                <Table2 className="h-4 w-4" />
                Tablas y Clasificación
              </TabsTrigger>
              <TabsTrigger value="bracket" className="flex-1 sm:flex-initial">
                <Trophy className="h-4 w-4" />
                Fase Final
              </TabsTrigger>
            </TabsList>

            {isAuthenticated &&
              snapshot.tournament.status === "GROUP_STAGE" &&
              snapshot.qualification.allGroupMatchesCompleted && (
                <Button
                  type="button"
                  size="sm"
                  variant="gold"
                  onClick={handleGenerateKnockout}
                >
                  <Trophy className="h-4 w-4" />
                  Generar Fase Final
                </Button>
              )}
          </div>

          <TabsContent value="live">
            <LiveStationsView
              stations={snapshot.stations}
              matches={activeMatches}
              participantsById={participantsById}
              twoLeggedKnockout={snapshot.tournament.twoLeggedKnockout}
              teamAssignmentMode={snapshot.tournament.teamAssignmentMode}
              canEdit={isAuthenticated}
              onOpenScoreModal={(m) => handleOpenScoreModal(m)}
              onQuickStartMatch={handleQuickStartMatch}
              onAssignMatchTeams={handleAssignMatchTeams}
              onSimulateStage={handleSimulateStage}
            />
          </TabsContent>

          <TabsContent value="standings">
            <StandingsView
              snapshot={snapshot}
              canEdit={isAuthenticated}
              onSnapshotUpdate={setSnapshot}
              onGoToBracket={() => setActiveTab("bracket")}
            />
          </TabsContent>

          <TabsContent value="bracket">
            <KnockoutBracketView
              ties={snapshot.knockoutTies}
              twoLeggedKnockout={snapshot.tournament.twoLeggedKnockout}
              teamAssignmentMode={snapshot.tournament.teamAssignmentMode}
              participantsById={participantsById}
              stationsById={stationsById}
              championId={snapshot.championId}
              championTeam={championDiploma?.teamName ?? null}
              podiumDiplomas={podiumDiplomas}
              allGroupMatchesCompleted={
                snapshot.qualification.allGroupMatchesCompleted
              }
              tournamentStatus={snapshot.tournament.status}
              canEdit={isAuthenticated}
              onGenerateKnockout={handleGenerateKnockout}
              onOpenScoreModal={(m, partner) => handleOpenScoreModal(m, partner)}
              onAssignMatchTeams={handleAssignMatchTeams}
              onOpenDiploma={handleOpenDiploma}
            />
          </TabsContent>
        </Tabs>
      )}

      {/* Rules Dialog */}
      <Dialog open={rulesOpen} onOpenChange={setRulesOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <Badge variant="default">
                <Gamepad2 className="h-3 w-3" />
                {snapshot.tournament.gameName}
              </Badge>
            </div>
            <DialogTitle className="pt-1 text-xl">
              Reglas del Torneo
            </DialogTitle>
            <DialogDescription>
              {snapshot.tournament.name}
            </DialogDescription>
          </DialogHeader>
          <div
            className="max-h-[60vh] overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-sm text-slate-200 leading-relaxed [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-emerald-300 [&_h2]:mb-2 [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-emerald-300 [&_h3]:mt-3 [&_h3]:mb-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-2 [&_li]:my-1 [&_p]:my-1.5 [&_strong]:text-white [&_b]:text-white [&_a]:text-emerald-400 [&_a]:underline"
            dangerouslySetInnerHTML={{ __html: sanitizedRulesHtml }}
          />
        </DialogContent>
      </Dialog>

      {/* Champion & Podium Diplomas Modal */}
      <ChampionDiplomaModal
        open={diplomaOpen}
        onOpenChange={setDiplomaOpen}
        diplomas={podiumDiplomas}
        initialPlace={diplomaPlace}
      />

      {/* Score Recording Modal */}
      <ScoreModal
        open={Boolean(editingMatch)}
        onOpenChange={(open) => {
          if (!open) {
            setEditingMatch(null);
            setPartnerLegMatch(null);
          }
        }}
        match={editingMatch}
        participantsById={participantsById}
        stationName={
          editingMatch?.stationId
            ? stationsById.get(editingMatch.stationId)?.name
            : undefined
        }
        twoLeggedKnockout={snapshot.tournament.twoLeggedKnockout}
        teamAssignmentMode={snapshot.tournament.teamAssignmentMode}
        partnerLegMatch={partnerLegMatch}
        onSave={handleSaveMatch}
        onAssignMatchTeams={handleAssignMatchTeams}
      />

      {/* Reset to Draft for Parameter Editing */}
      <ResetTournamentDialog
        tournamentId={resetDialogOpen ? snapshot.tournament.id : null}
        tournamentName={snapshot.tournament.name}
        hasMatches={snapshot.matches.length > 0}
        onOpenChange={setResetDialogOpen}
      />
    </div>
  );
}
