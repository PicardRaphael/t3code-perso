import { useAtomValue } from "@effect/atom-react";
import { scopeProjectRef } from "@t3tools/client-runtime/environment";
import { request } from "@t3tools/client-runtime/rpc";
import { createEnvironmentQueryAtomFamily } from "@t3tools/client-runtime/state/runtime";
import type { NodeId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { FILESYSTEM_METADATA_BATCH_LIMIT } from "@t3tools/contracts/filesystem";
import { WS_METHODS } from "@t3tools/contracts/rpc";
import * as Effect from "effect/Effect";

import {
  type ClaudeAgentIdentity,
  claudeProjectFolder,
  parseAgentColor,
  parseAgentName,
} from "../claudeAgentFiles";
import { connectionAtomRuntime } from "../connection/runtime";
import { useProject, useThreadShell } from "./entities";
import { useEnvironmentQuery } from "./query";
import { environmentServerConfigsAtom } from "./server";
import { environmentThreadDetails } from "./threads";

interface AgentIdentityInput {
  /** Where Claude keeps its settings and sessions. */
  readonly home: string;
  readonly cwd: string;
  readonly sessionId: string;
  readonly taskId: string;
}

const readText = (cwd: string, path: string) =>
  request(WS_METHODS.projectsReadFile, { cwd, relativePath: path, allowMissing: true }).pipe(
    Effect.map((file) => (file.exists === false ? null : file.contents)),
  );

/**
 * T3 Code records a subagent's task but not which agent runs it. Claude Code writes that beside
 * the session, in the folder of the directory the session is in: the project or a worktree of it.
 */
const readAgentIdentity = Effect.fn("readClaudeAgentIdentity")(function* (
  input: AgentIdentityInput,
) {
  const { entries: folders } = yield* request(WS_METHODS.filesystemBrowse, {
    partialPath: `${input.home}/projects/${claudeProjectFolder(input.cwd)}`,
  });
  const paths = folders
    .slice(0, FILESYSTEM_METADATA_BATCH_LIMIT)
    .map(
      ({ fullPath }) => `${fullPath}/${input.sessionId}/subagents/agent-${input.taskId}.meta.json`,
    );
  if (paths.length === 0) return null;
  const { entries } = yield* request(WS_METHODS.filesystemGetMetadata, { paths });
  const path = paths[entries.findIndex((entry) => entry?.kind === "file")];
  const meta = path === undefined ? null : yield* readText(input.cwd, path);
  const name = meta === null ? null : parseAgentName(meta);
  if (name === null) return null;
  // Built-in and plugin agents have no file here, so they keep a neutral color.
  let color: ClaudeAgentIdentity["color"] = null;
  if (/^[\w-]+$/u.test(name)) {
    for (const folder of [`${input.cwd}/.claude`, input.home]) {
      const file = yield* readText(input.cwd, `${folder}/agents/${name}.md`).pipe(
        Effect.orElseSucceed(() => null),
      );
      if (file === null) continue;
      color = parseAgentColor(file);
      break;
    }
  }
  return { name, color } satisfies ClaudeAgentIdentity;
});

const options = {
  execute: readAgentIdentity,
  // An agent keeps its name, so one answer is enough.
  staleTimeMs: Infinity,
  isFinal: (identity: ClaudeAgentIdentity | null) => identity !== null,
};
const settledAgentIdentity = createEnvironmentQueryAtomFamily(connectionAtomRuntime, {
  ...options,
  label: "web-claude-agent-identity",
});
/** Claude can write the file a moment after the subagent shows, so this asks again until it is there. */
const runningAgentIdentity = createEnvironmentQueryAtomFamily(connectionAtomRuntime, {
  ...options,
  label: "web-claude-agent-identity:running",
  refreshIntervalMs: 5_000,
});

/** Which Claude agent runs a subagent, such as `reviewer`. Null for other providers. */
export function useClaudeAgentIdentity(
  threadRef: ScopedThreadRef,
  subagentId: NodeId,
): ClaudeAgentIdentity | null {
  const { environmentId } = threadRef;
  const thread = useThreadShell(threadRef);
  const project = useProject(thread ? scopeProjectRef(environmentId, thread.projectId) : null);
  const threadAtom = environmentThreadDetails.threadAtom(threadRef);
  const subagent = useAtomValue(threadAtom, (value) => {
    const found = value?.projection.subagents.find((candidate) => candidate.id === subagentId);
    return found?.origin === "provider_native" && found.driver === "claudeAgent" ? found : null;
  });
  const instanceId = subagent?.providerInstanceId ?? null;
  const sessionId = useAtomValue(threadAtom, (value) => {
    if (instanceId === null) return null;
    const sessions = value?.projection.providerThreads.filter(
      (candidate) => candidate.providerInstanceId === instanceId,
    );
    const active = value?.projection.thread.activeProviderThreadId;
    return (
      (sessions?.find((candidate) => candidate.id === active) ?? sessions?.at(-1))?.nativeThreadRef
        ?.nativeId ?? null
    );
  });
  const home = useAtomValue(environmentServerConfigsAtom, (configs) => {
    const config =
      instanceId === null
        ? null
        : configs.get(environmentId)?.settings.providerInstances[instanceId]?.config;
    const path =
      typeof config === "object" && config !== null && "homePath" in config
        ? config.homePath
        : null;
    return typeof path === "string" && path.trim() !== "" ? path.trim() : "~/.claude";
  });
  const taskId = subagent?.nativeTaskRef?.nativeId ?? null;
  const cwd = thread?.worktreePath ?? project?.workspaceRoot ?? null;
  const query = subagent?.status === "running" ? runningAgentIdentity : settledAgentIdentity;
  return useEnvironmentQuery(
    taskId === null || sessionId === null || cwd === null
      ? null
      : query({ environmentId, input: { home, cwd, sessionId, taskId } }),
  ).data;
}
