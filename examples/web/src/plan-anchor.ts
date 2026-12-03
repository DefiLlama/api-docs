/**
 * The page renders the free spec for a visitor without a key and the pro spec for a visitor with one
 * (spec-transform.ts). A free endpoint has a different path in each (/protocols and /api/protocols), so its
 * operation link differs too, and a link copied from one page lands at the top of the other. This rewrites an
 * operation link to the path the page is about to render, before Scalar reads the hash.
 */
import freeSpec from '../../../defillama-openapi-free.json'
import proSpec from '../../../defillama-openapi-pro.json'
import { getApiKey } from './api-key-storage'

type Paths = { paths?: Record<string, unknown> }

/** What pro-api puts in front of a free path. scripts/generate-llms.ts maps the same prefixes for llms.txt. */
const PRO_PATH_PREFIXES = ['/api', '/coins', '/stablecoins', '/yields', '/yields/v1']

/** Every free path the pro spec also serves, mapped to its pro path. */
export const freeToProPaths = (free: Paths, pro: Paths): Map<string, string> => {
  const proPaths = pro.paths ?? {}
  const paths = new Map<string, string>()
  for (const freePath of Object.keys(free.paths ?? {})) {
    const proPath = PRO_PATH_PREFIXES.map((prefix) => prefix + freePath).find((candidate) => candidate in proPaths)
    if (proPath) {
      paths.set(freePath, proPath)
    }
  }
  return paths
}

/** #tag/<tag>/<METHOD><path> */
const OPERATION_ANCHOR = /^(#tag\/[^/]+\/[A-Z]+)(\/.+)$/

/** A link's path can arrive with its braces percent-encoded. A malformed escape is left as it is. */
const decodePath = (path: string): string => {
  try {
    return decodeURIComponent(path)
  } catch {
    return path
  }
}

/**
 * Returns the operation link for the document being rendered: the pro path with a key, the free path without one.
 * Links to API-plan-only endpoints, tags and description sections are the same in both documents and stay as they are.
 */
export const toPlanAnchor = (hash: string, paths: ReadonlyMap<string, string>, hasKey: boolean): string => {
  const match = OPERATION_ANCHOR.exec(hash)
  if (!match) {
    return hash
  }
  const [, operation, rawPath] = match
  const path = decodePath(rawPath ?? '')
  if (hasKey) {
    const proPath = paths.get(path)
    return proPath ? `${operation}${proPath}` : hash
  }
  for (const [freePath, proPath] of paths) {
    if (proPath === path) {
      return `${operation}${freePath}`
    }
  }
  return hash
}

export const upgradePlanAnchor = (): void => {
  const hasKey = Boolean(getApiKey()?.key.trim())
  const current = toPlanAnchor(window.location.hash, freeToProPaths(freeSpec, proSpec), hasKey)
  if (current !== window.location.hash) {
    history.replaceState(history.state, '', current)
  }
}
