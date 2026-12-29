import {
  threadFollowsConnection,
  type EnvironmentThreadShell,
} from "@t3tools/client-runtime/state/models";
import {
  isProviderNativeSubagentThread,
  type OrchestrationV2ThreadShell,
} from "@t3tools/contracts/orchestrationV2";
import { isRuntimeModeAbove, type RuntimeMode } from "@t3tools/contracts/providerPolicy";
import type { ServerProvider } from "@t3tools/contracts/server";
import type { ServerSettings } from "@t3tools/contracts/settings";
import { resolveProjectSettings } from "@t3tools/shared/projectSettings";

/**
 * The mode a thread goes back to, or null when it is not above its project's default. Null too
 * while the settings are unknown: the built-in default is full access, which would hide the gap.
 */
export function resolveRuntimeModeReset(
  thread: {
    readonly runtimeMode: RuntimeMode;
    readonly projectId: EnvironmentThreadShell["projectId"];
    readonly providerInstanceId: string;
  },
  settings: ServerSettings | null,
  providers: ReadonlyArray<Pick<ServerProvider, "instanceId" | "supportedRuntimeModes">>,
): RuntimeMode | null {
  if (settings === null) return null;
  const target = resolveProjectSettings(settings, thread.projectId).settings.defaultRuntimeMode;
  if (!isRuntimeModeAbove(thread.runtimeMode, target)) return null;
  const supported = providers.find(
    (provider) => provider.instanceId === thread.providerInstanceId,
  )?.supportedRuntimeModes;
  return supported && supported.length > 0 && !supported.includes(target) ? null : target;
}

/** Whether a thread can change mode: provider-native children take no commands. */
export function canResetRuntimeMode(
  thread: Pick<OrchestrationV2ThreadShell, "lineage" | "creationSource" | "archivedAt">,
): boolean {
  return thread.archivedAt === null && !isProviderNativeSubagentThread(thread);
}

/** The server refuses a mode change while a thread is at work. */
export function isRuntimeModeResetBlocked(
  thread: Pick<EnvironmentThreadShell, "runtime" | "pendingBackgroundTasks">,
): boolean {
  return threadFollowsConnection(thread);
}

/** Runs `task` on every item, at most `limit` at a time. */
export async function forEachLimited<Item>(
  items: ReadonlyArray<Item>,
  limit: number,
  task: (item: Item) => Promise<void>,
): Promise<void> {
  let next = 0;
  const worker = async () => {
    while (next < items.length) await task(items[next++]!);
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}
