import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { groupIconFallbacks } from "@t3tools/client-runtime/state/project-grouping";
import {
  isAtomCommandInterrupted,
  isAtomCommandOutcomeUnknown,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import {
  filterSearchableThreads,
  threadTitleMatchesQuery,
} from "@t3tools/client-runtime/state/thread-search";
import { resolveThreadListStatus } from "@t3tools/client-runtime/state/thread-status";
import { AuthOrchestrationOperateScope } from "@t3tools/contracts/auth";
import { CommandId, type MessageId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { useNavigate } from "@tanstack/react-router";
import { T, useGT, useMessages } from "gt-react";
import { CheckIcon, SendIcon } from "lucide-react";
import { useId, useRef, useState } from "react";
import { create } from "zustand";

import { useSidebarProjectGroups } from "../hooks/useSidebarProjectGroups";
import { cn, newMessageId, randomUUID } from "../lib/utils";
import { buildForwardedReply, buildPastedBlock, isForwardedReplyTooLong } from "../sendToThread";
import { readThreadShell, useDestinationThreadShells } from "../state/entities";
import { useConnectedEnvironmentIds } from "../state/environments";
import { readEnvironmentScope } from "../state/session";
import { threadEnvironment } from "../state/threads";
import { useOrchestrationCommand } from "../state/use-orchestration-command";
import { textDirection } from "../textDirection";
import { buildThreadRouteParams } from "../threadRoutes";
import { DialogWindow } from "./DialogWindow";
import { ProjectFavicon } from "./ProjectFavicon";
import { groupSidebarThreadsByProject } from "./Sidebar.logic";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "./ui/dialog";
import { Input } from "./ui/input";
import { ScrollArea } from "./ui/scroll-area";
import { Textarea } from "./ui/textarea";
import { stackedThreadToast, toastManager } from "./ui/toast";

interface Request {
  readonly source: ScopedThreadRef;
  readonly reply: string;
  /** `reply` is one code block, sent as if the user had pasted it. */
  readonly block: boolean;
}

const useRequest = create<{ request: (Request & { readonly key: string }) | null }>(() => ({
  request: null,
}));

/** Asks which thread gets `reply`, with an optional note, then sends it there. */
export function openSendToThreadDialog(request: Request) {
  useRequest.setState({ request: { ...request, key: randomUUID() } });
}

export function SendToThreadDialogHost() {
  const request = useRequest((state) => state.request);
  if (!request) return null;
  const close = () => {
    if (useRequest.getState().request === request) useRequest.setState({ request: null });
  };
  return (
    <DialogWindow key={request.key} onWindowClosed={close}>
      <SendToThreadDialog request={request} close={close} />
    </DialogWindow>
  );
}

const keyOf = (thread: Pick<EnvironmentThreadShell, "environmentId" | "id">) =>
  scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));

function isBusy(thread: EnvironmentThreadShell): boolean {
  const status = resolveThreadListStatus(thread);
  return status === "working" || status === "preparing" || status === "waiting";
}

/** The threads the user can send to, under their projects in the sidebar's order. */
function useDestinations(source: ScopedThreadRef, query: string) {
  const threads = useDestinationThreadShells(true);
  const connected = useConnectedEnvironmentIds();
  const groups = useSidebarProjectGroups();
  const sourceKey = scopedThreadKey(source);
  const candidates = filterSearchableThreads(threads)
    .filter(
      (thread) =>
        keyOf(thread) !== sourceKey &&
        connected.includes(thread.environmentId) &&
        readEnvironmentScope(thread.environmentId, AuthOrchestrationOperateScope),
    )
    .toSorted((left, right) => right.updatedAt.localeCompare(left.updatedAt));
  const listed = groupSidebarThreadsByProject(groups, candidates, () => false);
  if (query.trim() === "") {
    // Settled threads pile up, so only a search brings them back.
    return listed.flatMap((entry) => {
      const open = entry.threads.filter((thread) => thread.settledOverride !== "settled");
      return open.length > 0 ? [{ group: entry.group, threads: open }] : [];
    });
  }
  return listed.flatMap((entry) => {
    const matches = entry.threads.filter((thread) =>
      threadTitleMatchesQuery(`${entry.group.displayName} ${thread.title}`, query),
    );
    return matches.length > 0 ? [{ group: entry.group, threads: matches }] : [];
  });
}

