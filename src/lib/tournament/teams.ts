import type { TeamTierType } from "@/db/schema";

export interface TeamCatalogItem {
  name: string;
  shortName: string;
  league: string;
  tier: Exclude<TeamTierType, "CUSTOM">;
  stars: number;
  primaryColor: string;
  secondaryColor: string;
}

export const FC26_4_5_STAR_TEAMS: TeamCatalogItem[] = [
  {
    name: "Chelsea",
    shortName: "CHE",
    league: "Premier League",
    tier: "4_5_STARS",
    stars: 4.5,
    primaryColor: "#034694",
    secondaryColor: "#DBA111",
  },
  {
    name: "Newcastle",
    shortName: "NEW",
    league: "Premier League",
    tier: "4_5_STARS",
    stars: 4.5,
    primaryColor: "#241F20",
    secondaryColor: "#FFFFFF",
  },
  {
    name: "Tottenham",
    shortName: "TOT",
    league: "Premier League",
    tier: "4_5_STARS",
    stars: 4.5,
    primaryColor: "#132257",
    secondaryColor: "#FFFFFF",
  },
  {
    name: "Aston Villa",
    shortName: "AVL",
    league: "Premier League",
    tier: "4_5_STARS",
    stars: 4.5,
    primaryColor: "#670E36",
    secondaryColor: "#95BFE5",
  },
  {
    name: "Man. United",
    shortName: "MUN",
    league: "Premier League",
    tier: "4_5_STARS",
    stars: 4.5,
    primaryColor: "#DA291C",
    secondaryColor: "#FBE122",
  },
  {
    name: "Juventus",
    shortName: "JUV",
    league: "Serie A",
    tier: "4_5_STARS",
    stars: 4.5,
    primaryColor: "#111111",
    secondaryColor: "#FFFFFF",
  },
  {
    name: "AC Milan",
    shortName: "MIL",
    league: "Serie A",
    tier: "4_5_STARS",
    stars: 4.5,
    primaryColor: "#FB090B",
    secondaryColor: "#111111",
  },
  {
    name: "AS Roma",
    shortName: "ROM",
    league: "Serie A",
    tier: "4_5_STARS",
    stars: 4.5,
    primaryColor: "#8E1F2F",
    secondaryColor: "#F0BC42",
  },
  {
    name: "Atalanta",
    shortName: "ATA",
    league: "Serie A",
    tier: "4_5_STARS",
    stars: 4.5,
    primaryColor: "#1E71B8",
    secondaryColor: "#111111",
  },
  {
    name: "Napoli",
    shortName: "NAP",
    league: "Serie A",
    tier: "4_5_STARS",
    stars: 4.5,
    primaryColor: "#008FD7",
    secondaryColor: "#FFFFFF",
  },
  {
    name: "Atlético de Madrid",
    shortName: "ATM",
    league: "LaLiga EA Sports",
    tier: "4_5_STARS",
    stars: 4.5,
    primaryColor: "#CB3524",
    secondaryColor: "#1B365D",
  },
  {
    name: "Athletic Club",
    shortName: "ATH",
    league: "LaLiga EA Sports",
    tier: "4_5_STARS",
    stars: 4.5,
    primaryColor: "#EE2523",
    secondaryColor: "#FFFFFF",
  },
  {
    name: "Borussia Dortmund",
    shortName: "BVB",
    league: "Bundesliga",
    tier: "4_5_STARS",
    stars: 4.5,
    primaryColor: "#FDE100",
    secondaryColor: "#111111",
  },
  {
    name: "Bayer Leverkusen",
    shortName: "LEV",
    league: "Bundesliga",
    tier: "4_5_STARS",
    stars: 4.5,
    primaryColor: "#E32221",
    secondaryColor: "#111111",
  },
  {
    name: "RB Leipzig",
    shortName: "RBL",
    league: "Bundesliga",
    tier: "4_5_STARS",
    stars: 4.5,
    primaryColor: "#DD0741",
    secondaryColor: "#FFFFFF",
  },
  {
    name: "Sporting CP",
    shortName: "SCP",
    league: "Liga Portugal",
    tier: "4_5_STARS",
    stars: 4.5,
    primaryColor: "#008844",
    secondaryColor: "#FFFFFF",
  },
  {
    name: "Galatasaray",
    shortName: "GAL",
    league: "Süper Lig",
    tier: "4_5_STARS",
    stars: 4.5,
    primaryColor: "#A90432",
    secondaryColor: "#FDB912",
  },
];

