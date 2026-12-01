import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/serverAuth";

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
  await clearSessionCookie();
  return NextResponse.json({ success: true });
}
