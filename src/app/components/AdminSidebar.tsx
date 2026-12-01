"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  BarChart3,
  Building2,
  CalendarDays,
  ChevronDown,
  CircleDollarSign,
  ClipboardList,
  FileClock,
  FileText,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  Moon,
  Package,
  Sun,
  Target,
  Truck,
  Users,
  X,
  Menu,
} from "lucide-react";
import { useTheme } from "@/app/providers/ThemeProvider";

interface NavLinkItem {
  label: string;
  href: string;
  icon: ReactNode;
}

interface NavSection {
  label: string;
  links: NavLinkItem[];
}

const salesLinks: NavLinkItem[] = [
  { label: "Sales overview", href: "/admin/sales", icon: <BarChart3 /> },
  { label: "Leads", href: "/admin/sales/leads", icon: <Target /> },
  { label: "Contacts", href: "/admin/sales/contacts", icon: <Users /> },
  { label: "Accounts", href: "/admin/sales/accounts", icon: <Building2 /> },
  { label: "Deals", href: "/admin/sales/deals", icon: <CircleDollarSign /> },
  { label: "Products", href: "/admin/sales/products", icon: <Package /> },
  { label: "Forecasts", href: "/admin/sales/forecasts", icon: <BarChart3 /> },
  { label: "Documents", href: "/admin/sales/documents", icon: <FileText /> },
  { label: "Purchase Items", href: "/admin/sales/purchase-orders", icon: <Truck /> },
  { label: "Invoices", href: "/admin/sales/invoices", icon: <ClipboardList /> },
];

const navSections: NavSection[] = [
  {
    label: "Workspace",
    links: [
      { label: "Dashboard", href: "/admin/dashboard", icon: <LayoutDashboard /> },
      { label: "Projects", href: "/admin/projects", icon: <FolderKanban /> },
      { label: "Project Register", href: "/admin/projectlisting", icon: <ClipboardList /> },
      { label: "Sales", href: "/admin/sales", icon: <CircleDollarSign /> },
    ],
  },
  {
    label: "People",
    links: [
      { label: "Employees", href: "/admin/employees", icon: <Users /> },
      { label: "Attendance", href: "/admin/attendance", icon: <FileClock /> },
      { label: "Leave approvals", href: "/admin/leaves", icon: <CalendarDays /> },
      { label: "Holidays & calendar", href: "/admin/holidays", icon: <CalendarDays /> },
    ],
  },
  {
    label: "Administration",
    links: [
      { label: "Payroll", href: "/admin/payroll", icon: <CircleDollarSign /> },
      { label: "Emails", href: "/admin/emails", icon: <Mail /> },
      { label: "Email tracking", href: "/admin/emails/tracking", icon: <FileClock /> },
      { label: "Employee access", href: "/admin/credentials", icon: <KeyRound /> },
      { label: "Role configurations", href: "/admin/roles", icon: <KeyRound /> },
      { label: "Sub-admins", href: "/admin/sub-admin", icon: <Users /> },
    ],
  },
];

const ADMIN_ONLY_PATHS = ["/admin/sub-admin"];

