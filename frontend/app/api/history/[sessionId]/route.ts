import { NextResponse } from "next/server";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export async function GET(_: Request, { params }: { params: { sessionId: string } }) {
  const response = await fetch(`${API_URL}/api/history/${params.sessionId}`, { cache: "no-store" });
  return NextResponse.json(await response.json(), { status: response.status });
}
