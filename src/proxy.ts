import { NextResponse, type NextRequest } from "next/server";
import { MARKDOWN_PAGES, negotiatedRewrite } from "@/lib/seo/negotiation";
import { updateSession } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  // Agents asking for markdown get the markdown rendering of a public page. Decided before the session
  // refresh, so these requests make no Supabase call.
  const markdown = negotiatedRewrite(request.method, request.nextUrl.pathname, request.headers.get("accept"));
  if (markdown) {
    return NextResponse.rewrite(new URL(markdown, request.url), { headers: { Vary: "Accept" } });
  }
  const response = await updateSession(request);
  // The same URL can answer with markdown, so caches must key on Accept. Next replaces the Vary header
  // of a prerendered page, so it is added here as well as in next.config headers().
  if (MARKDOWN_PAGES.includes(request.nextUrl.pathname)) response.headers.append("Vary", "Accept");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|ingest(?:/|$)|\\.well-known(?:/|$)|md(?:/|$)|apple-app-site-association$|favicon.ico|robots\\.txt$|sitemap\\.xml$|security\\.txt$|llms(?:-full)?\\.txt$|.*\\.md$|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp3|mp4)$).*)"],
};
