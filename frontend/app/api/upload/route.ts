import { NextRequest, NextResponse } from "next/server";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const response = await fetch(`${API_URL}/api/upload`, {
    method: "POST",
    body: formData,
  });
  return NextResponse.json(await response.json(), { status: response.status });
}
