import type { Session } from "./sdk"

export interface SessionUsage {
  cost?: number
  tokens?: Session["tokens"]
}

/**
 * A `session.updated` payload without usage fields must not wipe the
 * cumulative usage merged from `session.usage`.
 */
export function mergeSessionUpdate(prior: Session | undefined, next: Session): Session {
  if (!prior) return next
  if (next.cost !== undefined || next.tokens !== undefined) return next
  if (prior.cost === undefined && prior.tokens === undefined) return next
  return { ...next, cost: prior.cost, tokens: prior.tokens }
}

/** Merge cumulative v2 session usage without touching any message. */
export function withSessionUsage(session: Session, usage: SessionUsage): Session {
  return {
    ...session,
    ...(usage.cost !== undefined ? { cost: usage.cost } : {}),
    ...(usage.tokens ? { tokens: usage.tokens } : {}),
  }
}
