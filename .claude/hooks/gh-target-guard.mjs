// DefiLlama/api-docs is a GitHub fork of scalar/scalar, and gh sends a command with no --repo to a
// remote named `upstream` before `origin`. PRs meant for this repository have been opened on Scalar's
// that way. This refuses any gh command that would write to a pull request, issue or release anywhere
// but DefiLlama/api-docs, wherever the clone's remotes or gh default point.
import { execFileSync } from 'node:child_process'

const REPO = 'defillama/api-docs'
const WRITE_VERBS = new Set([
  'create',
  'merge',
  'close',
  'reopen',
  'edit',
  'comment',
  'review',
  'ready',
  'delete',
  'transfer',
  'lock',
  'unlock',
  'pin',
  'unpin',
  'upload',
])

const input = JSON.parse(await new Response(process.stdin).text())
const command = input.tool_input.command ?? ''

const writes = [...command.matchAll(/\bgh\s+(pr|issue|release)\s+([a-z-]+)/g)].some(([, , verb]) =>
  WRITE_VERBS.has(verb),
)
if (!writes) {
  process.exit(0)
}

const explicit = command.match(/(?:--repo|-R)[=\s]+["']?([^\s"']+)/) ?? command.match(/\bGH_REPO=["']?([^\s"']+)/)
let target = explicit?.[1]
if (!target) {
  try {
    target = execFileSync('gh', ['repo', 'view', '--json', 'nameWithOwner', '-q', '.nameWithOwner'], {
      cwd: input.cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    // gh cannot resolve a repository here, so the command itself fails before writing anything
    process.exit(0)
  }
}

if (target.toLowerCase() !== REPO) {
  console.error(
    `Blocked: this gh command targets ${target}, not DefiLlama/api-docs. This repository is a fork of scalar/scalar; pass --repo DefiLlama/api-docs.`,
  )
  process.exit(2)
}
