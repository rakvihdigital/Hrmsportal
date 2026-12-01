"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import AdminSidebar from "../components/AdminSidebar";
import { useTheme } from "@/app/providers/ThemeProvider";
import RouteGuard from "../components/RouteGuard";

const pageTitles: Record<string, string> = {
  "/admin/dashboard": "Executive Overview",
  "/admin/projects": "Projects",
  "/admin/projectlisting": "Project Register",
  "/admin/employees": "Employees",
  "/admin/attendance": "Attendance",
  "/admin/leaves": "Leave Approvals",
  "/admin/holidays": "Holidays & Calendar",
  "/admin/payroll": "Payroll",
  "/admin/emails": "Emails",
  "/admin/emails/tracking": "Email Tracking",
  "/admin/credentials": "Employee Access",
  "/admin/roles": "Role Configurations",
  "/admin/sub-admin": "Sub-admins",
  "/admin/sales": "Sales",
  "/admin/sales/purchase-orders": "Purchase Items",
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { darkMode } = useTheme();
  const pathname = usePathname();
  const pageTitle =
    pageTitles[pathname] ||
    (pathname.startsWith("/admin/sales/")
      ? pathname
          .split("/")
          .at(-1)
          ?.split("-")
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(" ") || "Sales"
      : "Management");

  const todayLabel = new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date());

  return (
    <div
      className={`relative min-h-screen transition-colors duration-300 ${
        darkMode ? "bg-[#0c0f0d] text-zinc-100" : "bg-[#f6f7f2] text-slate-900"
      }`}
    >
      {/* Subtle top ambient radial accent */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-x-0 top-0 h-80 ${
          darkMode
            ? "bg-[radial-gradient(ellipse_at_top,_rgba(163,190,94,0.08),_transparent_70%)]"
            : "bg-[radial-gradient(ellipse_at_top,_rgba(80,88,36,0.06),_transparent_70%)]"
        }`}
      />

      <AdminSidebar />

      <div className="relative min-w-0 pt-16 xl:ml-[276px] xl:pt-0">
        <header
          className={`sticky top-0 z-20 flex min-h-[80px] items-center justify-between gap-4 border-b px-5 backdrop-blur-xl sm:px-8 ${
            darkMode
              ? "border-white/[0.07] bg-[#0c0f0d]/85"
              : "border-slate-200/80 bg-[#f6f7f2]/85"
          }`}
        >
          <div className="min-w-0">
            <div
              className={`mb-1 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] ${
                darkMode ? "text-zinc-500" : "text-slate-400"
              }`}
            >
              <Link
                href="/admin/dashboard"
                className={`transition-colors ${
                  darkMode ? "hover:text-[#c5d687]" : "hover:text-[#505824]"
                }`}
              >
                Workspace
              </Link>
              <span className={darkMode ? "text-zinc-700" : "text-slate-300"}>/</span>
              <span className={darkMode ? "text-zinc-300" : "text-slate-600"}>{pageTitle}</span>
            </div>
            <h1
              className={`truncate text-lg font-bold tracking-tight sm:text-xl ${
                darkMode ? "text-zinc-50" : "text-slate-900"
              }`}
            >
              {pageTitle}
            </h1>
          </div>

          <div className="hidden items-center gap-2.5 sm:flex">
            <span
              className={`rounded-full border px-3 py-1.5 text-[11px] font-medium ${
                darkMode
                  ? "border-white/[0.08] bg-white/[0.03] text-zinc-400"
                  : "border-slate-200/80 bg-white/80 text-slate-500 shadow-2xs"
              }`}
            >
              {todayLabel}
            </span>
            <div
              className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-semibold ${
                darkMode
                  ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"
                  : "border-emerald-200 bg-emerald-50/80 text-emerald-700"
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.65)]" />
              Admin workspace
            </div>
          </div>
        </header>

        <main className="min-w-0 px-4 pb-10 pt-6 sm:px-7 sm:pt-7 xl:px-9">
          <RouteGuard>{children}</RouteGuard>
        </main>
      </div>
    </div>
  );
}
