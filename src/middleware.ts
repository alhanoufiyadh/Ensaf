import { NextResponse, type NextRequest } from "next/server";

import { newComplaintPath, parseSector, sectorComplaintHref } from "@/lib/complaint-sector";

// Fast pre-check only: unauthenticated visitors are sent to login.
// Real authentication + role/object checks run on the server for every page and action.
const PROTECTED = ["/beneficiary", "/admin", "/researcher", "/department", "/provider", "/committee", "/notifications", "/profile", "/print"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PROTECTED.some((p) => pathname === p || pathname.startsWith(p + "/")) && !req.cookies.get("ensaf_session")) {
    const url = new URL("/login", req.url);
    const sector = pathname === newComplaintPath ? parseSector(req.nextUrl.searchParams.get("sector")) : undefined;
    url.searchParams.set("next", sector ? sectorComplaintHref(sector) : pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next|api|favicon.ico).*)"] };
