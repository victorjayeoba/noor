import assert from "node:assert/strict";
import { detectPlatform, tweetTextFromHtml } from "./oembed.ts";

for (const [url, expected] of [
  ["https://www.instagram.com/p/ABC123/", "instagram"],
  ["https://instagram.com/reel/ABC123/", "instagram"],
  ["https://www.tiktok.com/@x/video/123", "tiktok"],
  ["https://vm.tiktok.com/ZMabc/", "tiktok"],
  ["https://x.com/user/status/1", "x"],
  ["https://twitter.com/user/status/1", "x"],
  ["https://example.com/article", "web"],
] as const) assert.equal(detectPlatform(url), expected, `platform for ${url}`);

const html =
  '<blockquote class="twitter-tweet"><p lang="en" dir="ltr">' +
  'hello &amp; welcome <a href="https://t.co/x">pic</a></p>&mdash; X (@X)</blockquote>';
assert.equal(tweetTextFromHtml(html), "hello & welcome pic");
assert.equal(tweetTextFromHtml("<blockquote></blockquote>"), null);
assert.equal(tweetTextFromHtml(""), null);

console.log("oembed: all checks passed");
