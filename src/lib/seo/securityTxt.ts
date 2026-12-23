// /.well-known/security.txt (RFC 9116). Plain text, generated so the expiry always sits a year out.
import { CONTACT_EMAIL, SITE_URL } from "./site";

export const SECURITY_TXT_PATH = "/.well-known/security.txt";

export function securityTxt(now: Date = new Date()): string {
  const expires = new Date(now.getTime());
  expires.setUTCFullYear(expires.getUTCFullYear() + 1);
  return [
    `Contact: mailto:${CONTACT_EMAIL}`,
    `Expires: ${expires.toISOString()}`,
    "Preferred-Languages: en",
    `Canonical: ${SITE_URL}${SECURITY_TXT_PATH}`,
    "",
  ].join("\n");
}
