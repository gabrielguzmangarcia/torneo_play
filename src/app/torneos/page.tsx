import Link from "next/link";
import { Plus, TableProperties } from "lucide-react";
import { requireServerSession } from "@/lib/auth/server";
import { listTournamentsPaginated } from "@/lib/tournament/service";
import { Navbar } from "@/components/layout/navbar";
import { Button } from "@/components/ui/button";
import { TournamentsDataTable } from "@/components/tournament/tournaments-datatable";

export const dynamic = "force-dynamic";

export default async function TournamentsListPage() {
  const user = await requireServerSession();

  const initialData = await listTournamentsPaginated({
    page: 1,
    pageSize: 10,
    sortBy: "createdAt",
    sortDir: "desc",
  });

  return (
    <>
      <Navbar user={user} />
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
              <TableProperties className="h-4 w-4" />
              Catálogo de Torneos
            </div>
            <h1 className="mt-1 text-2xl sm:text-3xl font-black text-white">
              Torneos Creados
            </h1>
            <p className="text-xs sm:text-sm text-slate-400">
              Busca, filtra por estado o categoría y administra todos tus torneos de FC 26.
            </p>
          </div>

          <Button asChild size="lg">
            <Link href="/nuevo">
              <Plus className="h-4 w-4" />
              Crear Torneo
            </Link>
          </Button>
        </div>

        <TournamentsDataTable initialData={initialData} />
      </main>
    </>
  );
}
