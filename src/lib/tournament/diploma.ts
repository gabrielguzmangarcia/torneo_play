import type { MatchRow, ParticipantRow } from "@/db/schema";
import type { TournamentSnapshot } from "./service";
import { getTeamVisualMeta } from "./teams";

export type PodiumPlace = 1 | 2 | 3 | 4;

export interface PodiumDiplomaData {
  place: PodiumPlace;
  placeTitle: string;
  placeBadge: string;
  tournamentName: string;
  gameName: string;
  playerName: string;
  teamName: string | null;
  opponentSummary: string | null;
  citationLine: string;
  decidedByExtraTime: boolean;
  matchesPlayed: number;
  wins: number;
  goalsScored: number;
  goalsAgainst: number;
  totalParticipants: number;
  matchDuration: number;
  dateFormatted: string;
}

export type ChampionDiplomaData = PodiumDiplomaData;

interface PlayerAggregateStats {
  matchesPlayed: number;
  wins: number;
  points: number;
  goalsScored: number;
  goalsAgainst: number;
  goalDiff: number;
}

function computeParticipantStats(
  participantId: string,
  allMatches: readonly MatchRow[]
): PlayerAggregateStats {
  let matchesPlayed = 0;
  let wins = 0;
  let points = 0;
  let goalsScored = 0;
  let goalsAgainst = 0;

  for (const m of allMatches) {
    if (
      m.status !== "COMPLETED" ||
      m.homeScore === null ||
      m.awayScore === null
    ) {
      continue;
    }
    if (m.homeParticipantId === participantId) {
      matchesPlayed += 1;
      goalsScored += m.homeScore;
      goalsAgainst += m.awayScore;
      if (m.homeScore > m.awayScore || m.extraTimeWinnerId === participantId) {
        wins += 1;
        points += 3;
      } else if (m.homeScore === m.awayScore) {
        points += 1;
      }
    } else if (m.awayParticipantId === participantId) {
      matchesPlayed += 1;
      goalsScored += m.awayScore;
      goalsAgainst += m.homeScore;
      if (m.awayScore > m.homeScore || m.extraTimeWinnerId === participantId) {
        wins += 1;
        points += 3;
      } else if (m.homeScore === m.awayScore) {
        points += 1;
      }
    }
  }

  return {
    matchesPlayed,
    wins,
    points,
    goalsScored,
    goalsAgainst,
    goalDiff: goalsScored - goalsAgainst,
  };
}

function resolveParticipantTeam(
  participant: ParticipantRow,
  preferredMatches: readonly MatchRow[],
  allMatches: readonly MatchRow[]
): string | null {
  for (const m of preferredMatches) {
    if (m.homeParticipantId === participant.id && m.homeTeam) {
      return m.homeTeam;
    }
    if (m.awayParticipantId === participant.id && m.awayTeam) {
      return m.awayTeam;
    }
  }
  if (participant.assignedTeam) {
    return participant.assignedTeam;
  }
  for (let i = allMatches.length - 1; i >= 0; i -= 1) {
    const m = allMatches[i];
    if (m.homeParticipantId === participant.id && m.homeTeam) {
      return m.homeTeam;
    }
    if (m.awayParticipantId === participant.id && m.awayTeam) {
      return m.awayTeam;
    }
  }
  return null;
}

const PLACE_META: Record<
  PodiumPlace,
  { title: string; badge: string; citation: string }
> = {
  1: {
    title: "CAMPEÓN",
    badge: "1° LUGAR",
    citation:
      "Por consagrarse Campeón absoluto demostrando dominio táctico, goles y espíritu deportivo.",
  },
  2: {
    title: "VICECAMPEÓN",
    badge: "2° LUGAR",
    citation:
      "Por alcanzar la Gran Final y obtener el Subcampeonato con entrega y gran nivel competitivo.",
  },
  3: {
    title: "TERCER LUGAR",
    badge: "3° LUGAR",
    citation:
      "Por subir al podio en el Tercer Lugar tras una destacada campaña y gran espíritu deportivo.",
  },
  4: {
    title: "CUARTO LUGAR",
    badge: "4° LUGAR",
    citation:
      "Por alcanzar las instancias decisivas y obtener el Cuarto Lugar con gran deportividad.",
  },
};

