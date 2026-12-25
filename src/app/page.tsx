import Link from "next/link";
import {
  Dices,
  Gamepad2,
  Monitor,
  Plus,
  ShieldCheck,
  Trophy,
} from "lucide-react";
import { listTournaments, type TournamentListItem } from "@/lib/tournament/service";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TournamentListCard } from "@/components/tournament/tournament-list-card";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let tournamentsList: TournamentListItem[] = [];
  let dbError: string | null = null;

  try {
    tournamentsList = await listTournaments();
  } catch (err) {
    dbError =
      err instanceof Error
        ? err.message
        : "No se pudo conectar a Neon PostgreSQL.";
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-4 py-8 sm:px-6 sm:py-12">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-emerald-500/25 bg-gradient-to-br from-[#0e172a] via-[#09101d] to-[#081b15] p-6 sm:p-10 shadow-2xl">
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-4">
            <Badge className="px-3 py-1 text-xs">
              <Gamepad2 className="h-3.5 w-3.5" />
              EA SPORTS FC 26 • Edición Torneos Presenciales
            </Badge>
            <h1 className="text-3xl font-black tracking-tight text-white sm:text-5xl leading-[1.1]">
              Organiza torneos caseros{" "}
              <span className="text-emerald-400">como en la Champions.</span>
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Sorteo en vivo con re-roll opcional, reparto automático en PS5 y PC,
              fixture inteligente sin 3 partidos seguidos, tablas con desempate
              directo, mejores terceros y llaves de ida y vuelta.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Button asChild size="lg">
                <Link href="/nuevo">
                  <Plus className="h-5 w-5" />
                  Crear Nuevo Torneo
                </Link>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:w-80 shrink-0">
            {[
              {
                icon: Dices,
                title: "Sorteo & Re-roll",
                desc: "Ruleta visual + 1 cambio por jugador",
              },
              {
                icon: Monitor,
                title: "Multi-Consola",
                desc: "Vista en vivo para TV y celular",
              },
              {
                icon: ShieldCheck,
                title: "Sin Fatiga",
                desc: "Cero rachas de 3 partidos seguidos",
              },
              {
                icon: Trophy,
                title: "Llaves Pro",
                desc: "Ida/vuelta, global y penales",
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-2xl border border-slate-800/90 bg-slate-950/70 p-3.5"
                >
                  <Icon className="mb-2 h-5 w-5 text-emerald-400" />
                  <div className="text-xs font-bold text-white">
                    {feat.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    {feat.desc}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Database Warning (if DATABASE_URL is missing) */}
      {dbError && (
        <Card className="border-amber-500/40 bg-amber-500/10">
          <CardContent className="space-y-2 p-5">
            <h2 className="text-sm font-bold text-amber-300">
              Base de datos Neon PostgreSQL pendiente de configuración
            </h2>
            <p className="text-xs text-amber-100/90">
              {dbError}
            </p>
            <p className="text-xs text-slate-300">
              Configura <code className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-emerald-300">DATABASE_URL</code> en{" "}
              <code className="rounded bg-slate-900 px-1.5 py-0.5 font-mono">.env.local</code> y ejecuta{" "}
              <code className="rounded bg-slate-900 px-1.5 py-0.5 font-mono">npm run db:push</code> para crear las tablas.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Tournaments List */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-white">
              Torneos Recientes
            </h2>
            <p className="text-xs text-slate-400">
              Abre cualquier torneo para proyectarlo en TV o registrar marcadores desde el celular.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/nuevo">
              <Plus className="h-4 w-4" />
              Nuevo
            </Link>
          </Button>
        </div>

        {tournamentsList.length === 0 && !dbError ? (
          <Card className="border-dashed border-slate-800">
            <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <Trophy className="h-10 w-10 text-slate-600" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-300">
                  Aún no hay torneos creados
                </p>
                <p className="text-xs text-slate-500">
                  Crea tu primer torneo de FC 26 y realiza el sorteo en vivo con tus amigos.
                </p>
              </div>
              <Button asChild className="mt-2">
                <Link href="/nuevo">
                  <Plus className="h-4 w-4" />
                  Crear Primer Torneo
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tournamentsList.map((item) => (
              <TournamentListCard key={item.tournament.id} item={item} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
