import Link from "next/link";
import { ArrowLeft, Gamepad2 } from "lucide-react";
import { requireServerSession } from "@/lib/auth/server";
import { getTournamentDraftData } from "@/lib/tournament/service";
import { Navbar } from "@/components/layout/navbar";
import { Button } from "@/components/ui/button";
import { CreateTournamentWizard } from "@/components/tournament/create-tournament-wizard";

export const dynamic = "force-dynamic";

export default async function NewTournamentPage({
  searchParams,
}: {
  searchParams: Promise<{ draft?: string }>;
}) {
  const user = await requireServerSession();
  const params = await searchParams;

  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const initialDraft =
    params.draft && uuidRegex.test(params.draft)
      ? await getTournamentDraftData(params.draft)
      : null;

  return (
    <>
      <Navbar user={user} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-10">
        <div className="mb-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button asChild variant="outline" size="icon">
              <Link href="/torneos" title="Volver al listado">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-400">
                <Gamepad2 className="h-3.5 w-3.5" />
                {initialDraft ? "Continuar Borrador" : "Nuevo Evento / Torneo"}
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-white">
                {initialDraft ? initialDraft.name : "Crear Nuevo Torneo"}
              </h1>
            </div>
          </div>
        </div>

        <CreateTournamentWizard initialDraft={initialDraft} />
      </main>
    </>
  );
}