export const FC26_5_STAR_TEAMS: TeamCatalogItem[] = [
  {
    name: "Real Madrid",
    shortName: "RMA",
    league: "LaLiga EA Sports",
    tier: "5_STARS",
    stars: 5,
    primaryColor: "#FEBE10",
    secondaryColor: "#FFFFFF",
  },
  {
    name: "FC Barcelona",
    shortName: "FCB",
    league: "LaLiga EA Sports",
    tier: "5_STARS",
    stars: 5,
    primaryColor: "#A50044",
    secondaryColor: "#004D98",
  },
  {
    name: "Manchester City",
    shortName: "MCI",
    league: "Premier League",
    tier: "5_STARS",
    stars: 5,
    primaryColor: "#6CABDD",
    secondaryColor: "#1C2C5B",
  },
  {
    name: "Liverpool",
    shortName: "LIV",
    league: "Premier League",
    tier: "5_STARS",
    stars: 5,
    primaryColor: "#C8102E",
    secondaryColor: "#00B2A9",
  },
  {
    name: "Arsenal",
    shortName: "ARS",
    league: "Premier League",
    tier: "5_STARS",
    stars: 5,
    primaryColor: "#EF0107",
    secondaryColor: "#063672",
  },
  {
    name: "Bayern München",
    shortName: "BAY",
    league: "Bundesliga",
    tier: "5_STARS",
    stars: 5,
    primaryColor: "#DC052D",
    secondaryColor: "#0066B2",
  },
  {
    name: "Paris Saint-Germain",
    shortName: "PSG",
    league: "Ligue 1",
    tier: "5_STARS",
    stars: 5,
    primaryColor: "#004170",
    secondaryColor: "#DA291C",
  },
  {
    name: "Inter de Milán",
    shortName: "INT",
    league: "Serie A",
    tier: "5_STARS",
    stars: 5,
    primaryColor: "#010E80",
    secondaryColor: "#111111",
  },
];

export const FC26_NATIONAL_TEAMS: TeamCatalogItem[] = [
  {
    name: "Argentina",
    shortName: "ARG",
    league: "CONMEBOL",
    tier: "NATIONAL_TEAMS",
    stars: 5,
    primaryColor: "#74ACDF",
    secondaryColor: "#FFFFFF",
  },
  {
    name: "España",
    shortName: "ESP",
    league: "UEFA",
    tier: "NATIONAL_TEAMS",
    stars: 5,
    primaryColor: "#AA151B",
    secondaryColor: "#F1BF00",
  },
  {
    name: "Francia",
    shortName: "FRA",
    league: "UEFA",
    tier: "NATIONAL_TEAMS",
    stars: 5,
    primaryColor: "#002654",
    secondaryColor: "#ED2939",
  },
  {
    name: "Brasil",
    shortName: "BRA",
    league: "CONMEBOL",
    tier: "NATIONAL_TEAMS",
    stars: 5,
    primaryColor: "#FFDF00",
    secondaryColor: "#009C3B",
  },
  {
    name: "Inglaterra",
    shortName: "ENG",
    league: "UEFA",
    tier: "NATIONAL_TEAMS",
    stars: 5,
    primaryColor: "#FFFFFF",
    secondaryColor: "#CE1124",
  },
  {
    name: "Alemania",
    shortName: "GER",
    league: "UEFA",
    tier: "NATIONAL_TEAMS",
    stars: 5,
    primaryColor: "#111111",
    secondaryColor: "#DD0000",
  },
  {
    name: "Portugal",
    shortName: "POR",
    league: "UEFA",
    tier: "NATIONAL_TEAMS",
    stars: 5,
    primaryColor: "#006600",
    secondaryColor: "#FF0000",
  },
  {
    name: "Países Bajos",
    shortName: "NED",
    league: "UEFA",
    tier: "NATIONAL_TEAMS",
    stars: 4.5,
    primaryColor: "#FF6600",
    secondaryColor: "#21468B",
  },
  {
    name: "Italia",
    shortName: "ITA",
    league: "UEFA",
    tier: "NATIONAL_TEAMS",
    stars: 4.5,
    primaryColor: "#0066CC",
    secondaryColor: "#FFFFFF",
  },
  {
    name: "Colombia",
    shortName: "COL",
    league: "CONMEBOL",
    tier: "NATIONAL_TEAMS",
    stars: 4.5,
    primaryColor: "#FCD116",
    secondaryColor: "#003893",
  },
  {
    name: "Uruguay",
    shortName: "URU",
    league: "CONMEBOL",
    tier: "NATIONAL_TEAMS",
    stars: 4.5,
    primaryColor: "#5EB6E4",
    secondaryColor: "#111111",
  },
  {
    name: "Bélgica",
    shortName: "BEL",
    league: "UEFA",
    tier: "NATIONAL_TEAMS",
    stars: 4.5,
    primaryColor: "#E30613",
    secondaryColor: "#FFD100",
  },
  {
    name: "Croacia",
    shortName: "CRO",
    league: "UEFA",
    tier: "NATIONAL_TEAMS",
    stars: 4.5,
    primaryColor: "#FF0000",
    secondaryColor: "#FFFFFF",
  },
  {
    name: "Marruecos",
    shortName: "MAR",
    league: "CAF",
    tier: "NATIONAL_TEAMS",
    stars: 4.5,
    primaryColor: "#C1272D",
    secondaryColor: "#006233",
  },
  {
    name: "Estados Unidos",
    shortName: "USA",
    league: "CONCACAF",
    tier: "NATIONAL_TEAMS",
    stars: 4.5,
    primaryColor: "#0A3161",
    secondaryColor: "#B31942",
  },
  {
    name: "México",
    shortName: "MEX",
    league: "CONCACAF",
    tier: "NATIONAL_TEAMS",
    stars: 4,
    primaryColor: "#006847",
    secondaryColor: "#CE1126",
  },
];

