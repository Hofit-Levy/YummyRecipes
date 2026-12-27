import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const allowedEmail = process.env.ALLOWED_EMAIL?.trim().toLowerCase();
  if (!allowedEmail) {
    return NextResponse.json({ allowed: true });
  }

  try {
    const { email } = (await req.json()) as { email?: string };
    const normalized = email?.trim().toLowerCase();
    return NextResponse.json({ allowed: normalized === allowedEmail });
  } catch {
    return NextResponse.json({ allowed: false }, { status: 400 });
  }
}
