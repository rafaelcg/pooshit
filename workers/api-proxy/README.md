# pooshit API edge proxy

Cloudflare Worker in front of the Railway API (`api.pooshit.dev`).

- Proxies `/health` and `/v1/*` to the upstream API
- Edge rate limits: 10 deploy POSTs/min and 30 other POSTs/min per IP
- Sets `X-Forwarded-For` from `CF-Connecting-IP` for app-level IP limits
- Attaches `X-Pooshit-Edge-Key` (from the `EDGE_SHARED_SECRET` secret) so the
  API knows the forwarding headers are trustworthy

Deploy:

```bash
./scripts/deploy-cloudflare-edge.sh
```

Set the shared secret (same value as `EDGE_SHARED_SECRET` on the API):

```bash
wrangler secret put EDGE_SHARED_SECRET --config workers/api-proxy/wrangler.jsonc
```
