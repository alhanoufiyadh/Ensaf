# Hosting options (researched 2026-12-18)

Nothing was deployed or migrated. The public URL is still a Cloudflare quick tunnel to the owner's Mac.
Ensaf needs: a long-running Node server, a **persistent** SQLite file, a **persistent** uploads folder, secret environment variables.

## What was verified from the providers' own documentation
| Provider | Finding | Fits Ensaf? |
|---|---|---|
| Render, free web service | Spins down after 15 min idle (about a minute to wake). **No persistent disk on free services**; local files are lost on restart or redeploy. Free Postgres is the documented place for durable data. 750 free instance hours per month. Source: https://render.com/docs/free | No for SQLite and uploads. Would need a Postgres migration plus external file storage. |
| Hugging Face Spaces | Free Spaces sleep when idle and their disk is **ephemeral**. Persistent storage is a paid add-on (from about $5/month). Docs also conflict on whether Docker Spaces need a paid plan. Source: https://huggingface.co/docs/hub/spaces-storage | No (persistence is paid). |
| Vercel / Netlify | Serverless functions with no durable local disk. | No for SQLite and uploads. |

## Not verified in this session (check on the live pricing page before relying on them)
- Fly.io, Railway, Koyeb: recent free-tier terms and whether a payment card is required were **not** confirmed.
- Oracle Cloud "Always Free" VM: would give a persistent disk, but account creation normally asks for a payment card, so it conflicts with the no-card requirement unless confirmed otherwise.
- Turso (hosted SQLite) and a free Postgres could hold the data, but uploads would still need separate storage.

## Conclusion
A fully free, card-free host that keeps a persistent SQLite database **and** uploaded files was not found with the evidence gathered. Best available alternatives:
1. **Keep the Mac + Cloudflare tunnel** for the competition window (works, free, but offline when the Mac sleeps; quick-tunnel URLs change on restart).
2. **Cloudflare named tunnel** on a domain the owner already owns (free tunnel, stable URL; the domain is the owner's cost).
3. **Re-platform to free Postgres + free object storage** on a free web service (real work: Prisma provider switch, upload storage layer, cold starts of about a minute). Not done, and it would change the architecture the brief asked to preserve.
4. **Evaluator package**: ship the repository with `npm run dev` / seed instructions so judges can run it locally.
