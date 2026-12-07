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
              ? "bg-gradient-to-r from-[#d4e19c] to-[#bfd376] font-semibold text-[#151b0c] shadow-[0_6px_18px_rgba(212,225,156,0.22)]"
              : "bg-gradient-to-r from-[#ffcf0f] to-[#f2bd00] font-semibold text-[#181f10] shadow-[0_6px_18px_rgba(255,207,15,0.28)]"
            : darkMode
              ? "text-[#c4ceb2]/80 hover:bg-white/[0.07] hover:text-white"
              : "text-[#dce4cb]/85 hover:bg-white/[0.09] hover:text-white"
        }`}
      >
        <span
          className={`shrink-0 transition-colors [&_svg]:h-[17px] [&_svg]:w-[17px] ${
            active
              ? "text-[#181f10]"
              : darkMode
                ? "text-[#90a067] group-hover:text-[#ffcf0f]"
                : "text-[#b6c77c] group-hover:text-[#ffcf0f]"
          }`}
        >
          {item.icon}
        </span>
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
        {active && (
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              darkMode ? "bg-[#151b0c]" : "bg-[#505824]"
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
          ? "border-[#d4e19c]/15 bg-white/[0.05] text-[#e4ecd2] hover:bg-white/[0.1]"
          : "border-white/15 bg-white/[0.08] text-[#eef3e2] hover:bg-white/[0.15]"
      }`}
      aria-label={`Switch to ${darkMode ? "light" : "dark"} mode`}
    >
      {darkMode ? <Sun className="h-4 w-4 text-[#ffcf0f]" /> : <Moon className="h-4 w-4 text-[#ffcf0f]" />}
      {darkMode ? "Light mode" : "Dark mode"}
    </button>
  );

  return (
    <>
      <div
        className={`fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between border-b px-4 backdrop-blur-xl xl:hidden ${
          darkMode
            ? "border-[#d4e19c]/15 bg-[#141a10]/95"
            : "border-[#3c4620]/50 bg-[#1f2614]/95"
        }`}
      >
        <Link href="/admin/dashboard" className="flex items-center gap-2.5" aria-label="Rakvih CRM home">
          <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-[#f8faef] p-1.5 ring-1 ring-[#ffcf0f]/50 shadow-sm">
            <Image src="/logo-full.png" alt="" width={34} height={34} className="object-contain" />
          </span>
          <span className="text-sm font-bold tracking-tight text-white">
            Rakvih <span className="font-semibold text-[#ffcf0f]">CRM</span>
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setIsOpen((open) => !open)}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/[0.07] text-[#eef3e2] transition-colors hover:bg-white/[0.14]"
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
          className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-[2px] xl:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[276px] flex-col border-r transition-transform duration-300 xl:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        } ${
          darkMode
            ? "border-[#d4e19c]/12 bg-gradient-to-b from-[#151c11] via-[#11170e] to-[#0c1009] text-zinc-100 shadow-[8px_0_32px_rgba(0,0,0,0.45)]"
            : "border-[#3c4720]/60 bg-gradient-to-b from-[#262f15] via-[#1e2511] to-[#161b0c] text-white shadow-[8px_0_32px_rgba(24,31,16,0.18)]"
        }`}
      >
        {/* Top brand accent strip */}
        <div className="h-[3px] w-full shrink-0 bg-gradient-to-r from-[#ffcf0f] via-[#d4e19c] to-[#505824]" />

        <div
          className={`flex h-[77px] shrink-0 items-center gap-3 border-b px-5 ${
            darkMode ? "border-[#d4e19c]/10" : "border-white/[0.1]"
          }`}
        >
          <Link
            href="/admin/dashboard"
            className="group flex h-full min-w-0 flex-1 items-center gap-3"
            aria-label="Rakvih CRM home"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#f8faef] p-1.5 ring-1 ring-[#ffcf0f]/50 shadow-sm">
              <Image src="/logo-full.png" alt="" width={38} height={38} className="object-contain" priority />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[15px] font-bold tracking-tight text-white">
                <span>Rakvih</span>
                <span className="rounded-md bg-[#ffcf0f] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#181f10]">
                  CRM
                </span>
              </div>
              <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#b6c77c]">
                Executive suite
              </div>
            </div>
            <ArrowUpRight className="ml-auto h-4 w-4 text-[#9fb06b] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#ffcf0f]" />
          </Link>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3.5 py-5">
          {navSections.map((section) => {
            const links = section.links.filter((item) => canAccessMenuPath(item.href));
            if (!links.length) return null;
            return (
              <section key={section.label}>
                <h2 className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#9fb06b]/85">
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
                                ? "bg-gradient-to-r from-[#d4e19c] to-[#bfd376] font-semibold text-[#151b0c] shadow-[0_6px_18px_rgba(212,225,156,0.22)]"
                                : "bg-gradient-to-r from-[#ffcf0f] to-[#f2bd00] font-semibold text-[#181f10] shadow-[0_6px_18px_rgba(255,207,15,0.28)]"
                              : darkMode
                                ? "text-[#c4ceb2]/80 hover:bg-white/[0.07] hover:text-white"
                                : "text-[#dce4cb]/85 hover:bg-white/[0.09] hover:text-white"
                          }`}
                        >
                          <span
                            className={`[&_svg]:h-[17px] [&_svg]:w-[17px] ${
                              pathname.startsWith("/admin/sales")
                                ? "text-[#181f10]"
                                : darkMode
                                  ? "text-[#90a067] group-hover:text-[#ffcf0f]"
                                  : "text-[#b6c77c] group-hover:text-[#ffcf0f]"
                            }`}
                          >
                            {item.icon}
                          </span>
                          <span className="flex-1">Sales</span>
                          <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${salesOpen ? "rotate-180" : ""}`} />
                        </button>
                        {salesOpen && (
                          <div className="mt-1.5 space-y-0.5 border-l border-[#ffcf0f]/30 pl-1">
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
            darkMode ? "border-[#d4e19c]/10 bg-black/20" : "border-white/[0.1] bg-black/15"
          }`}
        >
          <div
            className={`flex items-center gap-3 rounded-2xl border p-2.5 ${
              darkMode
                ? "border-[#d4e19c]/12 bg-white/[0.04]"
                : "border-white/[0.12] bg-white/[0.07]"
            }`}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#ffcf0f] to-[#e0af00] text-sm font-bold text-[#181f10] shadow-sm">
              {(userName || userEmail || "A").charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-white">
                {userName || (userRole === "sub-admin" ? "Sub-admin" : "Administrator")}
              </div>
              <div className="mt-0.5 truncate text-[10px] text-[#b6c77c]/85">
                {userEmail || "Workspace account"}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            {themeButton}
            <button
              type="button"
              onClick={handleLogout}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-[#dce4cb] transition-colors hover:border-rose-400/40 hover:bg-rose-500/20 hover:text-rose-200"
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