/**
 * Computes diplomas for 1st (Campeón), 2nd (Vicecampeón), 3rd and 4th place.
 */
export function computePodiumDiplomas(
  snapshot: TournamentSnapshot
): PodiumDiplomaData[] {
  const finalTie = snapshot.knockoutTies.find((t) => t.stage === "FINAL");
  if (!finalTie || !finalTie.winnerId || !finalTie.homeTeamId || !finalTie.awayTeamId) {
    return [];
  }

  const participantsById = new Map(
    snapshot.participants.map((p) => [p.id, p])
  );
  const champion = participantsById.get(finalTie.winnerId);
  const runnerUpId =
    finalTie.homeTeamId === finalTie.winnerId
      ? finalTie.awayTeamId
      : finalTie.homeTeamId;
  const runnerUp = participantsById.get(runnerUpId);
  if (!champion || !runnerUp) {
    return [];
  }

  const dateFormatted = new Date().toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  const gameName = snapshot.tournament.gameName || "EA SPORTS FC 26";
  const finalMatches = [finalTie.leg2, finalTie.leg1].filter(
    (m): m is MatchRow => Boolean(m)
  );

  // Score text from winner's perspective
  let finalScoreText: string | null = null;
  if (finalTie.aggregateHome !== null && finalTie.aggregateAway !== null) {
    const champIsLeg1Home = finalTie.homeTeamId === champion.id;
    const cGoals = champIsLeg1Home
      ? finalTie.aggregateHome
      : finalTie.aggregateAway;
    const rGoals = champIsLeg1Home
      ? finalTie.aggregateAway
      : finalTie.aggregateHome;
    finalScoreText = `${cGoals} - ${rGoals}${snapshot.tournament.twoLeggedKnockout ? " (Global)" : ""}`;
  }

  const results: PodiumDiplomaData[] = [];

  const buildEntry = (
    place: PodiumPlace,
    participant: ParticipantRow,
    preferredMatches: readonly MatchRow[],
    opponentSummary: string | null,
    decidedByExtraTime: boolean
  ): PodiumDiplomaData => {
    const meta = PLACE_META[place];
    const stats = computeParticipantStats(participant.id, snapshot.matches);
    const teamName = resolveParticipantTeam(
      participant,
      preferredMatches,
      snapshot.matches
    );

    return {
      place,
      placeTitle: meta.title,
      placeBadge: meta.badge,
      tournamentName: snapshot.tournament.name,
      gameName,
      playerName: participant.playerName,
      teamName,
      opponentSummary,
      citationLine: meta.citation,
      decidedByExtraTime,
      matchesPlayed: stats.matchesPlayed,
      wins: stats.wins,
      goalsScored: stats.goalsScored,
      goalsAgainst: stats.goalsAgainst,
      totalParticipants: snapshot.participants.length,
      matchDuration: snapshot.tournament.matchDuration,
      dateFormatted,
    };
  };

  const champTeam = resolveParticipantTeam(
    champion,
    finalMatches,
    snapshot.matches
  );
  const runnerTeam = resolveParticipantTeam(
    runnerUp,
    finalMatches,
    snapshot.matches
  );

  results.push(
    buildEntry(
      1,
      champion,
      finalMatches,
      finalScoreText
        ? `Final: ${champion.playerName} ${finalScoreText} vs ${runnerUp.playerName}${runnerTeam ? ` (${runnerTeam})` : ""}`
        : null,
      finalTie.isTiedAggregate
    )
  );

  results.push(
    buildEntry(
      2,
      runnerUp,
      finalMatches,
      finalScoreText
        ? `Final: ${runnerUp.playerName} vs ${champion.playerName}${champTeam ? ` (${champTeam})` : ""} (${finalScoreText})`
        : null,
      finalTie.isTiedAggregate
    )
  );

  // Determine 3rd & 4th from Semifinal losers (ranked by overall tournament record)
  const semiTies = snapshot.knockoutTies.filter((t) => t.stage === "SEMI");
  const semiLosers: {
    participant: ParticipantRow;
    matches: MatchRow[];
    stats: PlayerAggregateStats;
  }[] = [];

  for (const st of semiTies) {
    if (!st.winnerId || !st.homeTeamId || !st.awayTeamId) continue;
    const loserId =
      st.homeTeamId === st.winnerId ? st.awayTeamId : st.homeTeamId;
    const loser = participantsById.get(loserId);
    if (!loser) continue;
    const tieMs = [st.leg2, st.leg1].filter((m): m is MatchRow => Boolean(m));
    semiLosers.push({
      participant: loser,
      matches: tieMs,
      stats: computeParticipantStats(loser.id, snapshot.matches),
    });
  }

  semiLosers.sort((a, b) => {
    if (b.stats.points !== a.stats.points) return b.stats.points - a.stats.points;
    if (b.stats.goalDiff !== a.stats.goalDiff) {
      return b.stats.goalDiff - a.stats.goalDiff;
    }
    if (b.stats.goalsScored !== a.stats.goalsScored) {
      return b.stats.goalsScored - a.stats.goalsScored;
    }
    return a.participant.playerName.localeCompare(
      b.participant.playerName,
      "es"
    );
  });

  if (semiLosers.length >= 1) {
    results.push(
      buildEntry(
        3,
        semiLosers[0].participant,
        semiLosers[0].matches,
        "Semifinalista • Mejor registro del podio",
        false
      )
    );
  }
  if (semiLosers.length >= 2) {
    results.push(
      buildEntry(
        4,
        semiLosers[1].participant,
        semiLosers[1].matches,
        "Semifinalista • Cuadro Final",
        false
      )
    );
  }

  // Fallback if tournament had no semifinals (direct Final from groups)
  if (semiLosers.length === 0 && snapshot.participants.length >= 3) {
    const usedIds = new Set(results.map((r) => r.playerName));
    const remaining = snapshot.participants
      .filter((p) => !usedIds.has(p.playerName))
      .map((p) => ({
        participant: p,
        stats: computeParticipantStats(p.id, snapshot.matches),
      }))
      .sort((a, b) => {
        if (b.stats.points !== a.stats.points) return b.stats.points - a.stats.points;
        if (b.stats.goalDiff !== a.stats.goalDiff) {
          return b.stats.goalDiff - a.stats.goalDiff;
        }
        return b.stats.goalsScored - a.stats.goalsScored;
      });

    if (remaining[0]) {
      results.push(
        buildEntry(
          3,
          remaining[0].participant,
          [],
          "Clasificación General",
          false
        )
      );
    }
    if (remaining[1]) {
      results.push(
        buildEntry(
          4,
          remaining[1].participant,
          [],
          "Clasificación General",
          false
        )
      );
    }
  }

  return results;
}

