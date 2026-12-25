import { z } from "zod";
import { sanitizeTournamentHtml } from "@/lib/sanitize-html";

const rulesHtmlSchema = z
  .preprocess(
    (val) => (typeof val === "string" ? sanitizeTournamentHtml(val) : val),
    z
      .string()
      .max(200000, "Las reglas no pueden superar los 200,000 caracteres.")
  )
  .default("");

export const participantInputSchema = z.preprocess(
  (val) => {
    if (typeof val === "string") {
      return { playerName: val, nationalId: "" };
    }
    return val;
  },
  z.object({
    playerName: z
      .string()
      .trim()
      .min(1, "Todos los jugadores deben tener nombre.")
      .max(60, "Nombre de jugador demasiado largo."),
    nationalId: z
      .string()
      .trim()
      .max(30, "El número de cédula no puede superar 30 caracteres.")
      .default(""),
  })
);

export type ParticipantInput = z.infer<typeof participantInputSchema>;

function validateUniqueParticipants(
  participantsList: ParticipantInput[],
  ctx: z.RefinementCtx
) {
  const seenNames = new Set<string>();
  const seenIds = new Set<string>();

  for (const p of participantsList) {
    const cleanName = p.playerName.trim().toLowerCase();
    if (seenNames.has(cleanName)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "No puede haber nombres de jugadores duplicados.",
        path: ["participants"],
      });
      break;
    }
    seenNames.add(cleanName);

    const cleanId = p.nationalId.trim().toLowerCase();
    if (cleanId) {
      if (seenIds.has(cleanId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "No puede haber números de cédula duplicados.",
          path: ["participants"],
        });
        break;
      }
      seenIds.add(cleanId);
    }
  }
}

export const createTournamentSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "El nombre del torneo debe tener al menos 2 caracteres.")
      .max(80, "El nombre no puede superar los 80 caracteres."),
    gameName: z
      .string()
      .trim()
      .min(1, "Ingresa el nombre del juego.")
      .max(80, "El nombre del juego no puede superar los 80 caracteres.")
      .default("EA SPORTS FC 26"),
    rulesHtml: rulesHtmlSchema,
    matchDuration: z
      .number()
      .int()
      .min(2, "La duración mínima por tiempo es 2 minutos.")
      .max(20, "La duración máxima por tiempo es 20 minutos."),
    twoLeggedKnockout: z.boolean(),
    isPublished: z.boolean().default(false),
    teamTierType: z.enum([
      "4_STARS",
      "4_5_STARS",
      "5_STARS",
      "NATIONAL_TEAMS",
      "CUSTOM",
    ]),
    teamAssignmentMode: z.enum(["ON_MATCH", "PRE_DRAW"]).default("ON_MATCH"),
    participants: z
      .array(participantInputSchema)
      .min(2, "Debe haber al menos 2 participantes.")
      .max(32, "El máximo permitido es de 32 participantes."),
    stations: z
      .array(
        z
          .string()
          .trim()
          .min(1, "Todas las estaciones deben tener nombre.")
          .max(50, "Nombre de estación demasiado largo.")
      )
      .min(1, "Debe haber al menos 1 estación.")
      .max(8, "El máximo permitido es de 8 estaciones."),
    teamPool: z
      .array(z.string().trim().min(1))
      .min(2, "El bombo debe tener al menos 2 equipos."),
  })
  .superRefine((data, ctx) => {
    validateUniqueParticipants(data.participants, ctx);

    const uniqueTeams = new Set(data.teamPool.map((t) => t.toLowerCase()));
    if (
      data.teamAssignmentMode === "PRE_DRAW" &&
      uniqueTeams.size < data.participants.length
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `El bombo necesita al menos ${data.participants.length} equipos únicos (actualmente tiene ${uniqueTeams.size}).`,
        path: ["teamPool"],
      });
    }
  });

export const saveDraftSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "El nombre del torneo debe tener al menos 2 caracteres.")
      .max(80, "El nombre no puede superar los 80 caracteres."),
    gameName: z
      .string()
      .trim()
      .min(1, "Ingresa el nombre del juego.")
      .max(80, "El nombre del juego no puede superar los 80 caracteres.")
      .default("EA SPORTS FC 26"),
    rulesHtml: rulesHtmlSchema,
    matchDuration: z.number().int().min(2).max(20),
    twoLeggedKnockout: z.boolean(),
    isPublished: z.boolean().default(false),
    stations: z
      .array(z.string().trim().min(1, "Todas las estaciones deben tener nombre.").max(50))
      .min(1, "Debe haber al menos 1 estación.")
      .max(8),
    participants: z.array(participantInputSchema).max(32).optional(),
    teamTierType: z
      .enum(["4_STARS", "4_5_STARS", "5_STARS", "NATIONAL_TEAMS", "CUSTOM"])
      .optional(),
    teamAssignmentMode: z.enum(["ON_MATCH", "PRE_DRAW"]).optional(),
    teamPool: z.array(z.string().trim().min(1)).optional(),
    finalizeToDraw: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.participants) {
      validateUniqueParticipants(data.participants, ctx);
    }
  });

export const publicRegisterParticipantSchema = z.object({
  playerName: z
    .string()
    .trim()
    .min(2, "Ingresa tu nombre completo (mínimo 2 caracteres).")
    .max(60, "El nombre no puede superar 60 caracteres."),
  nationalId: z
    .string()
    .trim()
    .min(4, "Ingresa un número de cédula válido (mínimo 4 caracteres).")
    .max(30, "El número de cédula no puede superar 30 caracteres."),
});

export const togglePublishSchema = z.object({
  isPublished: z.boolean(),
});

export const updateTeamPoolSchema = z.object({
  teamPool: z
    .array(z.string().trim().min(1).max(60))
    .min(2, "El bombo debe tener al menos 2 equipos."),
});

export const rerollSchema = z.object({
  participantId: z.string().uuid("ID de participante inválido."),
});

export const updateMatchSchema = z
  .object({
    status: z.enum(["PENDING", "IN_PROGRESS", "COMPLETED"]).optional(),
    homeScore: z.number().int().min(0).max(99).nullable().optional(),
    awayScore: z.number().int().min(0).max(99).nullable().optional(),
    extraTimeWinnerId: z.string().uuid().nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.status === "COMPLETED") {
      if (data.homeScore === null || data.homeScore === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Ingresa el marcador local para finalizar el partido.",
          path: ["homeScore"],
        });
      }
      if (data.awayScore === null || data.awayScore === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Ingresa el marcador visitante para finalizar el partido.",
          path: ["awayScore"],
        });
      }
    }
  });

export type CreateTournamentInput = z.infer<typeof createTournamentSchema>;
export type UpdateMatchInput = z.infer<typeof updateMatchSchema>;
