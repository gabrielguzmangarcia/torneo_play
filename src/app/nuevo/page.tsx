import Link from "next/link";
import { ArrowLeft, Gamepad2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CreateTournamentWizard } from "@/components/tournament/create-tournament-wizard";

export default function NewTournamentPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-10">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" size="icon">
            <Link href="/" title="Volver">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-400">
              <Gamepad2 className="h-3.5 w-3.5" />
              EA SPORTS FC 26
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white">
              Crear Nuevo Torneo
            </h1>
          </div>
        </div>
      </div>

      <CreateTournamentWizard />
    </main>
  );
}
