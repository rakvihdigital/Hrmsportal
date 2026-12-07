"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "../../../lib/supabase";
import { useTheme } from "@/app/providers/ThemeProvider";
import { BreakSlotIcon } from "@/app/components/BreakSlotIcon";
import {
  BREAK_SLOT_META,
  detectDefaultBreakSlot,
  formatBreakDuration,
  normalizeBreaks,
  type BreakEntry,
  type BreakSlot,
} from "@/lib/attendanceBreaks";

interface AttendanceRecord {
  id: string;
  date: string;
  status: "idle" | "active" | "paused" | "completed";
  working_on: string;
  start_time: string;
  end_time?: string;
  total_work_seconds: number;
  break_seconds?: number;
  breaks?: BreakEntry[];
}

interface HolidayRecord {
  id: string;
  title: string;
  holiday_date: string; // "YYYY-MM-DD"
  category: string;
  description?: string;
}

const TARGET_SECONDS = 28800;
const HARD_LIMIT_SECONDS = 32400;

// Safe localStorage helpers
const lsGet = (key: string): string | null => {
  try { return localStorage.getItem(key); } catch { return null; }
};
const lsSet = (key: string, value: string) => {
  try { localStorage.setItem(key, value); } catch { }
};
const lsRemove = (key: string) => {
  try { localStorage.removeItem(key); } catch { }
};

const formatTime = (secs: number): string => {
  const s = Math.max(0, Math.floor(secs));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return [h, m, sec].map((v) => String(v).padStart(2, "0")).join(":");
};

