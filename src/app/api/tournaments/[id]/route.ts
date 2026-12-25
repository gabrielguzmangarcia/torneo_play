import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, tournaments } from "@/db";
import { requireApiSession } from "@/lib/auth/server";
import { getTournamentSnapshot } from "@/lib/tournament/service";
import { togglePublishSchema } from "@/lib/validators/tournament";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const snapshot = await getTournamentSnapshot(id);
    if (!snapshot) {
      return NextResponse.json(
        { error: "Torneo no encontrado." },
        { status: 404 }
      );
    }
    return NextResponse.json(snapshot);
  } catch (error) {
    console.error("GET /api/tournaments/[id] error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error al cargar el torneo.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = togglePublishSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos." },
        { status: 400 }
      );
    }

    const db = getDb();
    const [updated] = await db
      .update(tournaments)
      .set({ isPublished: parsed.data.isPublished })
      .where(eq(tournaments.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Torneo no encontrado." },
        { status: 404 }
      );
    }

    return NextResponse.json({ tournament: updated });
  } catch (error) {
    console.error("PATCH /api/tournaments/[id] error:", error);
    return NextResponse.json(
      { error: "Error al actualizar publicación del torneo." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const db = getDb();
    const deleted = await db
      .delete(tournaments)
      .where(eq(tournaments.id, id))
      .returning({ id: tournaments.id });

    if (deleted.length === 0) {
      return NextResponse.json(
        { error: "Torneo no encontrado." },
        { status: 404 }
      );
    }
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/tournaments/[id] error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error al eliminar el torneo.",
      },
      { status: 500 }
    );
  }
}
