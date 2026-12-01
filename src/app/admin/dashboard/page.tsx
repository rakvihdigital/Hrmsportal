"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarCheck,
  CircleDollarSign,
  FolderKanban,
  Layers,
  RefreshCw,
  TrendingUp,
  UserCheck,
  UserX,
  Users,
  WalletCards,
} from "lucide-react";
import { supabase } from "../../../lib/supabase";
import { useTheme } from "@/app/providers/ThemeProvider";

interface ProjectStat {
  id: string;
  project_name: string;
  client_name: string | null;
  sector: string;
  status: string;
  budget: number;
  amount_paid: number;
  balance_amount: number;
}

export default function AdminAnalyticsDashboard() {
  const { darkMode } = useTheme();
  const [loading, setLoading] = useState(true);

  const [projectMetrics, setProjectMetrics] = useState({
    totalBudget: 0,
    totalPaid: 0,
    totalOutstanding: 0,
    statusCounts: {} as Record<string, number>,
    sectorBudgets: {} as Record<string, number>,
    list: [] as ProjectStat[],
  });

  const [leaveMetrics, setLeaveMetrics] = useState({
    totalPending: 0,
    totalApprovedDays: 0,
    typeDistribution: {} as Record<string, number>,
  });

  const [payrollMetrics, setPayrollMetrics] = useState({
    totalDisbursed: 0,
    breakdown: { bonus: 0, deduction: 0, allowance: 0, incentive: 0 },
  });

  const [staffMetrics, setStaffMetrics] = useState({
    totalHeadcount: 0,
    roleDistribution: {} as Record<string, number>,
  });

  const [salesMetrics, setSalesMetrics] = useState({
    pipelineValue: 0,
    wonValue: 0,
    paidInvoices: 0,
    pendingInvoices: 0,
  });

  const [attendanceTab, setAttendanceTab] = useState<"present" | "absent">("present");
  const [todayAttendance, setTodayAttendance] = useState<{
    dayOff: { type: "sunday" | "holiday"; title?: string } | null;
    present: { id: string; name: string; role: string; employee_id: string; checkIn: string | null; workSeconds: number; ongoing: boolean }[];
    absent: { id: string; name: string; role: string; employee_id: string }[];
  }>({ dayOff: null, present: [], absent: [] });

  async function calculateStatistics() {
    try {
      const now = new Date();
      const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      const [
        { data: projects, error: projErr },
        { data: leaves, error: leaveErr },
        { data: incidents, error: incErr },
        { data: staff, error: staffErr },
        { data: todayAttRows },
        { data: todayHolidayRows },
        dealsRes,
        invoicesRes,
      ] = await Promise.all([
        supabase
          .from("company_projects")
          .select("id, project_name, client_name, sector, status, budget, amount_paid, balance_amount"),
        supabase.from("leave_requests").select("status, type, days"),
        supabase.from("payroll_incidents").select("type, amount, payment_status"),
        supabase.from("employee_credentials").select("id, name, role, employee_id").order("name"),
        supabase.from("attendance").select("employee_id, start_time, end_time, total_work_seconds").eq("date", todayStr),
        supabase.from("company_holidays").select("title").eq("holiday_date", todayStr).limit(1),
        fetch("/api/sales/deals").then((r) => (r.ok ? r.json() : { records: [] })).catch(() => ({ records: [] })),
        fetch("/api/sales/invoices").then((r) => (r.ok ? r.json() : { records: [] })).catch(() => ({ records: [] })),
      ]);

      if (projErr) throw projErr;
      if (leaveErr) throw leaveErr;
      if (incErr) throw incErr;
      if (staffErr) throw staffErr;

      let budgetSum = 0;
      let paidSum = 0;
      let balanceSum = 0;
      const projStatuses: Record<string, number> = {};
      const sectorBudgs: Record<string, number> = {};

      (projects || []).forEach((p) => {
        const b = Number(p.budget || 0);
        const paid = Number(p.amount_paid || 0);
        budgetSum += b;
        paidSum += paid;
        balanceSum += Number(p.balance_amount ?? b - paid);

        projStatuses[p.status] = (projStatuses[p.status] || 0) + 1;
        if (p.sector) {
          sectorBudgs[p.sector] = (sectorBudgs[p.sector] || 0) + b;
        }
      });

      let pendingCount = 0;
      let approvedDaysSum = 0;
      const leaveTypes: Record<string, number> = {};

      (leaves || []).forEach((l) => {
        if (l.status === "Pending") pendingCount++;
        if (l.status === "Approved") approvedDaysSum += Number(l.days || 0);
        leaveTypes[l.type] = (leaveTypes[l.type] || 0) + 1;
      });

      let disbursedSum = 0;
      const payBreakdown = { bonus: 0, deduction: 0, allowance: 0, incentive: 0 };

      (incidents || []).forEach((i) => {
        if (i.payment_status !== "Paid") return;

        const amt = Number(i.amount || 0);
        if (i.type === "deduction") {
          disbursedSum -= amt;
          payBreakdown.deduction += amt;
        } else {
          disbursedSum += amt;
          if (i.type in payBreakdown) {
            payBreakdown[i.type as keyof typeof payBreakdown] += amt;
          }
        }
      });

      const roles: Record<string, number> = {};
      (staff || []).forEach((s) => {
        if (s.role) roles[s.role] = (roles[s.role] || 0) + 1;
      });

      setProjectMetrics({
        totalBudget: budgetSum,
        totalPaid: paidSum,
        totalOutstanding: balanceSum,
        statusCounts: projStatuses,
        sectorBudgets: sectorBudgs,
        list: (projects as ProjectStat[]) || [],
      });

      setLeaveMetrics({
        totalPending: pendingCount,
        totalApprovedDays: approvedDaysSum,
        typeDistribution: leaveTypes,
      });

      setPayrollMetrics({
        totalDisbursed: disbursedSum,
        breakdown: payBreakdown,
      });

      setStaffMetrics({
        totalHeadcount: (staff || []).length,
        roleDistribution: roles,
      });

      let pipelineValue = 0;
      let wonValue = 0;
      ((dealsRes?.records || []) as { amount?: number | null; stage?: string }[]).forEach((d) => {
        const amt = Number(d.amount || 0);
        if (d.stage === "Closed Won") wonValue += amt;
        else if (d.stage !== "Closed Lost") pipelineValue += amt;
      });

      let paidInvoices = 0;
      let pendingInvoices = 0;
      ((invoicesRes?.records || []) as { amount?: number | null; status?: string }[]).forEach((inv) => {
        const amt = Number(inv.amount || 0);
        if (inv.status === "Paid") paidInvoices += amt;
        else if (inv.status !== "Cancelled") pendingInvoices += amt;
      });

      setSalesMetrics({ pipelineValue, wonValue, paidInvoices, pendingInvoices });

      const isSunday = now.getDay() === 0;
      const holidayTitle = todayHolidayRows && todayHolidayRows.length > 0 ? String(todayHolidayRows[0].title || "Company Holiday") : null;
      if (isSunday || holidayTitle) {
        setTodayAttendance({
          dayOff: isSunday ? { type: "sunday" } : { type: "holiday", title: holidayTitle || undefined },
          present: [],
          absent: [],
        });
      } else {
        const attByEmp = new Map<string, { start_time: string | null; end_time: string | null; total_work_seconds: number | null }>();
        (todayAttRows || []).forEach((r) => {
          attByEmp.set(String(r.employee_id), r);
        });
        const presentList: { id: string; name: string; role: string; employee_id: string; checkIn: string | null; workSeconds: number; ongoing: boolean }[] = [];
        const absentList: { id: string; name: string; role: string; employee_id: string }[] = [];
        (staff || []).forEach((emp) => {
          const rec = attByEmp.get(String(emp.id));
          const secs = Number(rec?.total_work_seconds || 0);
          const isPresent = Boolean(rec && (rec.start_time || secs > 0));
          if (isPresent) {
            presentList.push({
              id: String(emp.id),
              name: String(emp.name || "Employee"),
              role: String(emp.role || ""),
              employee_id: String(emp.employee_id || ""),
              checkIn: rec?.start_time || null,
              workSeconds: secs,
              ongoing: Boolean(rec?.start_time && !rec?.end_time),
            });
          } else {
            absentList.push({
              id: String(emp.id),
              name: String(emp.name || "Employee"),
              role: String(emp.role || ""),
              employee_id: String(emp.employee_id || ""),
            });
          }
        });
        setTodayAttendance({ dayOff: null, present: presentList, absent: absentList });
      }
    } catch (err) {
      console.error("Statistics computation engine error:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void Promise.resolve().then(calculateStatistics);
  }, []);

  const collectionPercentage =
    projectMetrics.totalBudget > 0
      ? Math.round((projectMetrics.totalPaid / projectMetrics.totalBudget) * 100)
      : 0;

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning." : hour < 17 ? "Good afternoon." : "Good evening.";

  const cardClass = darkMode
    ? "border-white/[0.08] bg-[#151916] text-zinc-100 shadow-[0_8px_30px_rgba(0,0,0,0.28)]"
    : "border-slate-200/80 bg-white text-slate-900 shadow-[0_4px_20px_rgba(15,23,42,0.03)]";
  const mutedTextClass = darkMode ? "text-zinc-400" : "text-slate-500";
  const subtleTextClass = darkMode ? "text-zinc-300" : "text-slate-600";
  const recentProjects = projectMetrics.list.slice(0, 6);
  const topSectors = Object.entries(projectMetrics.sectorBudgets)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  const currency = (amount: number) =>
    `₹${amount.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

  return (
    <div className="mx-auto max-w-[1520px] space-y-6">
      {/* Executive Hero Banner */}
      <section
        className={`relative overflow-hidden rounded-3xl border p-6 sm:p-8 ${
          darkMode
            ? "border-white/[0.08] bg-gradient-to-br from-[#171c17] via-[#141814] to-[#1b2216]"
            : "border-slate-200/80 bg-gradient-to-br from-white via-[#fafbf7] to-[#f1f4e8]"
        }`}
      >
        <div className="relative z-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div>
            <div
              className={`mb-2.5 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] ${
                darkMode
                  ? "border-[#d4e19c]/20 bg-[#d4e19c]/10 text-[#d4e19c]"
                  : "border-[#505824]/15 bg-[#505824]/[0.06] text-[#505824]"
              }`}
            >
              <TrendingUp className="h-3 w-3" />
              Command Center
            </div>
            <h2
              className={`text-2xl font-bold tracking-tight sm:text-[34px] sm:leading-tight ${
                darkMode ? "text-white" : "text-slate-900"
              }`}
            >
              {greeting}
            </h2>
            <p className={`mt-2 max-w-2xl text-sm leading-6 ${mutedTextClass}`}>
              Live pulse of your project portfolio, revenue collections, payroll adjustments, and team operations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/admin/projects"
              className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold transition-all ${
                darkMode
                  ? "bg-[#d4e19c] text-[#181f10] hover:bg-[#e1ecaf]"
                  : "bg-[#505824] text-white shadow-sm shadow-[#505824]/20 hover:bg-[#3f461b]"
              }`}
            >
              Open Projects
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void calculateStatistics();
              }}
              disabled={loading}
              className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl border px-4 text-xs font-semibold transition-colors ${
                darkMode
                  ? "border-white/10 bg-white/[0.04] text-zinc-200 hover:bg-white/[0.08]"
                  : "border-slate-200 bg-white text-slate-700 shadow-2xs hover:bg-slate-50"
              } disabled:cursor-not-allowed disabled:opacity-60`}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              {loading ? "Syncing…" : "Refresh overview"}
            </button>
          </div>
        </div>
      </section>

      {/* Primary KPI Grid */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        {[
          {
            label: "Project portfolio",
            value: currency(projectMetrics.totalBudget),
            note: `${projectMetrics.list.length} active projects in register`,
            badge: "Total value",
            icon: <FolderKanban className="h-[18px] w-[18px]" />,
            tone: "sage",
          },
          {
            label: "Payments received",
            value: currency(projectMetrics.totalPaid),
            note: `${collectionPercentage}% of portfolio collected`,
            badge: `${collectionPercentage}%`,
            icon: <CircleDollarSign className="h-[18px] w-[18px]" />,
            tone: "emerald",
          },
          {
            label: "Outstanding balance",
            value: currency(projectMetrics.totalOutstanding),
            note: `${leaveMetrics.totalPending} leave requests pending`,
            badge: "Receivable",
            icon: <WalletCards className="h-[18px] w-[18px]" />,
            tone: "amber",
          },
          {
            label: "Team members",
            value: staffMetrics.totalHeadcount.toLocaleString("en-IN"),
            note: `${Object.keys(staffMetrics.roleDistribution).length} defined roles across org`,
            badge: "Workforce",
            icon: <Users className="h-[18px] w-[18px]" />,
            tone: "sky",
          },
        ].map((metric) => (
          <article
            key={metric.label}
            className={`group relative overflow-hidden rounded-2xl border p-5 transition-all duration-200 hover:-translate-y-0.5 ${cardClass}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className={`text-xs font-semibold ${mutedTextClass}`}>{metric.label}</p>
                </div>
                <p
                  className={`mt-3 truncate text-[28px] font-bold leading-none tracking-tight tabular-nums ${
                    darkMode ? "text-white" : "text-slate-900"
                  }`}
                >
                  {loading ? "—" : metric.value}
                </p>
              </div>
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${
                  metric.tone === "sage"
                    ? darkMode
                      ? "bg-[#d4e19c]/15 text-[#d4e19c]"
                      : "bg-[#edf2e4] text-[#505824]"
                    : metric.tone === "emerald"
                      ? darkMode
                        ? "bg-emerald-400/15 text-emerald-300"
                        : "bg-emerald-50 text-emerald-700"
                      : metric.tone === "amber"
                        ? darkMode
                          ? "bg-amber-300/15 text-amber-200"
                          : "bg-amber-50 text-amber-700"
                        : darkMode
                          ? "bg-sky-400/15 text-sky-300"
                          : "bg-sky-50 text-sky-700"
                }`}
              >
                {metric.icon}
              </span>
            </div>
            <div className="mt-4 flex items-center justify-between gap-2">
              <p className={`truncate text-[11px] font-medium ${subtleTextClass}`}>{metric.note}</p>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  darkMode ? "bg-white/[0.06] text-zinc-300" : "bg-slate-100 text-slate-600"
                }`}
              >
                {metric.badge}
              </span>
            </div>
          </article>
        ))}
      </section>

      {/* Cashflow + Quick Access */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(310px,0.85fr)]">
        <article className={`rounded-2xl border p-6 ${cardClass}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-bold tracking-tight">Project cashflow & allocation</h3>
              <p className={`mt-1 text-xs ${mutedTextClass}`}>
                Real-time collection progress and budget distribution by sector.
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                darkMode ? "bg-emerald-400/15 text-emerald-300" : "bg-emerald-50 text-emerald-700"
              }`}
            >
              {collectionPercentage}% collected
            </span>
          </div>

          <div className={`mt-6 grid grid-cols-1 gap-4 rounded-2xl border p-4 sm:grid-cols-3 sm:p-5 ${darkMode ? "border-white/[0.06] bg-white/[0.02]" : "border-slate-100 bg-slate-50/60"}`}>
            <div>
              <p className={`text-[11px] font-medium ${mutedTextClass}`}>Received to date</p>
              <p className="mt-1 text-xl font-bold tracking-tight tabular-nums">
                {currency(projectMetrics.totalPaid)}
              </p>
            </div>
            <div>
              <p className={`text-[11px] font-medium ${mutedTextClass}`}>Outstanding</p>
              <p className="mt-1 text-xl font-bold tracking-tight tabular-nums">
                {currency(projectMetrics.totalOutstanding)}
              </p>
            </div>
            <div className="sm:text-right">
              <p className={`text-[11px] font-medium ${mutedTextClass}`}>Portfolio total</p>
              <p className={`mt-1 text-xl font-bold tracking-tight tabular-nums ${subtleTextClass}`}>
                {currency(projectMetrics.totalBudget)}
              </p>
            </div>
          </div>

          <div
            className={`mt-4 h-3 overflow-hidden rounded-full ${
              darkMode ? "bg-white/[0.07]" : "bg-slate-100"
            }`}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#505824] via-[#7c8c3d] to-[#c9d97e] transition-all duration-700"
              style={{ width: `${collectionPercentage}%` }}
            />
          </div>

          <div className={`mt-6 grid grid-cols-1 gap-6 border-t pt-5 md:grid-cols-2 ${darkMode ? "border-white/[0.08]" : "border-slate-100"}`}>
            {/* Status Breakdown */}
            <div>
              <div className="mb-3 flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider">Project status</h4>
                <Link
                  href="/admin/projects"
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                    darkMode ? "text-[#d4e19c] hover:text-white" : "text-[#505824] hover:text-slate-900"
                  }`}
                >
                  View all <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              {Object.keys(projectMetrics.statusCounts).length === 0 ? (
                <p className={`py-2 text-xs ${mutedTextClass}`}>No project status data yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {Object.entries(projectMetrics.statusCounts).map(([status, count]) => (
                    <span
                      key={status}
                      className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-[11px] font-medium ${
                        darkMode
                          ? "border-white/[0.08] bg-white/[0.03] text-zinc-300"
                          : "border-slate-200/80 bg-slate-50/70 text-slate-700"
                      }`}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-[#8fa548]" />
                      {status || "Unspecified"}
                      <span className={`font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>{count}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Sector Breakdown */}
            <div>
              <div className="mb-3 flex items-center gap-1.5">
                <Layers className={`h-3.5 w-3.5 ${mutedTextClass}`} />
                <h4 className="text-xs font-bold uppercase tracking-wider">Top sectors by budget</h4>
              </div>
              {topSectors.length === 0 ? (
                <p className={`py-2 text-xs ${mutedTextClass}`}>No sector allocation yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {topSectors.map(([sector, budget]) => {
                    const share =
                      projectMetrics.totalBudget > 0
                        ? Math.round((budget / projectMetrics.totalBudget) * 100)
                        : 0;
                    return (
                      <div key={sector} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className={`truncate font-medium ${subtleTextClass}`}>{sector}</span>
                          <span className="font-semibold tabular-nums">
                            {currency(budget)} <span className={mutedTextClass}>({share}%)</span>
                          </span>
                        </div>
                        <div className={`h-1.5 overflow-hidden rounded-full ${darkMode ? "bg-white/[0.06]" : "bg-slate-100"}`}>
                          <div
                            className="h-full rounded-full bg-[#7c8c3d]"
                            style={{ width: `${Math.max(share, 4)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </article>

        <article className={`rounded-2xl border p-6 ${cardClass}`}>
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-base font-bold tracking-tight">Quick access</h3>
              <p className={`mt-1 text-xs ${mutedTextClass}`}>Jump directly into core workflows.</p>
            </div>
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                darkMode ? "bg-white/[0.06] text-zinc-300" : "bg-slate-100 text-slate-600"
              }`}
            >
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-5 space-y-2.5">
            {[
              {
                label: "Manage projects",
                detail: "Portfolio, milestones & budgets",
                href: "/admin/projects",
                icon: <BriefcaseBusiness />,
              },
              {
                label: "Review leave requests",
                detail: `${leaveMetrics.totalPending} pending approval`,
                href: "/admin/leaves",
                icon: <CalendarCheck />,
                highlight: leaveMetrics.totalPending > 0,
              },
              {
                label: "Open Sales workspace",
                detail: "Leads, deals, purchase items & invoices",
                href: "/admin/sales",
                icon: <CircleDollarSign />,
              },
              {
                label: "Employee directory & access",
                detail: `${staffMetrics.totalHeadcount} team members`,
                href: "/admin/credentials",
                icon: <Users />,
              },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`group flex items-center gap-3.5 rounded-2xl border p-3.5 transition-all duration-150 ${
                  darkMode
                    ? "border-white/[0.06] bg-white/[0.02] hover:border-white/[0.14] hover:bg-white/[0.05]"
                    : "border-slate-200/70 bg-slate-50/40 hover:border-[#505824]/30 hover:bg-white hover:shadow-xs"
                }`}
              >
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl [&_svg]:h-[18px] [&_svg]:w-[18px] ${
                    darkMode ? "bg-[#d4e19c]/10 text-[#d4e19c]" : "bg-[#edf2e4] text-[#505824]"
                  }`}
                >
                  {item.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 truncate text-xs font-bold">
                    {item.label}
                    {item.highlight && (
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                    )}
                  </span>
                  <span className={`mt-0.5 block truncate text-[11px] ${mutedTextClass}`}>
                    {item.detail}
                  </span>
                </span>
                <ArrowRight
                  className={`h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 ${
                    darkMode
                      ? "text-zinc-600 group-hover:text-zinc-200"
                      : "text-slate-300 group-hover:text-[#505824]"
                  }`}
                />
              </Link>
            ))}
          </div>
        </article>
      </section>

      {/* Bottom Row: Project Register + People & Payroll */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(300px,0.75fr)]">
        <article className={`overflow-hidden rounded-2xl border ${cardClass}`}>
          <div
            className={`flex items-center justify-between gap-3 border-b px-6 py-4 ${
              darkMode ? "border-white/[0.08]" : "border-slate-100"
            }`}
          >
            <div>
              <h3 className="text-base font-bold tracking-tight">Project register</h3>
              <p className={`mt-0.5 text-[11px] ${mutedTextClass}`}>
                Recent engagements and budget utilization.
              </p>
            </div>
            <Link
              href="/admin/projectlisting"
              className={`inline-flex items-center gap-1 text-xs font-semibold ${
                darkMode ? "text-[#d4e19c] hover:text-white" : "text-[#505824] hover:text-slate-900"
              }`}
            >
              View register <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead
                className={
                  darkMode ? "bg-white/[0.025] text-zinc-500" : "bg-slate-50/80 text-slate-500"
                }
              >
                <tr className="text-[10px] font-bold uppercase tracking-wider">
                  <th className="px-6 py-3.5">Project</th>
                  <th className="px-4 py-3.5">Sector</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Paid</th>
                  <th className="px-6 py-3.5 text-right">Budget</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${darkMode ? "divide-white/[0.06]" : "divide-slate-100"}`}>
                {loading ? (
                  <tr>
                    <td colSpan={5} className={`px-6 py-12 text-center ${mutedTextClass}`}>
                      Loading portfolio…
                    </td>
                  </tr>
                ) : recentProjects.length === 0 ? (
                  <tr>
                    <td colSpan={5} className={`px-6 py-12 text-center ${mutedTextClass}`}>
                      No projects to show yet.
                    </td>
                  </tr>
                ) : (
                  recentProjects.map((project) => (
                    <tr
                      key={project.id}
                      className={`transition-colors ${
                        darkMode ? "hover:bg-white/[0.025]" : "hover:bg-slate-50/70"
                      }`}
                    >
                      <td className="px-6 py-3.5">
                        <span className="block max-w-[240px] truncate font-semibold">
                          {project.project_name}
                        </span>
                        <span className={`mt-0.5 block max-w-[240px] truncate text-[11px] ${mutedTextClass}`}>
                          {project.client_name || "Internal project"}
                        </span>
                      </td>
                      <td className={`px-4 py-3.5 ${subtleTextClass}`}>{project.sector || "—"}</td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                            project.status === "Completed"
                              ? darkMode
                                ? "bg-emerald-400/15 text-emerald-300"
                                : "bg-emerald-50 text-emerald-700"
                              : project.status === "In Progress"
                                ? darkMode
                                  ? "bg-sky-400/15 text-sky-300"
                                  : "bg-sky-50 text-sky-700"
                                : darkMode
                                  ? "bg-amber-300/15 text-amber-200"
                                  : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-current" />
                          {project.status || "Pending"}
                        </span>
                      </td>
                      <td className={`px-4 py-3.5 text-right font-medium tabular-nums ${subtleTextClass}`}>
                        {currency(Number(project.amount_paid) || 0)}
                      </td>
                      <td className="px-6 py-3.5 text-right font-semibold tabular-nums">
                        {currency(Number(project.budget) || 0)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </article>

        <article className={`rounded-2xl border p-6 ${cardClass}`}>
          <div>
            <h3 className="text-base font-bold tracking-tight">People & payroll</h3>
            <p className={`mt-1 text-xs ${mutedTextClass}`}>
              Disbursed adjustments and leave summary.
            </p>
          </div>
          <div className="mt-5 space-y-5">
            <div
              className={`flex items-center justify-between gap-3 rounded-2xl border p-4 ${
                darkMode
                  ? "border-white/[0.06] bg-white/[0.02]"
                  : "border-slate-100 bg-slate-50/70"
              }`}
            >
              <div>
                <p className={`text-[11px] font-medium ${mutedTextClass}`}>Net payroll adjustments</p>
                <p className="mt-1 text-xl font-bold tabular-nums">
                  {payrollMetrics.totalDisbursed < 0 ? "−" : ""}
                  {currency(Math.abs(payrollMetrics.totalDisbursed))}
                </p>
              </div>
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                  darkMode ? "bg-emerald-400/15 text-emerald-300" : "bg-emerald-50 text-emerald-700"
                }`}
              >
                <CircleDollarSign className="h-5 w-5" />
              </span>
            </div>

            <div className="space-y-3">
              {[
                { label: "Incentives", amount: payrollMetrics.breakdown.incentive, dot: "bg-emerald-500" },
                { label: "Allowances", amount: payrollMetrics.breakdown.allowance, dot: "bg-sky-500" },
                { label: "Bonuses", amount: payrollMetrics.breakdown.bonus, dot: "bg-[#8fa548]" },
                { label: "Deductions", amount: payrollMetrics.breakdown.deduction, dot: "bg-rose-500" },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-4 text-xs">
                  <span className={`flex items-center gap-2 ${mutedTextClass}`}>
                    <span className={`h-2 w-2 rounded-full ${item.dot}`} />
                    {item.label}
                  </span>
                  <span className={`font-semibold tabular-nums ${subtleTextClass}`}>
                    {currency(item.amount)}
                  </span>
                </div>
              ))}
            </div>

            <div
              className={`grid grid-cols-2 gap-3 border-t pt-4 ${
                darkMode ? "border-white/[0.08]" : "border-slate-100"
              }`}
            >
              <div>
                <p className={`text-[10px] font-semibold uppercase tracking-wider ${mutedTextClass}`}>
                  Approved leave
                </p>
                <p className="mt-1 text-base font-bold tabular-nums">
                  {leaveMetrics.totalApprovedDays} days
                </p>
              </div>
              <div>
                <p className={`text-[10px] font-semibold uppercase tracking-wider ${mutedTextClass}`}>
                  Pending review
                </p>
                <p className="mt-1 text-base font-bold tabular-nums">
                  {leaveMetrics.totalPending} requests
                </p>
              </div>
            </div>

            <Link
              href="/admin/payroll"
              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                darkMode ? "text-[#d4e19c] hover:text-white" : "text-[#505824] hover:text-slate-900"
              }`}
            >
              Open payroll <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </article>
      </section>

      {/* Today's Attendance: Present & Absentees Tabbed Card */}
      <section className={`rounded-2xl border p-6 ${cardClass}`}>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-base font-bold tracking-tight">Today&apos;s attendance</h3>
            <p className={`mt-1 text-xs ${mutedTextClass}`}>
              Live check-in status across all {staffMetrics.totalHeadcount} team members.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {!todayAttendance.dayOff && (
              <div
                className={`inline-flex rounded-xl border p-1 ${
                  darkMode ? "border-white/10 bg-white/[0.03]" : "border-slate-200 bg-slate-100/80"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setAttendanceTab("present")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                    attendanceTab === "present"
                      ? darkMode
                        ? "bg-emerald-500/20 text-emerald-300 shadow-xs"
                        : "bg-white text-emerald-700 shadow-xs"
                      : mutedTextClass
                  }`}
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Present ({todayAttendance.present.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAttendanceTab("absent")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                    attendanceTab === "absent"
                      ? darkMode
                        ? "bg-rose-500/20 text-rose-300 shadow-xs"
                        : "bg-white text-rose-700 shadow-xs"
                      : mutedTextClass
                  }`}
                >
                  <UserX className="h-3.5 w-3.5" />
                  Absentees ({todayAttendance.absent.length})
                </button>
              </div>
            )}
            <Link
              href="/admin/attendance"
              className={`inline-flex items-center gap-1 text-xs font-semibold ${
                darkMode ? "text-[#d4e19c] hover:text-white" : "text-[#505824] hover:text-slate-900"
              }`}
            >
              Full log <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="mt-5">
          {loading ? (
            <p className={`py-8 text-center text-xs ${mutedTextClass}`}>Loading today&apos;s attendance…</p>
          ) : todayAttendance.dayOff ? (
            <div
              className={`rounded-2xl border p-6 text-center ${
                darkMode ? "border-white/[0.06] bg-white/[0.02]" : "border-slate-100 bg-slate-50/70"
              }`}
            >
              <p className="text-sm font-bold">
                {todayAttendance.dayOff.type === "sunday"
                  ? "Sunday — Rest Day"
                  : todayAttendance.dayOff.title || "Company Holiday"}
              </p>
              <p className={`mt-1 text-xs ${mutedTextClass}`}>
                No attendance is scheduled for today.
              </p>
            </div>
          ) : attendanceTab === "present" ? (
            todayAttendance.present.length === 0 ? (
              <p className={`py-8 text-center text-xs ${mutedTextClass}`}>
                No one has checked in yet today.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {todayAttendance.present.map((emp) => (
                  <div
                    key={emp.id}
                    className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 ${
                      darkMode ? "border-white/[0.06] bg-white/[0.02]" : "border-slate-100 bg-slate-50/60"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                          darkMode ? "bg-emerald-400/15 text-emerald-300" : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {emp.name.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold">{emp.name}</p>
                        <p className={`truncate text-[11px] ${mutedTextClass}`}>
                          {emp.role || emp.employee_id || "Team member"}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          emp.ongoing
                            ? darkMode ? "bg-sky-400/15 text-sky-300" : "bg-sky-50 text-sky-700"
                            : darkMode ? "bg-emerald-400/15 text-emerald-300" : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        {emp.ongoing ? "Working" : "Checked out"}
                      </span>
                      {emp.checkIn && (
                        <p className={`mt-1 text-[10px] tabular-nums ${mutedTextClass}`}>
                          In {new Date(emp.checkIn).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : todayAttendance.absent.length === 0 ? (
            <p className={`py-8 text-center text-xs ${mutedTextClass}`}>
              Everyone is present today!
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {todayAttendance.absent.map((emp) => (
                <div
                  key={emp.id}
                  className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 ${
                    darkMode ? "border-white/[0.06] bg-white/[0.02]" : "border-slate-100 bg-slate-50/60"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                        darkMode ? "bg-rose-400/15 text-rose-300" : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {emp.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold">{emp.name}</p>
                      <p className={`truncate text-[11px] ${mutedTextClass}`}>
                        {emp.role || emp.employee_id || "Team member"}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                      darkMode ? "bg-rose-400/15 text-rose-300" : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                    Absent
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Sales & Invoices Snapshot */}
      <section className={`rounded-2xl border p-6 ${cardClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold tracking-tight">Sales &amp; invoices</h3>
            <p className={`mt-1 text-xs ${mutedTextClass}`}>
              Live deal pipeline and invoice collection across your CRM.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <Link
              href="/admin/sales/deals"
              className={`inline-flex items-center gap-1 text-xs font-semibold ${
                darkMode ? "text-[#d4e19c] hover:text-white" : "text-[#505824] hover:text-slate-900"
              }`}
            >
              Deals <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/admin/sales/invoices"
              className={`inline-flex items-center gap-1 text-xs font-semibold ${
                darkMode ? "text-[#d4e19c] hover:text-white" : "text-[#505824] hover:text-slate-900"
              }`}
            >
              Invoices <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Open deal pipeline", value: currency(salesMetrics.pipelineValue) },
            { label: "Closed won deals", value: currency(salesMetrics.wonValue) },
            { label: "Paid invoices", value: currency(salesMetrics.paidInvoices) },
            { label: "Pending / overdue invoices", value: currency(salesMetrics.pendingInvoices) },
          ].map((item) => (
            <div
              key={item.label}
              className={`rounded-2xl border p-4 ${
                darkMode ? "border-white/[0.06] bg-white/[0.02]" : "border-slate-100 bg-slate-50/70"
              }`}
            >
              <p className={`text-[11px] font-medium ${mutedTextClass}`}>{item.label}</p>
              <p className="mt-1.5 text-xl font-bold tracking-tight tabular-nums">
                {loading ? "—" : item.value}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
