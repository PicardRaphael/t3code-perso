import type { NodeId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { ReactNode } from "react";

import type { AgentColor } from "~/claudeAgentFiles";
import { cn } from "~/lib/utils";
import { useClaudeAgentIdentity } from "~/state/claudeAgents";
import { Badge } from "../ui/badge";

const COLORS: Record<AgentColor, string> = {
  red: "[--label:var(--color-red-500)]",
  blue: "[--label:var(--color-blue-500)]",
  green: "[--label:var(--color-green-500)]",
  yellow: "[--label:var(--color-yellow-500)]",
  purple: "[--label:var(--color-purple-500)]",
  orange: "[--label:var(--color-orange-500)]",
  pink: "[--label:var(--color-pink-500)]",
  cyan: "[--label:var(--color-cyan-500)]",
};

/** The name of the Claude agent that runs a subagent, in the color its file sets. */
export function AgentName({
  threadRef,
  subagentId,
  children,
  fallback = null,
}: {
  readonly threadRef: ScopedThreadRef;
  readonly subagentId: NodeId;
  /** Follows the name, and shows only with it. */
  readonly children?: ReactNode;
  readonly fallback?: ReactNode;
}) {
  const agent = useClaudeAgentIdentity(threadRef, subagentId);
  if (agent === null) return fallback;
  return (
    <>
      <span
        data-agent-name={agent.name}
        className={cn("inline-flex shrink-0", agent.color && COLORS[agent.color])}
      >
        <Badge variant={agent.color ? "label" : "secondary"}>{agent.name}</Badge>
      </span>
      {children}
    </>
  );
}
