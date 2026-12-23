// QR code geometry for the invite panel (DEV-589). The encoder is `qrcode-generator` (MIT, no
// dependencies, runs in the browser, no network). We take its module matrix and draw our own SVG,
// so the colours, the quiet zone and the accessible name are ours. No React or Next imports.

import qrcode from "qrcode-generator";

/** The quiet zone the QR standard asks for, in modules. */
export const QUIET_ZONE = 4;

/** Dark modules as `true`. Error correction M (15%): enough for a phone screen, keeps the code small. */
export function qrMatrix(text: string): boolean[][] {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const size = qr.getModuleCount();
  const rows: boolean[][] = [];
  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) row.push(qr.isDark(r, c));
    rows.push(row);
  }
  return rows;
}

/**
 * One SVG path for all dark modules: a horizontal run of dark modules is one rectangle, so the
 * markup stays small. Coordinates are in modules and already include the quiet zone.
 */
export function qrPath(matrix: boolean[][], quiet = QUIET_ZONE): string {
  const parts: string[] = [];
  for (let r = 0; r < matrix.length; r++) {
    const row = matrix[r];
    let c = 0;
    while (c < row.length) {
      if (!row[c]) {
        c++;
        continue;
      }
      let end = c;
      while (end < row.length && row[end]) end++;
      parts.push(`M${c + quiet} ${r + quiet}h${end - c}v1h${c - end}z`);
      c = end;
    }
  }
  return parts.join("");
}

/** The side of the whole drawing (modules plus the quiet zone on both sides), for the viewBox. */
export function qrViewSize(matrix: boolean[][], quiet = QUIET_ZONE): number {
  return matrix.length + quiet * 2;
}