export const FC26_4_STAR_TEAMS: TeamCatalogItem[] = [
  {
    name: "Bournemouth",
    shortName: "BOU",
    league: "Premier League",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#DA291C",
    secondaryColor: "#111111",
  },
  {
    name: "Brentford",
    shortName: "BRE",
    league: "Premier League",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#E30613",
    secondaryColor: "#FFFFFF",
  },
  {
    name: "Brighton & Hove Albion",
    shortName: "BHA",
    league: "Premier League",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#0057B8",
    secondaryColor: "#FFCD00",
  },
  {
    name: "Crystal Palace",
    shortName: "CRY",
    league: "Premier League",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#1B458F",
    secondaryColor: "#C4122E",
  },
  {
    name: "Everton",
    shortName: "EVE",
    league: "Premier League",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#003399",
    secondaryColor: "#FFFFFF",
  },
  {
    name: "Fulham",
    shortName: "FUL",
    league: "Premier League",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#FFFFFF",
    secondaryColor: "#111111",
  },
  {
    name: "Leeds United",
    shortName: "LEE",
    league: "Premier League",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#FFCD00",
    secondaryColor: "#1D428A",
  },
  {
    name: "West Ham",
    shortName: "WHU",
    league: "Premier League",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#7A263A",
    secondaryColor: "#1BB1E7",
  },
  {
    name: "Wolverhampton",
    shortName: "WOL",
    league: "Premier League",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#FDB913",
    secondaryColor: "#231F20",
  },
  {
    name: "Girona",
    shortName: "GIR",
    league: "LaLiga EA Sports",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#CD2534",
    secondaryColor: "#FFFFFF",
  },
  {
    name: "Mallorca",
    shortName: "MLL",
    league: "LaLiga EA Sports",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#E20613",
    secondaryColor: "#111111",
  },
  {
    name: "Rayo Vallecano",
    shortName: "RAY",
    league: "LaLiga EA Sports",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#E53027",
    secondaryColor: "#FFFFFF",
  },
  {
    name: "Real Betis",
    shortName: "BET",
    league: "LaLiga EA Sports",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#0BB363",
    secondaryColor: "#FFFFFF",
  },
  {
    name: "Real Sociedad",
    shortName: "RSO",
    league: "LaLiga EA Sports",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#0067B1",
    secondaryColor: "#FFFFFF",
  },
  {
    name: "Villarreal",
    shortName: "VIL",
    league: "LaLiga EA Sports",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#FFE600",
    secondaryColor: "#005187",
  },
  {
    name: "Bologna",
    shortName: "BOL",
    league: "Serie A",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#1A2F48",
    secondaryColor: "#A21C26",
  },
  {
    name: "Fiorentina",
    shortName: "FIO",
    league: "Serie A",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#482E92",
    secondaryColor: "#FFFFFF",
  },
  {
    name: "Eintracht Frankfurt",
    shortName: "SGE",
    league: "Bundesliga",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#E1000F",
    secondaryColor: "#111111",
  },
  {
    name: "VfB Stuttgart",
    shortName: "VFB",
    league: "Bundesliga",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#E32219",
    secondaryColor: "#FFFFFF",
  },
  {
    name: "VfL Wolfsburg",
    shortName: "WOB",
    league: "Bundesliga",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#65B32E",
    secondaryColor: "#FFFFFF",
  },
  {
    name: "AS Monaco",
    shortName: "MON",
    league: "Ligue 1",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#E51B24",
    secondaryColor: "#FFFFFF",
  },
  {
    name: "LOSC Lille",
    shortName: "LIL",
    league: "Ligue 1",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#E01E13",
    secondaryColor: "#21325E",
  },
  {
    name: "OGC Nice",
    shortName: "NIC",
    league: "Ligue 1",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#CC0000",
    secondaryColor: "#111111",
  },
  {
    name: "Olympique de Marseille",
    shortName: "OM",
    league: "Ligue 1",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#2FAEE0",
    secondaryColor: "#FFFFFF",
  },
  {
    name: "Olympique Lyonnais",
    shortName: "OL",
    league: "Ligue 1",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#1D428A",
    secondaryColor: "#DA291C",
  },
  {
    name: "Paris FC",
    shortName: "PFC",
    league: "Ligue 1",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#1C3464",
    secondaryColor: "#E52B38",
  },
  {
    name: "Stade Rennais FC",
    shortName: "REN",
    league: "Ligue 1",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#E2001A",
    secondaryColor: "#111111",
  },
  {
    name: "SL Benfica",
    shortName: "BEN",
    league: "Liga Portugal",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#E83030",
    secondaryColor: "#FFFFFF",
  },
  {
    name: "Fenerbahçe Istanbul",
    shortName: "FEN",
    league: "Süper Lig",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#FFED00",
    secondaryColor: "#002D72",
  },
  {
    name: "Al Hilal",
    shortName: "HIL",
    league: "Saudi Pro League",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#0055A4",
    secondaryColor: "#FFFFFF",
  },
  {
    name: "River Plate",
    shortName: "RIV",
    league: "Liga Profesional",
    tier: "4_STARS",
    stars: 4,
    primaryColor: "#E30613",
    secondaryColor: "#FFFFFF",
  },
];