function SendToThreadDialog({ request, close }: { request: Request; close: () => void }) {
  const gt = useGT();
  const m = useMessages();
  const navigate = useNavigate();
  const listName = useId();
  const [query, setQuery] = useState("");
  const [note, setNote] = useState("");
  const [targetKey, setTargetKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const attempt = useRef<{
    readonly content: string;
    readonly commandId: CommandId;
    readonly messageId: MessageId;
  } | null>(null);
  const destinations = useDestinations(request.source, query);
  const startThreadTurn = useOrchestrationCommand(threadEnvironment.startTurn, {
    reportFailure: false,
  });
  const listed = destinations.flatMap((entry) => entry.threads);
  // A search that hides the choice drops it, so Send never goes to a thread out of sight.
  const target = listed.find((thread) => keyOf(thread) === targetKey) ?? null;
  const sourceTitle = readThreadShell(request.source)?.title ?? gt`Untitled thread`;
  const text = request.block
    ? buildPastedBlock({ note, block: request.reply })
    : buildForwardedReply({
        note,
        heading: gt`Reply from the agent of the thread “${{ title: sourceTitle }}”, forwarded by the user:`,
        reply: request.reply,
      });
  const tooLong = isForwardedReplyTooLong(text);

  const send = async () => {
    if (busy || target === null || tooLong) return;
    setBusy(true);
    setError(null);
    const ref = scopeThreadRef(target.environmentId, target.id);
    const content = JSON.stringify([keyOf(target), text]);
    // The same message after a lost reply keeps its ids, so the server cannot take it twice.
    if (attempt.current?.content !== content) {
      attempt.current = {
        content,
        commandId: CommandId.make(randomUUID()),
        messageId: newMessageId(),
      };
    }
    const { commandId, messageId } = attempt.current;
    const result = await startThreadTurn({
      environmentId: ref.environmentId,
      input: {
        commandId,
        threadId: ref.threadId,
        message: { messageId, role: "user", text, attachments: [] },
        runtimeMode: target.runtimeMode,
        interactionMode: target.interactionMode,
        dispatchMode: "queue",
        resendAfterSocketLoss: false,
      },
    });
    setBusy(false);
    if (result._tag === "Failure") {
      if (!isAtomCommandOutcomeUnknown(result)) attempt.current = null;
      if (isAtomCommandInterrupted(result)) return;
      setError(
        thrownErrorMessage(squashAtomCommandFailure(result), m) ??
          gt`Check the connection and try again.`,
      );
      return;
    }
    close();
    toastManager.add(
      stackedThreadToast({
        type: "success",
        title: gt`Sent to “${{ title: target.title }}”`,
        actionProps: {
          children: gt`Open thread`,
          onClick: () =>
            void navigate({
              to: "/$environmentId/$threadId",
              params: buildThreadRouteParams(ref),
            }),
        },
      }),
    );
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) close();
      }}
    >
      <DialogPopup className="sm:max-w-lg">
        <form
          className="flex min-h-0 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
            if (event.ctrlKey || event.metaKey) {
              event.preventDefault();
              void send();
            }
          }}
        >
          <DialogHeader>
            <DialogTitle>
              <T>Send to another thread</T>
            </DialogTitle>
            <DialogDescription>
              {request.block ? (
                <T>Only this block is sent, as if you had pasted it.</T>
              ) : (
                <T>The thread's agent reads this reply and answers it.</T>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogPanel>
            <Input
              autoFocus
              aria-label={gt`Search threads and projects`}
              placeholder={gt`Search threads and projects`}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter" || event.ctrlKey || event.metaKey) return;
                // Enter in the search picks the first match; it must not send yet.
                event.preventDefault();
                const first = listed[0];
                if (first && !event.nativeEvent.isComposing) setTargetKey(keyOf(first));
              }}
            />
            <div className="h-64 rounded-lg border border-border">
              <ScrollArea scrollFade>
                <div role="radiogroup" aria-label={gt`Threads`} className="p-1.5">
                  {destinations.length === 0 ? (
                    <p className="px-2 py-6 text-center text-muted-foreground text-sm">
                      <T>No matching threads</T>
                    </p>
                  ) : null}
                  {destinations.map(({ group, threads }) => (
                    <div
                      key={group.projectKey}
                      role="group"
                      aria-label={group.displayName}
                      className="not-first:mt-2"
                    >
                      <div className="flex h-7 items-center gap-2 px-2 font-medium text-sm">
                        <ProjectFavicon
                          project={group}
                          fallbackProjects={groupIconFallbacks(group.memberProjects, group)}
                          className="size-4 shrink-0"
                        />
                        <span className="truncate" dir={textDirection(group.displayName)}>
                          {group.displayName}
                        </span>
                      </div>
                      {threads.map((thread) => {
                        const key = keyOf(thread);
                        const selected = key === targetKey;
                        return (
                          <label
                            key={key}
                            className={cn(
                              "flex h-8 cursor-pointer items-center gap-2 rounded-md ps-8 pe-2 text-sm hover:bg-accent has-focus-visible:ring-2 has-focus-visible:ring-inset has-focus-visible:ring-ring",
                              selected && "bg-accent",
                            )}
                          >
                            <input
                              type="radio"
                              name={listName}
                              className="sr-only"
                              checked={selected}
                              disabled={busy}
                              onChange={() => setTargetKey(key)}
                            />
                            <span
                              className="min-w-0 flex-1 truncate"
                              dir={textDirection(thread.title)}
                            >
                              {thread.title}
                            </span>
                            {isBusy(thread) ? (
                              <span className="shrink-0 text-info-foreground text-xs">
                                {gt({ context: "thread status" })`Working`}
                              </span>
                            ) : null}
                            {selected ? (
                              <CheckIcon aria-hidden className="size-4 shrink-0" />
                            ) : null}
                          </label>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>
            <Textarea
              aria-label={gt`Note for the agent (optional)`}
              placeholder={gt`Note for the agent (optional)`}
              value={note}
              disabled={busy}
              onChange={(event) => setNote(event.target.value)}
            />
            <p
              role={error !== null || tooLong ? "alert" : undefined}
              className={cn(
                "min-h-4 text-xs",
                error !== null || tooLong ? "text-destructive-foreground" : "text-muted-foreground",
              )}
            >
              {error !== null
                ? error
                : tooLong
                  ? gt`This reply is too long to send.`
                  : target !== null && isBusy(target)
                    ? gt`This thread is working, so the message waits for the end of its turn.`
                    : null}
            </p>
          </DialogPanel>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={close}>
              <T>Cancel</T>
            </Button>
            <Button type="submit" disabled={busy || target === null || tooLong}>
              <SendIcon aria-hidden />
              <T>Send</T>
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