export default function AttendancePage() {
  const { darkMode } = useTheme();
  const [status, setStatus] = useState<"idle" | "active" | "paused" | "completed">("idle");
  const [timer, setTimer] = useState(0);
  const timerRef = useRef(0);
  const [startTime, setStartTime] = useState<string | null>(null);
  const [workingOn, setWorkingOn] = useState("");
  const [attendanceId, setAttendanceId] = useState<string | null>(null);

  // NEW: tracks cumulative paused/break duration in seconds, always subtracted
  // from (now - start_time) to get the true live work timer.
  const breakSecondsRef = useRef(0);
  const [breaks, setBreaks] = useState<BreakEntry[]>([]);
  const breaksRef = useRef<BreakEntry[]>([]);
  const [activeBreak, setActiveBreak] = useState<BreakEntry | null>(null);
  const [breakTimer, setBreakTimer] = useState(0);
  const [showBreakModal, setShowBreakModal] = useState(false);
  const [breakSlot, setBreakSlot] = useState<BreakSlot>(() => detectDefaultBreakSlot());
  const [breakComment, setBreakComment] = useState("");
  const [breakError, setBreakError] = useState("");
  const [isStartingBreak, setIsStartingBreak] = useState(false);

  // history holds only PAST completed/finalized records — never the active one
  const [history, setHistory] = useState<AttendanceRecord[]>([]);
  const [holidays, setHolidays] = useState<HolidayRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isStopping, setIsStopping] = useState(false);

  const shiftCompleteNotifiedRef = useRef(false);
  const [showShiftBanner, setShowShiftBanner] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTask, setEditTask] = useState("");
  const [lastSavedTask, setLastSavedTask] = useState("");

  const progress = Math.min((timer / TARGET_SECONDS) * 100, 100);

  // ─── Helpers ──────────────────────────────────────────────────────────────
  const todayStr = (): string => new Date().toISOString().split("T")[0];

  // ─── Fetch active session + history + holidays ─────────────────────────────
  const fetchAttendance = useCallback(async () => {
    setIsLoading(true);
    const empId = lsGet("user_id");
    if (!empId) { setIsLoading(false); return; }

    // 1. Fetch the most recent record for this employee
    const { data: latestData } = await supabase
      .from("attendance")
      .select("*")
      .eq("employee_id", empId)
      .order("start_time", { ascending: false })
      .limit(1);

    const latestRecord = latestData?.[0];

    // 2. Decide if latest record is an active/paused session
    const isLiveSession =
      latestRecord &&
      (latestRecord.status === "active" || latestRecord.status === "paused");

    // 3. Hydrate live-session state
    if (isLiveSession) {
      const loadedBreaks = normalizeBreaks(latestRecord.breaks);
      setAttendanceId(latestRecord.id);
      setStatus(latestRecord.status);
      setWorkingOn(latestRecord.working_on);
      setStartTime(latestRecord.start_time);
      breakSecondsRef.current = latestRecord.break_seconds || 0;
      setBreaks(loadedBreaks);
      breaksRef.current = loadedBreaks;
      setLastSavedTask(latestRecord.working_on);

      if (latestRecord.status === "active") {
        setActiveBreak(null);
        setBreakTimer(0);
        // Live calculation: total elapsed since start, minus all break time.
        // This is always correct on reload/reconnect — no drift-recovery hacks needed.
        const startMs = new Date(latestRecord.start_time).getTime();
        const liveSeconds = Math.floor((Date.now() - startMs) / 1000) - breakSecondsRef.current;
        const safeSeconds = Math.max(0, liveSeconds);
        setTimer(safeSeconds);
        timerRef.current = safeSeconds;

        if (safeSeconds >= TARGET_SECONDS) {
          setShowShiftBanner(true);
          shiftCompleteNotifiedRef.current = true;
        }
      } else {
        // Paused: timer is frozen at whatever was last saved.
        const frozen = latestRecord.total_work_seconds || 0;
        setTimer(frozen);
        timerRef.current = frozen;

        // Hydrate ongoing break timer from the open break entry (or last_updated fallback).
        const openBreak = loadedBreaks.find((b) => !b.end_time) || {
          id: "brk-live",
          slot: detectDefaultBreakSlot(latestRecord.last_updated ? new Date(latestRecord.last_updated) : new Date()),
          comment: "On break",
          start_time: latestRecord.last_updated || new Date().toISOString(),
          end_time: null,
          duration_seconds: 0,
        };
        setActiveBreak(openBreak);
        const breakStartMs = new Date(openBreak.start_time).getTime();
        setBreakTimer(Math.max(0, Math.floor((Date.now() - breakStartMs) / 1000)));

        if (frozen >= TARGET_SECONDS) {
          setShowShiftBanner(true);
          shiftCompleteNotifiedRef.current = true;
        }
      }
    }

    // 4. Fetch history — ALWAYS exclude the live session row so today never
    //    appears as a completed card while actively working
    let historyQuery = supabase
      .from("attendance")
      .select("*")
      .eq("employee_id", empId)
      .order("start_time", { ascending: false });

    if (isLiveSession) {
      // Exclude the active/paused row from history
      historyQuery = historyQuery.neq("id", latestRecord.id);
    }

    const { data: pastData } = await historyQuery;
    setHistory(pastData || []);

    // 5. Fetch company holidays for this month
    const now = new Date();
    const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0)
      .toISOString()
      .split("T")[0];

    const { data: holidayData } = await supabase
      .from("company_holidays")
      .select("*")
      .gte("holiday_date", monthStart)
      .lte("holiday_date", monthEnd);

    setHolidays(holidayData || []);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    fetchAttendance();
  }, [fetchAttendance]);

  // ─── Timer + business logic ────────────────────────────────────────────────
  useEffect(() => {
    if (status !== "active" || !startTime) return;

    const interval = setInterval(() => {
      const now = Date.now();
      const start = new Date(startTime).getTime();
      // Subtract accumulated break time so pauses never count as work.
      const rawSeconds = Math.floor((now - start) / 1000) - breakSecondsRef.current;
      const diffInSeconds = Math.max(0, rawSeconds);

      setTimer(diffInSeconds);
      timerRef.current = diffInSeconds;

      if (diffInSeconds >= HARD_LIMIT_SECONDS) {
        executeStop(attendanceId!);
        sendEmailNotification("9h", diffInSeconds);
      } else if (diffInSeconds >= TARGET_SECONDS && !shiftCompleteNotifiedRef.current) {
        setShowShiftBanner(true);
        sendEmailNotification("8h", diffInSeconds);
        shiftCompleteNotifiedRef.current = true;
      }
    }, 1000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, startTime, attendanceId]);

  // ─── Live Break Timer (counts up separately while paused) ──────────────────
  useEffect(() => {
    if (status !== "paused" || !activeBreak?.start_time) return;

    const tick = () => {
      const startMs = new Date(activeBreak.start_time).getTime();
      setBreakTimer(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [status, activeBreak]);

// ─── Email helper ─────────────────────────────────────────────────────────
  const sendEmailNotification = async (
    type: "8h" | "9h",
    workedSeconds: number
  ) => {
    const userEmail = lsGet("user_email");
    const userName = lsGet("user_name") || "there";

    const isHardLimit = type === "9h";
    const subject = isHardLimit
      ? "Your shift was auto-closed after 9 hours"
      : "You've reached your 8-hour target";

    const heading = isHardLimit
      ? "Shift Auto-Closed"
      : "8-Hour Target Reached";

    // Enhanced and more detailed body text
    const bodyLine = isHardLimit
      ? "Your active attendance session has reached the maximum 9-hour hard limit. To ensure compliance and keep your daily timesheet accurate, your shift has been automatically finalized and logged."
      : "Great job on your progress today! You have successfully completed your 8-hour target milestone. Your work session is still actively running — please ensure you wrap up your pending tasks and click 'Stop Work' whenever you are ready to check out.";

    const html = `
  <div style="font-family: -apple-system, Segoe UI, Roboto, Arial, sans-serif; background:#f4f4f5; padding:32px 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px; margin:0 auto; background:#ffffff; border-radius:16px; overflow:hidden; border:1px solid #e4e4e7; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
      <tr>
        <td style="background:${isHardLimit ? "#e11d48" : "#059669"}; padding:24px 32px;">
          <p style="margin:0; color:#ffffff; font-size:13px; font-weight:700; letter-spacing:0.05em; text-transform:uppercase; opacity:0.85;">
            Rakvih Attendance Tracking
          </p>
          <h1 style="margin:8px 0 0; color:#ffffff; font-size:20px; font-weight:800;">
            ${heading}
          </h1>
        </td>
      </tr>
      <tr>
        <td style="padding:28px 32px 28px;">
          <p style="margin:0 0 16px; color:#18181b; font-size:14px; font-weight:600;">
            Hi ${userName},
          </p>
          <p style="margin:0 0 24px; color:#3f3f46; font-size:14px; line-height:1.6;">
            ${bodyLine}
          </p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5; border-radius:12px;">
            <tr>
              <td style="padding:16px 20px;">
                <p style="margin:0 0 4px; font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.05em; color:#71717a;">
                  Total Logged Time
                </p>
                <p style="margin:0; font-size:24px; font-weight:800; font-family: 'Courier New', monospace; color:#18181b; letter-spacing: 0.5px;">
                  ${formatTime(workedSeconds)}
                </p>
              </td>
            </tr>
          </table>
          <p style="margin:20px 0 0; color:#71717a; font-size:13px; line-height:1.5;">
            You can view your complete breakdown, past logs, and break durations directly on your portal dashboard.
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 32px; background:#fafafa; border-top:1px solid #f0f0f0;">
          <p style="margin:0; font-size:11px; color:#a1a1aa;">
            Automated operational alert from Rakvih Attendance Tracking portal.
          </p>
        </td>
      </tr>
    </table>
  </div>`;

    try {
      await fetch("/api/send-attendance-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: userEmail, subject, html }),
      });
    } catch (e) {
      console.error("Email failed to dispatch:", e);
    }
  };
  // ─── Shared stop logic ────────────────────────────────────────────────────
  const executeStop = async (id: string) => {
    const now = new Date().toISOString();
    let finalBreakSeconds = Math.round(breakSecondsRef.current);
    const currentBreaks = [...breaksRef.current];
    const openIdx = currentBreaks.findIndex((b) => !b.end_time);
    if (openIdx !== -1) {
      const openBreak = currentBreaks[openIdx];
      const elapsed = Math.max(0, Math.floor((Date.now() - new Date(openBreak.start_time).getTime()) / 1000));
      currentBreaks[openIdx] = { ...openBreak, end_time: now, duration_seconds: elapsed };
      finalBreakSeconds += elapsed;
    }

    let { error } = await supabase
      .from("attendance")
      .update({
        status: "completed",
        end_time: now,
        total_work_seconds: Math.round(timerRef.current),
        break_seconds: finalBreakSeconds,
        breaks: currentBreaks,
        last_updated: now,
      })
      .eq("id", id);

    if (error && error.message.toLowerCase().includes("breaks")) {
      const retry = await supabase
        .from("attendance")
        .update({
          status: "completed",
          end_time: now,
          total_work_seconds: Math.round(timerRef.current),
          break_seconds: finalBreakSeconds,
          last_updated: now,
        })
        .eq("id", id);
      error = retry.error;
    }

    if (!error) {
      lsRemove(`attendance_timer_${id}`);
      setStatus("idle");
      setAttendanceId(null);
      setTimer(0);
      timerRef.current = 0;
      breakSecondsRef.current = 0;
      setBreaks([]);
      breaksRef.current = [];
      setActiveBreak(null);
      setBreakTimer(0);
      setStartTime(null);
      setWorkingOn("");
      setLastSavedTask("");
      setShowShiftBanner(false);
      shiftCompleteNotifiedRef.current = false;
      await fetchAttendance();
    } else {
      console.error("Stop error:", error);
      alert(`Error closing session: ${error.message}`);
    }
  };

  // ─── Manual start ──────────────────────────────────────────────────────────
  const handleStart = async () => {
    if (new Date().getDay() === 0) return alert("Today is Sunday — rest day. You cannot start a work session.");
    const todayHoliday = holidays.find((h) => h.holiday_date === todayStr());
    if (todayHoliday) return alert(`Today is a holiday: ${todayHoliday.title}. You cannot start a work session.`);
    if (!workingOn.trim()) return alert("Please clarify what task you are initiating!");
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }

    const now = new Date().toISOString();

    let { data, error } = await supabase
      .from("attendance")
      .insert([{
        employee_id: lsGet("user_id"),
        working_on: workingOn,
        start_time: now,
        status: "active",
        date: now.split("T")[0],
        total_work_seconds: 0,
        break_seconds: 0,
        breaks: [],
        last_updated: now,
      }])
      .select()
      .single();

    if (error && error.message.toLowerCase().includes("breaks")) {
      const retry = await supabase
        .from("attendance")
        .insert([{
          employee_id: lsGet("user_id"),
          working_on: workingOn,
          start_time: now,
          status: "active",
          date: now.split("T")[0],
          total_work_seconds: 0,
          break_seconds: 0,
          last_updated: now,
        }])
        .select()
        .single();
      data = retry.data;
    }

    if (data) {
      setAttendanceId(data.id);
      setStartTime(now);
      setStatus("active");
      setTimer(0);
      timerRef.current = 0;
      breakSecondsRef.current = 0;
      setBreaks([]);
      breaksRef.current = [];
      setActiveBreak(null);
      setBreakTimer(0);
      setLastSavedTask(workingOn);
      shiftCompleteNotifiedRef.current = false;
      setShowShiftBanner(false);
      lsSet(`attendance_timer_${data.id}`, JSON.stringify({ time: 0, lastTick: Date.now() }));
    }
  };

  // ─── Confirm Break Modal -> Start Break ────────────────────────────────────
  const handleConfirmStartBreak = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attendanceId) return;
    const trimmed = breakComment.trim();
    if (!trimmed) {
      setBreakError("Please enter what break you are taking (required).");
      return;
    }

    setIsStartingBreak(true);
    setBreakError("");
    try {
      const currentWork = Math.round(timerRef.current);
      const now = new Date().toISOString();
      const newBreak: BreakEntry = {
        id: `brk-${Date.now()}`,
        slot: breakSlot,
        comment: trimmed,
        start_time: now,
        end_time: null,
        duration_seconds: 0,
      };
      const nextBreaks = [...breaksRef.current, newBreak];

      let { error } = await supabase
        .from("attendance")
        .update({
          status: "paused",
          total_work_seconds: currentWork,
          breaks: nextBreaks,
          last_updated: now,
        })
        .eq("id", attendanceId);

      if (error && error.message.toLowerCase().includes("breaks")) {
        const retry = await supabase
          .from("attendance")
          .update({
            status: "paused",
            total_work_seconds: currentWork,
            last_updated: now,
          })
          .eq("id", attendanceId);
        error = retry.error;
      }

      if (error) {
        setBreakError(`Could not start break: ${error.message}`);
        return;
      }

      setBreaks(nextBreaks);
      breaksRef.current = nextBreaks;
      setActiveBreak(newBreak);
      setBreakTimer(0);
      setStatus("paused");
      setTimer(currentWork);
      timerRef.current = currentWork;
      setShowBreakModal(false);
      setBreakComment("");
      lsSet(`attendance_timer_${attendanceId}`, JSON.stringify({ time: currentWork, lastTick: Date.now() }));
    } finally {
      setIsStartingBreak(false);
    }
  };

  // ─── Pause / Resume ────────────────────────────────────────────────────────
  const handleTogglePause = async () => {
    if (!attendanceId) return;

    if (status === "active") {
      // Open mandatory break reason pop-up before pausing.
      setBreakSlot(detectDefaultBreakSlot());
      setBreakComment("");
      setBreakError("");
      setShowBreakModal(true);
      return;
    }

    // ── Going PAUSED -> ACTIVE ──
    // Fetch the record fresh so the break duration is based on the real
    // DB timestamp (accurate even if the browser was closed during the break).
    let freshRecord: { last_updated?: string; break_seconds?: number; breaks?: unknown } | null = null;
    const firstTry = await supabase
      .from("attendance")
      .select("last_updated, break_seconds, breaks")
      .eq("id", attendanceId)
      .single();

    if (firstTry.error && firstTry.error.message.toLowerCase().includes("breaks")) {
      const fallbackTry = await supabase
        .from("attendance")
        .select("last_updated, break_seconds")
        .eq("id", attendanceId)
        .single();
      freshRecord = fallbackTry.data;
    } else {
      freshRecord = firstTry.data;
    }

    const existingBreaks = normalizeBreaks(freshRecord?.breaks ?? breaksRef.current);
    const openIdx = existingBreaks.findIndex((b) => !b.end_time);
    const breakStartIso =
      (openIdx !== -1 ? existingBreaks[openIdx].start_time : null) ||
      activeBreak?.start_time ||
      freshRecord?.last_updated;

    const pausedAtMs = breakStartIso ? new Date(breakStartIso).getTime() : Date.now();
    const breakDuration = Math.max(0, Math.floor((Date.now() - pausedAtMs) / 1000));
    const newBreakSeconds = (freshRecord?.break_seconds || 0) + breakDuration;
    const now = new Date().toISOString();

    const updatedBreaks = [...existingBreaks];
    if (openIdx !== -1) {
      updatedBreaks[openIdx] = {
        ...updatedBreaks[openIdx],
        end_time: now,
        duration_seconds: breakDuration,
      };
    } else if (activeBreak) {
      updatedBreaks.push({
        ...activeBreak,
        end_time: now,
        duration_seconds: breakDuration,
      });
    }

    const { error } = await supabase
      .from("attendance")
      .update({
        status: "active",
        break_seconds: newBreakSeconds,
        breaks: updatedBreaks,
        last_updated: now,
      })
      .eq("id", attendanceId);

    if (error && error.message.toLowerCase().includes("breaks")) {
      await supabase
        .from("attendance")
        .update({
          status: "active",
          break_seconds: newBreakSeconds,
          last_updated: now,
        })
        .eq("id", attendanceId);
    }

    breakSecondsRef.current = newBreakSeconds;
    setBreaks(updatedBreaks);
    breaksRef.current = updatedBreaks;
    setActiveBreak(null);
    setBreakTimer(0);
    setStatus("active");
    // startTime stays the same (original clock-in) — the ticking effect
    // now correctly subtracts the updated breakSecondsRef.current.
    lsSet(`attendance_timer_${attendanceId}`, JSON.stringify({ time: timerRef.current, lastTick: Date.now() }));
  };

  // ─── Manual stop ──────────────────────────────────────────────────────────
  const handleStop = async () => {
    if (isStopping || !attendanceId) return;
    const confirmStop = window.confirm("Are you sure you want to wrap up and finalize your timesheet logs for today?");
    if (!confirmStop) return;
    setIsStopping(true);
    await executeStop(attendanceId);
    setIsStopping(false);
  };

  // ─── Task field blur ──────────────────────────────────────────────────────
  const updateTask = async () => {
    if (!attendanceId || workingOn === lastSavedTask) return;
    await supabase.from("attendance").update({ working_on: workingOn }).eq("id", attendanceId);
    setLastSavedTask(workingOn);
  };

  // ─── Inline history edit ──────────────────────────────────────────────────
  const startInlineEditing = (record: AttendanceRecord) => {
    setEditingId(record.id);
    setEditTask(record.working_on);
  };

  const saveInlineEdit = async (id: string) => {
    const { error } = await supabase.from("attendance").update({ working_on: editTask }).eq("id", id);
    if (!error) {
      setEditingId(null);
      const empId = lsGet("user_id");
      let q = supabase.from("attendance").select("*").eq("employee_id", empId).order("start_time", { ascending: false });
      if (attendanceId) q = q.neq("id", attendanceId);
      const { data } = await q;
      if (data) setHistory(data);
    } else {
      alert("Failed updating log entry.");
    }
  };

  // ─── Status color helpers ─────────────────────────────────────────────────
  const getStatusColor = (stat: string) => {
    if (stat === "active") return "bg-[#505824]";
    if (stat === "paused") return "bg-amber-500";
    return darkMode ? "bg-zinc-500" : "bg-slate-400";
  };

  const getStatusBadge = (stat: string) => {
    if (stat === "active") return darkMode ? "bg-[#d4e19c]/15 text-[#d4e19c]" : "bg-[#edf2e4] text-[#505824]";
    if (stat === "paused") return darkMode ? "bg-amber-950/30 text-amber-400" : "bg-amber-50 text-amber-700";
    return darkMode ? "bg-zinc-800 text-zinc-400" : "bg-slate-100 text-slate-700";
  };

  // ─── Monthly calendar computation ─────────────────────────────────────────
  const getMonthDays = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const today = now.getDate();
    const currentTodayStr = todayStr();
    const days = [];

    for (let d = today; d >= 1; d--) {
      const date = new Date(year, month, d);
      // Use local date string to avoid UTC offset shifting the date
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const isSunday = date.getDay() === 0;
      const isToday = dateStr === currentTodayStr;
      const record = history.find((h) => h.date === dateStr);
      const holiday = holidays.find((h) => h.holiday_date === dateStr);
      days.push({ date, dateStr, isSunday, isToday, record, holiday });
    }
    return days;
  };

  const getMonthlySummary = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const today = now.getDate();
    const currentTodayStr = todayStr();

    let fullCount = 0, shortCount = 0, absentCount = 0;

    for (let d = 1; d <= today; d++) {
      const date = new Date(year, month, d);
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const isSunday = date.getDay() === 0;
      const isHoliday = holidays.some((h) => h.holiday_date === dateStr);
      const isToday = dateStr === currentTodayStr;

      // Skip Sundays and holidays from counts
      if (isSunday || isHoliday) continue;
      // Skip today if session is live (not yet finalized)
      if (isToday && (status === "active" || status === "paused")) continue;

      const record = history.find((h) => h.date === dateStr);
      if (!record) { absentCount++; continue; }
      if (record.total_work_seconds >= TARGET_SECONDS) fullCount++;
      else shortCount++;
    }

    return { fullCount, shortCount, absentCount };
  };

  const monthDays = getMonthDays();
  const { fullCount, shortCount, absentCount } = getMonthlySummary();
  const currentMonthLabel = new Date().toLocaleString("default", { month: "long", year: "numeric" });
  const todayLabel = new Date().toLocaleDateString([], { month: "short", day: "numeric" });

  // ─── UI ───────────────────────────────────────────────────────────────────
  return (
    <div className={`mx-auto max-w-[1520px] space-y-6 antialiased selection:bg-[#edf2e4] transition-colors duration-300 ${darkMode ? "text-zinc-100" : "text-slate-900"}`}>

      {/* ── Header ── */}
      <div className={`rounded-3xl border p-5 md:p-6 shadow-sm transition-colors duration-300 ${darkMode ? "bg-[#151916] border-white/[0.08]" : "bg-white border-slate-200/80"}`}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className={`text-xl md:text-2xl font-semibold tracking-tight ${darkMode ? "text-white" : "text-slate-900"}`}>
              Workspace Management
            </h2>
            <p className={`text-xs md:text-sm mt-1 font-normal ${darkMode ? "text-zinc-400" : "text-slate-500"}`}>
              Record working milestones, project workloads, and verify past daily submissions.
            </p>
          </div>
          <div className={`text-xs font-mono px-3 py-2 rounded-xl font-semibold flex items-center gap-2 self-start sm:self-auto ${getStatusBadge(status)}`}>
            <span className={`h-2 w-2 rounded-full ${getStatusColor(status)} animate-pulse`} />
            {status === "active" ? "Shift Active" : status === "paused" ? "Break Interval" : "Off Duty"}
          </div>
        </div>
      </div>

      {/* ── 8h Shift Complete Banner ── */}
      {showShiftBanner && (
        <div className="rounded-2xl bg-[#505824] text-white px-4 md:px-6 py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-md">
          <div className="flex items-center gap-3">
            <span className="text-xl">✅</span>
            <div>
              <p className="font-black text-sm tracking-wide">Shift Target Achieved — 8 Hours Completed!</p>
              <p className="text-xs text-[#edf2e4] font-medium">
                Your timer is still running. Click <strong>Stop Work</strong> whenever you're ready to finalize your timesheet.
              </p>
            </div>
          </div>
          <button
            onClick={handleStop}
            disabled={isStopping}
            className="bg-[#ffcf0f] text-[#181f10] font-semibold text-xs px-5 py-2.5 rounded-xl hover:bg-[#f2bd00] transition-colors shadow-sm whitespace-nowrap disabled:opacity-60"
          >
            {isStopping ? "Stopping..." : "Stop Work Now"}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">

        {/* ── Left Panel: Active Session ── */}
        <div className={`lg:col-span-5 p-5 md:p-8 rounded-3xl border flex flex-col justify-between h-fit transition-colors duration-300 ${darkMode ? "bg-[#151916] border-white/[0.08]" : "bg-white border-slate-200/80 shadow-sm"}`}>
          <div>
            <div className="flex items-center justify-between mb-5 md:mb-6">
              <h2 className={`text-xs md:text-sm font-bold uppercase tracking-wider ${darkMode ? "text-zinc-500" : "text-slate-400"}`}>
                Live Workspace Session
              </h2>
              {status !== "idle" && (
                <span className={`text-[11px] font-mono px-2.5 py-0.5 rounded-full font-bold ${showShiftBanner
                  ? "bg-[#edf2e4] text-[#505824]"
                  : status === "active"
                    ? "bg-[#edf2e4] text-[#505824]"
                    : darkMode ? "bg-amber-950/30 text-amber-400" : "bg-amber-50 text-amber-700"
                  }`}>
                  {showShiftBanner ? "Shift Complete ✓" : status === "active" ? "Tracking Live" : "Paused"}
                </span>
              )}
            </div>

            {/* Clock display */}
            <div className={`rounded-2xl p-6 md:p-8 text-center mb-5 md:mb-6 shadow-inner transition-colors duration-700 ${status === "paused" ? "bg-amber-950/90 border border-amber-500/25" : showShiftBanner ? "bg-[#1f2614]" : darkMode ? "bg-zinc-950" : "bg-slate-950"}`}>
              {status === "paused" && activeBreak && (
                <div className="mb-3 flex flex-col items-center gap-1">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    <BreakSlotIcon slot={activeBreak.slot} className="h-3.5 w-3.5 shrink-0" />
                    <span>{BREAK_SLOT_META[activeBreak.slot].label}</span>
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
                  </span>
                  {activeBreak.comment && (
                    <p className="text-xs font-medium text-amber-200/80 max-w-xs truncate">
                      “{activeBreak.comment}”
                    </p>
                  )}
                </div>
              )}
              {isLoading ? (
                <div className="text-4xl md:text-5xl font-mono font-black tracking-widest text-slate-600 animate-pulse">--:--:--</div>
              ) : (
                <div className={`text-4xl md:text-5xl font-mono font-black tracking-widest transition-colors duration-300 ${status === "paused"
                  ? "text-amber-300 drop-shadow-[0_0_12px_rgba(251,191,36,0.35)]"
                  : showShiftBanner
                    ? "text-[#ffcf0f] drop-shadow-[0_0_12px_rgba(255,207,15,0.45)]"
                    : status === "active"
                      ? "text-[#d4e19c] drop-shadow-[0_0_8px_rgba(212,225,156,0.3)]"
                      : "text-amber-400 drop-shadow-[0_0_8px_rgba(245,158,11,0.25)]"
                  }`}>
                  {status === "paused" && activeBreak ? formatTime(breakTimer) : formatTime(timer)}
                </div>
              )}
              {showShiftBanner && status !== "paused" && (
                <p className="text-[11px] text-[#ffcf0f] font-semibold mt-2 tracking-widest uppercase animate-pulse">
                  8-Hour Target Reached
                </p>
              )}
              <p className={`text-xs mt-2 font-medium ${status === "paused" ? "text-amber-200/70" : darkMode ? "text-zinc-400" : "text-slate-400"}`}>
                {status === "paused" && activeBreak
                  ? `Work paused at ${formatTime(timer)} · Break started ${new Date(activeBreak.start_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                  : startTime
                    ? `Session initialized at ${new Date(startTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                    : "System idle; awaiting clock-in instruction"}
              </p>
            </div>

            {/* Progress bar */}
            <div className="space-y-2 mb-6 md:mb-8">
              <div className="flex justify-between text-xs font-semibold text-slate-500">
                <span>Daily Milestone Metrics</span>
                <span>{Math.min(progress, 100).toFixed(1)}% {timer >= TARGET_SECONDS ? "— ✅ Complete" : "Completed"}</span>
              </div>
              <div className={`w-full h-2.5 rounded-full overflow-hidden ${darkMode ? "bg-zinc-800" : "bg-slate-100"}`}>
                <div
                  className={`h-full transition-all duration-500 rounded-full ${showShiftBanner ? "bg-[#ffcf0f]" : status === "active" ? "bg-[#505824]" : "bg-[#ffcf0f]"}`}
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className={`text-[11px] ${darkMode ? "text-zinc-500" : "text-slate-400"}`}>
                {timer >= TARGET_SECONDS
                  ? "✅ 8-hour shift complete. Click Stop Work to register your attendance."
                  : "Standard operational shift target is 8.0 hours — you will be notified on completion."}
              </p>
            </div>

            {/* Task input */}
            <div className="space-y-2 mb-5 md:mb-6">
              <label className={`text-xs font-bold uppercase tracking-wider ${darkMode ? "text-zinc-500" : "text-slate-500"}`}>
                Current Working Objectives
              </label>
              <input
                className={`w-full p-3 md:p-4 rounded-xl border placeholder-slate-400 focus:outline-none focus:border-[#505824] focus:ring-1 focus:ring-[#505824] transition-all text-sm ${darkMode
                  ? "bg-zinc-950 border-zinc-700 text-zinc-100 focus:border-[#505824]"
                  : "bg-slate-50 border-slate-200 text-slate-900 focus:border-[#505824]"
                  }`}
                placeholder="Ex: Refactoring API endpoints, designing onboarding states..."
                value={workingOn}
                onChange={(e) => setWorkingOn(e.target.value)}
                onBlur={status !== "idle" ? updateTask : undefined}
                disabled={status === "completed" || isLoading}
              />
            </div>
          </div>

          {/* Action buttons */}
          <div className="space-y-3">
            {/* Active session card */}
            {status !== "idle" && attendanceId && (
              <div className="group flex flex-col sm:flex-row sm:items-center justify-between p-3 md:p-4 bg-amber-50/60 hover:bg-amber-50 border border-amber-200/60 rounded-2xl transition-all gap-4">
                <div className="flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${status === "active" ? "bg-amber-500 animate-pulse" : "bg-amber-400"}`} />
                    <p className="font-bold text-amber-800 text-sm">Today — Ongoing</p>
                  </div>
                  <p className="text-xs text-amber-700 font-medium line-clamp-2">
                    {workingOn || <span className="italic text-amber-400">No task description</span>}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-xs font-bold px-3 py-1.5 rounded-xl border shadow-sm text-amber-700 bg-amber-100 border-amber-200">
                    {formatTime(timer)}
                  </p>
                  <p className="text-[10px] text-amber-500 font-semibold mt-1">
                    {status === "paused" ? "Paused" : "Live"}
                  </p>
                </div>
              </div>
            )}

            {status === "idle" && (() => {
              const todayHoliday = holidays.find((h) => h.holiday_date === todayStr());
              const isTodaySunday = new Date().getDay() === 0;

              if (isTodaySunday) {
                return (
                  <div className={`p-4 rounded-xl text-center border border-dashed ${darkMode ? "bg-zinc-800 border-zinc-700 text-zinc-400" : "bg-zinc-50 border-zinc-300 text-zinc-500"}`}>
                    <p className="text-lg mb-1">😴</p>
                    <p className="font-black text-sm">Today is Sunday</p>
                    <p className={`text-xs font-semibold mt-1 ${darkMode ? "text-zinc-500" : "text-zinc-400"}`}>Rest day — work sessions are not permitted on Sundays.</p>
                  </div>
                );
              }

              if (todayHoliday) {
                return (
                  <div className={`p-4 rounded-xl text-center border border-dashed ${darkMode ? "bg-[#ffcf0f]/10 border-[#ffcf0f]/30 text-[#ffcf0f]" : "bg-[#ffcf0f]/15 border-[#ffcf0f]/50 text-[#505824]"}`}>
                    <p className="text-lg mb-1">🎉</p>
                    <p className="font-semibold text-sm">Today is a Holiday!</p>
                    <p className={`text-xs font-normal mt-1 ${darkMode ? "text-[#ffcf0f]/80" : "text-[#505824]/80"}`}>{todayHoliday.title} — You cannot start a work session today.</p>
                  </div>
                );
              }

              return (
                <button onClick={handleStart} className={`w-full py-3 md:py-4 font-semibold rounded-xl transition-all tracking-wide text-sm shadow-md ${darkMode ? "bg-[#d4e19c] hover:bg-[#e1ecaf] text-[#181f10]" : "bg-[#505824] hover:bg-[#3f461b] text-white"}`}>
                  START WORK
                </button>
              );
            })()}

            {(status === "active" || status === "paused") && (
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={handleTogglePause}
                  className={`py-3 md:py-4 font-bold rounded-xl transition-all tracking-wide text-sm border ${status === "active"
                    ? "bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100"
                    : darkMode
                      ? "bg-[#d4e19c]/15 border-[#d4e19c]/30 text-[#d4e19c] hover:bg-[#d4e19c]/25"
                      : "bg-[#edf2e4] border-[#505824]/25 text-[#505824] hover:bg-[#dfe8ce]"
                    }`}
                >
                  {status === "active" ? "PAUSE BREAK" : "RESUME WORK"}
                </button>
                <button onClick={handleStop} disabled={isStopping} className="py-3 md:py-4 bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white font-bold rounded-xl transition-all tracking-wide text-sm shadow-md">
                  {isStopping ? "STOPPING..." : "STOP WORK"}
                </button>
              </div>
            )}

            {/* Completed Breaks Taken Today */}
            {breaks.some((b) => Boolean(b.end_time)) && (
              <div className={`rounded-2xl border p-3.5 space-y-2 ${darkMode ? "bg-zinc-950/60 border-zinc-800" : "bg-slate-50 border-slate-200/80"}`}>
                <p className={`text-[10px] font-bold uppercase tracking-wider ${darkMode ? "text-zinc-500" : "text-slate-400"}`}>
                  Today&apos;s Breaks
                </p>
                <div className="flex flex-wrap gap-2">
                  {breaks.filter((b) => Boolean(b.end_time)).map((b) => {
                    const meta = BREAK_SLOT_META[b.slot];
                    return (
                      <span
                        key={b.id}
                        title={`${meta.label}: ${b.comment}`}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${darkMode ? meta.darkClass : meta.lightClass}`}
                      >
                        <BreakSlotIcon slot={b.slot} className="h-3.5 w-3.5 shrink-0" />
                        <span>{meta.shortLabel}</span>
                        <span className="font-mono">· {formatBreakDuration(b.duration_seconds)}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {status === "completed" && (
              <div className={`p-3 md:p-4 rounded-xl text-center text-sm font-semibold ${darkMode ? "bg-zinc-950 border border-zinc-800 text-zinc-500" : "bg-slate-50 border border-slate-200 text-slate-500"}`}>
                ✅ Today's shift is complete. See you tomorrow!
              </div>
            )}
          </div>
        </div>

        {/* ── Right Panel: Monthly Timesheet ── */}
        <div className={`lg:col-span-7 p-5 md:p-8 rounded-3xl border shadow-sm max-h-[80vh] overflow-y-auto transition-colors duration-300 ${darkMode ? "bg-[#151916] border-white/[0.08]" : "bg-white border-slate-200/80"}`}>

          {/* ── Header row ── */}
          <div className="flex items-center justify-between mb-5 md:mb-6">
            <h2 className={`text-xs md:text-sm font-semibold uppercase tracking-wider ${darkMode ? "text-zinc-400" : "text-slate-500"}`}>
              {currentMonthLabel} — Timesheet
            </h2>
            <span className={`text-[11px] font-medium px-3 py-1 rounded-full ${darkMode ? "bg-[#d4e19c]/15 text-[#d4e19c]" : "bg-[#edf2e4] text-[#505824]"}`}>
              Today: {todayLabel}
            </span>
          </div>

          {/* ── Summary stat cards ── */}
          <div className="grid grid-cols-3 gap-3 mb-6">
            <div className={`p-3 md:p-4 rounded-2xl border text-center ${darkMode ? "bg-[#d4e19c]/10 border-[#d4e19c]/25" : "bg-[#edf2e4] border-[#505824]/20"}`}>
              <p className={`text-2xl font-semibold leading-none mb-1 ${darkMode ? "text-[#d4e19c]" : "text-[#505824]"}`}>{fullCount}</p>
              <p className={`text-[10px] font-medium ${darkMode ? "text-[#d4e19c]/80" : "text-[#505824]/80"}`}>Full shifts (8h+)</p>
            </div>
            <div className={`p-3 md:p-4 rounded-2xl border text-center ${darkMode ? "bg-[#ffcf0f]/10 border-[#ffcf0f]/25" : "bg-[#ffcf0f]/15 border-[#ffcf0f]/40"}`}>
              <p className={`text-2xl font-semibold leading-none mb-1 ${darkMode ? "text-[#ffcf0f]" : "text-amber-700"}`}>{shortCount}</p>
              <p className={`text-[10px] font-medium ${darkMode ? "text-[#ffcf0f]/80" : "text-amber-700/80"}`}>Under 8 hours</p>
            </div>
            <div className={`p-3 md:p-4 rounded-2xl border text-center ${darkMode ? "bg-rose-950/20 border-rose-900/40" : "bg-rose-50 border-rose-200"}`}>
              <p className={`text-2xl font-semibold leading-none mb-1 ${darkMode ? "text-rose-400" : "text-rose-600"}`}>{absentCount}</p>
              <p className={`text-[10px] font-medium ${darkMode ? "text-rose-400/80" : "text-rose-600/80"}`}>Absent</p>
            </div>
          </div>

          {/* ── Day rows ── */}
          <div className="space-y-2 md:space-y-3">
            {monthDays.map(({ date, dateStr, isSunday, isToday, record, holiday }) => {
              const label = date.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });

              // ── 1. TODAY with live session ──────────────────────────────
              if (isToday && (status === "active" || status === "paused")) {
                return (
                  <div key={dateStr} className={`flex items-center justify-between p-3 md:p-4 rounded-2xl border ring-1 ring-[#505824]/40 ${darkMode ? "bg-[#d4e19c]/10 border-[#d4e19c]/35" : "bg-[#edf2e4]/80 border-[#505824]/30"}`}>
                    <div className="min-w-0">
                      <p className={`font-bold text-sm ${darkMode ? "text-white" : "text-slate-900"}`}>{label}</p>
                      <p className="text-[11px] text-[#505824] dark:text-[#d4e19c] font-medium truncate max-w-[180px]">
                        {workingOn || "Active session"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`font-mono text-xs font-bold px-2.5 py-1 rounded-lg border ${darkMode ? "text-[#d4e19c] bg-[#d4e19c]/15 border-[#d4e19c]/30" : "text-[#505824] bg-[#edf2e4] border-[#505824]/25"}`}>
                        {formatTime(timer)}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-1 rounded-lg animate-pulse ${darkMode ? "bg-[#ffcf0f]/15 text-[#ffcf0f]" : "bg-[#ffcf0f]/25 text-[#505824]"}`}>
                        ● {status === "paused" ? "PAUSED" : "LIVE"}
                      </span>
                    </div>
                  </div>
                );
              }

              // ── 2. TODAY is a holiday (and no active session) ───────────
              if (isToday && holiday) {
                return (
                  <div key={dateStr} className={`flex items-center justify-between p-3 md:p-4 rounded-2xl border ring-1 ring-[#ffcf0f]/60 ${darkMode ? "bg-[#ffcf0f]/10 border-[#ffcf0f]/30" : "bg-[#ffcf0f]/15 border-[#ffcf0f]/40"}`}>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <p className={`font-semibold text-sm ${darkMode ? "text-white" : "text-slate-900"}`}>{label}</p>
                        <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${darkMode ? "bg-[#ffcf0f]/20 text-[#ffcf0f]" : "bg-[#ffcf0f]/30 text-[#505824]"}`}>TODAY</span>
                      </div>
                      <p className={`text-[11px] font-normal ${darkMode ? "text-[#ffcf0f]/90" : "text-[#505824]"}`}>
                        🎉 {holiday.title}
                        {holiday.description ? ` — ${holiday.description}` : ""}
                      </p>
                    </div>
                    <span className={`text-[10px] font-medium px-2 py-1 rounded-lg shrink-0 ${darkMode ? "bg-[#ffcf0f]/20 text-[#ffcf0f]" : "bg-[#ffcf0f]/30 text-[#505824]"}`}>
                      Holiday
                    </span>
                  </div>
                );
              }

              // ── 3. Company holiday (past day) ───────────────────────────
              if (holiday) {
                return (
                  <div key={dateStr} className={`flex items-center justify-between p-3 rounded-2xl border border-dashed ${darkMode ? "border-[#ffcf0f]/25 bg-[#ffcf0f]/5" : "border-[#ffcf0f]/40 bg-[#ffcf0f]/10"}`}>
                    <div className="min-w-0">
                      <p className={`font-medium text-sm ${darkMode ? "text-[#ffcf0f]" : "text-[#505824]"}`}>{label}</p>
                      <p className={`text-[11px] font-normal ${darkMode ? "text-[#ffcf0f]/75" : "text-[#505824]/80"}`}>
                        🎉 {holiday.title}
                      </p>
                    </div>
                    <span className={`text-[10px] font-medium px-2 py-1 rounded-lg shrink-0 ${darkMode ? "bg-[#ffcf0f]/15 text-[#ffcf0f]" : "bg-[#ffcf0f]/25 text-[#505824]"}`}>
                      {holiday.category}
                    </span>
                  </div>
                );
              }

              // ── 4. Sunday rest day ──────────────────────────────────────
              if (isSunday && !record) {
                return (
                  <div key={dateStr} className={`flex items-center justify-between p-3 rounded-2xl border border-dashed ${darkMode ? "border-zinc-700 bg-zinc-950/50" : "border-zinc-200 bg-zinc-50"}`}>
                    <p className={`font-semibold text-sm ${darkMode ? "text-zinc-500" : "text-zinc-400"}`}>{label}</p>
                    <span className={`text-[10px] font-bold px-2 py-1 rounded-lg ${darkMode ? "bg-zinc-800 text-zinc-500" : "bg-zinc-100 text-zinc-400"}`}>
                      Rest day (Sun)
                    </span>
                  </div>
                );
              }

              // ── 5. Absent — no record for a working day ─────────────────
              if (!record) {
                return (
                  <div key={dateStr} className={`flex items-center justify-between p-3 rounded-2xl border ${darkMode ? "border-red-900/50 bg-red-950/20" : "border-red-200 bg-red-50/50"}`}>
                    <p className={`font-bold text-sm ${darkMode ? "text-red-400" : "text-red-700"}`}>{label}</p>
                    <span className={`text-[10px] font-bold px-2 py-1 rounded-lg ${darkMode ? "bg-red-900/40 text-red-400" : "bg-red-100 text-red-600"}`}>
                      Absent
                    </span>
                  </div>
                );
              }

              // ── 6. Existing completed record ────────────────────────────
              const isOver = record.total_work_seconds >= TARGET_SECONDS;
              return (
                <div
                  key={record.id}
                  className={`group flex items-center justify-between p-3 md:p-4 rounded-2xl border gap-3 transition-all ${isOver
                    ? darkMode
                      ? "bg-[#d4e19c]/[0.07] border-[#d4e19c]/25 hover:bg-[#d4e19c]/12"
                      : "bg-[#edf2e4]/70 border-[#505824]/20 hover:bg-[#edf2e4]"
                    : darkMode
                      ? "bg-red-950/20 border-red-900/40 hover:bg-red-950/30"
                      : "bg-red-50/40 border-red-200/50 hover:bg-red-50"
                    }`}
                >
                  <div className="flex-1 min-w-0">
                    <p className={`font-bold text-sm ${darkMode ? "text-white" : "text-slate-900"}`}>{label}</p>
                    {editingId === record.id ? (
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <input
                          value={editTask}
                          onChange={(e) => setEditTask(e.target.value)}
                          className={`p-1.5 border rounded-lg text-xs w-full max-w-xs focus:outline-none ${darkMode ? "bg-zinc-950 border-zinc-700 text-zinc-100" : "bg-white border-slate-200 text-slate-900"}`}
                        />
                        <button onClick={() => saveInlineEdit(record.id)} className="text-xs text-[#505824] dark:text-[#d4e19c] font-semibold hover:underline">Save</button>
                        <button onClick={() => setEditingId(null)} className="text-xs text-slate-400 font-bold hover:underline">Cancel</button>
                      </div>
                    ) : (
                      <p className={`text-[11px] font-medium truncate ${darkMode ? "text-zinc-400" : "text-slate-500"}`}>
                        {record.working_on || <span className={darkMode ? "text-zinc-600" : "text-slate-400"}>No task logged</span>}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 md:gap-3 shrink-0">
                    <div className="text-right">
                      <p className={`font-mono text-xs font-bold px-2.5 py-1 rounded-lg border ${isOver
                        ? darkMode ? "text-[#d4e19c] bg-[#d4e19c]/15 border-[#d4e19c]/30" : "text-[#505824] bg-[#edf2e4] border-[#505824]/25"
                        : darkMode ? "text-red-400 bg-red-950/30 border-red-900/40" : "text-red-600 bg-red-100 border-red-200"
                        }`}>
                        {formatTime(record.total_work_seconds)}
                      </p>
                      <p className={`text-[10px] font-semibold mt-0.5 ${isOver ? "text-[#505824] dark:text-[#d4e19c]" : "text-rose-500"}`}>
                        {isOver ? "✓ Full shift" : "⚠ Incomplete"}
                      </p>
                    </div>
                    {editingId !== record.id && (
                      <button
                        onClick={() => startInlineEditing(record)}
                        className={`text-xs font-semibold lg:opacity-0 lg:group-hover:opacity-100 transition-opacity ${darkMode ? "text-zinc-500 hover:text-zinc-300" : "text-slate-400 hover:text-slate-600"}`}
                      >
                        Edit
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* ── Month note ── */}
          <p className={`text-[11px] text-center mt-5 py-2 px-4 rounded-xl ${darkMode ? "bg-zinc-800 text-zinc-500" : "bg-slate-50 text-slate-400"}`}>
            📅 Showing {currentMonthLabel} only
          </p>
        </div>

      </div>

      {/* ── Mandatory Break Reason Pop-up Modal ── */}
      {showBreakModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          onClick={() => !isStartingBreak && setShowBreakModal(false)}
        >
          <form
            onSubmit={handleConfirmStartBreak}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-3xl border p-6 shadow-2xl space-y-5 ${darkMode ? "bg-[#151916] border-white/[0.08] text-zinc-100" : "bg-white border-slate-200/80 text-slate-900"}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-black tracking-tight">Start Break</h3>
                <p className={`text-xs mt-0.5 font-medium ${darkMode ? "text-zinc-400" : "text-slate-500"}`}>
                  Tell us which break you&apos;re taking before pausing your shift.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBreakModal(false)}
                disabled={isStartingBreak}
                aria-label="Close break modal"
                className={`rounded-lg px-2 py-1 text-xs font-bold ${darkMode ? "text-zinc-500 hover:text-zinc-200" : "text-slate-400 hover:text-slate-700"}`}
              >
                ✕
              </button>
            </div>

            <div className="space-y-2">
              <label className={`block text-[11px] font-bold uppercase tracking-wider ${darkMode ? "text-zinc-400" : "text-slate-500"}`}>
                Break Type
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(["afternoon", "evening", "morning", "other"] as BreakSlot[]).map((slot) => {
                  const meta = BREAK_SLOT_META[slot];
                  const selected = breakSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setBreakSlot(slot)}
                      className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-bold transition-all text-left cursor-pointer ${
                        selected
                          ? darkMode
                            ? "border-amber-400 bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/50"
                            : "border-amber-500 bg-amber-50 text-amber-800 ring-1 ring-amber-400/50"
                          : darkMode
                            ? "border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300"
                      }`}
                    >
                      <BreakSlotIcon slot={slot} className="h-4 w-4 shrink-0" />
                      <span className="truncate">{meta.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label className={`block text-[11px] font-bold uppercase tracking-wider ${darkMode ? "text-zinc-400" : "text-slate-500"}`}>
                Break Comment <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                autoFocus
                value={breakComment}
                onChange={(e) => {
                  setBreakComment(e.target.value);
                  if (breakError) setBreakError("");
                }}
                placeholder={breakSlot === "afternoon" ? "e.g., I'm taking lunch break" : breakSlot === "evening" ? "e.g., Taking evening tea break" : "e.g., Short break"}
                className={`w-full rounded-xl border p-3 text-sm outline-none focus:ring-2 focus:ring-amber-500/40 ${darkMode ? "bg-zinc-950 border-zinc-700 text-zinc-100 placeholder-zinc-500" : "bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400"}`}
              />
              {breakError && (
                <p className="text-xs font-semibold text-rose-500">{breakError}</p>
              )}
            </div>

            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={isStartingBreak}
                onClick={() => setShowBreakModal(false)}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold ${darkMode ? "text-zinc-400 hover:bg-zinc-800" : "text-slate-600 hover:bg-slate-100"}`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isStartingBreak || !breakComment.trim()}
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-black tracking-wide shadow-sm transition-colors"
              >
                {isStartingBreak ? "Starting..." : "Start Break"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}