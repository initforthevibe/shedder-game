import { notFound } from "next/navigation";
import PreviewSeed from "./PreviewSeed";

export const metadata = { robots: { index: false, follow: false } };

/** Local development only (DEV-906): the whole map open with every level on three stars, no sign-in. 404 everywhere else. */
export default function JourneyPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <PreviewSeed />;
}
