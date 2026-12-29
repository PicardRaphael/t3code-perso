import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import { resolveThreadConnectionStatus } from "@t3tools/client-runtime/state/models";
import type { AtomCommandResult } from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import * as Schema from "effect/Schema";
import { useEffect, useState } from "react";

import { useLocalStorage } from "~/hooks/useLocalStorage";
import { type ReplyRequest, replyRequest } from "./replyAsksUser";

/** Per thread, what the reply of its latest finished run asks of the user. */
const Answers = Schema.Record(
  Schema.String,
  Schema.Struct({
    runId: Schema.String,
    asks: Schema.NullOr(Schema.Literals(["question", "action"])),
  }),
);
// Renamed whenever replyRequest changes its mind, so stored answers are read again.
const STORAGE_KEY = "t3.sidebar.asking.3";
const NO_ANSWERS: typeof Answers.Type = {};
const MAX_STORED_ANSWERS = 300;
const MAX_ATTEMPTS = 3;

type LoadLastReply = (
  value: { readonly environmentId: EnvironmentId; readonly input: { readonly threadId: ThreadId } },
  call: { readonly signal: AbortSignal },
) => Promise<AtomCommandResult<string | null, unknown>>;

const keyOf = (thread: EnvironmentThreadShell) =>
  scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));

/**
 * Agents mostly ask in plain text, which leaves the thread finished with nothing pending. The
 * thread list carries no message text, so this reads the last reply of each finished run once,
 * one thread at a time, and remembers the result.
 */
export function useAskingThreads(
  threads: readonly EnvironmentThreadShell[],
  loadLastReply: LoadLastReply,
): ReadonlyMap<string, ReplyRequest> {
  const [answers, setAnswers] = useLocalStorage(STORAGE_KEY, NO_ANSWERS, Answers);
  const [attempts, setAttempts] = useState<ReadonlyMap<string, number>>(() => new Map());

  const asking = new Map<string, ReplyRequest>();
  let next: { thread: EnvironmentThreadShell; runId: string; tries: number } | null = null;
  for (const thread of threads) {
    const run = thread.latestRun;
    if (run?.status !== "completed") continue;
    const key = keyOf(thread);
    const answer = answers[key];
    if (answer !== undefined && answer.runId === run.runId) {
      if (answer.asks) asking.set(key, answer.asks);
      continue;
    }
    if (resolveThreadConnectionStatus(thread) !== null) continue;
    const tries = attempts.get(`${key}:${run.runId}`) ?? 0;
    if (tries < MAX_ATTEMPTS && (next === null || tries < next.tries))
      next = { thread, runId: run.runId, tries };
  }

  const nextKey = next === null ? null : keyOf(next.thread);
  const environmentId = next?.thread.environmentId ?? null;
  const threadId = next?.thread.id ?? null;
  const runId = next?.runId ?? null;
  const tries = next?.tries ?? 0;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- loads the last reply of one finished run from its server, then the next
  useEffect(() => {
    if (nextKey === null || environmentId === null || threadId === null || runId === null) return;
    const controller = new AbortController();
    void loadLastReply({ environmentId, input: { threadId } }, { signal: controller.signal }).then(
      (result) => {
        if (controller.signal.aborted) return;
        if (result._tag === "Success") {
          const asks = result.value === null ? null : replyRequest(result.value);
          setAnswers((current) => {
            const { [nextKey]: _previous, ...others } = current;
            return {
              ...Object.fromEntries(Object.entries(others).slice(1 - MAX_STORED_ANSWERS)),
              [nextKey]: { runId, asks },
            };
          });
        } else {
          setAttempts((current) => new Map(current).set(`${nextKey}:${runId}`, tries + 1));
        }
      },
    );
    return () => controller.abort();
  }, [nextKey, environmentId, threadId, runId, tries, loadLastReply, setAnswers]);

  return asking;
}
