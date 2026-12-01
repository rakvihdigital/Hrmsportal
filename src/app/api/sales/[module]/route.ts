import { NextResponse } from "next/server";
import { getSalesModule, type SalesField, type SalesLineItem } from "@/lib/sales";
import { createAdminSupabaseClient, getSalesSession } from "@/lib/serverAuth";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ module: string }> };

function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

async function authorize(request: Request) {
  const session = await getSalesSession();
  if (!session) return jsonError("You do not have access to Sales.", 401);
  if (request.method !== "GET" && !isSameOrigin(request)) {
    return jsonError("Request origin could not be verified.", 403);
  }
  return null;
}

function sanitizeLineItems(value: unknown): { items?: SalesLineItem[]; error?: string } {
  if (!Array.isArray(value)) {
    return { error: "Line items must be a valid list." };
  }
  const items: SalesLineItem[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return { error: "Each line item must be a valid object." };
    }
    const row = raw as Record<string, unknown>;
    const product_id = typeof row.product_id === "string" && row.product_id.trim() ? row.product_id.trim() : undefined;
    const description = typeof row.description === "string" ? row.description.trim() : "";
    const qty = Number(row.qty ?? 1);
    const unit_price = Number(row.unit_price ?? 0);
    const tax_percent = Number(row.tax_percent ?? 0);

    if (!description && !product_id && qty === 1 && unit_price === 0) {
      continue;
    }
    if (!description) {
      return { error: "Each line item must have a description." };
    }
    if (!Number.isFinite(qty) || qty < 0) {
      return { error: "Line item quantity must be a non-negative number." };
    }
    if (!Number.isFinite(unit_price) || unit_price < 0) {
      return { error: "Line item unit price must be a non-negative number." };
    }
    if (!Number.isFinite(tax_percent) || tax_percent < 0 || tax_percent > 100) {
      return { error: "Line item tax % must be between 0 and 100." };
    }
    items.push({ ...(product_id ? { product_id } : {}), description, qty, unit_price, tax_percent });
  }
  return { items };
}

function sanitizeRecord(
  body: unknown,
  fields: SalesField[],
  partial: boolean
) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Provide a valid record." };
  }

  const input = body as Record<string, unknown>;
  const record: Record<string, string | number | boolean | SalesLineItem[] | null> = {};
  for (const field of fields) {
    if (!(field.key in input)) continue;
    const value = input[field.key];

    if (field.type === "line_items") {
      const parsed = sanitizeLineItems(value ?? []);
      if (parsed.error) return { error: parsed.error };
      record[field.key] = parsed.items || [];
      continue;
    }

    if (field.type === "checkbox") {
      record[field.key] = Boolean(value);
      continue;
    }

    if (value === null || value === "") {
      if (!partial && field.required) return { error: `${field.label} is required.` };
      record[field.key] = null;
      continue;
    }

    if (field.type === "number") {
      const numberValue = typeof value === "number" ? value : Number(value);
      if (!Number.isFinite(numberValue) || numberValue < 0) {
        return { error: `${field.label} must be a valid non-negative number.` };
      }
      if ((field.key === "probability" || field.key === "tax_percent") && (numberValue < 0 || numberValue > 100)) {
        return { error: `${field.label} must be between 0 and 100.` };
      }
      record[field.key] = numberValue;
      continue;
    }

    if (typeof value !== "string" || value.length > 10000) {
      return { error: `${field.label} must be text no longer than 10000 characters.` };
    }
    const textValue = value.trim();
    if (field.type === "select" && field.options && !field.options.includes(textValue)) {
      return { error: `Choose a valid ${field.label.toLowerCase()}.` };
    }
    if (field.type === "email" && textValue && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(textValue)) {
      return { error: `Enter a valid ${field.label.toLowerCase()}.` };
    }
    if (field.type === "date" && textValue && !/^\d{4}-\d{2}-\d{2}$/.test(textValue)) {
      return { error: `Enter a valid ${field.label.toLowerCase()}.` };
    }
    if (field.type === "url" && textValue) {
      try {
        const url = new URL(textValue);
        if (url.protocol !== "http:" && url.protocol !== "https:") {
          return { error: `${field.label} must use an HTTP or HTTPS URL.` };
        }
      } catch {
        return { error: `Enter a valid ${field.label.toLowerCase()}.` };
      }
    }
    record[field.key] = textValue;
  }

  if (!partial) {
    for (const field of fields) {
      if (field.required && (record[field.key] === null || record[field.key] === undefined || record[field.key] === "")) {
        return { error: `${field.label} is required.` };
      }
    }
  }
  if (Object.keys(record).length === 0) return { error: "Provide at least one field to save." };
  return { record };
}

