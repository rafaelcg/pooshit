export interface PooshitCliConfig {
  apiUrl: string;
  webUrl: string;
}

export function getCliConfig(): PooshitCliConfig {
  return {
    apiUrl: (
      process.env.POOSHIT_API_URL ?? "https://api.pooshit.dev"
    ).replace(/\/$/, ""),
    webUrl: (
      process.env.POOSHIT_WEB_URL ?? "https://pooshit.dev"
    ).replace(/\/$/, ""),
  };
}

export interface DeployStatus {
  id: string;
  slug: string;
  status: "pending" | "building" | "live" | "failed" | "expired";
  url: string | null;
  deployToken: string;
  expiresAt: string | null;
  plan: "free" | "pro";
  errorMessage: string | null;
  stack: string;
}

/** What `GET /v1/deploys` returns — no deploy tokens in list responses. */
export type DeploySummary = Omit<DeployStatus, "deployToken">;

export interface LocalDeployState {
  id: string;
  slug: string;
  url: string;
  deployToken: string;
  expiresAt: string | null;
  cwd: string;
  updatedAt: string;
}