export const ALL_PRELOADED_TEAMS: TeamCatalogItem[] = [
  ...FC26_4_STAR_TEAMS,
  ...FC26_4_5_STAR_TEAMS,
  ...FC26_5_STAR_TEAMS,
  ...FC26_NATIONAL_TEAMS,
];

const TEAM_MAP = new Map(
  ALL_PRELOADED_TEAMS.map((team) => [team.name.toLowerCase(), team])
);

const FALLBACK_COLORS = [
  { primaryColor: "#10B981", secondaryColor: "#064E3B" },
  { primaryColor: "#3B82F6", secondaryColor: "#1E3A8A" },
  { primaryColor: "#F59E0B", secondaryColor: "#78350F" },
  { primaryColor: "#EC4899", secondaryColor: "#831843" },
  { primaryColor: "#8B5CF6", secondaryColor: "#4C1D95" },
  { primaryColor: "#06B6D4", secondaryColor: "#164E63" },
];

export function getPresetTeamsByTier(tier: TeamTierType): TeamCatalogItem[] {
  switch (tier) {
    case "4_STARS":
      return FC26_4_STAR_TEAMS;
    case "4_5_STARS":
      return FC26_4_5_STAR_TEAMS;
    case "5_STARS":
      return FC26_5_STAR_TEAMS;
    case "NATIONAL_TEAMS":
      return FC26_NATIONAL_TEAMS;
    case "CUSTOM":
      return [];
  }
}

export function getTeamVisualMeta(teamName: string): {
  name: string;
  shortName: string;
  league: string;
  primaryColor: string;
  secondaryColor: string;
  stars: number | null;
} {
  const known = TEAM_MAP.get(teamName.trim().toLowerCase());
  if (known) {
    return known;
  }

  let hash = 0;
  for (let i = 0; i < teamName.length; i += 1) {
    hash = (hash * 31 + teamName.charCodeAt(i)) >>> 0;
  }
  const palette = FALLBACK_COLORS[hash % FALLBACK_COLORS.length];
  const words = teamName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const shortName =
    words.length >= 2
      ? words
          .slice(0, 3)
          .map((w) => w[0])
          .join("")
          .toUpperCase()
      : teamName.trim().slice(0, 3).toUpperCase();

  return {
    name: teamName,
    shortName: shortName || "FC",
    league: "Personalizado",
    primaryColor: palette.primaryColor,
    secondaryColor: palette.secondaryColor,
    stars: null,
  };
}

export const TIER_LABELS: Record<TeamTierType, string> = {
  "4_STARS": "Solo 4 Estrellas (Clubes)",
  "4_5_STARS": "Solo 4.5 Estrellas (Clubes FC 26)",
  "5_STARS": "5 Estrellas (Élite)",
  NATIONAL_TEAMS: "Selecciones Nacionales",
  CUSTOM: "Personalizado",
};
