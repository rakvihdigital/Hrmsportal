"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { useTheme } from "@/app/providers/ThemeProvider";
import { getSalesModule, type SalesField, type SalesLineItem, type SalesModule } from "@/lib/sales";

type SalesRecord = Record<string, unknown> & { id: string };
type RelatedOptions = Record<string, { id: string; label: string }[]>;
type ProductOption = { id: string; name: string; unit_price: number; tax_percent: number };

const emptyItem = (): SalesLineItem => ({
  description: "",
  qty: 1,
  unit_price: 0,
  tax_percent: 18,
});

function computeTotals(items: SalesLineItem[], discountAmount: number) {
  let subtotal = 0;
  let taxAmount = 0;
  for (const item of items) {
    const lineBase = (Number(item.qty) || 0) * (Number(item.unit_price) || 0);
    const lineTax = lineBase * ((Number(item.tax_percent) || 0) / 100);
    subtotal += lineBase;
    taxAmount += lineTax;
  }
  const discount = Math.max(0, Number(discountAmount) || 0);
  const total = Math.max(0, subtotal + taxAmount - discount);
  return {
    subtotal: Number(subtotal.toFixed(2)),
    tax_amount: Number(taxAmount.toFixed(2)),
    amount: Number(total.toFixed(2)),
  };
}

const blankRecord = (salesModule: SalesModule) =>
  Object.fromEntries(
    salesModule.fields.map(({ key, type }) => [
      key,
      type === "line_items"
        ? [emptyItem()]
        : type === "checkbox"
          ? true
          : key === "status"
            ? salesModule.key === "purchase-orders" || salesModule.key === "invoices"
              ? "Draft"
              : "New"
            : key === "stage"
              ? "Qualification"
              : key === "payment_terms"
                ? "Net 30"
                : key === "usage_unit"
                  ? "Unit"
                  : key === "tax_percent"
                    ? "18"
                    : key === "subtotal" || key === "tax_amount" || key === "discount_amount" || key === "amount"
                      ? salesModule.key === "purchase-orders" || salesModule.key === "invoices"
                        ? "0"
                        : ""
                      : "",
    ])
  ) as Record<string, string | boolean | SalesLineItem[]>;

function badgeTone(value: string, darkMode: boolean) {
  const v = value.toLowerCase();
  if (["closed won", "paid", "qualified", "approved", "received", "converted", "active"].includes(v)) {
    return darkMode ? "bg-emerald-400/15 text-emerald-300" : "bg-emerald-50 text-emerald-700";
  }
  if (["negotiation", "proposal", "sent", "contacted", "partially paid", "partially received", "needs analysis", "value proposition"].includes(v)) {
    return darkMode ? "bg-amber-300/15 text-amber-200" : "bg-amber-50 text-amber-700";
  }
  if (["overdue", "cancelled", "closed lost", "unqualified", "inactive"].includes(v)) {
    return darkMode ? "bg-rose-400/15 text-rose-300" : "bg-rose-50 text-rose-700";
  }
  return darkMode ? "bg-white/[0.08] text-zinc-300" : "bg-slate-100 text-slate-700";
}

