import { NextResponse } from "next/server";
import {
  createSessionToken,
  passwordsMatch,
  setSessionCookie,
} from "@/lib/serverAuth";

export const runtime = "nodejs";

const ADMIN_EMAIL = "vijay.rakvih@gmail.com";
const ADMIN_PASSWORD = "VijayRakvih@2026";

function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 });
  }

  let credentials: { email?: unknown; password?: unknown };
  try {
    credentials = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const email = typeof credentials.email === "string" ? credentials.email.trim().toLowerCase() : "";
  const password = typeof credentials.password === "string" ? credentials.password : "";
  if (email !== ADMIN_EMAIL || !passwordsMatch(password, ADMIN_PASSWORD)) {
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }

  try {
    const token = createSessionToken({
      id: "crm-admin",
      email: ADMIN_EMAIL,
      name: "Vijay Rakvih",
      role: "admin",
      authSource: "configured-admin",
      allowedTabs: [],
    });
    await setSessionCookie(token);
    return NextResponse.json({
      user: {
        id: "00000000-0000-0000-0000-000000000000",
        email: ADMIN_EMAIL,
        name: "Vijay Rakvih",
        role: "admin",
      },
    });
  } catch (error) {
    console.error("Could not establish admin session:", error);
    return NextResponse.json(
      { error: "Admin session is not configured on the server." },
      { status: 500 }
    );
  }
}