export default function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { darkMode, toggleTheme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const [salesOpen, setSalesOpen] = useState(() => pathname.startsWith("/admin/sales"));
  const [userRole, setUserRole] = useState("");
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [allowedTabs, setAllowedTabs] = useState<string[] | null>(null);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      const role = localStorage.getItem("user_role") || "";
      setUserRole(role);
      setUserName(localStorage.getItem("user_name") || "");
      setUserEmail(localStorage.getItem("user_email") || "");

      if (role === "sub-admin") {
        try {
          setAllowedTabs(JSON.parse(localStorage.getItem("allowed_tabs") || "[]"));
        } catch {
          setAllowedTabs([]);
        }
      } else {
        setAllowedTabs(null);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const canAccessMenuPath = (path: string) => {
    if (userRole !== "sub-admin") return true;
    if (ADMIN_ONLY_PATHS.includes(path)) return false;
    if (!allowedTabs) return false;
    return allowedTabs.some(
      (allowedPath) => path === allowedPath || path.startsWith(`${allowedPath}/`)
    );
  };

  const handleLogout = async () => {
    if (!confirm("Are you sure you want to sign out?")) return;
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Could not clear the secure session.");
    } catch (error) {
      console.error("Logout failed:", error);
      alert("Could not securely sign out. Please try again.");
      return;
    }
    localStorage.clear();
    sessionStorage.clear();
    router.push("/");
  };

  const renderLink = (item: NavLinkItem, nested = false) => {
    const active =
      pathname === item.href ||
      (item.href !== "/admin/sales" && pathname.startsWith(`${item.href}/`));
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setIsOpen(false)}
        aria-current={active ? "page" : undefined}
        className={`group relative flex min-h-10 items-center gap-3 rounded-xl px-3 text-[13px] transition-all duration-150 ${
          nested ? "ml-3 pl-3" : ""
        } ${
          active
            ? darkMode
              ? "bg-gradient-to-r from-[#d4e19c] to-[#c2d47e] font-semibold text-[#181f10] shadow-sm shadow-black/20"
              : "bg-gradient-to-r from-[#505824] to-[#636e2d] font-semibold text-white shadow-sm shadow-[#505824]/20"
            : darkMode
              ? "text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100"
              : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
        }`}
      >
        <span
          className={`shrink-0 transition-colors [&_svg]:h-[17px] [&_svg]:w-[17px] ${
            active
              ? darkMode
                ? "text-[#181f10]"
                : "text-[#ffcf0f]"
              : darkMode
                ? "text-zinc-500 group-hover:text-zinc-300"
                : "text-slate-400 group-hover:text-[#505824]"
          }`}
        >
          {item.icon}
        </span>
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
        {active && (
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              darkMode ? "bg-[#181f10]/70" : "bg-[#ffcf0f]"
            }`}
          />
        )}
      </Link>
    );
  };

  const themeButton = (
    <button
      type="button"
      onClick={toggleTheme}
      className={`flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition-all duration-150 ${
        darkMode
          ? "border-white/10 bg-white/[0.04] text-zinc-200 hover:bg-white/[0.09]"
          : "border-slate-200/90 bg-slate-50/80 text-slate-700 hover:bg-slate-100"
      }`}
      aria-label={`Switch to ${darkMode ? "light" : "dark"} mode`}
    >
      {darkMode ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4 text-[#505824]" />}
      {darkMode ? "Light mode" : "Dark mode"}
    </button>
  );

  return (
    <>
      <div
        className={`fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between border-b px-4 backdrop-blur-xl xl:hidden ${
          darkMode ? "border-white/10 bg-[#121613]/95" : "border-slate-200/80 bg-white/95"
        }`}
      >
        <Link href="/admin/dashboard" className="flex items-center gap-2.5" aria-label="Rakvih CRM home">
          <span className="flex h-10 w-10 items-center justify-center overflow-hidden">
            <Image src="/logo-full.png" alt="" width={40} height={40} className="object-contain" />
          </span>
          <span className={`text-sm font-bold tracking-tight ${darkMode ? "text-white" : "text-slate-900"}`}>
            Rakvih <span className={darkMode ? "font-semibold text-[#c5d687]" : "font-semibold text-[#505824]"}>CRM</span>
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setIsOpen((open) => !open)}
          className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
            darkMode ? "border-white/10 text-zinc-200 hover:bg-white/5" : "border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
          aria-label={isOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={isOpen}
        >
          {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {isOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-[2px] xl:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[276px] flex-col border-r transition-transform duration-300 xl:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        } ${
          darkMode
            ? "border-white/[0.08] bg-[#121613] text-zinc-100"
            : "border-slate-200/80 bg-white text-slate-900 shadow-[4px_0_24px_rgba(15,23,42,0.02)]"
        }`}
      >
        <div
          className={`flex h-[80px] shrink-0 items-center gap-3 border-b px-5 ${
            darkMode ? "border-white/[0.08]" : "border-slate-100"
          }`}
        >
          <Link
            href="/admin/dashboard"
            className="group flex h-full min-w-0 flex-1 items-center gap-3"
            aria-label="Rakvih CRM home"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden">
              <Image src="/logo-full.png" alt="" width={48} height={48} className="object-contain" priority />
            </span>
            <div className="min-w-0">
              <div className={`flex items-center gap-1.5 text-[15px] font-bold tracking-tight ${darkMode ? "text-white" : "text-slate-900"}`}>
                <span>Rakvih</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    darkMode ? "bg-[#d4e19c]/15 text-[#d4e19c]" : "bg-[#505824]/10 text-[#505824]"
                  }`}
                >
                  CRM
                </span>
              </div>
              <div className={`mt-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] ${darkMode ? "text-zinc-500" : "text-slate-400"}`}>
                Executive suite
              </div>
            </div>
            <ArrowUpRight
              className={`ml-auto h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 ${
                darkMode ? "text-zinc-600 group-hover:text-zinc-300" : "text-slate-300 group-hover:text-[#505824]"
              }`}
            />
          </Link>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3.5 py-5">
          {navSections.map((section) => {
            const links = section.links.filter((item) => canAccessMenuPath(item.href));
            if (!links.length) return null;
            return (
              <section key={section.label}>
                <h2
                  className={`mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.18em] ${
                    darkMode ? "text-zinc-500" : "text-slate-400"
                  }`}
                >
                  {section.label}
                </h2>
                <div className="space-y-1">
                  {links.map((item) =>
                    item.href === "/admin/sales" ? (
                      <div key={item.href}>
                        <button
                          type="button"
                          onClick={() => setSalesOpen((open) => !open)}
                          aria-expanded={salesOpen}
                          className={`group flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-[13px] transition-all duration-150 ${
                            pathname.startsWith("/admin/sales")
                              ? darkMode
                                ? "bg-gradient-to-r from-[#d4e19c] to-[#c2d47e] font-semibold text-[#181f10] shadow-sm"
                                : "bg-gradient-to-r from-[#505824] to-[#636e2d] font-semibold text-white shadow-sm"
                              : darkMode
                                ? "text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100"
                                : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                          }`}
                        >
                          <span
                            className={`[&_svg]:h-[17px] [&_svg]:w-[17px] ${
                              pathname.startsWith("/admin/sales")
                                ? darkMode
                                  ? "text-[#181f10]"
                                  : "text-[#ffcf0f]"
                                : darkMode
                                  ? "text-zinc-500 group-hover:text-zinc-300"
                                  : "text-slate-400 group-hover:text-[#505824]"
                            }`}
                          >
                            {item.icon}
                          </span>
                          <span className="flex-1">Sales</span>
                          <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${salesOpen ? "rotate-180" : ""}`} />
                        </button>
                        {salesOpen && (
                          <div
                            className={`mt-1.5 space-y-0.5 border-l pl-1 ${
                              darkMode ? "border-white/10" : "border-slate-200"
                            }`}
                          >
                            {salesLinks
                              .filter((child) =>
                                child.href === "/admin/sales"
                                  ? canAccessMenuPath("/admin/sales")
                                  : canAccessMenuPath(child.href) || canAccessMenuPath("/admin/sales")
                              )
                              .map((child) => renderLink(child, true))}
                          </div>
                        )}
                      </div>
                    ) : (
                      renderLink(item)
                    )
                  )}
                </div>
              </section>
            );
          })}
        </nav>

        <div
          className={`shrink-0 space-y-3 border-t p-4 ${
            darkMode ? "border-white/[0.08]" : "border-slate-100"
          }`}
        >
          <div
            className={`flex items-center gap-3 rounded-2xl border p-2.5 ${
              darkMode
                ? "border-white/[0.06] bg-white/[0.03]"
                : "border-slate-200/70 bg-slate-50/70"
            }`}
          >
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold shadow-sm ${
                darkMode
                  ? "bg-gradient-to-br from-[#d4e19c] to-[#9fb65f] text-[#181f10]"
                  : "bg-gradient-to-br from-[#505824] to-[#727e35] text-white"
              }`}
            >
              {(userName || userEmail || "A").charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className={`truncate text-xs font-semibold ${darkMode ? "text-zinc-100" : "text-slate-900"}`}>
                {userName || (userRole === "sub-admin" ? "Sub-admin" : "Administrator")}
              </div>
              <div className={`mt-0.5 truncate text-[10px] ${darkMode ? "text-zinc-500" : "text-slate-500"}`}>
                {userEmail || "Workspace account"}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            {themeButton}
            <button
              type="button"
              onClick={handleLogout}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                darkMode
                  ? "border-white/10 bg-white/[0.03] text-zinc-400 hover:border-rose-400/30 hover:bg-rose-400/10 hover:text-rose-300"
                  : "border-slate-200/90 bg-white text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
              }`}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
