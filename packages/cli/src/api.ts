import type { DeploySummary, DeployStatus } from "./config.js";
import { getCliConfig } from "./config.js";

async function parseJsonResponse<T>(
  response: Response,
  fallbackMessage: string,
): Promise<T> {
  const text = await response.text();
  let body: (T & { error?: string }) | null = null;
  try {
    body = JSON.parse(text) as T & { error?: string };
  } catch {
    // non-JSON response (proxy error page, etc.)
  }

  if (!response.ok) {
    throw new Error(
      body?.error ?? (text.slice(0, 200) || `${fallbackMessage} (${response.status})`),
    );
  }

  if (!body) {
    throw new Error(`${fallbackMessage} — invalid response from server`);
  }

  return body;
}

export async function uploadDeploy(options: {
  buffer: Buffer;
  stack: string;
  deployToken?: string;
  deviceId?: string;
}): Promise<DeployStatus> {
  const { apiUrl } = getCliConfig();
  const formData = new FormData();
  formData.append(
    "archive",
    new Blob([new Uint8Array(options.buffer)], { type: "application/gzip" }),
    "project.tar.gz",
  );
  formData.append("stack", options.stack);
  if (options.deployToken) {
    formData.append("deployToken", options.deployToken);
  }
  if (options.deviceId) {
    formData.append("deviceId", options.deviceId);
  }

  const response = await fetch(`${apiUrl}/v1/deploy`, {
    method: "POST",
    body: formData,
  });

  return parseJsonResponse<DeployStatus>(response, "Upload failed");
}

export async function pollDeployStatus(
  deployId: string,
  deployToken: string,
  onTick?: (status: DeployStatus) => void,
): Promise<DeployStatus> {
  const { apiUrl } = getCliConfig();
  const maxAttempts = 420;
  const authQuery = `token=${encodeURIComponent(deployToken)}`;

  for (let i = 0; i < maxAttempts; i++) {
    const response = await fetch(
      `${apiUrl}/v1/deploy/${deployId}/status?${authQuery}`,
    );
    if (!response.ok) {
      throw new Error("Failed to poll deploy status");
    }

    const status = (await response.json()) as DeployStatus;
    onTick?.(status);

    if (status.status === "live") {
      return status;
    }
    if (status.status === "failed") {
      throw new Error(await buildDeployFailureMessage(status, deployId, deployToken));
    }
    if (status.status === "expired") {
      throw new Error("Deploy expired before going live");
    }

    await sleep(2000);
  }

  throw new Error("Deploy timed out — check status later with: pooshit status");
}

export async function fetchDeployByToken(token: string): Promise<DeployStatus> {
  const { apiUrl } = getCliConfig();
  const response = await fetch(`${apiUrl}/v1/deploy/token/${encodeURIComponent(token)}`);
  return parseJsonResponse<DeployStatus>(response, "Deploy not found");
}

export async function listDeploys(deviceId?: string): Promise<DeploySummary[]> {
  const { apiUrl } = getCliConfig();
  const response = await fetch(`${apiUrl}/v1/deploys`, {
    headers: deviceId ? { "x-pooshit-device-id": deviceId } : undefined,
  });
  const body = await parseJsonResponse<{ deploys?: DeploySummary[] }>(
    response,
    "Failed to list deploys",
  );

  return body.deploys ?? [];
}

export async function destroyDeploy(deployToken: string): Promise<DeployStatus> {
  const { apiUrl } = getCliConfig();
  const response = await fetch(
    `${apiUrl}/v1/deploy/token/${encodeURIComponent(deployToken)}`,
    { method: "DELETE" },
  );
  return parseJsonResponse<DeployStatus>(response, "Destroy failed");
}

export async function fetchDeployLogs(options: {
  deployId?: string;
  deployToken: string;
  lines?: number;
}): Promise<{ logs: string; serviceName: string | null }> {
  const { apiUrl } = getCliConfig();
  const lines = options.lines ?? 100;
  const authQuery = `token=${encodeURIComponent(options.deployToken)}`;
  const path = options.deployId
    ? `${apiUrl}/v1/deploy/${options.deployId}/logs?lines=${lines}&${authQuery}`
    : `${apiUrl}/v1/deploy/token/${encodeURIComponent(options.deployToken)}/logs?lines=${lines}`;

  const response = await fetch(path);
  const body = await parseJsonResponse<{
    logs?: string;
    serviceName?: string | null;
  }>(response, "Failed to fetch logs");

  return {
    logs: body.logs ?? "",
    serviceName: body.serviceName ?? null,
  };
}

async function buildDeployFailureMessage(
  status: DeployStatus,
  deployId: string,
  deployToken: string,
): Promise<string> {
  const base = status.errorMessage ?? "Deploy failed";
  if (base.includes("--- build logs ---")) {
    return base;
  }

  try {
    const result = await fetchDeployLogs({ deployId, deployToken, lines: 80 });
    if (result.logs.trim()) {
      return `${base}\n\n--- build logs ---\n${result.logs.trim()}`;
    }
  } catch {
    // logs are best-effort
  }

  return base;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
