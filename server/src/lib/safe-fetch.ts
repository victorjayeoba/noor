// Every server-side fetch of a URL goes through here. product.md "The guard".

import { lookup, type LookupAddress } from "node:dns";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { Agent, fetch } from "undici";

const blocked = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.168.0.0", 16],
] as const) blocked.addSubnet(net, bits, "ipv4");
// No ::ffff:0:0/96 rule — BlockList matches IPv4 against it, which blocks
// every IPv4 address. Mapped addresses are unwrapped below instead.
for (const [net, bits] of [
  ["::1", 128], ["::", 128], ["fc00::", 7], ["fe80::", 10],
] as const) blocked.addSubnet(net, bits, "ipv6");

export function isPrivate(ip: string): boolean {
  const v4 = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i)?.[1]; // ::ffff:127.0.0.1 is 127.0.0.1
  if (v4) return blocked.check(v4, "ipv4");
  return blocked.check(ip, isIP(ip) === 6 ? "ipv6" : "ipv4");
}

// The check runs at connect time, for every hop and every address DNS returns.
const guardedLookup: LookupFunction = (host, opts, cb) => {
  lookup(host, { family: opts.family ?? 0, all: true }, (err, addrs: LookupAddress[]) => {
    if (err) return cb(err, "");
    const bad = addrs.find((a) => isPrivate(a.address));
    if (bad) return cb(new Error(`blocked address ${bad.address}`), "");
    if (opts.all) cb(null, addrs);
    else cb(null, addrs[0].address, addrs[0].family);
  });
};
const agent = new Agent({ connect: { lookup: guardedLookup } });

const UA = `noor/1.0 (+${process.env.APP_ORIGIN ?? "https://github.com/victorjayeoba/noor"})`;

async function safeGet(raw: string, cap: number): Promise<{ type: string; bytes: Buffer }> {
  let url = new URL(raw);
  const signal = AbortSignal.timeout(10_000); // the whole chain, not per hop
  for (let hop = 0; hop <= 3; hop++) {
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("scheme");
    const host = url.hostname.replace(/^\[|\]$/g, "");
    if (isIP(host) && isPrivate(host)) throw new Error(`blocked address ${host}`);

    // No cookies, ever — undici's fetch keeps no jar.
    const res = await fetch(url, { dispatcher: agent, redirect: "manual", signal, headers: { "user-agent": UA } });
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get("location");
      if (!next) throw new Error("redirect without location");
      url = new URL(next, url); // re-checked at the top of the loop
      continue;
    }
    if (!res.ok || !res.body) throw new Error(`fetch ${res.status}`);

    const chunks: Uint8Array[] = [];
    let n = 0;
    for await (const c of res.body) {
      n += c.length;
      if (n > cap) throw new Error("too large");
      chunks.push(c);
    }
    return { type: res.headers.get("content-type") ?? "", bytes: Buffer.concat(chunks) };
  }
  throw new Error("too many redirects");
}

/**
 * One page's text, ~6k tokens. One hop only: links found on the page are never followed.
 * ponytail: tag-stripping, not Readability. Upgrade if confirm() starts missing
 * deadlines buried in navigation noise.
 */
export async function fetchPage(url: string): Promise<string> {
  const { bytes } = await safeGet(url, 5 * 1024 * 1024);
  return bytes
    .toString("utf8")
    .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 24_000);
}

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
export type Image = { type: (typeof IMAGE_TYPES)[number]; bytes: Buffer };

export async function fetchImage(url: string): Promise<Image> {
  const { type, bytes } = await safeGet(url, 5 * 1024 * 1024);
  const t = type.split(";")[0].trim() as Image["type"];
  if (!IMAGE_TYPES.includes(t)) throw new Error(`not an image: ${type}`);
  return { type: t, bytes };
}
