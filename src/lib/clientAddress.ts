// The visitor's address as Vercel passes it: the first entry of x-forwarded-for, else x-real-ip.
// Only an address-shaped value is returned (digits, hex, dots, colons), never anything else.
// Pure module.

const ADDRESS = /^[0-9a-fA-F:.]{3,45}$/;

export function clientAddress(incoming: Headers): string | null {
  const first = incoming.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (first && ADDRESS.test(first)) return first;
  const real = incoming.get("x-real-ip")?.trim();
  return real && ADDRESS.test(real) ? real : null;
}
