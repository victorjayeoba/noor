import assert from "node:assert/strict";
import { isPrivate } from "./safe-fetch.ts";

for (const ip of [
  "10.0.0.1", "172.16.5.4", "172.31.255.255", "192.168.1.1", "127.0.0.1",
  "169.254.169.254", "0.0.0.0", "100.64.0.1", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1",
]) assert.equal(isPrivate(ip), true, `${ip} must be blocked`);

for (const ip of ["8.8.8.8", "172.32.0.1", "1.1.1.1", "2606:4700::1111"])
  assert.equal(isPrivate(ip), false, `${ip} must be allowed`);

console.log("safe-fetch: all checks passed");
