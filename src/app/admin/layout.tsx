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
        darkMode ? "bg-[#0b0f0a] text-zinc-100" : "bg-[#e9eee0] text-slate-900"
      }`}
    >
      {/* Vibrant top ambient radial glow */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-x-0 top-0 h-96 ${
          darkMode
            ? "bg-[radial-gradient(ellipse_at_top_right,_rgba(255,207,15,0.08),_transparent_48%),radial-gradient(ellipse_at_top_left,_rgba(163,190,94,0.12),_transparent_55%)]"
            : "bg-[radial-gradient(ellipse_at_top_right,_rgba(255,207,15,0.18),_transparent_48%),radial-gradient(ellipse_at_top_left,_rgba(80,88,36,0.13),_transparent_55%)]"
        }`}
      />

      <AdminSidebar />

      <div className="relative min-w-0 pt-16 xl:ml-[276px] xl:pt-0">
        <header
          className={`sticky top-0 z-20 flex min-h-[80px] items-center justify-between gap-4 border-b px-5 backdrop-blur-xl sm:px-8 ${
            darkMode
              ? "border-[#d4e19c]/12 bg-[#121710]/90 shadow-[0_4px_24px_rgba(0,0,0,0.35)]"
              : "border-[#505824]/15 bg-white/90 shadow-[0_4px_20px_rgba(35,42,20,0.05)]"
          }`}
        >
          {/* Sleek top brand hairline */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#505824] via-[#ffcf0f] to-[#505824]"
          />

          <div className="min-w-0">
            <div
              className={`mb-1 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] ${
                darkMode ? "text-[#9fb06b]" : "text-[#636e2d]"
              }`}
            >
              <Link
                href="/admin/dashboard"
                className={`transition-colors ${
                  darkMode ? "hover:text-[#ffcf0f]" : "hover:text-[#505824]"
                }`}
              >
                Workspace
              </Link>
              <span className={darkMode ? "text-zinc-600" : "text-[#505824]/35"}>/</span>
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
              className={`rounded-full border px-3.5 py-1.5 text-[11px] font-medium ${
                darkMode
                  ? "border-[#d4e19c]/15 bg-white/[0.04] text-zinc-300"
                  : "border-[#505824]/15 bg-[#f2f5ea] text-[#3d441b]"
              }`}
            >
              {todayLabel}
            </span>
            <div
              className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[11px] font-semibold ${
                darkMode
                  ? "border-[#d4e19c]/25 bg-[#d4e19c]/12 text-[#d4e19c]"
                  : "border-[#505824]/25 bg-gradient-to-r from-[#505824] to-[#636e2d] text-white shadow-sm shadow-[#505824]/20"
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-[#ffcf0f] shadow-[0_0_8px_rgba(255,207,15,0.85)]" />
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
