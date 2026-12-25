"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  CreditCard,
  Lock,
  Trophy,
  UserPlus,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface RegisteredParticipantResult {
  id: string;
  playerName: string;
  nationalId: string;
}

interface RegisterParticipantFormProps {
  tournamentId: string;
  tournamentName: string;
  isPublished: boolean;
  status: string;
  initialCount: number;
  maxParticipants?: number;
  compact?: boolean;
  onRegistered?: (
    participant: RegisteredParticipantResult,
    nextCount: number
  ) => void;
}

export function RegisterParticipantForm({
  tournamentId,
  tournamentName,
  isPublished,
  status,
  initialCount,
  maxParticipants = 32,
  compact = false,
  onRegistered,
}: RegisterParticipantFormProps) {
  const [playerName, setPlayerName] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [localCount, setLocalCount] = useState<number | null>(null);
  const count = localCount ?? initialCount;
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successParticipant, setSuccessParticipant] =
    useState<RegisteredParticipantResult | null>(null);

  const isDraft = status === "DRAFT";
  const isFull = count >= maxParticipants;
  const isOpen = isPublished && isDraft && !isFull;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = playerName.trim();
    const trimmedId = nationalId.trim();

    if (trimmedName.length < 2) {
      setError("Ingresa los nombres del participante (mínimo 2 caracteres).");
      return;
    }
    if (trimmedId.length < 4) {
      setError("Ingresa un número de cédula válido (mínimo 4 caracteres).");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/tournaments/${tournamentId}/register-participant`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            playerName: trimmedName,
            nationalId: trimmedId,
          }),
        }
      );

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudo completar el registro.");
      }

      const registered = data.participant as RegisteredParticipantResult;
      const nextCount = Number(data.participantCount ?? count + 1);
      setLocalCount(nextCount);
      setSuccessParticipant(registered);
      setPlayerName("");
      setNationalId("");
      onRegistered?.(registered, nextCount);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al registrar participante."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!isPublished) {
    return (
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
        <div className="flex items-start gap-3">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div className="space-y-1">
            <p className="font-semibold text-white">
              Torneo aún no publicado
            </p>
            <p className="text-xs text-amber-200/90 leading-relaxed">
              Para que los participantes puedan registrarse en{" "}
              <strong>{tournamentName}</strong>, el evento debe estar publicado.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!isDraft) {
    return (
      <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-4 text-sm text-slate-300 space-y-3">
        <div className="flex items-start gap-3">
          <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <div className="space-y-1">
            <p className="font-semibold text-white">Inscripciones cerradas</p>
            <p className="text-xs text-slate-400">
              Este torneo ya salió de borrador y está en curso o finalizado.
            </p>
          </div>
        </div>
        {!compact && (
          <Button asChild variant="outline" size="sm">
            <Link href={`/torneos/${tournamentId}`}>Ver Torneo en Vivo</Link>
          </Button>
        )}
      </div>
    );
  }

  if (isFull && !successParticipant) {
    return (
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
        Cupo completo ({count}/{maxParticipants} participantes inscritos).
      </div>
    );
  }

  if (successParticipant && !compact) {
    return (
      <div className="space-y-4 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-5 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-white">
            ¡Inscripción confirmada!
          </h3>
          <p className="text-sm text-slate-300">
            <strong className="text-emerald-300">
              {successParticipant.playerName}
            </strong>{" "}
            (C.I.{" "}
            <span className="font-mono">{successParticipant.nationalId}</span>)
            quedó registrado en <strong>{tournamentName}</strong>.
          </p>
          <p className="text-xs text-slate-400">
            Inscritos actuales: {count} / {maxParticipants}
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2 pt-1">
          {count < maxParticipants && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSuccessParticipant(null)}
            >
              <UserPlus className="h-4 w-4" />
              Registrar otro jugador
            </Button>
          )}
          <Button asChild size="sm">
            <Link href={`/torneos/${tournamentId}`}>Ver evento</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5 text-emerald-400" />
          Inscritos registrados:{" "}
          <strong className="text-white tabular-nums">
            {count} / {maxParticipants}
          </strong>
        </span>
        <span className="text-emerald-400 font-semibold">Registro abierto</span>
      </div>

      {successParticipant && compact && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            Registrado: <strong>{successParticipant.playerName}</strong> (C.I.{" "}
            {successParticipant.nationalId})
          </span>
        </div>
      )}

      <div className="space-y-3">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Nombres del Participante
          </label>
          <Input
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            placeholder="Ej. Carlos Mendoza"
            maxLength={60}
            required
            disabled={!isOpen || submitting}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Número de Cédula
          </label>
          <div className="relative">
            <CreditCard className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <Input
              value={nationalId}
              onChange={(e) => setNationalId(e.target.value)}
              placeholder="Ej. 0912345678"
              maxLength={30}
              required
              disabled={!isOpen || submitting}
              className="pl-9 font-mono"
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          {error}
        </div>
      )}

      <Button
        type="submit"
        className="w-full"
        disabled={!isOpen || submitting}
      >
        <UserPlus className="h-4 w-4" />
        {submitting ? "Registrando..." : "Confirmar Inscripción"}
      </Button>
    </form>
  );
}
