"use client";

import { useState } from "react";
import { Award, Download, Medal, ShieldCheck, Trophy } from "lucide-react";
import {
  downloadDiplomaPdf,
  type PodiumDiplomaData,
  type PodiumPlace,
} from "@/lib/tournament/diploma";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TeamCrest } from "./team-crest";

interface ChampionDiplomaModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  diplomas?: PodiumDiplomaData[];
  initialPlace?: PodiumPlace;
  data?: PodiumDiplomaData | null;
}

const PLACE_STYLES: Record<
  PodiumPlace,
  {
    tabLabel: string;
    accentText: string;
    accentBg: string;
    accentBorder: string;
    ribbonHex: string;
    ribbonDarkHex: string;
    medalLightHex: string;
  }
> = {
  1: {
    tabLabel: "1° Campeón",
    accentText: "text-amber-300",
    accentBg: "bg-amber-400 text-slate-950",
    accentBorder: "border-amber-400",
    ribbonHex: "#eab308",
    ribbonDarkHex: "#b47608",
    medalLightHex: "#fde047",
  },
  2: {
    tabLabel: "2° Vicecampeón",
    accentText: "text-slate-200",
    accentBg: "bg-slate-200 text-slate-950",
    accentBorder: "border-slate-300",
    ribbonHex: "#cbd5e1",
    ribbonDarkHex: "#64748b",
    medalLightHex: "#f1f5f9",
  },
  3: {
    tabLabel: "3° Tercer Lugar",
    accentText: "text-amber-400",
    accentBg: "bg-amber-600 text-white",
    accentBorder: "border-amber-500",
    ribbonHex: "#d97706",
    ribbonDarkHex: "#92400e",
    medalLightHex: "#fbbf24",
  },
  4: {
    tabLabel: "4° Cuarto Lugar",
    accentText: "text-emerald-300",
    accentBg: "bg-emerald-500 text-slate-950",
    accentBorder: "border-emerald-400",
    ribbonHex: "#10b981",
    ribbonDarkHex: "#065f46",
    medalLightHex: "#6ee7b7",
  },
};

