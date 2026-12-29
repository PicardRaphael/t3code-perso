/** The colors Claude Code accepts in an agent file. */
const AGENT_COLORS = [
  "red",
  "blue",
  "green",
  "yellow",
  "purple",
  "orange",
  "pink",
  "cyan",
] as const;
export type AgentColor = (typeof AGENT_COLORS)[number];

export interface ClaudeAgentIdentity {
  readonly name: string;
  readonly color: AgentColor | null;
}

/** The folder name Claude Code gives a working directory under `projects/`. */
export function claudeProjectFolder(cwd: string): string {
  return cwd.replace(/[^a-zA-Z0-9]/g, "-");
}

/** The agent a subagent's `.meta.json` names. Null while the file is unreadable or names none. */
export function parseAgentName(meta: string): string | null {
  try {
    const parsed: unknown = JSON.parse(meta);
    if (typeof parsed !== "object" || parsed === null || !("agentType" in parsed)) return null;
    const name = typeof parsed.agentType === "string" ? parsed.agentType.trim() : "";
    return name === "" ? null : name;
  } catch {
    return null;
  }
}

/** The `color` an agent file sets in its front matter. */
export function parseAgentColor(file: string): AgentColor | null {
  const frontMatter = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/u.exec(file)?.[1];
  const color = /^color:[ \t]*["']?([a-z]+)/imu.exec(frontMatter ?? "")?.[1]?.toLowerCase();
  return AGENT_COLORS.find((known) => known === color) ?? null;
}
