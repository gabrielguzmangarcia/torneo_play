"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface ResetTournamentDialogProps {
  tournamentId: string | null;
  tournamentName: string;
  hasMatches: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ResetTournamentDialog({
  tournamentId,
  tournamentName,
  hasMatches,
  onOpenChange,
}: ResetTournamentDialogProps) {
  const router = useRouter();
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirmReset = async () => {
    if (!tournamentId) return;
    setResetting(true);
    setError(null);

    try {
      const res = await fetch(`/api/tournaments/${tournamentId}/reset`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.error || "No se pudo reiniciar el torneo para edición."
        );
      }
      onOpenChange(false);
      router.push(data.redirectTo || `/nuevo?draft=${tournamentId}`);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Error inesperado al reiniciar el torneo."
      );
      setResetting(false);
    }
  };

  return (
    <Dialog
      open={Boolean(tournamentId)}
      onOpenChange={(open) => {
        if (!resetting) {
          setError(null);
          onOpenChange(open);
        }
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-amber-300">
            <RotateCcw className="h-5 w-5" />
            Reiniciar torneo para editar parámetros
          </DialogTitle>
          <DialogDescription>
            Torneo: <strong className="text-white">{tournamentName}</strong>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 text-xs leading-relaxed text-slate-300">
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-emerald-100">
            <p className="font-semibold text-emerald-300">
              No se borrará tu torneo:
            </p>
            <p className="mt-1">
              Se conservarán intactos el evento, su enlace de registro, las
              estaciones, todos los participantes (nombres y cédulas), el bombo
              de equipos y las reglas.
            </p>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-amber-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <p>
              El torneo volverá al editor en estado <strong>Borrador</strong>{" "}
              para que modifiques cualquier parámetro.{" "}
              {hasMatches
                ? "Los grupos, equipos sorteados y partidos/marcadores generados hasta ahora se reiniciarán para realizar un nuevo sorteo limpio."
                : "La asignación previa de sorteo se reiniciará para volver a sortear."}
            </p>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-rose-200">
              {error}
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={resetting}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant="gold"
            onClick={handleConfirmReset}
            disabled={resetting}
          >
            <RotateCcw className="h-4 w-4" />
            {resetting ? "Abriendo editor..." : "Sí, editar parámetros"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
