import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export type TournamentStatus =
  | "DRAW"
  | "GROUP_STAGE"
  | "KNOCKOUT"
  | "COMPLETED";

export type TeamTierType =
  | "4_STARS"
  | "4_5_STARS"
  | "5_STARS"
  | "NATIONAL_TEAMS"
  | "CUSTOM";

export type TeamAssignmentMode = "ON_MATCH" | "PRE_DRAW";

export type MatchStage = "GROUP" | "QUARTER" | "SEMI" | "FINAL";

export type MatchStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED";

export const tournaments = pgTable("tournaments", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  status: text("status").$type<TournamentStatus>().notNull().default("DRAW"),
  matchDuration: integer("match_duration").notNull().default(5),
  twoLeggedKnockout: boolean("two_legged_knockout").notNull().default(false),
  teamTierType: text("team_tier_type")
    .$type<TeamTierType>()
    .notNull()
    .default("4_5_STARS"),
  teamAssignmentMode: text("team_assignment_mode")
    .$type<TeamAssignmentMode>()
    .notNull()
    .default("PRE_DRAW"),
  teamPool: jsonb("team_pool").$type<string[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const stations = pgTable("stations", {
  id: uuid("id").defaultRandom().primaryKey(),
  tournamentId: uuid("tournament_id")
    .notNull()
    .references(() => tournaments.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const participants = pgTable("participants", {
  id: uuid("id").defaultRandom().primaryKey(),
  tournamentId: uuid("tournament_id")
    .notNull()
    .references(() => tournaments.id, { onDelete: "cascade" }),
  stationId: uuid("station_id").references(() => stations.id, {
    onDelete: "set null",
  }),
  groupName: text("group_name"),
  playerName: text("player_name").notNull(),
  assignedTeam: text("assigned_team"),
  rerollUsed: boolean("reroll_used").notNull().default(false),
});

export const matches = pgTable("matches", {
  id: uuid("id").defaultRandom().primaryKey(),
  tournamentId: uuid("tournament_id")
    .notNull()
    .references(() => tournaments.id, { onDelete: "cascade" }),
  stationId: uuid("station_id").references(() => stations.id, {
    onDelete: "set null",
  }),
  stage: text("stage").$type<MatchStage>().notNull().default("GROUP"),
  groupName: text("group_name"),
  roundNumber: integer("round_number").notNull().default(1),
  leg: integer("leg").notNull().default(1),
  bracketSlot: integer("bracket_slot"),
  homeParticipantId: uuid("home_participant_id").references(
    () => participants.id,
    { onDelete: "cascade" }
  ),
  awayParticipantId: uuid("away_participant_id").references(
    () => participants.id,
    { onDelete: "cascade" }
  ),
  homeTeam: text("home_team"),
  awayTeam: text("away_team"),
  homeScore: integer("home_score"),
  awayScore: integer("away_score"),
  extraTimeWinnerId: uuid("extra_time_winner_id").references(
    () => participants.id,
    { onDelete: "set null" }
  ),
  status: text("status").$type<MatchStatus>().notNull().default("PENDING"),
});

export const tournamentsRelations = relations(tournaments, ({ many }) => ({
  stations: many(stations),
  participants: many(participants),
  matches: many(matches),
}));

export const stationsRelations = relations(stations, ({ one, many }) => ({
  tournament: one(tournaments, {
    fields: [stations.tournamentId],
    references: [tournaments.id],
  }),
  participants: many(participants),
  matches: many(matches),
}));

export const participantsRelations = relations(participants, ({ one }) => ({
  tournament: one(tournaments, {
    fields: [participants.tournamentId],
    references: [tournaments.id],
  }),
  station: one(stations, {
    fields: [participants.stationId],
    references: [stations.id],
  }),
}));

export const matchesRelations = relations(matches, ({ one }) => ({
  tournament: one(tournaments, {
    fields: [matches.tournamentId],
    references: [tournaments.id],
  }),
  station: one(stations, {
    fields: [matches.stationId],
    references: [stations.id],
  }),
  homeParticipant: one(participants, {
    fields: [matches.homeParticipantId],
    references: [participants.id],
  }),
  awayParticipant: one(participants, {
    fields: [matches.awayParticipantId],
    references: [participants.id],
  }),
  extraTimeWinner: one(participants, {
    fields: [matches.extraTimeWinnerId],
    references: [participants.id],
  }),
}));

export type TournamentRow = typeof tournaments.$inferSelect;
export type NewTournamentRow = typeof tournaments.$inferInsert;
export type StationRow = typeof stations.$inferSelect;
export type ParticipantRow = typeof participants.$inferSelect;
export type MatchRow = typeof matches.$inferSelect;
