# Self-hosting

Any community can run its own school. The app is a standard Next.js application.

## Requirements

- Node.js 20.9 or newer
- HTTPS in production (service workers and the microphone require it)

## Steps

```bash
git clone https://github.com/imaginistan/agire-zaniste.git
cd agire-zaniste
npm install
cp .env.example .env.local      # fill in what you need (everything is optional)
npm run build
npm run start                   # listens on :3000
```

Put a reverse proxy (Caddy, nginx) with HTTPS in front. The `content/` folder must be present next to the build: the content route reads it from disk.

### Environment variables

| Variable | Required | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_PROJECT_NAME`, `NEXT_PUBLIC_PROJECT_SLUG` | no | Shown in the UI and manifest |
| `NEXT_PUBLIC_PROJECT_TAGLINE` | no | Replaces the tagline in every language; leave unset to show the translated tagline (`project.tagline` in `messages/*.json`) |
| `NEXT_PUBLIC_FOUNDER_NAME`, `NEXT_PUBLIC_FOUNDER_URL` | no | Founder attribution (keep it; licence) |
| `NEXT_PUBLIC_COLLECTIVE_NAME`, `NEXT_PUBLIC_COLLECTIVE_URL` | no | The quiet "by Imaginistan" signature in the footer and its link (default `https://imaginistan.org`). A fork outside the collective sets the URL to `""` and the signature is not drawn; the founder attribution stays |
| `NEXT_PUBLIC_ISSUER_URL`, `NEXT_PUBLIC_ISSUER_NAME` | for diplomas | Public URL of this deployment; name of the issuing organisation |
| `ISSUER_PRIVATE_KEY` | for signed diplomas | `npm run keys:generate`; never commit |
| `LLM_PROVIDER`, `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL` | for the AI assistant | `openai-compatible` works with Ollama: `LLM_BASE_URL=http://localhost:11434/v1 LLM_MODEL=llama3` |
| `GITHUB_TOKEN`, `NEXT_PUBLIC_REPO_OWNER`, `NEXT_PUBLIC_REPO_NAME` | for automatic PRs | Fine-grained token with *Contents: write* and *Pull requests: write* on the content repository |
| `STUDIO_CODE` | for the server's AI and PRs | At least 12 characters. Teachers type it once in the studio; without it (or `ACCESS_CODE`) the studio works on the device only |
| `CLIENT_IP_HEADER` or `TRUSTED_PROXY_HOPS` | behind a proxy | Where rate limits read the client address (for example `x-real-ip` set by your nginx, or `1` for one proxy). Unset: one shared bucket per route |
| `NEXT_PUBLIC_ISSUER_PUBLIC_KEY` | no | The public key printed by `npm run keys:generate`; lets `/verify` check signed diplomas offline |
| `CSP_CONNECT_EXTRA` | no | Extra `connect-src` sources, for example a teacher's AI at `http://192.168.1.10:11434` |

`NEXT_PUBLIC_*` values are baked in at build time — rebuild after changing them.

### Docker (optional)

```Dockerfile
FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "run", "start"]
```

### Vercel / serverless

`next.config.ts` already lists `content/**` and the prompt file in `outputFileTracingIncludes`, so the content route and the studio work in serverless functions. Set the environment variables in the dashboard.

### Updating content without redeploying code

Content is just files. Merge lesson pull requests, pull, run `npm run content:index && npm run build`, restart. Communities that want to keep their content in a separate repository can point `NEXT_PUBLIC_REPO_OWNER/NAME` at it and keep `content/` as a git submodule.
