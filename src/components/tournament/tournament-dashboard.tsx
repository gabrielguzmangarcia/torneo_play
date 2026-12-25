"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Clock,
  Monitor,
  Radio,
  RefreshCw,
  Share2,
  Table2,
  Trophy,
  Tv,
} from "lucide-react";
import type { MatchRow } from "@/db/schema";
import type { TournamentSnapshot } from "@/lib/tournament/service";
import { TIER_LABELS } from "@/lib/tournament/teams";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DrawCeremony } from "./draw-ceremony";
import { LiveStationsView } from "./live-stations-view";
import { StandingsView } from "./standings-view";
import { KnockoutBracketView } from "./knockout-bracket-view";
import { ScoreModal } from "./score-modal";

interface TournamentDashboardProps {
  initialSnapshot: TournamentSnapshot;
}

export function TournamentDashboard({
  initialSnapshot,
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
      {snapshot.tournament.status === "DRAW" ? (
        <DrawCeremony snapshot={snapshot} onSnapshotUpdate={setSnapshot} />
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

            {snapshot.tournament.status === "GROUP_STAGE" &&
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
              onOpenScoreModal={(m) => handleOpenScoreModal(m)}
              onQuickStartMatch={handleQuickStartMatch}
              onAssignMatchTeams={handleAssignMatchTeams}
            />
          </TabsContent>

          <TabsContent value="standings">
            <StandingsView
              snapshot={snapshot}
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
              allGroupMatchesCompleted={
                snapshot.qualification.allGroupMatchesCompleted
              }
              tournamentStatus={snapshot.tournament.status}
              onGenerateKnockout={handleGenerateKnockout}
              onOpenScoreModal={(m, partner) => handleOpenScoreModal(m, partner)}
              onAssignMatchTeams={handleAssignMatchTeams}
            />
          </TabsContent>
        </Tabs>
      )}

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
    </div>
  );
}
