import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { homedir } from "node:os";
import { join } from "node:path";

const POOSHIT_DIR = join(homedir(), ".pooshit");
const DEVICE_FILE = join(POOSHIT_DIR, "device.json");

export const DEVICE_ID_PATTERN = /^anon_[a-f0-9]{16,64}$/;

interface DeviceFile {
  deviceId: string;
  createdAt: string;
}

export function generateDeviceId(): string {
  return `anon_${randomBytes(16).toString("hex")}`;
}

/**
 * Anonymous per-machine identifier, created on the first run and reused
 * afterwards. It groups deploys from this machine so `pooshit deployments`
 * can show them all — it carries no personal information.
 */
export async function getOrCreateDeviceId(): Promise<string> {
  const fromEnv = process.env.POOSHIT_DEVICE_ID?.trim();
  if (fromEnv && DEVICE_ID_PATTERN.test(fromEnv)) {
    return fromEnv;
  }

  try {
    if (existsSync(DEVICE_FILE)) {
      const raw = await readFile(DEVICE_FILE, "utf-8");
      const parsed = JSON.parse(raw) as DeviceFile;
      if (parsed.deviceId && DEVICE_ID_PATTERN.test(parsed.deviceId)) {
        return parsed.deviceId;
      }
    }
  } catch {
    // corrupt file — fall through and regenerate
  }

  const deviceId = generateDeviceId();
  try {
    await mkdir(POOSHIT_DIR, { recursive: true });
    const payload: DeviceFile = {
      deviceId,
      createdAt: new Date().toISOString(),
    };
    await writeFile(DEVICE_FILE, `${JSON.stringify(payload, null, 2)}\n`, "utf-8");
  } catch {
    // read-only home dir — still usable for this run
  }
  return deviceId;
}