function formatDbError(error: unknown, fallback: string) {
  const msg =
    error && typeof error === "object" && "message" in error
      ? String((error as { message: unknown }).message)
      : "";
  if (msg.includes("does not exist") || msg.includes("column") || msg.includes("relation")) {
    return "Database schema needs an update. Run supabase/sales_crm_upgrade.sql in your Supabase SQL Editor first.";
  }
  return fallback;
}

export async function GET(request: Request, { params }: RouteContext) {
  const denied = await authorize(request);
  if (denied) return denied;

  const { module: moduleKey } = await params;
  const salesModule = getSalesModule(moduleKey);
  if (!salesModule) return jsonError("Sales section not found.", 404);

  try {
    const supabase = createAdminSupabaseClient();
    const { data, error } = await supabase
      .from(salesModule.table)
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw error;
    return NextResponse.json({ records: data || [] });
  } catch (error) {
    console.error(`Failed to load Sales ${moduleKey}:`, error);
    return jsonError(formatDbError(error, "Could not load these Sales records."), 500);
  }
}

export async function POST(request: Request, { params }: RouteContext) {
  const denied = await authorize(request);
  if (denied) return denied;

  const { module: moduleKey } = await params;
  const salesModule = getSalesModule(moduleKey);
  if (!salesModule) return jsonError("Sales section not found.", 404);

  try {
    const body: unknown = await request.json();
    const sanitized = sanitizeRecord(body, salesModule.fields, false);
    if (!sanitized.record) return jsonError(sanitized.error || "Invalid record.", 400);

    const supabase = createAdminSupabaseClient();
    const { data, error } = await supabase
      .from(salesModule.table)
      .insert(sanitized.record)
      .select("*")
      .single();
    if (error) throw error;
    return NextResponse.json({ record: data }, { status: 201 });
  } catch (error) {
    console.error(`Failed to create Sales ${moduleKey} record:`, error);
    return jsonError(formatDbError(error, "Could not save this record."), 500);
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const denied = await authorize(request);
  if (denied) return denied;

  const { module: moduleKey } = await params;
  const salesModule = getSalesModule(moduleKey);
  if (!salesModule) return jsonError("Sales section not found.", 404);

  const id = new URL(request.url).searchParams.get("id");
  if (!id) return jsonError("Record ID is required.", 400);

  try {
    const body: unknown = await request.json();
    const sanitized = sanitizeRecord(body, salesModule.fields, true);
    if (!sanitized.record) return jsonError(sanitized.error || "Invalid record.", 400);

    const supabase = createAdminSupabaseClient();
    const { data, error } = await supabase
      .from(salesModule.table)
      .update(sanitized.record)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw error;
    if (!data) return jsonError("Record was not found.", 404);
    return NextResponse.json({ record: data });
  } catch (error) {
    console.error(`Failed to update Sales ${moduleKey} record:`, error);
    return jsonError(formatDbError(error, "Could not update this record."), 500);
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  const denied = await authorize(request);
  if (denied) return denied;

  const { module: moduleKey } = await params;
  const salesModule = getSalesModule(moduleKey);
  if (!salesModule) return jsonError("Sales section not found.", 404);

  const id = new URL(request.url).searchParams.get("id");
  if (!id) return jsonError("Record ID is required.", 400);

  try {
    const supabase = createAdminSupabaseClient();
    const { data, error } = await supabase
      .from(salesModule.table)
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!data) return jsonError("Record was not found.", 404);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(`Failed to delete Sales ${moduleKey} record:`, error);
    return jsonError("Could not delete this record.", 500);
  }
}
