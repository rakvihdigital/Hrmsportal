"use client";

import { Coffee, PauseCircle, Sun, Utensils } from "lucide-react";
import type { BreakSlot } from "@/lib/attendanceBreaks";

export function BreakSlotIcon({
  slot,
  className = "w-3.5 h-3.5 shrink-0",
}: {
  slot: BreakSlot;
  className?: string;
}) {
  switch (slot) {
    case "afternoon":
      return <Utensils className={className} />;
    case "evening":
      return <Coffee className={className} />;
    case "morning":
      return <Sun className={className} />;
    default:
      return <PauseCircle className={className} />;
  }
}
