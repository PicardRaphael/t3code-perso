import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import { AuthOrchestrationOperateScope } from "@t3tools/contracts/auth";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { isRuntimeModeAbove, type RuntimeMode } from "@t3tools/contracts/providerPolicy";
import { n, part, plural, useGT, useMessages } from "gt-react";

import { stackedThreadToast, toastManager } from "../components/ui/toast";
import { useComposerDraftStore } from "../composerDraftStore";
import { requestConfirmDialog } from "../confirmDialog";
import { appAtomRegistry } from "../rpc/atomRegistry";
import {
  canResetRuntimeMode,
  forEachLimited,
  isRuntimeModeResetBlocked,
  resolveRuntimeModeReset,
} from "../runtimeModeReset";
import { readThreadShells } from "../state/entities";
import { readEnvironmentProviders, useConnectedEnvironmentIds } from "../state/environments";
import { serverEnvironment } from "../state/server";
import { readEnvironmentScope } from "../state/session";
import { olderSettledThreads, threadEnvironment } from "../state/threads";
import { useOrchestrationCommand } from "../state/use-orchestration-command";
import { waitForAtomValue } from "../state/waitForAtomValue";

const CONCURRENT_RESETS = 5;
// 25 threads a page. The reads run one after the other and stop at the last thread.
const OLDER_SETTLED_MAX_PAGES = 40;
const OLDER_SETTLED_TIMEOUT_MS = 30_000;

interface ResetTarget {
  readonly ref: ScopedThreadRef;
  readonly mode: RuntimeMode;
}

/** The environment's older settled threads, which the sidebar leaves out, and whether that is all. */
async function readOlderSettledRows(environmentId: EnvironmentId) {
  const atom = olderSettledThreads.pagesAtom(
    { environmentId, projectIds: null },
    OLDER_SETTLED_MAX_PAGES,
  );
  const release = appAtomRegistry.mount(atom);
  try {
    await waitForAtomValue({
      registry: appAtomRegistry,
      atom,
      predicate: (pages) => pages.status !== "pending",
      timeoutMs: OLDER_SETTLED_TIMEOUT_MS,
    });
    const pages = appAtomRegistry.get(atom);
    return {
      rows: pages.reads.flatMap((read) => read.threads),
      complete: pages.status === "ready" && pages.frontier === null,
    };
  } finally {
    release();
  }
}

/** Every thread above its project's default mode, loaded in the sidebar or not. */
async function readResetTargets(environmentIds: ReadonlyArray<EnvironmentId>) {
  const targets = new Map<string, ResetTarget>();
  let busy = 0;
  let complete = true;
  const older = await Promise.all(environmentIds.map(readOlderSettledRows));
  const loaded = readThreadShells();
  for (const [index, environmentId] of environmentIds.entries()) {
    const settings = appAtomRegistry.get(serverEnvironment.settingsValueAtom(environmentId));
    const providers = readEnvironmentProviders(environmentId) ?? [];
    const seen = new Set<string>();
    for (const thread of loaded) {
      if (thread.environmentId !== environmentId) continue;
      seen.add(thread.id);
      if (!canResetRuntimeMode(thread.source)) continue;
      const mode = resolveRuntimeModeReset(thread, settings, providers);
      if (mode === null) continue;
      if (isRuntimeModeResetBlocked(thread)) {
        busy += 1;
        continue;
      }
      const ref = scopeThreadRef(environmentId, thread.id);
      targets.set(scopedThreadKey(ref), { ref, mode });
    }
    const { rows, complete: allRead } = older[index]!;
    complete &&= allRead && settings !== null;
    for (const thread of rows) {
      if (seen.has(thread.id) || !canResetRuntimeMode(thread)) continue;
      const mode = resolveRuntimeModeReset(thread, settings, providers);
      if (mode === null) continue;
      const ref = scopeThreadRef(environmentId, thread.id);
      targets.set(scopedThreadKey(ref), { ref, mode });
    }
  }
  return { targets: [...targets.values()], busy, complete };
}

