"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ExternalLink,
  Eye,
  EyeOff,
  Filter,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import type {
  TeamAssignmentMode,
  TeamTierType,
  TournamentStatus,
} from "@/db/schema";
import type {
  PaginatedTournamentsResult,
  TournamentSortField,
} from "@/lib/tournament/service";
import { TIER_LABELS } from "@/lib/tournament/teams";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ResetTournamentDialog } from "./reset-tournament-dialog";

interface TournamentsDataTableProps {
  initialData: PaginatedTournamentsResult;
}

const STATUS_META: Record<
  TournamentStatus,
  { label: string; variant: "gold" | "live" | "default" | "muted" }
> = {
  DRAFT: { label: "Borrador", variant: "muted" },
  DRAW: { label: "En Sorteo", variant: "gold" },
  GROUP_STAGE: { label: "Grupos En Vivo", variant: "live" },
  KNOCKOUT: { label: "Fase Final", variant: "live" },
  COMPLETED: { label: "Finalizado", variant: "default" },
};

const TIER_SHORT: Record<TeamTierType, string> = {
  "4_STARS": "4★ Clubes",
  "4_5_STARS": "4.5★ Clubes",
  "5_STARS": "5★ Élite",
  NATIONAL_TEAMS: "Selecciones",
  CUSTOM: "Personalizado",
};

