"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  CircleDollarSign,
  FileText,
  FolderKanban,
  UserX,
} from "lucide-react";
import { supabase } from "../../../lib/supabase";
import { useTheme } from "@/app/providers/ThemeProvider";

export default function EmployeeDashboard() {
  const { darkMode } = useTheme();

  // ── State ─────────────────────────────────────────────────────────────────
  const [employeeName, setEmployeeName] = useState("Team Member");
  const [docsPending, setDocsPending] = useState<number>(0);
  const [docsTotal, setDocsTotal] = useState<number>(0);
  const [presentDays, setPresentDays] = useState<number | null>(null);
  const [absentDays, setAbsentDays] = useState<number | null>(null);
  const [underHoursDays, setUnderHoursDays] = useState<number | null>(null);
  const [upcomingHoliday, setUpcomingHoliday] = useState<any>(null);
  const [latestIncentive, setLatestIncentive] = useState<any>(null);
  const [activeProjects, setActiveProjects] = useState<any[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);

  useEffect(() => {
    const storedName = localStorage.getItem("user_name");
    if (storedName) setEmployeeName(storedName);
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    setIsLoadingData(true);

    let empId = localStorage.getItem("user_id");
    if (empId) empId = empId.replace(/['"]+/g, "");
    if (!empId) {
      setIsLoadingData(false);
      return;
    }

    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;

    // 1. Docs
    try {
      const REQUIRED_STEPS = 2;
      let completedSteps = 0;
      const [bankRes, docsRes] = await Promise.all([
        supabase.from("employee_bank_details").select("employee_id").eq("employee_id", empId).limit(1),
        supabase.from("employee_documents").select("employee_id").eq("employee_id", empId).limit(1),
      ]);
      if (bankRes.data && bankRes.data.length > 0) completedSteps++;
      if (docsRes.data && docsRes.data.length > 0) completedSteps++;
      setDocsTotal(REQUIRED_STEPS);
      setDocsPending(REQUIRED_STEPS - completedSteps);
    } catch {
      setDocsTotal(2);
      setDocsPending(2);
    }

    // 2. Attendance
    try {
      const { data: holidayData } = await supabase
        .from("company_holidays")
        .select("holiday_date")
        .gte("holiday_date", monthStart)
        .lte("holiday_date", today);
      const holidaySet = new Set((holidayData || []).map((h: any) => h.holiday_date));
      const { data: attendanceData } = await supabase
        .from("attendance")
        .select("date,total_work_seconds,status")
        .eq("employee_id", empId)
        .gte("date", monthStart)
        .lte("date", today);
      const recordMap = new Map<string, any>();
      (attendanceData || []).forEach((row: any) => recordMap.set(row.date, row));
      let present = 0,
        underHours = 0,
        absent = 0;
      for (let d = 1; d <= now.getDate(); d++) {
        const date = new Date(now.getFullYear(), now.getMonth(), d);
        const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        if (date.getDay() === 0 || holidaySet.has(dateStr)) continue;
        const record = recordMap.get(dateStr);
        if (dateStr === today && record && (record.status === "active" || record.status === "paused")) continue;
        if (!record) absent++;
        else if (record.total_work_seconds >= 28800) present++;
        else underHours++;
      }
      setPresentDays(present);
      setAbsentDays(absent);
      setUnderHoursDays(underHours);
    } catch {
      /* silent */
    }

    // 3. Holiday
    try {
      const { data } = await supabase
        .from("company_holidays")
        .select("*")
        .gte("holiday_date", today)
        .order("holiday_date", { ascending: true })
        .limit(1);
      if (data && data.length > 0) setUpcomingHoliday(data[0]);
    } catch {
      /* silent */
    }

    // 4. Incentive
    try {
      const { data } = await supabase
        .from("payroll_incidents")
        .select("*")
        .eq("employee_id", empId)
        .order("created_at", { ascending: false })
        .limit(1);
      if (data && data.length > 0) setLatestIncentive(data[0]);
    } catch {
      /* silent */
    }

    // 5. Projects
    try {
      const { data } = await supabase
        .from("project_assignments")
        .select("project_id, company_projects(id,project_name,client_name,status)")
        .eq("employee_id", empId);
      if (data) {
        setActiveProjects(
          data
            .map((a: any) => a.company_projects)
            .filter(
              (p: any) =>
                p && ["planning", "in progress", "review", "completed"].includes(p.status?.toLowerCase())
            )
        );
      }
    } catch {
      /* silent */
    }

    setIsLoadingData(false);
  };

  const formatDate = (ds: string) =>
    new Date(ds).toLocaleDateString("en-IN", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const cardClass = darkMode
    ? "border-white/[0.08] bg-[#151916] text-zinc-100 shadow-[0_8px_30px_rgba(0,0,0,0.28)]"
    : "border-slate-200/80 bg-white text-slate-900 shadow-[0_4px_20px_rgba(15,23,42,0.03)]";
  const mutedTextClass = darkMode ? "text-zinc-400" : "text-slate-500";
  const subtleTextClass = darkMode ? "text-zinc-300" : "text-slate-600";

  const Skeleton = ({ className = "h-3 w-full" }: { className?: string }) => (
    <div
      className={`animate-pulse rounded-md ${
        darkMode ? "bg-white/[0.07]" : "bg-slate-200/70"
      } ${className}`}
    />
  );

  const docsGreen = docsPending === 0 && docsTotal > 0;

  return (
    <div className="mx-auto max-w-[1520px] space-y-6 antialiased">
      {/* Unified Page Header matching Attendance */}
      <div className={`rounded-3xl border p-5 md:p-6 shadow-sm transition-colors duration-300 ${cardClass}`}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className={`text-xl md:text-2xl font-semibold tracking-tight ${darkMode ? "text-white" : "text-slate-900"}`}>
              {greeting},{" "}
              <span className={darkMode ? "text-[#d4e19c]" : "text-[#505824]"}>
                {employeeName}
              </span>
            </h2>
            <p className={`text-xs md:text-sm mt-1 font-normal ${mutedTextClass}`}>
              Welcome to your Rakvih workstation — track your active projects, attendance, documents, and payslips.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/employee/attendance"
              className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-medium transition-all ${
                darkMode
                  ? "bg-[#d4e19c] text-[#181f10] hover:bg-[#e1ecaf]"
                  : "bg-[#505824] text-white shadow-sm shadow-[#505824]/20 hover:bg-[#3f461b]"
              }`}
            >
              Open Attendance
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/employee/projects"
              className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border px-4 text-xs font-medium transition-colors ${
                darkMode
                  ? "border-white/10 bg-white/[0.04] text-zinc-200 hover:bg-white/[0.08]"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              My Projects
            </Link>
          </div>
        </div>
      </div>

      {/* Top Stats Row */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Active Allocations */}
        <article className={`rounded-2xl border p-6 transition-all duration-200 ${cardClass}`}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className={`text-[11px] font-medium uppercase tracking-wider ${mutedTextClass}`}>
                Active Allocations
              </p>
              {isLoadingData ? (
                <Skeleton className="mt-3 h-7 w-40" />
              ) : (
                <>
                  <p
                    className={`mt-3 text-[28px] font-semibold leading-none tracking-tight tabular-nums ${
                      darkMode ? "text-[#d4e19c]" : "text-[#505824]"
                    }`}
                  >
                    {activeProjects.length}{" "}
                    {activeProjects.length === 1 ? "Project" : "Projects"}
                  </p>
                  <p className={`mt-2 truncate text-xs font-normal ${subtleTextClass}`}>
                    {activeProjects.length > 0
                      ? activeProjects.map((p) => p.project_name).join(", ")
                      : "No active projects right now"}
                  </p>
                </>
              )}
            </div>
            <span
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                darkMode ? "bg-[#d4e19c]/15 text-[#d4e19c]" : "bg-[#edf2e4] text-[#505824]"
              }`}
            >
              <FolderKanban className="h-5 w-5" />
            </span>
          </div>
        </article>

        {/* This Month's Attendance */}
        <article className={`rounded-2xl border p-6 transition-all duration-200 ${cardClass}`}>
          <p className={`text-[11px] font-medium uppercase tracking-wider ${mutedTextClass}`}>
            This Month&apos;s Attendance
          </p>
          {isLoadingData ? (
            <Skeleton className="mt-4 h-8 w-64" />
          ) : (
            <div className="mt-3 flex flex-wrap items-end gap-6 sm:gap-8">
              {[
                {
                  val: presentDays ?? 0,
                  label: "Present",
                  cls: darkMode ? "text-[#d4e19c]" : "text-[#505824]",
                },
                {
                  val: underHoursDays ?? 0,
                  label: "Under 8h",
                  cls: darkMode ? "text-[#ffcf0f]" : "text-amber-600",
                },
                {
                  val: absentDays ?? 0,
                  label: "Absent",
                  cls: darkMode ? "text-rose-400" : "text-rose-600",
                },
              ].map((s, i, arr) => (
                <div key={s.label} className="flex items-end gap-6 sm:gap-8">
                  <div>
                    <p className={`text-[28px] font-semibold leading-none tracking-tight tabular-nums ${s.cls}`}>
                      {s.val}
                    </p>
                    <p className={`mt-1.5 text-[10px] font-medium uppercase tracking-wider ${s.cls}`}>
                      {s.label}
                    </p>
                  </div>
                  {i < arr.length - 1 && (
                    <div
                      className={`h-9 w-px self-center ${
                        darkMode ? "bg-white/[0.08]" : "bg-slate-200"
                      }`}
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      {/* Overview Section Label */}
      <div className="flex items-center gap-2.5 pt-1">
        <span
          className={`h-3.5 w-1 rounded-full ${
            darkMode ? "bg-[#d4e19c]" : "bg-[#505824]"
          }`}
        />
        <h3 className={`text-[10px] font-semibold uppercase tracking-[0.18em] ${mutedTextClass}`}>
          Overview
        </h3>
      </div>

      {/* Summary Cards (4 in one row on desktop) */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* 1 — Document Process */}
        <article className={`flex min-h-[156px] flex-col justify-between rounded-2xl border p-5 transition-all duration-200 hover:-translate-y-0.5 ${cardClass}`}>
          <div className="mb-4 flex items-center gap-3">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                docsGreen
                  ? darkMode
                    ? "bg-[#d4e19c]/15 text-[#d4e19c]"
                    : "bg-[#edf2e4] text-[#505824]"
                  : darkMode
                    ? "bg-[#ffcf0f]/15 text-[#ffcf0f]"
                    : "bg-[#ffcf0f]/20 text-[#505824]"
              }`}
            >
              <FileText className="h-[18px] w-[18px]" />
            </span>
            <span className="text-sm font-semibold">Document Process</span>
          </div>
          {isLoadingData ? (
            <Skeleton className="h-10 w-full" />
          ) : docsTotal === 0 ? (
            <div>
              <span
                className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider ${
                  darkMode ? "bg-rose-400/15 text-rose-300" : "bg-rose-50 text-rose-700"
                }`}
              >
                Action Required
              </span>
              <p className={`mt-2 text-xs font-normal ${mutedTextClass}`}>
                Complete your onboarding docs.
              </p>
            </div>
          ) : docsPending === 0 ? (
            <div>
              <span
                className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider ${
                  darkMode ? "bg-[#d4e19c]/15 text-[#d4e19c]" : "bg-[#edf2e4] text-[#505824]"
                }`}
              >
                All Completed
              </span>
              <p className={`mt-2 text-xs font-normal ${mutedTextClass}`}>
                {docsTotal} of {docsTotal} submitted.
              </p>
            </div>
          ) : (
            <div>
              <p className={`mb-1.5 text-2xl font-semibold tabular-nums ${darkMode ? "text-[#ffcf0f]" : "text-amber-600"}`}>
                {docsPending}{" "}
                <span className={`text-xs font-normal ${mutedTextClass}`}>/ {docsTotal}</span>
              </p>
              <span
                className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider ${
                  darkMode ? "bg-[#ffcf0f]/15 text-[#ffcf0f]" : "bg-[#ffcf0f]/20 text-[#505824]"
                }`}
              >
                Pending
              </span>
              <p className={`mt-2 text-xs font-normal ${mutedTextClass}`}>
                {docsPending} doc{docsPending > 1 ? "s" : ""} outstanding.
              </p>
            </div>
          )}
        </article>

        {/* 2 — Recent Absences */}
        <article className={`flex min-h-[156px] flex-col justify-between rounded-2xl border p-5 transition-all duration-200 hover:-translate-y-0.5 ${cardClass}`}>
          <div className="mb-4 flex items-center gap-3">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                darkMode ? "bg-rose-400/15 text-rose-300" : "bg-rose-50 text-rose-700"
              }`}
            >
              <UserX className="h-[18px] w-[18px]" />
            </span>
            <span className="text-sm font-semibold">Recent Absences</span>
          </div>
          {isLoadingData ? (
            <Skeleton className="h-10 w-full" />
          ) : absentDays !== null && absentDays > 0 ? (
            <div>
              <p className={`mb-1 text-2xl font-semibold tabular-nums ${darkMode ? "text-rose-300" : "text-rose-600"}`}>
                {absentDays} {absentDays === 1 ? "Day" : "Days"}
              </p>
              <p className={`text-xs font-normal ${mutedTextClass}`}>
                Zero hours logged on these days.
              </p>
            </div>
          ) : (
            <div>
              <p className={`mb-1 text-2xl font-semibold ${darkMode ? "text-white" : "text-slate-900"}`}>
                Zero
              </p>
              <p className={`text-xs font-normal ${mutedTextClass}`}>
                No absences this month. Great work!
              </p>
            </div>
          )}
        </article>

        {/* 3 — Upcoming Holiday */}
        <article className={`flex min-h-[156px] flex-col justify-between rounded-2xl border p-5 transition-all duration-200 hover:-translate-y-0.5 ${cardClass}`}>
          <div className="mb-4 flex items-center gap-3">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                darkMode ? "bg-[#d4e19c]/15 text-[#d4e19c]" : "bg-[#edf2e4] text-[#505824]"
              }`}
            >
              <CalendarDays className="h-[18px] w-[18px]" />
            </span>
            <span className="text-sm font-semibold">Upcoming Holiday</span>
          </div>
          {isLoadingData ? (
            <Skeleton className="h-10 w-full" />
          ) : upcomingHoliday ? (
            <div className="min-w-0">
              <p
                className={`truncate text-base font-semibold ${
                  darkMode ? "text-[#d4e19c]" : "text-[#505824]"
                }`}
                title={upcomingHoliday.title}
              >
                {upcomingHoliday.title}
              </p>
              <p className={`mt-1 text-xs font-normal ${mutedTextClass}`}>
                {formatDate(upcomingHoliday.holiday_date)}
              </p>
              {upcomingHoliday.category && (
                <span
                  className={`mt-2 inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider ${
                    darkMode ? "bg-[#ffcf0f]/15 text-[#ffcf0f]" : "bg-[#ffcf0f]/20 text-[#505824]"
                  }`}
                >
                  {upcomingHoliday.category}
                </span>
              )}
            </div>
          ) : (
            <p className={`text-xs font-normal ${mutedTextClass}`}>
              No company holidays scheduled nearby.
            </p>
          )}
        </article>

        {/* 4 — Latest Incentive */}
        <article className={`flex min-h-[156px] flex-col justify-between rounded-2xl border p-5 transition-all duration-200 hover:-translate-y-0.5 ${cardClass}`}>
          <div className="mb-4 flex items-center gap-3">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                darkMode ? "bg-[#ffcf0f]/15 text-[#ffcf0f]" : "bg-[#ffcf0f]/20 text-[#505824]"
              }`}
            >
              <CircleDollarSign className="h-[18px] w-[18px]" />
            </span>
            <span className="text-sm font-semibold">Latest Incentive</span>
          </div>
          {isLoadingData ? (
            <Skeleton className="h-10 w-full" />
          ) : latestIncentive ? (
            <div className="min-w-0">
              <p className={`text-2xl font-semibold tabular-nums ${darkMode ? "text-white" : "text-slate-900"}`}>
                ₹{latestIncentive.amount || 0}
              </p>
              <p
                className={`mt-1 truncate text-xs font-normal ${mutedTextClass}`}
                title={latestIncentive.reason || latestIncentive.description}
              >
                {latestIncentive.reason ||
                  latestIncentive.description ||
                  latestIncentive.incident_type ||
                  "Payroll Reward"}
              </p>
              <span
                className={`mt-2 inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider ${
                  latestIncentive.payment_status?.toLowerCase() === "paid"
                    ? darkMode
                      ? "bg-[#d4e19c]/15 text-[#d4e19c]"
                      : "bg-[#edf2e4] text-[#505824]"
                    : darkMode
                      ? "bg-rose-400/15 text-rose-300"
                      : "bg-rose-50 text-rose-700"
                }`}
              >
                {latestIncentive.payment_status?.toLowerCase() === "paid" ? "Paid" : "Unpaid"}
              </span>
            </div>
          ) : (
            <p className={`text-xs font-normal ${mutedTextClass}`}>
              No recent incentives yet.
            </p>
          )}
        </article>
      </section>
    </div>
  );
}
