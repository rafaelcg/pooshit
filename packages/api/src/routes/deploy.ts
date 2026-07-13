import { Hono } from "hono";
import { getConfig } from "../config.js";
import { getDeployTokenFromRequest } from "../lib/deploy-auth.js";
import { generateId, isValidDeviceId } from "../lib/ids.js";
import { getRequestIp } from "../lib/request-ip.js";
import {
  createDeploy,
  DeployError,
  destroyDeployByToken,
  getDeployByToken,
  getDeployLogs,
  getDeployStatus,
  listDeploysForDevice,
  listDeploysForIp,
  saveUpload,
  type StackType,
} from "../services/deploy.js";

export const deployRoutes = new Hono();

deployRoutes.post("/deploy", async (c) => {
  try {
    // Reject oversized bodies before formData() buffers them in memory.
    const config = getConfig();
    const maxBodyBytes = config.proMaxBytes + 16 * 1024 * 1024; // multipart overhead
    const contentLength = Number(c.req.header("content-length"));
    if (!Number.isFinite(contentLength)) {
      return c.json({ error: "Content-Length header required" }, 411);
    }
    if (contentLength > maxBodyBytes) {
      const limitMb = Math.round(config.proMaxBytes / 1024 / 1024);
      return c.json({ error: `Upload too large (max ${limitMb} MB)` }, 413);
    }

    const formData = await c.req.formData();
    const file = formData.get("archive");
    const stack = (formData.get("stack") as StackType | null) ?? "generic";
    const deployToken = formData.get("deployToken") as string | null;
    const rawDeviceId = formData.get("deviceId");
    const deviceId =
      typeof rawDeviceId === "string" && isValidDeviceId(rawDeviceId)
        ? rawDeviceId
        : undefined;

    if (!(file instanceof File)) {
      return c.json({ error: "Missing archive file" }, 400);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (buffer.length === 0) {
      return c.json({ error: "Empty archive" }, 400);
    }

    const uploadId = generateId();
    const tarballPath = await saveUpload(buffer, uploadId);

    const ip = getRequestIp(c);

    const result = await createDeploy({
      tarballPath,
      sizeBytes: buffer.length,
      stack,
      ip,
      deployToken: deployToken ?? undefined,
      deviceId,
    });

    return c.json(result, 202);
  } catch (error) {
    if (error instanceof DeployError) {
      return c.json({ error: error.message }, error.statusCode as 400);
    }
    console.error(error);
    return c.json({ error: "Internal server error" }, 500);
  }
});

deployRoutes.get("/deploys", async (c) => {
  // Device id comes from the CLI (header) or the web dashboard (query).
  // The query form avoids a CORS preflight from the browser.
  const deviceId =
    c.req.header("x-pooshit-device-id") ?? c.req.query("device") ?? null;

  const deploys = isValidDeviceId(deviceId)
    ? await listDeploysForDevice(deviceId)
    : await listDeploysForIp(getRequestIp(c));

  return c.json({ deploys });
});

deployRoutes.delete("/deploy/token/:token", async (c) => {
  try {
    const result = await destroyDeployByToken(c.req.param("token"));
    return c.json(result);
  } catch (error) {
    if (error instanceof DeployError) {
      return c.json({ error: error.message }, error.statusCode as 400);
    }
    console.error(error);
    return c.json({ error: "Internal server error" }, 500);
  }
});

deployRoutes.get("/deploy/:id/status", async (c) => {
  const deployToken = getDeployTokenFromRequest(c);
  if (!deployToken) {
    return c.json({ error: "Deploy token required" }, 401);
  }

  const status = await getDeployStatus(c.req.param("id"), deployToken);
  if (!status) {
    return c.json({ error: "Deploy not found" }, 404);
  }
  return c.json(status);
});

deployRoutes.get("/deploy/:id/logs", async (c) => {
  const deployToken = getDeployTokenFromRequest(c);
  if (!deployToken) {
    return c.json({ error: "Deploy token required" }, 401);
  }

  const lines = Number(c.req.query("lines") ?? 100);
  const result = await getDeployLogs({
    deployId: c.req.param("id"),
    deployToken,
    lines: Number.isFinite(lines) ? lines : 100,
  });

  if (!result) {
    return c.json({ error: "Deploy not found" }, 404);
  }

  return c.json(result);
});

deployRoutes.get("/deploy/token/:token", async (c) => {
  const status = await getDeployByToken(c.req.param("token"));
  if (!status) {
    return c.json({ error: "Deploy not found" }, 404);
  }
  return c.json(status);
});

deployRoutes.get("/deploy/token/:token/logs", async (c) => {
  const lines = Number(c.req.query("lines") ?? 100);
  const result = await getDeployLogs({
    deployToken: c.req.param("token"),
    lines: Number.isFinite(lines) ? lines : 100,
  });

  if (!result) {
    return c.json({ error: "Deploy not found" }, 404);
  }

  return c.json(result);
});