export default function SalesModulePage() {
  const params = useParams<{ module: string }>();
  const salesModule = useMemo(() => getSalesModule(params.module), [params.module]);
  const { darkMode } = useTheme();
  const [records, setRecords] = useState<SalesRecord[] | null>(null);
  const [relatedOptions, setRelatedOptions] = useState<RelatedOptions>({});
  const [productOptions, setProductOptions] = useState<ProductOption[]>([]);
  const [formData, setFormData] = useState<Record<string, string | boolean | SalesLineItem[]>>({});
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<SalesRecord | null>(null);

  const panelClass = darkMode
    ? "border-white/[0.08] bg-[#151916] text-zinc-100 shadow-[0_8px_30px_rgba(0,0,0,0.28)]"
    : "border-slate-200/80 bg-white text-slate-900 shadow-[0_4px_20px_rgba(15,23,42,0.03)]";
  const inputClass = darkMode
    ? "border-white/10 bg-[#0d100e] text-zinc-100 placeholder-zinc-500"
    : "border-slate-200 bg-white text-slate-800 placeholder-slate-400";
  const mutedTextClass = darkMode ? "text-zinc-400" : "text-slate-500";

  const fetchRecords = useCallback(async () => {
    if (!salesModule) return [];
    const response = await fetch(`/api/sales/${salesModule.key}`);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || `Could not load ${salesModule.title}.`);
    return (result.records || []) as SalesRecord[];
  }, [salesModule]);

  useEffect(() => {
    setStatusFilter("All");
    setSearch("");
    setNotice("");
    setError("");
    setRecords(null);
  }, [params.module]);

  useEffect(() => {
    let active = true;
    const loadRecords = async () => {
      try {
        const nextRecords = await fetchRecords();
        if (active) setRecords(nextRecords);
      } catch (requestError) {
        if (active) {
          setError(requestError instanceof Error ? requestError.message : "Could not load records.");
        }
      }
    };
    void loadRecords();
    return () => {
      active = false;
    };
  }, [fetchRecords]);

  useEffect(() => {
    if (!salesModule) return;
    const needsAccounts = salesModule.fields.some((field) => field.type === "account");
    const needsContacts = salesModule.fields.some((field) => field.type === "contact");
    const needsDeals = salesModule.fields.some((field) => field.type === "deal");
    const needsPOs = salesModule.fields.some((field) => field.type === "purchase_order");
    const needsProducts = salesModule.fields.some((field) => field.type === "line_items");

    const related: { key: string; endpoint: string; label: (record: SalesRecord) => string }[] = [];
    if (needsAccounts) {
      related.push({ key: "account", endpoint: "/api/sales/accounts", label: (r) => String(r.name || "") });
    }
    if (needsContacts) {
      related.push({ key: "contact", endpoint: "/api/sales/contacts", label: (r) => `${r.first_name || ""} ${r.last_name || ""}`.trim() });
    }
    if (needsDeals) {
      related.push({ key: "deal", endpoint: "/api/sales/deals", label: (r) => String(r.name || "") });
    }
    if (needsPOs) {
      related.push({ key: "purchase_order", endpoint: "/api/sales/purchase-orders", label: (r) => `${r.po_number || ""}${r.subject ? ` — ${r.subject}` : ""}` });
    }

    let active = true;
    void Promise.all(
      related.map(async ({ key, endpoint, label }) => {
        const response = await fetch(endpoint);
        const result = await response.json();
        if (!response.ok) return [key, []] as const;
        return [
          key,
          (result.records || []).map((record: SalesRecord) => ({
            id: record.id,
            label: label(record),
          })),
        ] as const;
      })
    ).then((entries) => {
      if (active) setRelatedOptions(Object.fromEntries(entries));
    });

    if (needsProducts) {
      void fetch("/api/sales/products")
        .then((r) => (r.ok ? r.json() : { records: [] }))
        .then((result) => {
          if (!active) return;
          const items = ((result.records || []) as SalesRecord[])
            .filter((p) => p.is_active !== false)
            .map((p) => ({
              id: p.id,
              name: String(p.name || ""),
              unit_price: Number(p.unit_price || 0),
              tax_percent: Number(p.tax_percent ?? 18),
            }));
          setProductOptions(items);
        })
        .catch(() => {
          if (active) setProductOptions([]);
        });
    } else {
      setProductOptions([]);
    }

    return () => {
      active = false;
    };
  }, [salesModule]);

  if (!salesModule) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm font-semibold text-red-700">
        Sales module not found. Return to <Link href="/admin/sales" className="underline">Sales</Link>.
      </div>
    );
  }

  const filterField = salesModule.fields.find((f) => f.key === "status" || f.key === "stage" || f.key === "category" || f.key === "account_type");
  const loading = records === null && !error;
  const visibleRecords = (records || []).filter((record) => {
    const matchesSearch = salesModule.columns.some(({ key }) =>
      String(record[key] ?? "").toLowerCase().includes(search.toLowerCase())
    );
    const matchesStatus =
      statusFilter === "All" ||
      !filterField ||
      String(record[filterField.key] ?? "") === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const openNewForm = () => {
    setEditingId(null);
    setFormData(blankRecord(salesModule));
    setError("");
    setIsFormOpen(true);
  };

  const openEditForm = (record: SalesRecord) => {
    setEditingId(record.id);
    setFormData(
      Object.fromEntries(
        salesModule.fields.map(({ key, type }) => {
          if (type === "line_items") {
            const existing = Array.isArray(record[key]) && (record[key] as SalesLineItem[]).length > 0
              ? (record[key] as SalesLineItem[])
              : [emptyItem()];
            return [key, existing];
          }
          if (type === "checkbox") {
            return [key, Boolean(record[key] ?? true)];
          }
          return [key, record[key] == null ? "" : String(record[key])];
        })
      )
    );
    setError("");
    setIsFormOpen(true);
  };

  const updateLineItemsAndTotals = (nextItems: SalesLineItem[], discountStr?: string) => {
    setFormData((prev) => {
      const disc = Number(discountStr ?? (typeof prev.discount_amount === "string" ? prev.discount_amount : "0")) || 0;
      const totals = computeTotals(nextItems, disc);
      return {
        ...prev,
        items: nextItems,
        subtotal: String(totals.subtotal),
        tax_amount: String(totals.tax_amount),
        amount: String(totals.amount),
      };
    });
  };

  const saveRecord = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = Object.fromEntries(
        salesModule.fields.map(({ key, type }) => {
          const raw = formData[key];
          if (type === "line_items") {
            return [key, Array.isArray(raw) ? raw : []];
          }
          if (type === "checkbox") {
            return [key, Boolean(raw)];
          }
          const value = typeof raw === "string" ? raw.trim() : "";
          return [key, type === "number" ? (value ? Number(value) : null) : value || null];
        })
      );
      const response = await fetch(
        editingId ? `/api/sales/${salesModule.key}?id=${encodeURIComponent(editingId)}` : `/api/sales/${salesModule.key}`,
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save this record.");
      setIsFormOpen(false);
      setNotice(editingId ? `${salesModule.singular} updated.` : `${salesModule.singular} created.`);
      setRecords(await fetchRecords());
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not save this record.");
    } finally {
      setSaving(false);
    }
  };

  const deleteRecord = async (id: string) => {
    if (!confirm("Delete this record? This cannot be undone.")) return;
    setError("");
    try {
      const response = await fetch(`/api/sales/${salesModule.key}?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete this record.");
      setRecords(await fetchRecords());
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not delete this record.");
    }
  };

  const convertLead = async (lead: SalesRecord) => {
    if (!confirm(`Convert "${lead.first_name} ${lead.last_name}" into an Account, Contact, and Deal?`)) return;
    setBusyId(lead.id);
    setError("");
    setNotice("");
    try {
      const accountName = String(lead.company_name || `${lead.first_name || ""} ${lead.last_name || ""}`.trim() || "New Account");
      const accRes = await fetch("/api/sales/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: accountName,
          account_type: "Customer",
          industry: lead.industry || null,
          email: lead.email || null,
          phone: lead.phone || null,
          website: lead.website || null,
          billing_address: lead.address || null,
          description: `Converted from lead (${lead.source || "Direct"}).`,
        }),
      });
      const accJson = await accRes.json();
      if (!accRes.ok) throw new Error(accJson.error || "Could not create account.");

      const conRes = await fetch("/api/sales/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          salutation: lead.salutation || null,
          first_name: lead.first_name || "Primary",
          last_name: lead.last_name || "Contact",
          account_id: accJson.record.id,
          title: lead.title || null,
          email: lead.email || null,
          phone: lead.phone || null,
          mobile: lead.mobile || null,
          lead_source: lead.source || null,
          mailing_address: lead.address || null,
          notes: lead.notes || null,
        }),
      });
      const conJson = await conRes.json();
      if (!conRes.ok) throw new Error(conJson.error || "Could not create contact.");

      const dealRes = await fetch("/api/sales/deals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `${accountName} Opportunity`,
          account_id: accJson.record.id,
          contact_id: conJson.record.id,
          deal_type: "New Business",
          lead_source: lead.source || null,
          stage: "Qualification",
          probability: 25,
          owner: lead.owner || null,
          notes: lead.notes || null,
        }),
      });
      const dealJson = await dealRes.json();
      if (!dealRes.ok) throw new Error(dealJson.error || "Could not create deal.");

      const patchRes = await fetch(`/api/sales/leads?id=${encodeURIComponent(lead.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "Converted" }),
      });
      if (!patchRes.ok) throw new Error("Lead converted, but could not update lead status.");

      setNotice(`Converted ${accountName} into an Account, Contact, and Deal.`);
      setRecords(await fetchRecords());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not convert lead.");
    } finally {
      setBusyId(null);
    }
  };

  const markInvoicePaid = async (invoice: SalesRecord) => {
    setBusyId(invoice.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/sales/invoices?id=${encodeURIComponent(invoice.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "Paid" }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update invoice.");
      setNotice(`Invoice ${String(invoice.invoice_number)} marked as Paid.`);
      setRecords(await fetchRecords());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update invoice.");
    } finally {
      setBusyId(null);
    }
  };

  const relatedLabel = (key: string, value: unknown) =>
    relatedOptions[key]?.find((option) => option.id === value)?.label || "—";

  const exportCsv = () => {
    const headers = salesModule.columns.map((c) => c.label);
    const escapeCell = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const rows = visibleRecords.map((record) =>
      salesModule.columns
        .map((column) => {
          if (column.key === "account_id" || column.key === "vendor_id") return relatedLabel("account", record[column.key]);
          if (column.key === "contact_id") return relatedLabel("contact", record[column.key]);
          if (column.key === "deal_id") return relatedLabel("deal", record[column.key]);
          if (column.key === "purchase_order_id") return relatedLabel("purchase_order", record[column.key]);
          if (column.key === "is_active") return record[column.key] === false ? "Inactive" : "Active";
          return String(record[column.key] ?? "");
        })
        .map(escapeCell)
        .join(",")
    );
    const csv = [headers.map(escapeCell).join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rakvih-${salesModule.key}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderField = (field: SalesField) => {
    const commonClass = `w-full rounded-xl border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#505824]/30 ${inputClass}`;

    if (field.type === "checkbox") {
      const checked = Boolean(formData[field.key]);
      return (
        <label className="flex h-10 cursor-pointer items-center gap-2.5 text-sm font-medium">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.checked }))}
            className="h-4 w-4 rounded border-slate-300 accent-[#505824]"
          />
          <span>{checked ? "Active in catalog" : "Inactive"}</span>
        </label>
      );
    }

    if (field.type === "line_items") {
      const items = Array.isArray(formData.items) ? formData.items : [emptyItem()];
      return (
        <div className={`space-y-2.5 rounded-xl border p-3 ${darkMode ? "border-white/10 bg-white/[0.02]" : "border-slate-200 bg-slate-50/70"}`}>
          <div className="hidden grid-cols-[150px_1fr_68px_98px_72px_88px_32px] gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 md:grid">
            <span>Product</span>
            <span>Description</span>
            <span>Qty</span>
            <span>Price (₹)</span>
            <span>Tax %</span>
            <span className="text-right">Total</span>
            <span />
          </div>
          {items.map((item, idx) => {
            const lineBase = (Number(item.qty) || 0) * (Number(item.unit_price) || 0);
            const lineTotal = lineBase * (1 + (Number(item.tax_percent) || 0) / 100);
            return (
              <div key={idx} className="grid grid-cols-1 gap-2 md:grid-cols-[150px_1fr_68px_98px_72px_88px_32px] md:items-center">
                <select
                  value={item.product_id || ""}
                  onChange={(e) => {
                    const pid = e.target.value;
                    const prod = productOptions.find((p) => p.id === pid);
                    const next = items.map((r, i) =>
                      i === idx
                        ? prod
                          ? { ...r, product_id: prod.id, description: prod.name, unit_price: prod.unit_price, tax_percent: prod.tax_percent }
                          : { ...r, product_id: undefined }
                        : r
                    );
                    updateLineItemsAndTotals(next);
                  }}
                  className={commonClass}
                >
                  <option value="">Custom item</option>
                  {productOptions.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Item or service description"
                  value={item.description}
                  onChange={(e) => {
                    const next = items.map((r, i) => (i === idx ? { ...r, description: e.target.value } : r));
                    updateLineItemsAndTotals(next);
                  }}
                  className={commonClass}
                />
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={item.qty}
                  onChange={(e) => {
                    const next = items.map((r, i) => (i === idx ? { ...r, qty: Number(e.target.value) } : r));
                    updateLineItemsAndTotals(next);
                  }}
                  className={commonClass}
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={item.unit_price}
                  onChange={(e) => {
                    const next = items.map((r, i) => (i === idx ? { ...r, unit_price: Number(e.target.value) } : r));
                    updateLineItemsAndTotals(next);
                  }}
                  className={commonClass}
                />
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={item.tax_percent}
                  onChange={(e) => {
                    const next = items.map((r, i) => (i === idx ? { ...r, tax_percent: Number(e.target.value) } : r));
                    updateLineItemsAndTotals(next);
                  }}
                  className={commonClass}
                />
                <span className="text-right text-xs font-semibold tabular-nums">
                  ₹{lineTotal.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next = items.length > 1 ? items.filter((_, i) => i !== idx) : [emptyItem()];
                    updateLineItemsAndTotals(next);
                  }}
                  aria-label="Remove line item"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => updateLineItemsAndTotals([...items, emptyItem()])}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
              darkMode ? "bg-white/[0.06] text-[#d4e19c] hover:bg-white/[0.1]" : "bg-white text-[#505824] shadow-2xs hover:bg-slate-100"
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            Add line item
          </button>
        </div>
      );
    }

    const value = typeof formData[field.key] === "string" ? (formData[field.key] as string) : "";
    if (field.type === "textarea") {
      return (
        <textarea
          rows={3}
          className={commonClass}
          value={value}
          required={field.required}
          onChange={(event) => setFormData((previous) => ({ ...previous, [field.key]: event.target.value }))}
        />
      );
    }

    if (
      field.type === "select" ||
      field.type === "account" ||
      field.type === "contact" ||
      field.type === "deal" ||
      field.type === "purchase_order"
    ) {
      const options =
        field.type === "account"
          ? relatedOptions.account || []
          : field.type === "contact"
            ? relatedOptions.contact || []
            : field.type === "deal"
              ? relatedOptions.deal || []
              : field.type === "purchase_order"
                ? relatedOptions.purchase_order || []
                : (field.options || []).map((option) => ({ id: option, label: option }));
      return (
        <select
          className={commonClass}
          value={value}
          required={field.required}
          onChange={(event) => setFormData((previous) => ({ ...previous, [field.key]: event.target.value }))}
        >
          <option value="">Select {field.label.toLowerCase()}</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>{option.label}</option>
          ))}
        </select>
      );
    }

    return (
      <input
        type={field.type}
        readOnly={field.readOnly}
        min={field.type === "number" && (field.key === "probability" || field.key === "tax_percent") ? 0 : undefined}
        max={field.type === "number" && (field.key === "probability" || field.key === "tax_percent") ? 100 : undefined}
        step={field.type === "number" && field.key !== "probability" && field.key !== "employees" && !field.key.startsWith("qty_") ? "0.01" : undefined}
        className={`${commonClass} ${field.readOnly ? "opacity-75" : ""}`}
        value={value}
        required={field.required}
        onChange={(event) => {
          const val = event.target.value;
          if (field.key === "discount_amount" && (salesModule.key === "invoices" || salesModule.key === "purchase-orders")) {
            const currentItems = Array.isArray(formData.items) ? formData.items : [];
            setFormData((previous) => ({ ...previous, discount_amount: val }));
            updateLineItemsAndTotals(currentItems, val);
          } else {
            setFormData((previous) => ({ ...previous, [field.key]: val }));
          }
        }}
      />
    );
  };

  return (
    <div className="mx-auto max-w-[1520px] space-y-5">
      <header className={`flex flex-col gap-4 rounded-2xl border p-6 sm:flex-row sm:items-center sm:justify-between ${panelClass}`}>
        <div>
          <Link
            href="/admin/sales"
            className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${
              darkMode ? "text-zinc-400 hover:text-white" : "text-slate-500 hover:text-[#505824]"
            }`}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Sales / Overview
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">{salesModule.title}</h1>
          <p className={`mt-1 text-sm ${mutedTextClass}`}>{salesModule.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={exportCsv}
            disabled={visibleRecords.length === 0}
            className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-colors disabled:opacity-40 ${
              darkMode
                ? "border-white/10 bg-white/[0.04] text-zinc-200 hover:bg-white/[0.08]"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openNewForm}
            className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold transition-all ${
              darkMode
                ? "bg-[#d4e19c] text-[#181f10] hover:bg-[#e1ecaf]"
                : "bg-[#505824] text-white shadow-sm hover:bg-[#3f461b]"
            }`}
          >
            <Plus className="h-4 w-4" />
            Add {salesModule.singular}
          </button>
        </div>
      </header>

      {error && (
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {error}
        </p>
      )}

      {notice && (
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-semibold text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
          {notice}
        </p>
      )}

      <section className={`overflow-hidden rounded-2xl border ${panelClass}`}>
        <div className={`flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between ${darkMode ? "border-white/[0.08]" : "border-slate-100"}`}>
          <p className={`text-xs font-semibold ${mutedTextClass}`}>
            {loading ? "Loading records…" : `${visibleRecords.length} record${visibleRecords.length === 1 ? "" : "s"}`}
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            {filterField?.options && (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label={`Filter by ${filterField.label}`}
                className={`h-10 rounded-xl border px-3 text-xs font-semibold outline-none ${inputClass}`}
              >
                <option value="All">All {filterField.label}s</option>
                {filterField.options.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            )}
            <div className="relative w-full sm:w-64">
              <Search className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${mutedTextClass}`} />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={`Search ${salesModule.title.toLowerCase()}…`}
                className={`h-10 w-full rounded-xl border pl-9 pr-3 text-sm outline-none ${inputClass}`}
              />
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className={darkMode ? "bg-white/[0.025] text-zinc-500" : "bg-slate-50/80 text-slate-500"}>
              <tr className="text-[10px] font-bold uppercase tracking-wider">
                {salesModule.columns.map((column) => (
                  <th key={column.key} className="px-5 py-3.5">{column.label}</th>
                ))}
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${darkMode ? "divide-white/[0.06]" : "divide-slate-100"}`}>
              {!loading && visibleRecords.length === 0 && (
                <tr>
                  <td colSpan={salesModule.columns.length + 1} className={`px-5 py-12 text-center text-sm ${mutedTextClass}`}>
                    {search || statusFilter !== "All" ? "No matching records." : `No ${salesModule.title.toLowerCase()} yet. Add your first ${salesModule.singular.toLowerCase()} to get started.`}
                  </td>
                </tr>
              )}
              {visibleRecords.map((record) => (
                <tr key={record.id} className={`transition-colors ${darkMode ? "hover:bg-white/[0.025]" : "hover:bg-slate-50/70"}`}>
                  {salesModule.columns.map((column) => (
                    <td key={column.key} className="max-w-[260px] truncate px-5 py-3.5">
                      {column.key === "account_id" || column.key === "vendor_id"
                        ? relatedLabel("account", record[column.key])
                        : column.key === "contact_id"
                          ? relatedLabel("contact", record[column.key])
                          : column.key === "deal_id"
                            ? relatedLabel("deal", record[column.key])
                            : column.key === "purchase_order_id"
                              ? relatedLabel("purchase_order", record[column.key])
                              : column.key === "is_active"
                                ? (
                                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${badgeTone(record[column.key] === false ? "Inactive" : "Active", darkMode)}`}>
                                      <span className="h-1.5 w-1.5 rounded-full bg-current" />
                                      {record[column.key] === false ? "Inactive" : "Active"}
                                    </span>
                                  )
                                : column.key === "status" || column.key === "stage"
                                  ? record[column.key] ? (
                                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${badgeTone(String(record[column.key]), darkMode)}`}>
                                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                                        {String(record[column.key])}
                                      </span>
                                    ) : "—"
                                  : column.key === "file_url" && record[column.key]
                                    ? <a href={String(record[column.key])} target="_blank" rel="noopener noreferrer" className={`font-semibold hover:underline ${darkMode ? "text-[#d4e19c]" : "text-[#505824]"}`}>Open document</a>
                                    : column.key.endsWith("_amount") || column.key === "amount" || column.key === "unit_price"
                                      ? <span className="font-semibold tabular-nums">{record[column.key] == null ? "—" : `₹${Number(record[column.key]).toLocaleString("en-IN")}`}</span>
                                      : column.key === "probability" && record[column.key] != null
                                        ? <span className="tabular-nums">{String(record[column.key])}%</span>
                                        : column.key === "created_at" && record[column.key]
                                          ? new Date(String(record[column.key])).toLocaleDateString("en-IN")
                                          : column.key.endsWith("_date") && record[column.key]
                                            ? new Date(`${String(record[column.key])}T00:00:00`).toLocaleDateString("en-IN")
                                            : String(record[column.key] ?? "—")}
                    </td>
                  ))}
                  <td className="whitespace-nowrap px-5 py-3.5 text-right">
                    {salesModule.key === "leads" && record.status !== "Converted" && (
                      <button
                        type="button"
                        disabled={busyId === record.id}
                        onClick={() => void convertLead(record)}
                        className={`mr-3 inline-flex items-center gap-1 font-semibold disabled:opacity-50 ${
                          darkMode ? "text-emerald-300 hover:text-emerald-200" : "text-emerald-700 hover:text-emerald-900"
                        }`}
                      >
                        <RefreshCw className={`h-3 w-3 ${busyId === record.id ? "animate-spin" : ""}`} />
                        Convert
                      </button>
                    )}
                    {salesModule.key === "invoices" && record.status !== "Paid" && (
                      <button
                        type="button"
                        disabled={busyId === record.id}
                        onClick={() => void markInvoicePaid(record)}
                        className={`mr-3 inline-flex items-center gap-1 font-semibold disabled:opacity-50 ${
                          darkMode ? "text-emerald-300 hover:text-emerald-200" : "text-emerald-700 hover:text-emerald-900"
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Mark Paid
                      </button>
                    )}
                    {(salesModule.key === "invoices" || salesModule.key === "purchase-orders") && (
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(record)}
                        className={`mr-3 inline-flex items-center gap-1 font-semibold ${
                          darkMode ? "text-sky-300 hover:text-sky-200" : "text-sky-700 hover:text-sky-900"
                        }`}
                      >
                        <Printer className="h-3 w-3" />
                        Print
                      </button>
                    )}
                    <button type="button" onClick={() => openEditForm(record)} className={`mr-3 font-semibold ${darkMode ? "text-[#d4e19c]" : "text-[#505824]"}`}>
                      Edit
                    </button>
                    <button type="button" onClick={() => void deleteRecord(record.id)} className="font-semibold text-rose-500 hover:text-rose-400">
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-xs">
          <form onSubmit={saveRecord} className={`my-auto max-h-[calc(100dvh-2rem)] w-full max-w-4xl overflow-y-auto rounded-2xl border p-6 shadow-2xl ${panelClass}`}>
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold tracking-tight">{editingId ? "Edit" : "Add"} {salesModule.singular}</h2>
                <p className={`mt-1 text-xs ${mutedTextClass}`}>Fields marked with * are required.</p>
              </div>
              <button type="button" onClick={() => setIsFormOpen(false)} aria-label="Close form" className={`rounded-lg px-2 py-1 ${mutedTextClass}`}>✕</button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {salesModule.fields.map((field) => (
                <div
                  key={field.key}
                  className={`space-y-1.5 text-xs font-semibold ${
                    field.type === "textarea" || field.type === "line_items" ? "sm:col-span-2" : ""
                  }`}
                >
                  <label className="block">
                    <span>{field.label}{field.required ? " *" : ""}</span>
                  </label>
                  {renderField(field)}
                </div>
              ))}
            </div>
            <div className={`mt-6 flex justify-end gap-3 border-t pt-4 ${darkMode ? "border-white/[0.08]" : "border-slate-100"}`}>
              <button type="button" onClick={() => setIsFormOpen(false)} className={`h-10 rounded-xl px-4 text-xs font-semibold ${mutedTextClass}`}>Cancel</button>
              <button
                type="submit"
                disabled={saving}
                className={`h-10 rounded-xl px-5 text-xs font-semibold disabled:opacity-50 ${
                  darkMode ? "bg-[#d4e19c] text-[#181f10]" : "bg-[#505824] text-white"
                }`}
              >
                {saving ? "Saving…" : editingId ? "Save changes" : `Create ${salesModule.singular}`}
              </button>
            </div>
          </form>
        </div>
      )}

      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-xs print:bg-white print:p-0">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-slate-900 shadow-2xl print:border-0 print:shadow-none">
            <div className="flex items-start justify-between border-b border-slate-200 pb-5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#505824]">Rakvih Solutions Private Limited</p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight">
                  {salesModule.key === "purchase-orders" ? "PURCHASE ITEM" : "INVOICE"}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  #{String(previewDoc.invoice_number || previewDoc.po_number || "—")}
                  {previewDoc.subject ? ` — ${String(previewDoc.subject)}` : ""}
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                {String(previewDoc.status || "Draft")}
              </span>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4 text-xs">
              <div>
                <p className="font-semibold uppercase tracking-wider text-slate-400">
                  {salesModule.key === "purchase-orders" ? "Vendor / Supplier" : "Billed To"}
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">{relatedLabel("account", previewDoc.account_id)}</p>
                <p className="mt-0.5 text-slate-600">{relatedLabel("contact", previewDoc.contact_id)}</p>
                {previewDoc.billing_address ? (
                  <p className="mt-1 whitespace-pre-line text-slate-500">
                    Billing: {String(previewDoc.billing_address)}
                  </p>
                ) : null}
                {previewDoc.shipping_address ? (
                  <p className="mt-1 whitespace-pre-line text-slate-500">
                    Shipping: {String(previewDoc.shipping_address)}
                  </p>
                ) : null}
              </div>
              <div className="text-right">
                <p className="font-semibold uppercase tracking-wider text-slate-400">Details</p>
                <p className="mt-1 text-slate-700">
                  Date: {(previewDoc.invoice_date || previewDoc.order_date) ? new Date(`${String(previewDoc.invoice_date || previewDoc.order_date)}T00:00:00`).toLocaleDateString("en-IN") : "—"}
                </p>
                <p className="mt-0.5 text-slate-700">
                  {(previewDoc.due_date ? "Due: " : "Expected: ")}
                  {(previewDoc.due_date || previewDoc.expected_delivery_date)
                    ? new Date(`${String(previewDoc.due_date || previewDoc.expected_delivery_date)}T00:00:00`).toLocaleDateString("en-IN")
                    : "—"}
                </p>
                {previewDoc.payment_terms ? (
                  <p className="mt-0.5 text-slate-600">Terms: {String(previewDoc.payment_terms)}</p>
                ) : null}
                {previewDoc.deal_id ? (
                  <p className="mt-0.5 text-slate-600">Deal: {relatedLabel("deal", previewDoc.deal_id)}</p>
                ) : null}
                {previewDoc.purchase_order_id ? (
                  <p className="mt-0.5 text-slate-600">Ref PO: {relatedLabel("purchase_order", previewDoc.purchase_order_id)}</p>
                ) : null}
                {previewDoc.carrier ? (
                  <p className="mt-0.5 text-slate-600">Carrier: {String(previewDoc.carrier)}</p>
                ) : null}
                {previewDoc.tracking_number ? (
                  <p className="mt-0.5 text-slate-600">Tracking: {String(previewDoc.tracking_number)}</p>
                ) : null}
              </div>
            </div>

            {Array.isArray(previewDoc.items) && previewDoc.items.length > 0 && (
              <div className="mt-6 overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Description</th>
                      <th className="px-3 py-2.5 text-right">Qty</th>
                      <th className="px-3 py-2.5 text-right">Unit Price</th>
                      <th className="px-3 py-2.5 text-right">Tax %</th>
                      <th className="px-4 py-2.5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(previewDoc.items as SalesLineItem[]).map((item, idx) => {
                      const lineTotal = (Number(item.qty) || 0) * (Number(item.unit_price) || 0) * (1 + (Number(item.tax_percent) || 0) / 100);
                      return (
                        <tr key={idx}>
                          <td className="px-4 py-2.5 font-medium text-slate-800">{item.description}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{item.qty}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">₹{Number(item.unit_price).toLocaleString("en-IN")}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{item.tax_percent}%</td>
                          <td className="px-4 py-2.5 text-right font-semibold tabular-nums">₹{lineTotal.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="space-y-1.5">
                {Number(previewDoc.subtotal || 0) > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span className="tabular-nums">₹{Number(previewDoc.subtotal).toLocaleString("en-IN")}</span>
                  </div>
                )}
                {Number(previewDoc.tax_amount || 0) > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Tax / GST</span>
                    <span className="tabular-nums">₹{Number(previewDoc.tax_amount).toLocaleString("en-IN")}</span>
                  </div>
                )}
                {Number(previewDoc.discount_amount || 0) > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Discount</span>
                    <span className="tabular-nums">−₹{Number(previewDoc.discount_amount).toLocaleString("en-IN")}</span>
                  </div>
                )}
                <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-sm">
                  <span className="font-semibold text-slate-700">Grand Total</span>
                  <span className="text-xl font-bold tabular-nums text-slate-900">
                    ₹{Number(previewDoc.amount || 0).toLocaleString("en-IN")}
                  </span>
                </div>
              </div>
              {previewDoc.terms_conditions ? (
                <p className="mt-3 border-t border-slate-200 pt-3 text-xs text-slate-600">
                  <span className="font-semibold">Terms &amp; Conditions: </span>
                  {String(previewDoc.terms_conditions)}
                </p>
              ) : null}
              {previewDoc.notes ? (
                <p className="mt-2 text-xs text-slate-500">
                  {String(previewDoc.notes)}
                </p>
              ) : null}
            </div>

            <div className="mt-6 flex justify-end gap-3 print:hidden">
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="h-10 rounded-xl px-4 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#505824] px-5 text-xs font-semibold text-white hover:bg-[#3f461b]"
              >
                <Printer className="h-3.5 w-3.5" />
                Print / Save PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
