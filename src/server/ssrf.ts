import dns from "node:dns/promises";
import net from "node:net";

/**
 * Guard for endpoints that fetch a URL on behalf of a visitor (public demo only).
 * Refuses anything that is not plain http(s) to a public internet address, so a visitor cannot
 * make the server call localhost, the VPS's other apps or cloud metadata services.
 */
function isPrivateAddress(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
    );
  }
  const v6 = ip.toLowerCase();
  if (v6.startsWith("::ffff:")) return isPrivateAddress(v6.slice(7));
  return v6 === "::" || v6 === "::1" || v6.startsWith("fc") || v6.startsWith("fd") || v6.startsWith("fe80");
}

export async function assertPublicUrl(raw: string): Promise<URL> {
  const url = new URL(raw);
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("Only http(s) links are allowed.");
  if (url.port && !["80", "443"].includes(url.port)) throw new Error("This port is not allowed.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
  if (!addresses.length || addresses.some((a) => isPrivateAddress(a.address))) {
    throw new Error("This address is not allowed.");
  }
  return url;
}

/** fetch() that re-checks every redirect hop. */
export async function fetchPublic(raw: string, init: RequestInit = {}, maxHops = 4): Promise<Response> {
  let current = raw;
  for (let hop = 0; hop <= maxHops; hop++) {
    const url = await assertPublicUrl(current);
    const res = await fetch(url.toString(), { ...init, redirect: "manual" });
    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      current = new URL(location, url).toString();
      continue;
    }
    return res;
  }
  throw new Error("Too many redirects.");
}
