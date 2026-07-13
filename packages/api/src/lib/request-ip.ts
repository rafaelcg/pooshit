import { timingSafeEqual } from "node:crypto";
import { getConnInfo } from "@hono/node-server/conninfo";
import type { Context } from "hono";
import { getConfig } from "../config.js";

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

/**
 * Client IP for rate limiting and deploy grouping.
 *
 * Forwarding headers are spoofable by anyone who can reach the API host
 * directly (bypassing the edge proxy). When EDGE_SHARED_SECRET is set, only
 * requests carrying the matching x-pooshit-edge-key — which the edge Worker
 * injects and strips from inbound traffic — get their x-forwarded-for
 * honored; everything else falls back to the socket address.
 */
export function getRequestIp(c: Context): string {
  const { edgeSharedSecret } = getConfig();
  const edgeKey = c.req.header("x-pooshit-edge-key");
  const forwardingTrusted =
    !edgeSharedSecret || (!!edgeKey && safeEqual(edgeKey, edgeSharedSecret));

  if (forwardingTrusted) {
    const forwarded =
      c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
      c.req.header("x-real-ip");
    if (forwarded) {
      return forwarded;
    }
  }

  try {
    return getConnInfo(c).remote.address ?? "127.0.0.1";
  } catch {
    return "127.0.0.1";
  }
}
