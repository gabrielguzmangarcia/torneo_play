import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, participants, tournaments } from "@/db";
import { getServerSession } from "@/lib/auth/server";
import { publicRegisterParticipantSchema } from "@/lib/validators/tournament";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_PARTICIPANTS = 32;

function normalizeNationalId(value: string) {
  return value.trim().replace(/[\s-]+/g, "").toLowerCase();
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!UUID_REGEX.test(id)) {
      return NextResponse.json(
        { error: "Torneo no encontrado." },
        { status: 404 }
      );
    }

    const db = getDb();
    const [tournament] = await db
      .select()
      .from(tournaments)
      .where(eq(tournaments.id, id));

    if (!tournament) {
      return NextResponse.json(
        { error: "Torneo no encontrado." },
        { status: 404 }
      );
    }

    const participantRows = await db
      .select()
      .from(participants)
      .where(eq(participants.tournamentId, id));

    const session = await getServerSession();

    return NextResponse.json({
      tournament: {
        id: tournament.id,
        name: tournament.name,
        gameName: tournament.gameName,
        rulesHtml: tournament.rulesHtml,
        matchDuration: tournament.matchDuration,
        twoLeggedKnockout: tournament.twoLeggedKnockout,
        status: tournament.status,
        isPublished: tournament.isPublished,
      },
      participantCount: participantRows.length,
      maxParticipants: MAX_PARTICIPANTS,
      isOpen:
        tournament.isPublished &&
        tournament.status === "DRAFT" &&
        participantRows.length < MAX_PARTICIPANTS,
      participants: session
        ? participantRows.map((p) => ({
            id: p.id,
            playerName: p.playerName,
            nationalId: p.nationalId ?? "",
          }))
        : undefined,
    });
  } catch (error) {
    console.error(
      "GET /api/tournaments/[id]/register-participant error:",
      error
    );
    return NextResponse.json(
      { error: "Error al consultar la inscripción del torneo." },
      { status: 500 }
    );
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!UUID_REGEX.test(id)) {
      return NextResponse.json(
        { error: "Torneo no encontrado." },
        { status: 404 }
      );
    }

    const body = await req.json();
    const parsed = publicRegisterParticipantSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Datos de inscripción inválidos.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const db = getDb();
    const [tournament] = await db
      .select()
      .from(tournaments)
      .where(eq(tournaments.id, id));

    if (!tournament) {
      return NextResponse.json(
        { error: "Torneo no encontrado." },
        { status: 404 }
      );
    }

    if (!tournament.isPublished) {
      return NextResponse.json(
        {
          error:
            "Este torneo aún no está publicado. Debe estar publicado para permitir el registro de participantes.",
        },
        { status: 403 }
      );
    }

    if (tournament.status !== "DRAFT") {
      return NextResponse.json(
        {
          error:
            "Las inscripciones están cerradas porque el torneo ya inició su sorteo o fase de grupos.",
        },
        { status: 400 }
      );
    }

    const existingParticipants = await db
      .select()
      .from(participants)
      .where(eq(participants.tournamentId, id));

    if (existingParticipants.length >= MAX_PARTICIPANTS) {
      return NextResponse.json(
        {
          error: `Se alcanzó el cupo máximo de ${MAX_PARTICIPANTS} participantes para este torneo.`,
        },
        { status: 400 }
      );
    }

    const cleanName = parsed.data.playerName.trim();
    const cleanNationalId = parsed.data.nationalId.trim();
    const normName = cleanName.toLowerCase();
    const normNationalId = normalizeNationalId(cleanNationalId);

    const duplicateName = existingParticipants.some(
      (p) => p.playerName.trim().toLowerCase() === normName
    );
    if (duplicateName) {
      return NextResponse.json(
        { error: "Ya existe un participante inscrito con ese nombre." },
        { status: 409 }
      );
    }

    const duplicateId = existingParticipants.some(
      (p) =>
        p.nationalId &&
        normalizeNationalId(p.nationalId) === normNationalId
    );
    if (duplicateId) {
      return NextResponse.json(
        {
          error:
            "Ese número de cédula ya se encuentra registrado en este torneo.",
        },
        { status: 409 }
      );
    }

    const [created] = await db
      .insert(participants)
      .values({
        tournamentId: id,
        playerName: cleanName,
        nationalId: cleanNationalId,
        rerollUsed: false,
      })
      .returning();

    return NextResponse.json(
      {
        participant: {
          id: created.id,
          playerName: created.playerName,
          nationalId: created.nationalId ?? "",
        },
        participantCount: existingParticipants.length + 1,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error(
      "POST /api/tournaments/[id]/register-participant error:",
      error
    );
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error al registrar al participante.",
      },
      { status: 500 }
    );
  }
}