/** Puts one thread back in `mode`. A draft still holding a higher mode would raise it on send. */
export function useResetRuntimeMode() {
  const setRuntimeMode = useOrchestrationCommand(threadEnvironment.setRuntimeMode, {
    reportFailure: false,
  });
  return async ({ ref, mode }: ResetTarget) => {
    const result = await setRuntimeMode({
      environmentId: ref.environmentId,
      input: { threadId: ref.threadId, runtimeMode: mode },
    });
    if (result._tag === "Success") {
      const drafts = useComposerDraftStore.getState();
      const draftMode = drafts.getComposerDraft(ref)?.runtimeMode;
      if (draftMode && isRuntimeModeAbove(draftMode, mode)) drafts.setRuntimeMode(ref, null);
    }
    return result;
  };
}

/** Puts one thread back in `mode` and reports a refusal. */
export function useResetThreadRuntimeMode() {
  const gt = useGT();
  const resolveMessage = useMessages();
  const reset = useResetRuntimeMode();
  return async (target: ResetTarget) => {
    const result = await reset(target);
    if (result._tag !== "Failure" || isAtomCommandInterrupted(result)) return;
    toastManager.add(
      stackedThreadToast({
        type: "error",
        title: gt`Failed to change permission mode`,
        description: thrownErrorMessage(squashAtomCommandFailure(result), resolveMessage),
      }),
    );
  };
}

/** Confirms, then puts every thread above its project's default mode back in it. */
export function useResetAllRuntimeModes() {
  const gt = useGT();
  const resolveMessage = useMessages();
  const reset = useResetRuntimeMode();
  const connectedEnvironmentIds = useConnectedEnvironmentIds();

  return async () => {
    const { targets, busy, complete } = await readResetTargets(
      [...connectedEnvironmentIds].filter((environmentId) =>
        readEnvironmentScope(environmentId, AuthOrchestrationOperateScope),
      ),
    );
    const notes = [
      ...(busy > 0
        ? [
            gt`${plural(
              { count: busy },
              {
                one: part`${n} thread at work is left as it is.`,
                other: part`${n} threads at work are left as they are.`,
              },
            )}`,
          ]
        : []),
      ...(complete ? [] : [gt`Some older threads could not be read.`]),
    ];
    if (targets.length === 0) {
      toastManager.add(
        stackedThreadToast({
          type: "info",
          title: gt`No thread to put back in its default mode`,
          ...(notes.length > 0 ? { description: notes.join(" ") } : {}),
        }),
      );
      return;
    }
    const question = gt`${plural(
      { count: targets.length },
      {
        one: part`Put ${n} thread back in its project's default permission mode?`,
        other: part`Put ${n} threads back in their project's default permission mode?`,
      },
    )}`;
    const confirmed = await requestConfirmDialog([question, ...notes].join("\n"));
    if (!confirmed) return;

    let done = 0;
    const failures: string[] = [];
    await forEachLimited(targets, CONCURRENT_RESETS, async (target) => {
      const result = await reset(target);
      if (result._tag === "Success") {
        done += 1;
        return;
      }
      failures.push(
        thrownErrorMessage(squashAtomCommandFailure(result), resolveMessage) ??
          gt`An error occurred.`,
      );
    });
    toastManager.add(
      stackedThreadToast({
        type: failures.length === 0 ? "success" : "warning",
        title: gt`${plural(
          { count: done },
          {
            one: part`${n} thread is back in its default mode`,
            other: part`${n} threads are back in their default mode`,
          },
        )}`,
        ...(failures.length > 0
          ? {
              description: `${gt`${plural(
                { count: failures.length },
                { one: part`${n} refused:`, other: part`${n} refused:` },
              )}`} ${[...new Set(failures)].slice(0, 3).join(" ")}`,
            }
          : {}),
      }),
    );
  };
}