export function TournamentsDataTable({
  initialData,
}: TournamentsDataTableProps) {
  const [data, setData] = useState<PaginatedTournamentsResult>(initialData);
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<TournamentStatus | "ALL">(
    "ALL"
  );
  const [tierFilter, setTierFilter] = useState<TeamTierType | "ALL">("ALL");
  const [modeFilter, setModeFilter] = useState<TeamAssignmentMode | "ALL">(
    "ALL"
  );
  const [publishedFilter, setPublishedFilter] = useState<
    "ALL" | "PUBLISHED" | "UNPUBLISHED"
  >("ALL");
  const [sortBy, setSortBy] = useState<TournamentSortField>("createdAt");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialData.pageSize || 10);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingPublishId, setTogglingPublishId] = useState<string | null>(
    null
  );
  const [resetTarget, setResetTarget] = useState<{
    id: string;
    name: string;
    hasMatches: boolean;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchTournaments = async (overrides?: {
    q?: string;
    status?: TournamentStatus | "ALL";
    tier?: TeamTierType | "ALL";
    mode?: TeamAssignmentMode | "ALL";
    published?: "ALL" | "PUBLISHED" | "UNPUBLISHED";
    sortBy?: TournamentSortField;
    sortDir?: "asc" | "desc";
    page?: number;
    pageSize?: number;
  }) => {
    const q = (overrides?.q ?? searchInput).trim();
    const nextStatus = overrides?.status ?? statusFilter;
    const nextTier = overrides?.tier ?? tierFilter;
    const nextMode = overrides?.mode ?? modeFilter;
    const nextPublished = overrides?.published ?? publishedFilter;
    const nextSortBy = overrides?.sortBy ?? sortBy;
    const nextSortDir = overrides?.sortDir ?? sortDir;
    const nextPage = overrides?.page ?? page;
    const nextPageSize = overrides?.pageSize ?? pageSize;

    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        pageSize: String(nextPageSize),
        sortBy: nextSortBy,
        sortDir: nextSortDir,
        status: nextStatus,
        tier: nextTier,
        mode: nextMode,
        published: nextPublished,
      });
      if (q) {
        params.set("q", q);
      }

      const res = await fetch(`/api/tournaments?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Error al cargar los torneos.");
      }
      setData(json);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al cargar la tabla."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSearchChange = (value: string) => {
    setSearchInput(value);
    setPage(1);
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }
    searchTimerRef.current = setTimeout(() => {
      void fetchTournaments({ q: value, page: 1 });
    }, 280);
  };

  const handleSort = (field: TournamentSortField) => {
    const nextDir: "asc" | "desc" =
      sortBy === field
        ? sortDir === "asc"
          ? "desc"
          : "asc"
        : field === "name"
          ? "asc"
          : "desc";
    setSortBy(field);
    setSortDir(nextDir);
    setPage(1);
    void fetchTournaments({ sortBy: field, sortDir: nextDir, page: 1 });
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`¿Eliminar definitivamente el torneo "${name}"?`)) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/tournaments/${id}`, { method: "DELETE" });
      if (res.ok) {
        await fetchTournaments();
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleTogglePublish = async (id: string, current: boolean) => {
    setTogglingPublishId(id);
    try {
      const res = await fetch(`/api/tournaments/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: !current }),
      });
      if (res.ok) {
        await fetchTournaments();
      }
    } finally {
      setTogglingPublishId(null);
    }
  };

  const hasActiveFilters =
    Boolean(searchInput.trim()) ||
    statusFilter !== "ALL" ||
    tierFilter !== "ALL" ||
    modeFilter !== "ALL" ||
    publishedFilter !== "ALL";

  const clearFilters = () => {
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }
    setSearchInput("");
    setStatusFilter("ALL");
    setTierFilter("ALL");
    setModeFilter("ALL");
    setPublishedFilter("ALL");
    setPage(1);
    void fetchTournaments({
      q: "",
      status: "ALL",
      tier: "ALL",
      mode: "ALL",
      published: "ALL",
      page: 1,
    });
  };

  const renderSortIcon = (field: TournamentSortField) => {
    if (sortBy !== field) {
      return <ArrowUpDown className="h-3.5 w-3.5 text-slate-600" />;
    }
    return sortDir === "asc" ? (
      <ArrowUp className="h-3.5 w-3.5 text-emerald-400" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-emerald-400" />
    );
  };

  const startRow = data.total === 0 ? 0 : (data.page - 1) * data.pageSize + 1;
  const endRow = Math.min(data.total, data.page * data.pageSize);

  return (
    <div className="space-y-4">
      {/* Toolbar: Search & Filters */}
      <Card className="border-slate-800/90">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Input
                value={searchInput}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Buscar torneo por nombre..."
                className="pl-10 pr-9"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => handleSearchChange("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-500 hover:text-white cursor-pointer"
                  title="Limpiar búsqueda"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Filter dropdowns */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:w-auto lg:flex lg:items-center">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 lg:mr-1">
                <Filter className="h-3.5 w-3.5 text-emerald-400" />
                <span className="lg:hidden">Filtros:</span>
              </div>

              <Select
                value={statusFilter}
                onValueChange={(v) => {
                  const next = v as TournamentStatus | "ALL";
                  setStatusFilter(next);
                  setPage(1);
                  void fetchTournaments({ status: next, page: 1 });
                }}
              >
                <SelectTrigger className="lg:w-44">
                  <SelectValue placeholder="Estado" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos los estados</SelectItem>
                  <SelectItem value="DRAFT">Borrador</SelectItem>
                  <SelectItem value="DRAW">En Sorteo</SelectItem>
                  <SelectItem value="GROUP_STAGE">Grupos En Vivo</SelectItem>
                  <SelectItem value="KNOCKOUT">Fase Final</SelectItem>
                  <SelectItem value="COMPLETED">Finalizado</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={tierFilter}
                onValueChange={(v) => {
                  const next = v as TeamTierType | "ALL";
                  setTierFilter(next);
                  setPage(1);
                  void fetchTournaments({ tier: next, page: 1 });
                }}
              >
                <SelectTrigger className="lg:w-44">
                  <SelectValue placeholder="Categoría" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todas las categorías</SelectItem>
                  {(Object.keys(TIER_LABELS) as TeamTierType[]).map((tier) => (
                    <SelectItem key={tier} value={tier}>
                      {TIER_SHORT[tier]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={modeFilter}
                onValueChange={(v) => {
                  const next = v as TeamAssignmentMode | "ALL";
                  setModeFilter(next);
                  setPage(1);
                  void fetchTournaments({ mode: next, page: 1 });
                }}
              >
                <SelectTrigger className="lg:w-40">
                  <SelectValue placeholder="Asignación" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todas las modalidades</SelectItem>
                  <SelectItem value="ON_MATCH">Al jugar (por partido)</SelectItem>
                  <SelectItem value="PRE_DRAW">Sorteo inicial fijo</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={publishedFilter}
                onValueChange={(v) => {
                  const next = v as "ALL" | "PUBLISHED" | "UNPUBLISHED";
                  setPublishedFilter(next);
                  setPage(1);
                  void fetchTournaments({ published: next, page: 1 });
                }}
              >
                <SelectTrigger className="lg:w-40">
                  <SelectValue placeholder="Visibilidad" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos</SelectItem>
                  <SelectItem value="PUBLISHED">Publicados</SelectItem>
                  <SelectItem value="UNPUBLISHED">Ocultos</SelectItem>
                </SelectContent>
              </Select>

              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={clearFilters}
                >
                  <X className="h-3.5 w-3.5" />
                  Limpiar
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* DataTable */}
      <Card className="overflow-hidden border-slate-800/90">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/70 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="py-3.5 pl-5 pr-3">
                  <button
                    type="button"
                    onClick={() => handleSort("name")}
                    className="inline-flex items-center gap-1.5 hover:text-white cursor-pointer"
                  >
                    Torneo
                    {renderSortIcon("name")}
                  </button>
                </th>
                <th className="py-3.5 px-3">
                  <button
                    type="button"
                    onClick={() => handleSort("status")}
                    className="inline-flex items-center gap-1.5 hover:text-white cursor-pointer"
                  >
                    Estado
                    {renderSortIcon("status")}
                  </button>
                </th>
                <th className="py-3.5 px-3 hidden md:table-cell">
                  Categoría / Modo
                </th>
                <th className="py-3.5 px-3">
                  <button
                    type="button"
                    onClick={() => handleSort("participants")}
                    className="inline-flex items-center gap-1.5 hover:text-white cursor-pointer"
                  >
                    Jugadores / Est.
                    {renderSortIcon("participants")}
                  </button>
                </th>
                <th className="py-3.5 px-3 hidden sm:table-cell">
                  <button
                    type="button"
                    onClick={() => handleSort("progress")}
                    className="inline-flex items-center gap-1.5 hover:text-white cursor-pointer"
                  >
                    Progreso
                    {renderSortIcon("progress")}
                  </button>
                </th>
                <th className="py-3.5 px-3 hidden lg:table-cell">
                  <button
                    type="button"
                    onClick={() => handleSort("createdAt")}
                    className="inline-flex items-center gap-1.5 hover:text-white cursor-pointer"
                  >
                    Creado
                    {renderSortIcon("createdAt")}
                  </button>
                </th>
                <th className="py-3.5 pl-3 pr-5 text-right">Acciones</th>
              </tr>
            </thead>

            <tbody
              className={cn(
                "divide-y divide-slate-800/70 transition-opacity",
                loading && "opacity-60"
              )}
            >
              {data.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center gap-2.5">
                      <Trophy className="h-9 w-9 text-slate-600" />
                      <div className="text-sm font-semibold text-slate-300">
                        {hasActiveFilters
                          ? "No se encontraron torneos con esos filtros"
                          : "Aún no hay torneos creados"}
                      </div>
                      <p className="text-xs text-slate-500">
                        {hasActiveFilters
                          ? "Prueba ajustando la búsqueda o limpiando los filtros activos."
                          : "Crea tu primer torneo de EA SPORTS FC 26 para comenzar."}
                      </p>
                      {hasActiveFilters ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={clearFilters}
                        >
                          Limpiar filtros
                        </Button>
                      ) : (
                        <Button asChild size="sm" className="mt-1">
                          <Link href="/nuevo">
                            <Plus className="h-4 w-4" />
                            Nuevo Torneo
                          </Link>
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                data.items.map((item) => {
                  const {
                    tournament,
                    creatorName,
                    participantCount,
                    stationCount,
                    completedMatches,
                    totalMatches,
                  } = item;
                  const statusMeta = STATUS_META[tournament.status];
                  const pct =
                    totalMatches > 0
                      ? Math.round((completedMatches / totalMatches) * 100)
                      : 0;

                  return (
                    <tr
                      key={tournament.id}
                      className="transition-colors hover:bg-slate-900/60"
                    >
                      <td className="py-3.5 pl-5 pr-3">
                        <Link
                          href={`/torneos/${tournament.id}`}
                          className="font-bold text-white hover:text-emerald-300 transition-colors line-clamp-1"
                        >
                          {tournament.name}
                        </Link>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                          <span className="font-semibold text-emerald-400/90">
                            {tournament.gameName}
                          </span>
                          <span>•</span>
                          <span>{tournament.matchDuration} min/tiempo</span>
                          <span>•</span>
                          <span>
                            {tournament.twoLeggedKnockout
                              ? "Ida/Vuelta"
                              : "Partido único"}
                          </span>
                          {creatorName && (
                            <>
                              <span>•</span>
                              <span>Por {creatorName}</span>
                            </>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1.5">
                          <Badge variant={statusMeta.variant}>
                            {statusMeta.label}
                          </Badge>
                          <button
                            type="button"
                            disabled={togglingPublishId === tournament.id}
                            onClick={() =>
                              handleTogglePublish(
                                tournament.id,
                                tournament.isPublished
                              )
                            }
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors cursor-pointer",
                              tournament.isPublished
                                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                                : "border-slate-700 bg-slate-900 text-slate-400 hover:text-white"
                            )}
                            title="Clic para publicar u ocultar en la página inicial"
                          >
                            {tournament.isPublished ? (
                              <Eye className="h-3 w-3" />
                            ) : (
                              <EyeOff className="h-3 w-3" />
                            )}
                            {tournament.isPublished ? "Publicado" : "Oculto"}
                          </button>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 hidden md:table-cell">
                        <div className="text-xs font-semibold text-slate-200">
                          {TIER_SHORT[tournament.teamTierType]}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {tournament.teamAssignmentMode === "ON_MATCH"
                            ? "Al jugar"
                            : "Sorteo fijo"}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap tabular-nums text-xs text-slate-300">
                        <span className="font-bold text-white">
                          {participantCount}
                        </span>{" "}
                        jug. •{" "}
                        <span className="font-semibold text-sky-300">
                          {stationCount}
                        </span>{" "}
                        est.
                      </td>

                      <td className="py-3.5 px-3 hidden sm:table-cell min-w-[140px]">
                        {totalMatches === 0 ? (
                          <span className="text-xs text-slate-500">
                            Sin fixture aún
                          </span>
                        ) : (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] tabular-nums">
                              <span className="text-slate-300 font-semibold">
                                {completedMatches}/{totalMatches} PJ
                              </span>
                              <span className="text-emerald-400 font-bold">
                                {pct}%
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                              <div
                                className="h-full rounded-full bg-emerald-500 transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3 hidden lg:table-cell whitespace-nowrap text-xs text-slate-400">
                        {new Date(tournament.createdAt).toLocaleDateString(
                          "es-ES",
                          {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          }
                        )}
                      </td>

                      <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Button asChild variant="secondary" size="sm">
                            <Link
                              href={
                                tournament.status === "DRAFT"
                                  ? `/nuevo?draft=${tournament.id}`
                                  : `/torneos/${tournament.id}`
                              }
                            >
                              {tournament.status === "DRAFT"
                                ? "Continuar"
                                : "Abrir"}
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Link>
                          </Button>
                          {tournament.status !== "DRAFT" && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setResetTarget({
                                  id: tournament.id,
                                  name: tournament.name,
                                  hasMatches: totalMatches > 0,
                                })
                              }
                              title="Resetear y volver a la configuración del torneo (sin borrar torneo ni participantes)"
                              className="border-amber-500/35 text-amber-200 hover:bg-amber-500/10"
                            >
                              <RotateCcw className="h-3.5 w-3.5 text-amber-400" />
                              Resetear
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={deletingId === tournament.id}
                            onClick={() =>
                              handleDelete(tournament.id, tournament.name)
                            }
                            title="Eliminar torneo"
                            className="h-8 w-8 text-slate-500 hover:text-red-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-950/60 px-4 py-3 text-xs text-slate-400">
          <div className="flex items-center gap-3">
            <span className="tabular-nums">
              Mostrando <strong className="text-white">{startRow}</strong>–
              <strong className="text-white">{endRow}</strong> de{" "}
              <strong className="text-white">{data.total}</strong> torneos
            </span>

            <div className="flex items-center gap-1.5">
              <span className="hidden sm:inline">Filas:</span>
              <Select
                value={String(pageSize)}
                onValueChange={(v) => {
                  const nextSize = Number(v);
                  setPageSize(nextSize);
                  setPage(1);
                  void fetchTournaments({ pageSize: nextSize, page: 1 });
                }}
              >
                <SelectTrigger className="h-8 w-[70px] text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[5, 10, 20, 50].map((size) => (
                    <SelectItem key={size} value={String(size)}>
                      {size}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-8 w-8"
              disabled={data.page <= 1 || loading}
              onClick={() => {
                setPage(1);
                void fetchTournaments({ page: 1 });
              }}
              title="Primera página"
            >
              <ChevronsLeft className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-8 w-8"
              disabled={data.page <= 1 || loading}
              onClick={() => {
                const next = Math.max(1, data.page - 1);
                setPage(next);
                void fetchTournaments({ page: next });
              }}
              title="Página anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>

            <span className="px-3 font-mono font-semibold text-slate-200 tabular-nums">
              {data.page} / {data.totalPages}
            </span>

            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-8 w-8"
              disabled={data.page >= data.totalPages || loading}
              onClick={() => {
                const next = Math.min(data.totalPages, data.page + 1);
                setPage(next);
                void fetchTournaments({ page: next });
              }}
              title="Página siguiente"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-8 w-8"
              disabled={data.page >= data.totalPages || loading}
              onClick={() => {
                setPage(data.totalPages);
                void fetchTournaments({ page: data.totalPages });
              }}
              title="Última página"
            >
              <ChevronsRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </Card>

      <ResetTournamentDialog
        tournamentId={resetTarget?.id ?? null}
        tournamentName={resetTarget?.name ?? ""}
        hasMatches={resetTarget?.hasMatches ?? false}
        onOpenChange={(open) => {
          if (!open) setResetTarget(null);
        }}
      />
    </div>
  );
}
