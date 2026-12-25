import Link from "next/link";
import {
  Dices,
  Gamepad2,
  LogIn,
  Monitor,
  Plus,
  ShieldCheck,
  TableProperties,
  Trophy,
} from "lucide-react";
import { getServerSession } from "@/lib/auth/server";
import {
  listTournamentsPaginated,
  type TournamentListItem,
} from "@/lib/tournament/service";
import { Navbar } from "@/components/layout/navbar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TournamentListCard } from "@/components/tournament/tournament-list-card";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getServerSession();

  let tournamentsList: TournamentListItem[] = [];
  let totalPublished = 0;
  let dbError: string | null = null;

  try {
    const result = await listTournamentsPaginated({
      onlyPublished: true,
      page: 1,
      pageSize: 12,
      sortBy: "createdAt",
      sortDir: "desc",
    });
    tournamentsList = result.items;
    totalPublished = result.total;
  } catch (err) {
    dbError =
      err instanceof Error
        ? err.message
        : "No se pudo conectar a Neon PostgreSQL.";
  }

  return (
    <>
      <Navbar user={user} />
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-4 py-8 sm:px-6 sm:py-10">
        {/* Hero Banner */}
        <section className="relative overflow-hidden rounded-3xl border border-emerald-500/25 bg-gradient-to-br from-[#0e172a] via-[#09101d] to-[#081b15] p-6 sm:p-10 shadow-2xl">
          <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl space-y-4">
              <Badge className="px-3 py-1 text-xs">
                <Gamepad2 className="h-3.5 w-3.5" />
                EA SPORTS FC 26 • Torneos y Eventos en Vivo
              </Badge>
              <h1 className="text-3xl font-black tracking-tight text-white sm:text-5xl leading-[1.1]">
                Sigue tus torneos presenciales{" "}
                <span className="text-emerald-400">en tiempo real.</span>
              </h1>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                Consulta marcadores en vivo por consola, tablas de posiciones,
                mejores terceros y llaves eliminatorias al instante desde el
                celular o TV. Los organizadores inician sesión para crear eventos
                y registrar marcadores.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                {user ? (
                  <>
                    <Button asChild size="lg">
                      <Link href="/nuevo">
                        <Plus className="h-5 w-5" />
                        Crear Nuevo Torneo
                      </Link>
                    </Button>
                    <Button asChild variant="outline" size="lg">
                      <Link href="/torneos">
                        <TableProperties className="h-5 w-5" />
                        Administrar Torneos
                      </Link>
                    </Button>
                  </>
                ) : (
                  <Button asChild size="lg">
                    <Link href="/login">
                      <LogIn className="h-5 w-5" />
                      Iniciar Sesión (Organizador)
                    </Link>
                  </Button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:w-80 shrink-0">
              {[
                {
                  icon: Dices,
                  title: "Sorteo Flexible",
                  desc: "En el partido o desde el inicio",
                },
                {
                  icon: Monitor,
                  title: "Multi-Consola",
                  desc: "Vista en vivo para TV y celular",
                },
                {
                  icon: ShieldCheck,
                  title: "Tablas y Stats",
                  desc: "Acceso libre para espectadores",
                },
                {
                  icon: Trophy,
                  title: "Llaves & Podio",
                  desc: "Ida/vuelta y diplomas en PDF",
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

        {/* Database Warning */}
        {dbError && (
          <Card className="border-amber-500/40 bg-amber-500/10">
            <CardContent className="space-y-2 p-5">
              <h2 className="text-sm font-bold text-amber-300">
                Base de datos Neon PostgreSQL pendiente de configuración
              </h2>
              <p className="text-xs text-amber-100/90">{dbError}</p>
            </CardContent>
          </Card>
        )}

        {/* Published Events */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-extrabold text-white">
                Eventos Publicados ({totalPublished})
              </h2>
              <p className="text-xs text-slate-400">
                Selecciona cualquier evento para ver marcadores, posiciones, llaves y estadísticas en vivo.
              </p>
            </div>
            {user && (
              <div className="flex gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link href="/torneos">
                    <TableProperties className="h-4 w-4" />
                    Ver Borradores y DataTable
                  </Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/nuevo">
                    <Plus className="h-4 w-4" />
                    Nuevo
                  </Link>
                </Button>
              </div>
            )}
          </div>

          {tournamentsList.length === 0 && !dbError ? (
            <Card className="border-dashed border-slate-800">
              <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                <Trophy className="h-10 w-10 text-slate-600" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-300">
                    Aún no hay eventos publicados
                  </p>
                  <p className="text-xs text-slate-500">
                    {user
                      ? "Crea un torneo y marca la opción \"Publicar evento\" para mostrarlo aquí."
                      : "Cuando un organizador publique un torneo, aparecerá aquí para seguirlo en vivo."}
                  </p>
                </div>
                {user ? (
                  <Button asChild className="mt-2">
                    <Link href="/nuevo">
                      <Plus className="h-4 w-4" />
                      Crear Primer Torneo
                    </Link>
                  </Button>
                ) : (
                  <Button asChild variant="outline" className="mt-2">
                    <Link href="/login">
                      <LogIn className="h-4 w-4" />
                      Iniciar Sesión como Organizador
                    </Link>
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {tournamentsList.map((item) => (
                <TournamentListCard
                  key={item.tournament.id}
                  item={item}
                  canManage={Boolean(user)}
                />
              ))}
            </div>
          )}
        </section>
      </main>
    </>
  );
}
