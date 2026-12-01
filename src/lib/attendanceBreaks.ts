export type BreakSlot = "afternoon" | "evening" | "morning" | "other";

export interface BreakEntry {
  id: string;
  slot: BreakSlot;
  comment: string;
  start_time: string;
  end_time?: string | null;
  duration_seconds: number;
}

export const BREAK_SLOT_META: Record<
  BreakSlot,
  {
    label: string;
    shortLabel: string;
    lightClass: string;
    darkClass: string;
  }
> = {
  afternoon: {
    label: "Lunch Break",
    shortLabel: "Lunch",
    lightClass: "bg-amber-50 text-amber-800 border-amber-200",
    darkClass: "bg-amber-950/40 text-amber-300 border-amber-800/50",
  },
  evening: {
    label: "Evening Break",
    shortLabel: "Evening",
    lightClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
    darkClass: "bg-indigo-950/40 text-indigo-300 border-indigo-800/50",
  },
  morning: {
    label: "Morning Break",
    shortLabel: "Morning",
    lightClass: "bg-sky-50 text-sky-700 border-sky-200",
    darkClass: "bg-sky-950/40 text-sky-300 border-sky-800/50",
  },
  other: {
    label: "Break",
    shortLabel: "Break",
    lightClass: "bg-slate-100 text-slate-700 border-slate-200",
    darkClass: "bg-zinc-800 text-zinc-300 border-zinc-700",
  },
};

export function detectDefaultBreakSlot(date = new Date()): BreakSlot {
  const hour = date.getHours();
  if (hour >= 12 && hour < 16) return "afternoon";
  if (hour >= 16) return "evening";
  return "morning";
}

export function formatBreakDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds || 0));
  if (safe < 60) return `${safe}s`;
  const h = Math.floor(safe / 3600);
  const m = Math.round((safe % 3600) / 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function normalizeBreaks(raw: unknown): BreakEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    .map((item, idx) => {
      const slotRaw = String(item.slot || "other");
      const slot: BreakSlot =
        slotRaw === "afternoon" || slotRaw === "evening" || slotRaw === "morning" || slotRaw === "other"
          ? slotRaw
          : "other";
      return {
        id: String(item.id || `brk-${idx}`),
        slot,
        comment: String(item.comment || "").trim(),
        start_time: String(item.start_time || ""),
        end_time: item.end_time ? String(item.end_time) : null,
        duration_seconds: Number(item.duration_seconds || 0),
      };
    });
}
