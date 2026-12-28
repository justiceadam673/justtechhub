import "server-only";
import { lookup as resolve } from "node:dns";
import http, { type IncomingMessage } from "node:http";
import https from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { db } from "./db";
import { type FaultId, readFailure, readPage, readStatus } from "./site-check";

const KEEP_DAYS = 14;
const SITE_SECONDS = 8;
const MOST_BYTES = 400_000;
const MOST_REDIRECTS = 4;
const AT_ONCE = 20;

/**
 * Addresses of private networks and of the server itself. A website on the map must never lead there.
 * Each kind has its own list, because a mixed list also reads an IPv4 address as an IPv6 one.
 */
const inside = { ipv4: new BlockList(), ipv6: new BlockList() };
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24],
  ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const)
  inside.ipv4.addSubnet(net, bits, "ipv4");
// Only 2000::/3 is the public internet, and its last two here can hide an IPv4 address.
inside.ipv6.addSubnet("::", 3, "ipv6");
inside.ipv6.addSubnet("4000::", 2, "ipv6");
inside.ipv6.addSubnet("8000::", 1, "ipv6");
inside.ipv6.addSubnet("2001::", 32, "ipv6");
inside.ipv6.addSubnet("2002::", 16, "ipv6");

const isInside = (address: string) => {
  const kind = isIP(address) === 6 ? "ipv6" : "ipv4";
  return inside[kind].check(address, kind);
};

const refused = () => Object.assign(new Error("Not a public address"), { code: "EPRIVATE" });

/** Checks the very address that is then connected to, so a name can't change its address in between. */
const publicLookup: LookupFunction = (host, options, done) =>
  resolve(host, { ...options, all: true }, (error, found) => {
    if (error) return done(error, "");
    if (!found.length || found.some((a) => isInside(a.address))) return done(refused(), "");
    if (options.all) done(null, found);
    else done(null, found[0].address, found[0].family);
  });

function visit(url: URL, signal: AbortSignal): Promise<IncomingMessage> {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (!/^https?:$/.test(url.protocol) || url.port || url.username || (isIP(host) && isInside(host))) return Promise.reject(refused());
  return new Promise((done, fail) => {
    const headers = { "user-agent": "Mozilla/5.0 (compatible; WebsiteCheck/1.0)", accept: "text/html,*/*;q=0.5", "accept-encoding": "identity" };
    (url.protocol === "https:" ? https : http).get(url, { lookup: publicLookup, signal, headers, agent: false }, done).on("error", fail);
  });
}

async function readStart(answer: IncomingMessage): Promise<string> {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of answer) {
    parts.push(part);
    size += part.length;
    if (size >= MOST_BYTES) break;
  }
  answer.destroy();
  return Buffer.concat(parts).toString("utf8");
}

async function open(address: URL, signal: AbortSignal) {
  let url = address;
  for (let i = 0; i <= MOST_REDIRECTS; i++) {
    const answer = await visit(url, signal);
    const { statusCode: status = 0, headers } = answer;
    if (status < 300 || status >= 400 || !headers.location) return { url, status, answer };
    answer.destroy();
    url = new URL(headers.location, url);
  }
  return null;
}

/** Null when nothing certain can be said, such as when the site is slow or keeps robots out. */
async function checkSite(address: string, signal: AbortSignal): Promise<FaultId[] | null> {
  try {
    const opened = await open(new URL(address), signal);
    if (!opened) return null;
    const { url, status, answer } = opened;
    if (status !== 200) {
      answer.destroy();
      const fault = readStatus(status);
      return fault && [fault];
    }
    if (!/html/i.test(answer.headers["content-type"] ?? "") || answer.headers["content-encoding"]) {
      answer.destroy();
      return null;
    }
    const faults = readPage(await readStart(answer), new Date().getUTCFullYear());
    if (url.protocol === "http:") {
      // Browsers try https first, so an old http link alone isn't a fault.
      const secure = new URL(url);
      secure.protocol = "https:";
      const works = await open(secure, signal).then(
        (o) => {
          o?.answer.destroy();
          return true;
        },
        () => signal.aborted,
      );
      if (!works) faults.unshift("insecure");
    }
    return faults;
  } catch (error) {
    const fault = readFailure((error as NodeJS.ErrnoException).code);
    return fault && [fault];
  }
}

/** With no name lookups of our own, every website would seem to be gone, and businesses would be told so. */
const canLookUp = () => new Promise<boolean>((done) => resolve("example.com", (error) => done(!error)));

/**
 * Looks at the first page of each website, or remembers the last look. A website that isn't in the answer
 * wasn't reached before `until`; null means that nothing certain could be said.
 */
export async function checkSites(urls: string[], until: number): Promise<Map<string, FaultId[] | null>> {
  const wanted = [...new Set(urls)].filter((url) => URL.canParse(url));
  if (!wanted.length) return new Map();
  const sql = await db();
  const kept = await sql<{ url: string; faults: FaultId[] | null }[]>`
    SELECT url, faults FROM site_checks WHERE url = ANY(${wanted}) AND checked_at > now() - ${KEEP_DAYS}::int * interval '1 day'`;
  const known = new Map(kept.map((k) => [k.url, k.faults]));
  const left = wanted.filter((url) => !known.has(url));
  if (left.length && !(await canLookUp())) {
    for (const url of left) known.set(url, null);
    return known;
  }
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let url = left.pop(); url && Date.now() < until; url = left.pop()) {
        const signal = AbortSignal.timeout(SITE_SECONDS * 1000);
        const faults = await checkSite(url, signal);
        known.set(url, faults);
        // A site that was only slow may do better next time.
        if (faults)
          await sql`INSERT INTO site_checks (url, faults) VALUES (${url}, ${faults})
            ON CONFLICT (url) DO UPDATE SET faults = excluded.faults, checked_at = now()`;
      }
    }),
  );
  return known;
}