export function computeChampionDiplomaData(
  snapshot: TournamentSnapshot
): ChampionDiplomaData | null {
  const podium = computePodiumDiplomas(snapshot);
  return podium.find((d) => d.place === 1) ?? null;
}

type Rgb = [number, number, number];

interface PlacePalette {
  accent: Rgb;
  accentLight: Rgb;
  ribbonDark: Rgb;
  ribbonText: Rgb;
}

const PDF_PALETTES: Record<PodiumPlace, PlacePalette> = {
  1: {
    accent: [234, 179, 8],
    accentLight: [253, 224, 71],
    ribbonDark: [180, 118, 8],
    ribbonText: [20, 20, 10],
  },
  2: {
    accent: [203, 213, 225],
    accentLight: [241, 245, 249],
    ribbonDark: [100, 116, 139],
    ribbonText: [15, 23, 42],
  },
  3: {
    accent: [217, 119, 6],
    accentLight: [251, 191, 36],
    ribbonDark: [146, 64, 14],
    ribbonText: [255, 251, 235],
  },
  4: {
    accent: [16, 185, 129],
    accentLight: [110, 231, 183],
    ribbonDark: [6, 95, 70],
    ribbonText: [3, 21, 14],
  },
};

function hexToRgb(hex: string): Rgb {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [16, 185, 129];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export async function downloadDiplomaPdf(
  data: PodiumDiplomaData
): Promise<void> {
  const { jsPDF } = await import("jspdf");

  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const W = 297;
  const H = 210;
  const palette = PDF_PALETTES[data.place];

  // 1. Deep stadium emerald background (inspired by uploaded diploma + upgraded)
  doc.setFillColor(3, 76, 42);
  doc.rect(0, 0, W, H, "F");

  // Top-left layered dark emerald wave
  doc.setFillColor(2, 54, 30);
  doc.moveTo(0, 0);
  doc.lineTo(128, 0);
  doc.curveTo(92, 24, 96, 62, 62, 86);
  doc.curveTo(32, 106, 14, 118, 0, 145);
  doc.close();
  doc.fill();

  doc.setFillColor(1, 40, 22);
  doc.moveTo(0, 0);
  doc.lineTo(94, 0);
  doc.curveTo(66, 22, 66, 48, 42, 72);
  doc.curveTo(20, 92, 8, 104, 0, 120);
  doc.close();
  doc.fill();

  // Neon lime pitch accent wave (top-left)
  doc.setDrawColor(118, 230, 25);
  doc.setLineWidth(1.1);
  doc.moveTo(112, 0);
  doc.curveTo(82, 26, 86, 62, 52, 88);
  doc.curveTo(26, 108, 12, 118, 0, 136);
  doc.stroke();

  // Bottom-right layered dark emerald wave
  doc.setFillColor(2, 54, 30);
  doc.moveTo(W, H);
  doc.lineTo(W - 110, H);
  doc.curveTo(W - 76, H - 24, W - 78, H - 58, W - 46, H - 86);
  doc.curveTo(W - 22, H - 108, W - 8, H - 120, W, H - 135);
  doc.close();
  doc.fill();

  doc.setFillColor(1, 40, 22);
  doc.moveTo(W, H);
  doc.lineTo(W - 76, H);
  doc.curveTo(W - 52, H - 22, W - 52, H - 52, W - 30, H - 72);
  doc.curveTo(W - 12, H - 90, W - 4, H - 100, W, H - 112);
  doc.close();
  doc.fill();

  // Neon lime pitch accent wave (bottom-right)
  doc.setDrawColor(118, 230, 25);
  doc.setLineWidth(1.1);
  doc.moveTo(W - 94, H);
  doc.curveTo(W - 64, H - 24, W - 66, H - 56, W - 36, H - 82);
  doc.curveTo(W - 16, H - 100, W - 6, H - 110, W, H - 124);
  doc.stroke();

  // Subtle gold inner border frame
  doc.setDrawColor(...palette.accent);
  doc.setLineWidth(0.7);
  doc.roundedRect(9, 9, W - 18, H - 18, 3, 3, "S");

  // 2. Top-right folded ribbon bookmark
  doc.setFillColor(...palette.accent);
  doc.moveTo(W - 44, 0);
  doc.lineTo(W - 16, 0);
  doc.lineTo(W - 16, 48);
  doc.lineTo(W - 30, 36);
  doc.lineTo(W - 44, 48);
  doc.close();
  doc.fill();

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...palette.ribbonText);
  doc.text(`${data.place}°`, W - 30, 22, { align: "center" });

  // 3. EA SPORTS FC 26 Geometric Triangle Badge (aligned above certificate title)
  const fcX = 154;
  const fcY = 21;
  doc.setFillColor(10, 16, 26);
  doc.setDrawColor(118, 230, 25);
  doc.setLineWidth(0.6);
  doc.roundedRect(fcX, fcY, 64, 15, 2.5, 2.5, "FD");
  // Iconic FC triangle inside badge
  doc.setFillColor(118, 230, 25);
  doc.triangle(fcX + 6, fcY + 4, fcX + 15, fcY + 4, fcX + 10.5, fcY + 11.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text("EDICIÓN OFICIAL", fcX + 19, fcY + 6.5);
  doc.setFontSize(10.5);
  doc.setTextColor(255, 255, 255);
  doc.text(data.gameName.toUpperCase().slice(0, 20), fcX + 19, fcY + 12.2);

  // 4. Left-side Scalloped Rosette Medal + Hanging Ribbons + Football
  const medX = 58;
  const medY = 104;

  // Hanging ribbons
  doc.setFillColor(...palette.ribbonDark);
  doc.moveTo(medX - 18, medY + 18);
  doc.lineTo(medX - 32, medY + 62);
  doc.lineTo(medX - 16, medY + 53);
  doc.lineTo(medX - 4, medY + 64);
  doc.lineTo(medX - 2, medY + 20);
  doc.close();
  doc.fill();

  doc.setFillColor(...palette.accent);
  doc.moveTo(medX + 18, medY + 18);
  doc.lineTo(medX + 32, medY + 62);
  doc.lineTo(medX + 16, medY + 53);
  doc.lineTo(medX + 4, medY + 64);
  doc.lineTo(medX + 2, medY + 20);
  doc.close();
  doc.fill();

  // Scalloped rosette petals
  const petals = 16;
  doc.setFillColor(...palette.accent);
  for (let i = 0; i < petals; i += 1) {
    const angle = (i * 2 * Math.PI) / petals;
    const px = medX + Math.cos(angle) * 28.5;
    const py = medY + Math.sin(angle) * 28.5;
    doc.circle(px, py, 6.2, "F");
  }

  // Outer & inner medal rims
  doc.setFillColor(...palette.accentLight);
  doc.circle(medX, medY, 27, "F");
  doc.setFillColor(...palette.ribbonDark);
  doc.circle(medX, medY, 23.5, "F");

  // White football inside medal with 3D shading and classic clipped pentagon panels
  const ballR = 20.5;
  doc.setFillColor(226, 232, 240);
  doc.circle(medX, medY, ballR, "F");
  doc.setFillColor(250, 252, 255);
  doc.circle(medX - 1.6, medY - 1.8, ballR - 1.8, "F");

  doc.saveGraphicsState();
  doc.circle(medX, medY, ballR, null);
  doc.clip();
  doc.discardPath();

  const fillPoly = (pts: [number, number][]) => {
    doc.moveTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length; k += 1) {
      doc.lineTo(pts[k][0], pts[k][1]);
    }
    doc.close();
    doc.fill();
  };

  const centerPent: [number, number][] = [];
  for (let i = 0; i < 5; i += 1) {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    centerPent.push([
      medX + Math.cos(angle) * (ballR * 0.33),
      medY + Math.sin(angle) * (ballR * 0.33),
    ]);
  }

  // Seams connecting central pentagon to outer pentagons and rim
  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.5);
  for (let i = 0; i < 5; i += 1) {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    const ox = medX + Math.cos(angle) * (ballR * 0.94);
    const oy = medY + Math.sin(angle) * (ballR * 0.94);
    const outerPent: [number, number][] = [];
    for (let k = 0; k < 5; k += 1) {
      const phi = angle + Math.PI + (k * 2 * Math.PI) / 5;
      outerPent.push([
        ox + Math.cos(phi) * (ballR * 0.3),
        oy + Math.sin(phi) * (ballR * 0.3),
      ]);
    }

    // Radial seam from central pentagon vertex to outer pentagon inner tip
    doc.line(centerPent[i][0], centerPent[i][1], outerPent[0][0], outerPent[0][1]);

    // Hexagon side seams to ball edge
    const leftEdgeAngle = angle - Math.PI / 5;
    const rightEdgeAngle = angle + Math.PI / 5;
    doc.line(
      outerPent[4][0],
      outerPent[4][1],
      medX + Math.cos(leftEdgeAngle) * (ballR * 1.03),
      medY + Math.sin(leftEdgeAngle) * (ballR * 1.03)
    );
    doc.line(
      outerPent[1][0],
      outerPent[1][1],
      medX + Math.cos(rightEdgeAngle) * (ballR * 1.03),
      medY + Math.sin(rightEdgeAngle) * (ballR * 1.03)
    );

    doc.setFillColor(20, 28, 42);
    fillPoly(outerPent);
  }

  doc.setFillColor(20, 28, 42);
  fillPoly(centerPent);
  doc.restoreGraphicsState();

  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.55);
  doc.circle(medX, medY, ballR, "S");

  // Place badge pill under football
  doc.setFillColor(10, 16, 26);
  doc.setDrawColor(...palette.accentLight);
  doc.setLineWidth(0.7);
  doc.roundedRect(medX - 16, medY + 17, 32, 9, 4.5, 4.5, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...palette.accentLight);
  doc.text(data.placeBadge, medX, medY + 23, { align: "center" });

  // 5. Right/Center Certificate Content
  const contentCenterX = 186;

  doc.setFont("times", "bolditalic");
  doc.setFontSize(28);
  doc.setTextColor(...palette.accentLight);
  doc.text("Certificado de", contentCenterX, 51, { align: "center" });
  doc.setFontSize(32);
  doc.text("Reconocimiento", contentCenterX, 63, { align: "center" });

  // Place Title Banner
  doc.setFillColor(...palette.accent);
  doc.roundedRect(contentCenterX - 38, 68, 76, 8.5, 4.2, 4.2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...palette.ribbonText);
  doc.text(`${data.placeBadge}  •  ${data.placeTitle}`, contentCenterX, 73.8, {
    align: "center",
  });

  doc.setFont("times", "normal");
  doc.setFontSize(12);
  doc.setTextColor(226, 232, 240);
  doc.text("ESTE PREMIO SE OTORGA A", contentCenterX, 86.5, { align: "center" });

  // Player Name
  doc.setFont("times", "bolditalic");
  doc.setFontSize(32);
  doc.setTextColor(255, 255, 255);
  doc.text(data.playerName, contentCenterX, 102, {
    align: "center",
    maxWidth: 160,
  });

  // Underline beneath player name
  doc.setDrawColor(...palette.accent);
  doc.setLineWidth(0.7);
  doc.line(contentCenterX - 66, 106, contentCenterX + 66, 106);

  // Club badge
  if (data.teamName) {
    const meta = getTeamVisualMeta(data.teamName);
    const [r, g, b] = hexToRgb(meta.primaryColor);
    doc.setFillColor(r, g, b);
    doc.roundedRect(contentCenterX - 36, 110.5, 72, 8.2, 4.1, 4.1, "F");
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(0.35);
    doc.roundedRect(contentCenterX - 36, 110.5, 72, 8.2, 4.1, 4.1, "S");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(255, 255, 255);
    doc.text(`${meta.shortName}  •  ${data.teamName}`, contentCenterX, 116, {
      align: "center",
    });
  }

  // Citation + Tournament Info + Date
  doc.setFont("times", "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(226, 232, 240);
  doc.text(data.citationLine, contentCenterX, 126.5, {
    align: "center",
    maxWidth: 165,
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...palette.accentLight);
  doc.text(
    `${data.tournamentName.toUpperCase()}  •  ${data.dateFormatted.toUpperCase()}`,
    contentCenterX,
    137.5,
    {
      align: "center",
      maxWidth: 170,
    }
  );

  // Mini Stats Strip
  const stats = [
    { label: "PJ", value: String(data.matchesPlayed) },
    { label: "VICTORIAS", value: String(data.wins) },
    { label: "GOLES", value: String(data.goalsScored) },
    { label: "PARTICIPANTES", value: String(data.totalParticipants) },
  ];
  const statW = 34;
  const statGap = 4;
  const totalStatW = stats.length * statW + (stats.length - 1) * statGap;
  let sx = contentCenterX - totalStatW / 2;
  for (const st of stats) {
    doc.setFillColor(2, 46, 25);
    doc.setDrawColor(16, 185, 129);
    doc.setLineWidth(0.35);
    doc.roundedRect(sx, 144, statW, 12.5, 2, 2, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(255, 255, 255);
    doc.text(st.value, sx + statW / 2, 150, { align: "center" });
    doc.setFontSize(6.2);
    doc.setTextColor(167, 243, 208);
    doc.text(st.label, sx + statW / 2, 154.5, { align: "center" });
    sx += statW + statGap;
  }

  // Spacious centered Organizer Signature area (26mm blank space above line)
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.5);
  doc.line(contentCenterX - 52, 187, contentCenterX + 52, 187);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text("FIRMA DEL ORGANIZADOR DEL TORNEO", contentCenterX, 193, {
    align: "center",
  });

  const safeSlug = data.tournamentName
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const placeSlug =
    data.place === 1
      ? "1-campeon"
      : data.place === 2
        ? "2-vicecampeon"
        : data.place === 3
          ? "3-tercer-lugar"
          : "4-cuarto-lugar";

  doc.save(`diploma-${placeSlug}-${safeSlug || "fc26"}.pdf`);
}

export async function downloadChampionDiplomaPdf(
  data: ChampionDiplomaData
): Promise<void> {
  return downloadDiplomaPdf(data);
}
