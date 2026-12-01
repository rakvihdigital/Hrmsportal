"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Building2,
  CircleDollarSign,
  ClipboardList,
  FileText,
  Package,
  Target,
  Truck,
  Users,
} from "lucide-react";
import { useTheme } from "@/app/providers/ThemeProvider";
import { SALES_MODULES, type SalesModuleKey } from "@/lib/sales";

const MODULE_ICONS: Record<SalesModuleKey, React.ReactNode> = {
  leads: <Target className="h-5 w-5" />,
  contacts: <Users className="h-5 w-5" />,
  accounts: <Building2 className="h-5 w-5" />,
  deals: <CircleDollarSign className="h-5 w-5" />,
  products: <Package className="h-5 w-5" />,
  forecasts: <BarChart3 className="h-5 w-5" />,
  documents: <FileText className="h-5 w-5" />,
  "purchase-orders": <Truck className="h-5 w-5" />,
  invoices: <ClipboardList className="h-5 w-5" />,
};

export default function SalesPage() {
  const { darkMode } = useTheme();
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const panelClass = darkMode
    ? "border-white/[0.08] bg-[#151916] text-zinc-100 shadow-[0_8px_30px_rgba(0,0,0,0.28)]"
    : "border-slate-200/80 bg-white text-slate-900 shadow-[0_4px_20px_rgba(15,23,42,0.03)]";
  const mutedTextClass = darkMode ? "text-zinc-400" : "text-slate-500";

  const fetchCounts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const results = await Promise.all(
        SALES_MODULES.map(async (module) => {
          const response = await fetch(`/api/sales/${module.key}`);
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || `Could not load ${module.title}.`);
          return [module.key, (result.records || []).length] as const;
        })
      );
      setCounts(Object.fromEntries(results));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not load Sales data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCounts();
  }, [fetchCounts]);

  const totalRecords = Object.values(counts).reduce((sum, c) => sum + c, 0);

  return (
    <div className="mx-auto max-w-[1520px] space-y-6">
      <header
        className={`flex flex-col justify-between gap-4 rounded-3xl border p-6 sm:flex-row sm:items-end sm:p-8 ${
          darkMode
            ? "border-white/[0.08] bg-gradient-to-br from-[#171c17] via-[#141814] to-[#1b2216]"
            : "border-slate-200/80 bg-gradient-to-br from-white via-[#fafbf7] to-[#f1f4e8]"
        }`}
      >
        <div>
          <p
            className={`text-[10px] font-bold uppercase tracking-[0.18em] ${
              darkMode ? "text-[#d4e19c]" : "text-[#505824]"
            }`}
          >
            CRM Workspace
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Sales & Pipeline</h1>
          <p className={`mt-2 max-w-2xl text-sm ${mutedTextClass}`}>
            Manage leads, accounts, contacts, deals, products, forecasts, documents, purchase items, and invoices in one unified workspace.
          </p>
        </div>

        <span
          className={`self-start rounded-xl border px-3.5 py-2 text-xs font-semibold sm:self-auto ${
            darkMode
              ? "border-white/10 bg-white/[0.04] text-zinc-300"
              : "border-slate-200 bg-white text-slate-600"
          }`}
        >
          {loading ? "Syncing…" : `${totalRecords} total records`}
        </span>
      </header>

      {error && (
        <p
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
        >
          {error}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {SALES_MODULES.map((module) => (
          <Link
            key={module.key}
            href={`/admin/sales/${module.key}`}
            className={`group flex flex-col justify-between rounded-2xl border p-5 transition-all duration-200 hover:-translate-y-0.5 ${panelClass}`}
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                    darkMode ? "bg-[#d4e19c]/10 text-[#d4e19c]" : "bg-[#edf2e4] text-[#505824]"
                  }`}
                >
                  {MODULE_ICONS[module.key]}
                </span>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${
                    darkMode ? "bg-white/[0.06] text-zinc-200" : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {loading ? "…" : counts[module.key] ?? 0}
                </span>
              </div>
              <h2 className="mt-4 text-base font-bold tracking-tight">{module.title}</h2>
              <p className={`mt-1.5 text-xs leading-5 ${mutedTextClass}`}>{module.description}</p>
            </div>

            <span
              className={`mt-5 inline-flex items-center gap-1.5 text-xs font-semibold ${
                darkMode ? "text-[#d4e19c]" : "text-[#505824]"
              }`}
            >
              Open {module.title}
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
