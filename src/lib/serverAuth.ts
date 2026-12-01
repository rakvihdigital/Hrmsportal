import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";

export const SESSION_COOKIE_NAME = "crm_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8;

export interface AppSession {
  id: string;
  email: string;
  name: string;
  role: string;
  authSource: "configured-admin" | "employee" | "sub-admin";
  department?: string;
  allowedTabs: string[];
  expiresAt: number;
}

export function createAdminSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error("Server Supabase configuration is missing.");
  }
  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function getSessionSecret() {
  const secret = process.env.APP_SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || secret.length < 32) {
    throw new Error("Configure APP_SESSION_SECRET or a valid server-only Supabase service-role key.");
  }
  return secret;
}

function sign(payload: string) {
  return createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");
}

export function createSessionToken(
  user: Omit<AppSession, "expiresAt">
) {
  const session: AppSession = {
    ...user,
    expiresAt: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const payload = Buffer.from(JSON.stringify(session)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export async function getAppSession(): Promise<AppSession | null> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return null;

  const expected = Buffer.from(sign(payload));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;

  try {
    const session = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as AppSession;
    if (
      !session.id ||
      !session.email ||
      !session.role ||
      !Number.isInteger(session.expiresAt) ||
      session.expiresAt <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export async function getSalesSession(): Promise<AppSession | null> {
  const session = await getAppSession();
  if (!session) return null;

  if (
    session.role.toLowerCase() === "admin" &&
    session.authSource === "configured-admin"
  ) {
    return session;
  }

  const supabase = createAdminSupabaseClient();
  if (session.role.toLowerCase() === "sub-admin" && session.authSource === "sub-admin") {
    const { data, error } = await supabase
      .from("sub_admins")
      .select("is_active, allowed_tabs")
      .eq("id", session.id)
      .maybeSingle();
    if (error) throw error;
    return data?.is_active !== false &&
      Array.isArray(data?.allowed_tabs) &&
      data.allowed_tabs.includes("/admin/sales")
      ? session
      : null;
  }

  if (session.role.toLowerCase() === "admin" && session.authSource === "employee") {
    const { data, error } = await supabase
      .from("employee_credentials")
      .select("role")
      .eq("id", session.id)
      .maybeSingle();
    if (error) throw error;
    return data?.role?.toLowerCase() === "admin" ? session : null;
  }

  return null;
}

export function setSessionCookie(token: string) {
  return cookies().then((cookieStore) => {
    cookieStore.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
  });
}

export function clearSessionCookie() {
  return cookies().then((cookieStore) => {
    cookieStore.set(SESSION_COOKIE_NAME, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
  });
}

export function passwordsMatch(provided: string, stored: string) {
  const providedBuffer = Buffer.from(provided);
  const storedBuffer = Buffer.from(stored);
  return (
    providedBuffer.length === storedBuffer.length &&
    timingSafeEqual(providedBuffer, storedBuffer)
  );
}
