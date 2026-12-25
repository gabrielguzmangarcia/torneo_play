import { z } from "zod";

export const createTournamentSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "El nombre del torneo debe tener al menos 2 caracteres.")
      .max(80, "El nombre no puede superar los 80 caracteres."),
    matchDuration: z
      .number()
      .int()
      .min(2, "La duración mínima por tiempo es 2 minutos.")
      .max(20, "La duración máxima por tiempo es 20 minutos."),
    twoLeggedKnockout: z.boolean(),
    teamTierType: z.enum([
      "4_STARS",
      "4_5_STARS",
      "5_STARS",
      "NATIONAL_TEAMS",
      "CUSTOM",
    ]),
    teamAssignmentMode: z.enum(["ON_MATCH", "PRE_DRAW"]).default("ON_MATCH"),
    participants: z
      .array(
        z
          .string()
          .trim()
          .min(1, "Todos los jugadores deben tener nombre.")
          .max(40, "Nombre de jugador demasiado largo.")
      )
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
    const uniquePlayers = new Set(
      data.participants.map((p) => p.toLowerCase())
    );
    if (uniquePlayers.size !== data.participants.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "No puede haber nombres de jugadores duplicados.",
        path: ["participants"],
      });
    }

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
