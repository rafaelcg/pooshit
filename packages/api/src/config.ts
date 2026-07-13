import { bootstrapEnv } from "./env.js";

bootstrapEnv();

const UUID_PATTERN = /^[0-9a-f-]{36}$/i;

function resolveRailwayProjectRef(): string {
  const railwayProject = process.env.RAILWAY_PROJECT?.trim();
  if (railwayProject && UUID_PATTERN.test(railwayProject)) {
    return railwayProject;
  }

  const pooshitProject = process.env.POOSHIT_RAILWAY_PROJECT?.trim();
  if (pooshitProject && UUID_PATTERN.test(pooshitProject)) {
    return pooshitProject;
  }

  return pooshitProject || railwayProject || "pooshit";
}

export interface PooshitConfig {
  port: number;
  pooshitDomain: string | undefined;
  railwayWorkspace: string | undefined;
  railwayProject: string;
  railwayEnvironment: string;
  railwayEnvironmentId: string | undefined;
  freeTtlHours: number;
  freeMaxBytes: number;
  freeMaxDeploysPerHour: number;
  freeMaxConcurrent: number;
  proMaxBytes: number;
  uploadsDir: string;
  railwayApiToken: string | undefined;
  useCliLogin: boolean;
  mockDeploys: boolean;
  allowedOrigins: string[] | "*";
  edgeSharedSecret: string | undefined;
  hetznerStaticEnabled: boolean;
  hetznerSshHost: string | undefined;
  hetznerSshPort: number;
  hetznerSshUser: string;
  hetznerSshPrivateKey: string | undefined;
  hetznerSitesRoot: string;
  hetznerStaticDomain: string | undefined;
  sentryDsn: string | undefined;
  sentryDebug: boolean;
}

export function getConfig(): PooshitConfig {
  const useCliLogin = process.env.RAILWAY_USE_CLI_LOGIN === "true";
  const railwayApiToken = useCliLogin
    ? undefined
    : process.env.RAILWAY_API_TOKEN?.trim() || undefined;
  const pooshitDomain = process.env.POOSHIT_DOMAIN?.trim() || undefined;
  const allowedOriginsRaw = process.env.ALLOWED_ORIGINS?.trim();
  const allowedOrigins =
    !allowedOriginsRaw || allowedOriginsRaw === "*"
      ? "*"
      : allowedOriginsRaw.split(",").map((origin) => origin.trim()).filter(Boolean);

  return {
    port: Number(process.env.PORT ?? 3099),
    pooshitDomain,
    railwayWorkspace: process.env.RAILWAY_WORKSPACE?.trim() || undefined,
    railwayProject: resolveRailwayProjectRef(),
    railwayEnvironment: process.env.RAILWAY_ENVIRONMENT?.trim() || "production",
    railwayEnvironmentId:
      process.env.POOSHIT_RAILWAY_ENVIRONMENT_ID?.trim() ||
      undefined,
    freeTtlHours: Number(process.env.FREE_TTL_HOURS ?? 24),
    freeMaxBytes: Number(process.env.FREE_MAX_BYTES ?? 50 * 1024 * 1024),
    freeMaxDeploysPerHour: Number(process.env.FREE_MAX_DEPLOYS_PER_HOUR ?? 5),
    freeMaxConcurrent: Number(process.env.FREE_MAX_CONCURRENT ?? 3),
    proMaxBytes: Number(process.env.PRO_MAX_BYTES ?? 500 * 1024 * 1024),
    uploadsDir: process.env.UPLOADS_DIR ?? "./uploads",
    railwayApiToken,
    useCliLogin,
    mockDeploys:
      process.env.MOCK_DEPLOYS === "true" ||
      (!railwayApiToken &&
        !useCliLogin &&
        process.env.NODE_ENV !== "production"),
    allowedOrigins,
    edgeSharedSecret: process.env.EDGE_SHARED_SECRET?.trim() || undefined,
    hetznerStaticEnabled: process.env.HETZNER_STATIC_ENABLED === "true",
    hetznerSshHost: process.env.HETZNER_SSH_HOST?.trim() || undefined,
    hetznerSshPort: Number(process.env.HETZNER_SSH_PORT ?? 22),
    hetznerSshUser: process.env.HETZNER_SSH_USER?.trim() || "root",
    hetznerSshPrivateKey: process.env.HETZNER_SSH_PRIVATE_KEY?.trim() || undefined,
    hetznerSitesRoot: process.env.HETZNER_SITES_ROOT?.trim() || "/var/www/pooshit/sites",
    hetznerStaticDomain:
      process.env.HETZNER_STATIC_DOMAIN?.trim() || undefined,
    sentryDsn: process.env.SENTRY_DSN?.trim() || undefined,
    sentryDebug: process.env.SENTRY_DEBUG === "true",
  };
}
