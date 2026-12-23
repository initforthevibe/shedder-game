import { securityTxt } from "@/lib/seo/securityTxt";

// Built once per deploy, so Expires is a year after the build and a redeploy renews it.
export const dynamic = "force-static";

export function GET() {
  return new Response(securityTxt(), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