export function ChampionDiplomaModal({
  open,
  onOpenChange,
  diplomas,
  initialPlace = 1,
  data = null,
}: ChampionDiplomaModalProps) {
  const list = diplomas && diplomas.length > 0 ? diplomas : data ? [data] : [];
  const [selectedPlace, setSelectedPlace] = useState<PodiumPlace>(initialPlace);
  const [downloading, setDownloading] = useState(false);

  if (list.length === 0) return null;

  const current =
    list.find((d) => d.place === selectedPlace) ?? list[0];
  const style = PLACE_STYLES[current.place];

  const handleDownloadCurrent = async () => {
    setDownloading(true);
    try {
      await downloadDiplomaPdf(current);
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadAll = async () => {
    setDownloading(true);
    try {
      for (const item of list) {
        await downloadDiplomaPdf(item);
      }
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) {
          setSelectedPlace(initialPlace);
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="max-w-5xl border-emerald-500/40 bg-[#051a10] p-4 sm:p-6">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-3 pr-8">
            <div>
              <DialogTitle className="flex items-center gap-2 text-lg sm:text-xl text-amber-300">
                <Award className="h-5 w-5" />
                Diplomas Oficiales del Podio
              </DialogTitle>
              <DialogDescription>
                Visualiza y descarga los certificados en PDF para Campeón, Vicecampeón, 3° y 4° lugar.
              </DialogDescription>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="gold"
                size="sm"
                disabled={downloading}
                onClick={handleDownloadCurrent}
              >
                <Download className="h-4 w-4" />
                {downloading ? "Generando..." : `Descargar ${current.placeBadge} (PDF)`}
              </Button>
              {list.length > 1 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={downloading}
                  onClick={handleDownloadAll}
                >
                  <Download className="h-4 w-4" />
                  Todos ({list.length})
                </Button>
              )}
            </div>
          </div>
        </DialogHeader>

        {/* Podium Selector Tabs */}
        {list.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {list.map((item) => {
              const itemStyle = PLACE_STYLES[item.place];
              const isSelected = item.place === current.place;
              return (
                <button
                  key={item.place}
                  type="button"
                  onClick={() => setSelectedPlace(item.place)}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-all cursor-pointer",
                    isSelected
                      ? `${itemStyle.accentBorder} bg-slate-900 text-white shadow-lg`
                      : "border-slate-800 bg-slate-950/60 text-slate-400 hover:text-white"
                  )}
                >
                  <Medal className={cn("h-4 w-4", itemStyle.accentText)} />
                  <span>{itemStyle.tabLabel}:</span>
                  <span className="text-emerald-300">{item.playerName}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Enhanced Emerald Pitch Diploma Preview (inspired by example image + EA FC 26 branding) */}
        <div
          className={cn(
            "relative overflow-hidden rounded-2xl border-2 bg-[#034c2a] p-5 sm:p-8 shadow-2xl",
            style.accentBorder
          )}
        >
          {/* Layered Organic Emerald Waves + Neon Lime Accent */}
          <svg
            viewBox="0 0 1000 680"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            {/* Top-left waves */}
            <path
              d="M0,0 L430,0 C310,80 325,205 210,280 C105,345 45,385 0,475 Z"
              fill="#02361e"
            />
            <path
              d="M0,0 L315,0 C220,75 220,160 140,240 C65,305 28,345 0,395 Z"
              fill="#012816"
            />
            <path
              d="M375,0 C275,85 290,205 175,288 C88,352 40,388 0,445"
              fill="none"
              stroke="#76e619"
              strokeWidth="4"
            />
            {/* Bottom-right waves */}
            <path
              d="M1000,680 L630,680 C745,600 735,490 845,400 C925,330 970,290 1000,240 Z"
              fill="#02361e"
            />
            <path
              d="M1000,680 L745,680 C825,605 825,510 900,445 C960,385 985,355 1000,315 Z"
              fill="#012816"
            />
            <path
              d="M685,680 C785,600 778,495 880,412 C945,355 980,325 1000,280"
              fill="none"
              stroke="#76e619"
              strokeWidth="4"
            />
          </svg>

          {/* Top-Right Folded Bookmark Ribbon */}
          <div className="pointer-events-none absolute right-6 top-0 z-10">
            <svg width="64" height="108" viewBox="0 0 64 108">
              <path
                d="M0,0 L64,0 L64,106 L32,82 L0,106 Z"
                fill={style.ribbonHex}
              />
              <text
                x="32"
                y="48"
                textAnchor="middle"
                fill="#0f172a"
                fontSize="22"
                fontWeight="900"
              >
                {current.place}°
              </text>
            </svg>
          </div>

          {/* Certificate Content Grid */}
          <div className="relative z-10 grid gap-6 md:grid-cols-[230px_1fr] items-center">
            {/* Left Column: Rosette Medal */}
            <div className="flex flex-col items-center justify-center">
              {/* Scalloped Rosette Medal + Hanging Ribbons + Football */}
              <div className="relative flex flex-col items-center">
                <svg width="190" height="230" viewBox="0 0 190 230">
                  {/* Left & Right Ribbons */}
                  <polygon
                    points="64,132 32,222 64,202 88,224 92,135"
                    fill={style.ribbonDarkHex}
                  />
                  <polygon
                    points="126,132 158,222 126,202 102,224 98,135"
                    fill={style.ribbonHex}
                  />
                  {/* Scalloped Rosette Petals */}
                  {Array.from({ length: 16 }).map((_, idx) => {
                    const angle = (idx * 2 * Math.PI) / 16;
                    const cx = 95 + Math.cos(angle) * 66;
                    const cy = 84 + Math.sin(angle) * 66;
                    return (
                      <circle
                        key={idx}
                        cx={cx}
                        cy={cy}
                        r="14"
                        fill={style.ribbonHex}
                      />
                    );
                  })}
                  <circle cx="95" cy="84" r="63" fill={style.medalLightHex} />
                  <circle cx="95" cy="84" r="55" fill={style.ribbonDarkHex} />
                  {/* Classic Telstar Football with 3D Shading & Clipped Pentagons */}
                  <defs>
                    <radialGradient id="football-sphere" cx="38%" cy="32%" r="68%">
                      <stop offset="0%" stopColor="#ffffff" />
                      <stop offset="68%" stopColor="#e2e8f0" />
                      <stop offset="100%" stopColor="#94a3b8" />
                    </radialGradient>
                    <clipPath id="football-clip">
                      <circle cx="95" cy="84" r="48" />
                    </clipPath>
                  </defs>
                  <circle cx="95" cy="84" r="48" fill="url(#football-sphere)" />
                  <g clipPath="url(#football-clip)">
                    {Array.from({ length: 5 }).map((_, i) => {
                      const R = 48;
                      const cx = 95;
                      const cy = 84;
                      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
                      const vx = cx + Math.cos(angle) * (R * 0.33);
                      const vy = cy + Math.sin(angle) * (R * 0.33);
                      const ox = cx + Math.cos(angle) * (R * 0.94);
                      const oy = cy + Math.sin(angle) * (R * 0.94);
                      const outerPts = Array.from({ length: 5 }, (_, k) => {
                        const phi = angle + Math.PI + (k * 2 * Math.PI) / 5;
                        return [
                          ox + Math.cos(phi) * (R * 0.3),
                          oy + Math.sin(phi) * (R * 0.3),
                        ] as [number, number];
                      });
                      const leftEdgeAngle = angle - Math.PI / 5;
                      const rightEdgeAngle = angle + Math.PI / 5;
                      return (
                        <g key={i}>
                          <line
                            x1={vx}
                            y1={vy}
                            x2={outerPts[0][0]}
                            y2={outerPts[0][1]}
                            stroke="#475569"
                            strokeWidth="2.2"
                          />
                          <line
                            x1={outerPts[4][0]}
                            y1={outerPts[4][1]}
                            x2={cx + Math.cos(leftEdgeAngle) * (R * 1.04)}
                            y2={cy + Math.sin(leftEdgeAngle) * (R * 1.04)}
                            stroke="#64748b"
                            strokeWidth="1.8"
                          />
                          <line
                            x1={outerPts[1][0]}
                            y1={outerPts[1][1]}
                            x2={cx + Math.cos(rightEdgeAngle) * (R * 1.04)}
                            y2={cy + Math.sin(rightEdgeAngle) * (R * 1.04)}
                            stroke="#64748b"
                            strokeWidth="1.8"
                          />
                          <polygon
                            points={outerPts.map((p) => p.join(",")).join(" ")}
                            fill="#141c2a"
                          />
                        </g>
                      );
                    })}
                    <polygon
                      points={Array.from({ length: 5 }, (_, i) => {
                        const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
                        return `${95 + Math.cos(angle) * (48 * 0.33)},${84 + Math.sin(angle) * (48 * 0.33)}`;
                      }).join(" ")}
                      fill="#141c2a"
                    />
                  </g>
                  <circle
                    cx="95"
                    cy="84"
                    r="48"
                    fill="none"
                    stroke="#64748b"
                    strokeWidth="2"
                  />
                </svg>

                <span
                  className={cn(
                    "-mt-10 rounded-full border-2 bg-slate-950 px-4 py-1 text-xs font-black tracking-wider shadow-lg",
                    style.accentBorder,
                    style.accentText
                  )}
                >
                  {current.placeBadge}
                </span>
              </div>
            </div>

            {/* Right Column: Game Lockup + Calligraphic Certificate Text */}
            <div className="flex flex-col items-center text-center">
              {/* EA SPORTS FC 26 / Game Logo Lockup */}
              <div className="mb-3 inline-flex items-center gap-2.5 rounded-xl border border-lime-400/60 bg-slate-950/90 px-4 py-2 shadow-lg">
                <svg width="24" height="20" viewBox="0 0 24 20">
                  <polygon points="2,2 22,2 12,18" fill="#76e619" />
                </svg>
                <div className="text-left leading-tight">
                  <div className="text-[9px] font-bold uppercase tracking-[0.2em] text-slate-400">
                    Edición Oficial
                  </div>
                  <div className="text-xs sm:text-sm font-black uppercase tracking-wider text-white">
                    {current.gameName}
                  </div>
                </div>
              </div>

              {/* Calligraphic Certificate Header */}
              <h2
                className={cn(
                  "font-serif italic font-bold text-3xl sm:text-5xl leading-[1.05] drop-shadow",
                  style.accentText
                )}
              >
                Certificado de
                <span className="block">Reconocimiento</span>
              </h2>

              <div
                className={cn(
                  "mt-3 inline-flex items-center gap-1.5 rounded-full px-4 py-1 text-xs font-black tracking-widest uppercase shadow",
                  style.accentBg
                )}
              >
                <Trophy className="h-3.5 w-3.5" />
                {current.placeBadge} • {current.placeTitle}
              </div>

              <p className="mt-4 font-serif text-xs sm:text-sm tracking-[0.22em] text-slate-200 uppercase">
                Este premio se otorga a
              </p>

              <div className="mt-1.5 font-serif italic font-bold text-3xl sm:text-5xl text-white drop-shadow">
                {current.playerName}
              </div>
              <div
                className={cn(
                  "mt-2 h-0.5 w-56 sm:w-72 rounded-full",
                  current.place === 1
                    ? "bg-amber-400"
                    : current.place === 2
                      ? "bg-slate-300"
                      : current.place === 3
                        ? "bg-amber-500"
                        : "bg-emerald-400"
                )}
              />

              {current.teamName && (
                <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-slate-950/80 px-4 py-1.5 shadow">
                  <TeamCrest teamName={current.teamName} size="sm" />
                  <span className="text-xs sm:text-sm font-bold text-white">
                    {current.teamName}
                  </span>
                </div>
              )}

              <p className="mt-3 max-w-lg font-serif text-xs sm:text-sm text-slate-100/90 leading-relaxed">
                {current.citationLine}
              </p>

              <div className="mt-2 text-xs font-extrabold uppercase tracking-widest text-lime-300">
                {current.tournamentName} • {current.dateFormatted}
              </div>

              {/* Stats Row */}
              <div className="mt-4 grid w-full max-w-md grid-cols-4 gap-2">
                {[
                  { label: "PJ", value: current.matchesPlayed },
                  { label: "Victorias", value: current.wins },
                  { label: "Goles", value: current.goalsScored },
                  { label: "Participantes", value: current.totalParticipants },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-lg border border-emerald-400/35 bg-[#022e19]/90 px-2 py-2"
                  >
                    <div className="font-mono text-base sm:text-lg font-black text-white tabular-nums">
                      {stat.value}
                    </div>
                    <div className="text-[9px] font-bold uppercase tracking-wider text-emerald-200">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>

              {/* Spacious Organizer Signature */}
              <div className="mt-10 sm:mt-12 w-full max-w-xs text-center text-[10px] sm:text-xs text-slate-100">
                <div className="border-t border-slate-200/60 pt-2 font-bold uppercase tracking-wider">
                  Firma del Organizador del Torneo
                </div>
              </div>

              <div className="mt-3 flex items-center gap-1.5 text-[10px] text-emerald-200/75">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>
                  FC 26 Torneo Play • Partidos de {current.matchDuration} min por tiempo
                </span>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
