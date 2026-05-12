import { NextRequest, NextResponse } from "next/server";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export async function GET(request: NextRequest) {
  const response = await fetch(`${API_URL}/api/pdf-highlight?${request.nextUrl.searchParams.toString()}`, {
    cache: "no-store",
  });

  if (!response.ok) {
    return NextResponse.json(await response.json(), { status: response.status });
  }

  return new NextResponse(await response.arrayBuffer(), {
    status: response.status,
    headers: {
      "Content-Type": response.headers.get("Content-Type") ?? "application/pdf",
      "Content-Disposition": response.headers.get("Content-Disposition") ?? "inline",
    },
  });
}
