import { createHmac, randomBytes } from "node:crypto";

// Keyed hash — a plain sha256 of an IPv4 address is brute-forceable over the
// whole address space, so without the secret it was effectively reversible.
export function hashIp(ip: string): string {
  const secret = process.env.IP_HASH_SECRET?.trim() || "pooshit-ip-hash-v2";
  return createHmac("sha256", secret).update(ip).digest("hex").slice(0, 16);
}

export function generateSlug(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = randomBytes(6);
  let slug = "";
  for (let i = 0; i < 6; i++) {
    slug += chars[bytes[i]! % chars.length];
  }
  return slug;
}

export function generateDeployToken(): string {
  return `ps_${randomBytes(16).toString("hex")}`;
}

export function generateId(): string {
  return randomBytes(12).toString("hex");
}

const DEVICE_ID_PATTERN = /^anon_[a-f0-9]{16,64}$/;

export function isValidDeviceId(value: string | null | undefined): value is string {
  return typeof value === "string" && DEVICE_ID_PATTERN.test(value);
}

export function buildUrl(slug: string, domain: string): string {
  return `https://${slug}.${domain}`;
}
