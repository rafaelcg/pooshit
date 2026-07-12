import { useEffect, useMemo, useState } from "react";
import { usePageMeta } from "../lib/use-page-meta";
import "./deployments.css";

interface DeploySummary {
  id: string;
  slug: string;
  status: "pending" | "building" | "live" | "failed" | "expired";
  url: string | null;
  expiresAt: string | null;
  plan: "free" | "pro";
  stack: string;
}

const DEVICE_ID_PATTERN = /^anon_[a-f0-9]{16,64}$/;

function readDeviceIdFromHash(): string | null {
  const raw = window.location.hash.replace(/^#/, "").trim();
  return DEVICE_ID_PATTERN.test(raw) ? raw : null;
}

function formatExpiry(expiresAt: string | null): string {
  if (!expiresAt) {
    return "no expiry";
  }
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (ms <= 0) {
    return "expired";
  }
  const hours = Math.floor(ms / (1000 * 60 * 60));
  const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
  return hours > 0 ? `${hours}h ${minutes}m left` : `${minutes}m left`;
}

type LoadState =
  | { phase: "no-id" }
  | { phase: "loading" }
  | { phase: "error"; message: string }
  | { phase: "ready"; deploys: DeploySummary[] };

export function DeploymentsApp() {
  usePageMeta(
    useMemo(
      () => ({
        title: "your deployments · pooshit",
        description: "Every project you've shipped with npx pooshit, in one place.",
        path: "/deployments",
      }),
      [],
    ),
  );

  const [state, setState] = useState<LoadState>({ phase: "loading" });

  useEffect(() => {
    const deviceId = readDeviceIdFromHash();
    if (!deviceId) {
      setState({ phase: "no-id" });
      return;
    }

    const apiUrl = (import.meta.env.VITE_API_URL ?? "https://api.pooshit.dev").replace(
      /\/$/,
      "",
    );

    let cancelled = false;
    fetch(`${apiUrl}/v1/deploys?device=${encodeURIComponent(deviceId)}`)
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Failed to load deploys (${response.status})`);
        }
        return (await response.json()) as { deploys?: DeploySummary[] };
      })
      .then((body) => {
        if (!cancelled) {
          setState({ phase: "ready", deploys: body.deploys ?? [] });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setState({
            phase: "error",
            message: error instanceof Error ? error.message : "Something went wrong",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="deploys-shell">
      <div className="deploys-grid" aria-hidden="true" />
      <main className="deploys-page">
        <header className="deploys-header">
          <a href="/">← pooshit.dev</a>
          <h1>your deployments</h1>
          <p className="deploys-sub">
            everything this machine has shipped with <code>npx pooshit</code>
          </p>
        </header>

        {state.phase === "loading" && (
          <div className="deploys-loading">loading your deploys…</div>
        )}

        {state.phase === "no-id" && (
          <div className="deploys-empty">
            <p>
              This page needs your device id. Open it from your terminal and it fills
              in automatically:
            </p>
            <p>
              <code>npx pooshit deployments</code>
            </p>
          </div>
        )}

        {state.phase === "error" && (
          <div className="deploys-error">{state.message}</div>
        )}

        {state.phase === "ready" && state.deploys.length === 0 && (
          <div className="deploys-empty">
            <p>Nothing shipped from this machine yet.</p>
            <p>
              <code>npx pooshit</code> in any project folder and it shows up here.
            </p>
          </div>
        )}

        {state.phase === "ready" && state.deploys.length > 0 && (
          <ul className="deploys-list">
            {state.deploys.map((deploy) => (
              <li key={deploy.id} className="deploy-card">
                <span className={`deploy-status deploy-status--${deploy.status}`}>
                  {deploy.status}
                </span>
                {deploy.url && deploy.status === "live" ? (
                  <a
                    className="deploy-url"
                    href={deploy.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {deploy.url.replace(/^https?:\/\//, "")}
                  </a>
                ) : (
                  <span className="deploy-slug">{deploy.url ?? deploy.slug}</span>
                )}
                <span className="deploy-meta">
                  {deploy.stack} · {formatExpiry(deploy.expiresAt)}
                </span>
              </li>
            ))}
          </ul>
        )}

        {state.phase === "ready" && (
          <aside className="deploys-upsell">
            <h2>want to legit host these?</h2>
            <p>
              Free deploys vanish after 24 hours. Pooshit Pro keeps them live forever —
              custom subdomain, 500 MB uploads, 10 concurrent projects. $9.99/mo.
            </p>
            <code>npx pooshit upgrade</code>
          </aside>
        )}

        <p className="deploys-hint">
          tip: run <code>npx pooshit deployments</code> anytime to come back here.
        </p>
      </main>
    </div>
  );
}
