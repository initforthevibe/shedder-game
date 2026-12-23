/**
 * The felt moments carry no emoji. Call-out and ticker text still comes from shared code that
 * ends some lines with one ("ate the pile \u{1F4A9}", "Picked up the pile \u{1F62C}"), so the
 * felt versions drop trailing pictographs and leave the data alone.
 */
export function plainText(text: string): string {
  return text.replace(/[\s‍️]*\p{Extended_Pictographic}[\p{Extended_Pictographic}\s‍️]*$/u, "").trim();
}
