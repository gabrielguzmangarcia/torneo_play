"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Clock,
  Monitor,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import type { TournamentListItem } from "@/lib/tournament/service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function TournamentListCard({
  item,
  canManage = false,
}: {
  item: TournamentListItem;
  canManage?: boolean;
}) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);

  const {
    tournament,
    participantCount,
    stationCount,
    completedMatches,
    totalMatches,
  } = item;

  const statusMeta = (() => {
    switch (tournament.status) {
      case "DRAFT":
        return tournament.isPublished
          ? { label: "Inscripción Abierta", variant: "live" as const }
          : { label: "Borrador", variant: "muted" as const };
      case "DRAW":
        return { label: "En Sorteo", variant: "gold" as const };
      case "GROUP_STAGE":
        return { label: "Grupos En Vivo", variant: "live" as const };
      case "KNOCKOUT":
        return { label: "Fase Final", variant: "live" as const };
      case "COMPLETED":
        return { label: "Finalizado", variant: "default" as const };
    }
  })();

  const handleDelete = async () => {
    if (!confirm(`¿Eliminar el torneo "${tournament.name}"?`)) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/tournaments/${tournament.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setDeleting(false);
    }
  };

  const targetHref =
    tournament.status === "DRAFT" && canManage
      ? `/nuevo?draft=${tournament.id}`
      : tournament.status === "DRAFT" && tournament.isPublished
        ? `/registro/${tournament.id}`
        : `/torneos/${tournament.id}`;

  return (
    <Card className="group border-slate-800/90 transition-all hover:border-emerald-500/40">
      <CardContent className="flex flex-col justify-between gap-4 p-5">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
            {canManage && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                title="Eliminar torneo"
                className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-red-500/15 hover:text-red-400 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>

          <h3 className="text-lg font-bold text-white group-hover:text-emerald-300 transition-colors line-clamp-1">
            {tournament.name}
          </h3>
          <div className="text-xs font-semibold text-emerald-400/90">
            {tournament.gameName}
          </div>

          <div className="flex flex-wrap gap-3 text-xs text-slate-400">
            <span className="flex items-center gap-1">
              <Users className="h-3.5 w-3.5 text-emerald-400" />
              {participantCount} jug.
            </span>
            <span className="flex items-center gap-1">
              <Monitor className="h-3.5 w-3.5 text-sky-400" />
              {stationCount} est.
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-amber-400" />
              {tournament.matchDuration}m
            </span>
            {totalMatches > 0 && (
              <span className="flex items-center gap-1 tabular-nums">
                <Trophy className="h-3.5 w-3.5 text-slate-500" />
                {completedMatches}/{totalMatches} PJ
              </span>
            )}
          </div>
        </div>

        <Button asChild variant="secondary" className="w-full">
          <Link href={targetHref}>
            {tournament.status === "DRAFT" && canManage
              ? "Continuar Borrador"
              : tournament.status === "DRAFT" && tournament.isPublished
                ? "Inscribirse al Evento"
                : "Ver Evento en Vivo"}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
