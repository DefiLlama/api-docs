# DefiLlama API Docs

Interactive API reference for the DefiLlama API, served at https://api-docs.defillama.com.
The site is the Vue app in `examples/web`, built on top of the Scalar monorepo in this repository.

## Where things live

| What | Where |
| --- | --- |
| Docs app | `examples/web` |
| OpenAPI specs | `defillama-openapi-free.json`, `defillama-openapi-pro.json` |
| LLM text files | `llms.txt`, `llms-free.txt`, `llms-pro.txt` (served at `/llms.txt`, `/llms-free.txt`, `/llms-pro.txt`) |
| Crawler files | `examples/web/public/robots.txt`, `sitemap.xml`, `404.html` |
| Pages Functions dir | `examples/web/functions` (intentionally empty, see below) |

Every user agent gets the same HTML homepage. There is no user-agent detection; the site is static.

## Where the DefiLlama customizations live

The Scalar packages in this repository match upstream [scalar/scalar](https://github.com/scalar/scalar), with one small exception listed below. Everything DefiLlama-specific lives in `examples/web`:

| Behaviour | Where |
| --- | --- |
| API key bar, saved in the browser (`localStorage` key `scalar-api-key-default`) | `src/components/ApiKeyInput.vue`, `src/api-key-storage.ts` |
| Free spec plus API-plan-only endpoints, or the full pro spec when a key is set | `src/spec-transform.ts` |
| Key in the `x-api-key` header (and at the end of `/usage/{key}`) for snippets and Test Request. The pro spec declares the header as a security scheme, which Scalar would show as a second key form, so the page turns it into a header parameter | `src/spec-transform.ts` |
| API Plan and Beta badges (from `x-api-plan-only` and `x-api-beta`) | `src/spec-transform.ts` (Scalar's `x-badges`), styled in `src/style.css` |
| "Please set an API key" reply when Test Request has no key | `customFetch` in `src/pages/StandaloneApiReferencePage.vue` |
| curl as the default code sample | `defaultHttpClient` in the same page |
| Language picker next to the SDK install tabs, no "Open API Client" button | `showDefaultClientsWithSdkInstallation` and `hideClientButton` in the same page |
| Introduction, Using AI?, Authentication and SDK side by side in the sidebar | `src/spec-transform.ts` (adds a hidden Introduction heading) and `src/style.css` |
| Old operation links (`#tag/tvl/get/protocols`) still open the operation | `src/legacy-anchor.ts` |
| Dark background around the reference in dark mode, readable markdown tables | `src/style.css` |

The one patch inside Scalar is `packages/api-reference/src/components/OperationsList/OperationsListItem.vue`, between the `DefiLlama` comments. It shows the Deprecated, API Plan and Beta chips in each tag's endpoint list, which Scalar has no option for.

## Syncing with upstream Scalar

```bash
git remote add scalar https://github.com/scalar/scalar.git
git fetch scalar
git merge scalar/main
sh scripts/prune-upstream.sh
```

Add the remote once per clone, named `scalar`, never `upstream`. This repository is a GitHub fork of scalar/scalar, and `gh` targets a remote named `upstream` before `origin`, so a plain `gh pr create` opens the pull request on Scalar's repository. A clone that already has the `upstream` remote renames it once with `git remote rename upstream scalar`. `.claude/hooks/gh-target-guard.mjs` also refuses, in Claude Code sessions, any `gh` command that writes to a pull request, issue or release outside DefiLlama/api-docs.

The repository only keeps what the docs site builds from. `scripts/prune-upstream.sh` removes the rest of upstream Scalar (its docs site, integrations, desktop app, examples, the packages the site does not depend on, and Scalar's release, editor and agent files), and also resolves the "deleted by us" conflicts upstream changes to those folders cause.

The remaining 31 packages are all needed: `@scalar/api-reference` depends on them, and `pnpm install` fails if a listed workspace package is missing. `@scalar/snippetz` still writes generated files into `integrations/` and `documentation/` when it builds, so `scripts/snippetz-output-dirs.mjs` (run on `pnpm install`) creates those folders, git-ignored.

The remaining conflicts should only be in files we own (README, CLAUDE.md, root `package.json`, `pnpm-workspace.yaml`, `lefthook.yml`, `.gitignore`), in `.github` (keep ours: upstream's workflows publish Scalar's packages and must not run here), and in `OperationsListItem.vue` (keep the `DefiLlama` block). Then run `pnpm install`, `pnpm build:web`, and check the page against the list above. If the build fails because a package is missing, the site has started depending on it: take it out of the script and restore it with `git checkout upstream/main -- packages/<name>`.

## Local development

```bash
pnpm install
pnpm dev:web        # http://localhost:5050
pnpm build:web      # production build into examples/web/dist
```

Node 24 (see `.nvmrc`) and pnpm 12 (see `packageManager` in `package.json`). The build fails on purpose if any emitted HTML, CSS or JS file is larger than 2,000,000 bytes, which is Googlebot's per-resource fetch limit.

## Checking the specs against the live API

`scripts/check-spec-responses.ts` calls every GET operation with its example parameters and validates the 200 response against the documented schema. It needs Node 22.18 or later and no install.

```bash
node scripts/check-spec-responses.ts                                    # free spec
node scripts/check-spec-responses.ts defillama-openapi-free.json /protocols /v2/chains
DEFILLAMA_API_KEY=... node scripts/check-spec-responses.ts defillama-openapi-pro.json
```

Mismatches are grouped by field, with `[]` for array items and `{}` for map keys:

```
  FAIL  GET /v2/chains
               4x  $[].chainId  expected number or null, got string  (first at $[49].chainId)
```

A field the API returns as `null` needs `"nullable": true`. A documented key that is absent from every one of 10 or more objects also fails, because it was renamed or never served. Deprecated operations are skipped. The same check runs on pull requests that touch the free spec, and every night (`.github/workflows/check-spec-responses.yml`).

## Cloudflare Pages setup

The site is a Cloudflare Pages project connected to this GitHub repository.

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Root directory | empty (repository root) |
| Build command | see below |
| Build output directory | `examples/web/dist` |
| Build system | Version 3 |
| Automatic deployments | enabled |

Build command:

```bash
pnpm --filter @scalar-examples/web --filter @scalar-examples/web^... build && cd examples/web && pnpm build && mv ../../llms.txt dist/llms.txt && cp -r functions ../../functions
```

The last step copies `examples/web/functions` to the repository root, where Cloudflare looks for Pages Functions. That directory must exist or `cp` fails and the whole build fails. It only holds a `.gitkeep`, so Cloudflare finds no routes, skips Functions, and serves the site as static files. Do not add route files there unless you want a Worker in front of every request again.

## Deployment steps

1. Open a pull request against `main`. Cloudflare builds a preview for every push and comments the preview URL on the PR.
2. Run the checks below against the preview URL.
3. Merge. Cloudflare builds `main` and deploys it to production automatically.
4. Run the same checks against https://api-docs.defillama.com.
5. If the build fails, the Pages project's deployment log shows the failing command. Builds are killed after 20 minutes.

## Testing before pushing to production

Replace `$URL` with the preview URL or the production URL.

```bash
# Homepage must be HTML for crawlers and browsers alike
curl -sI -A 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' $URL/ | grep -i content-type
curl -sI -A 'Mozilla/5.0 (compatible; bingbot/2.0)' $URL/ | grep -i content-type
curl -sI -A 'Mozilla/5.0' $URL/ | grep -i content-type
# expected: text/html, and no X-Served-As header

# Crawler files
curl -sI $URL/robots.txt | grep -i content-type     # text/plain
curl -sI $URL/sitemap.xml | grep -i content-type    # xml
curl -sI $URL/llms.txt | grep -i content-type       # text/plain

# Unknown routes must be a real 404, not a copy of the homepage
curl -s -o /dev/null -w '%{http_code}\n' $URL/does-not-exist   # 404

# No script above Googlebot's 2 MB limit
curl -s $URL/ | grep -oE '/assets/[^"]+\.js' | sort -u | while read js; do
  echo "$js $(curl -s --compressed $URL$js | wc -c) bytes"
done
```

After a production deploy, open Google Search Console, inspect the homepage, confirm the crawled page is HTML, submit `sitemap.xml`, and request indexing.
