import { useMemo } from "react";
import { qrMatrix, qrPath, qrViewSize } from "@/lib/invites/qr";

/**
 * A QR code for `url`, drawn as one SVG path on a white card with the standard four-module quiet zone
 * (dark ink on pure white, so every phone camera reads it from a felt table). Built in the browser, no
 * network call. `label` is its accessible name: say where it leads, never print the address in it.
 */
export function QrCode({ url, label, className }: { url: string; label: string; className?: string }) {
  const drawing = useMemo(() => {
    const matrix = qrMatrix(url);
    return { path: qrPath(matrix), size: qrViewSize(matrix) };
  }, [url]);
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${drawing.size} ${drawing.size}`}
      shapeRendering="crispEdges"
      className={`rounded-[14px] border-[3px] border-ft-ink shadow-[3px_4px_0_#0d0624] ${className ?? ""}`}
    >
      <rect width={drawing.size} height={drawing.size} fill="#ffffff" />
      <path d={drawing.path} fill="#000000" />
    </svg>
  );
}
