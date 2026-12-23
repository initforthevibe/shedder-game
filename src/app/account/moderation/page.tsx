import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser, createServiceClient } from "@/lib/game/api";
import { BUCKET_PENDING, isModerator, uploadPath } from "@/lib/avatarUpload";
import { loadOpenReports } from "@/lib/moderation/load";
import { FeltPage } from "@/components/ui/FeltPage";
import { SiteNav } from "@/components/home/SiteNav";
import { ModerationList, type PendingPicture } from "@/components/account/ModerationList";
import { ReportsList } from "@/components/moderation/ReportsList";
import type { ReportItem } from "@/components/moderation/ReportsListView";

export const metadata = { title: "Review pictures | shithead.eu", robots: { index: false } };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

function TabLink({ href, current, children }: { href: string; current: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={`inline-flex min-h-11 items-center rounded-full border-[3px] border-ft-ink px-5 font-ft-display text-[17px] no-underline ${
        current ? "bg-ft-gold text-ft-ink" : "bg-ft-cream/60 text-ft-ink"
      }`}
    >
      {children}
    </Link>
  );
}

/**
 * Hidden moderation page: profile pictures waiting for review (DEV-449) and, on the Reports tab,
 * open player and chat reports (DEV-592). Anyone not on the allow-list gets a 404 before anything
 * is read; both tabs use the service client only after that check.
 */
export default async function ModerationPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireUser();
  if (!user || !isModerator(user, process.env.AVATAR_MODERATOR_IDS)) notFound();

  const { tab } = await searchParams;
  const reportsTab = tab === "reports";
  const db = createServiceClient();

  const items: PendingPicture[] = [];
  const reports: ReportItem[] = [];
  let reportsFailed = false;

  if (reportsTab) {
    const open = await loadOpenReports(db);
    if (!open) reportsFailed = true;
    for (const r of open ?? []) {
      reports.push({
        id: r.id,
        kind: r.kind,
        reason: r.reason,
        note: r.note,
        messageText: r.messageText,
        createdAt: r.createdAt,
        reporterName: r.reporter.name,
        reportedName: r.reported.name,
      });
    }
  } else {
    const { data: rows } = await db
      .from("profiles")
      .select("id, display_name, avatar_upload_token, avatar_upload_at")
      .eq("avatar_upload_status", "pending")
      .order("avatar_upload_at", { ascending: true })
      .limit(PAGE_SIZE);

    for (const r of rows ?? []) {
      if (!r.avatar_upload_token) continue;
      const { data: signed } = await db.storage
        .from(BUCKET_PENDING)
        .createSignedUrl(uploadPath(r.id, r.avatar_upload_token), 900);
      if (!signed?.signedUrl) continue;
      items.push({
        profileId: r.id,
        token: r.avatar_upload_token,
        name: r.display_name ?? "Player",
        at: r.avatar_upload_at ?? null,
        url: signed.signedUrl,
      });
    }
  }

  return (
    <FeltPage>
      <SiteNav />
      <main className="flex flex-col items-center px-4 pb-16 pt-4">
        <div className="w-full max-w-[40rem] rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-6 text-ft-ink shadow-[5px_6px_0_#0d0624] sm:p-8">
          <nav aria-label="Moderation" className="mb-4 flex gap-3">
            <TabLink href="/account/moderation" current={!reportsTab}>
              Pictures
            </TabLink>
            <TabLink href="/account/moderation?tab=reports" current={reportsTab}>
              Reports
            </TabLink>
          </nav>
          {reportsTab ? (
            <>
              <h1 className="font-ft-display text-[36px] font-normal leading-none">Reports</h1>
              <p className="mt-3 font-ft-body text-[16px] font-medium leading-snug text-ft-ink/75">
                Oldest first. Mark a report handled once you have acted on it, or dismiss it. A chat message is
                shown as the reporter sent it, not as proof.
              </p>
              {reportsFailed ? (
                <p role="alert" className="mt-4 font-ft-body text-[16px] font-bold">
                  Could not load the reports. Reload the page.
                </p>
              ) : (
                <ReportsList initial={reports} />
              )}
            </>
          ) : (
            <>
              <h1 className="font-ft-display text-[36px] font-normal leading-none">Review pictures</h1>
              <p className="mt-3 font-ft-body text-[16px] font-medium leading-snug text-ft-ink/75">
                Oldest first. Approve only a picture you are happy to see at any table. Anything else, reject:
                the file is deleted and the player keeps their character.
              </p>
              <ModerationList initial={items} />
            </>
          )}
        </div>
      </main>
    </FeltPage>
  );
}
