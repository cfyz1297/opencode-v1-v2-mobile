export interface AgentIdentity {
  id?: string
  name: string
}

/**
 * The agent id to send: a selection not present in the current project's
 * catalog is dropped so the server falls back to its default instead of
 * rejecting an unknown agent from another project.
 */
export function resolveSendAgent(agent: string | undefined, agents: readonly AgentIdentity[]): string | undefined {
  if (!agent) return undefined
  const match = agents.find((a) => (a.id ?? a.name) === agent || a.name === agent)
  return match ? match.id ?? match.name : undefined
}
