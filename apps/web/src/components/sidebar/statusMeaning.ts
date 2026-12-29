import type { ProjectFolderDot } from "@t3tools/client-runtime/state/thread-list";
import type { useGT } from "gt-react";

type GT = ReturnType<typeof useGT>;

/** What a status icon means, in a sentence, for its tooltip. */
export function threadStatusMeaning(
  gt: GT,
  icon:
    | "connection"
    | "working"
    | "waiting"
    | "input"
    | "action"
    | "request"
    | "approval"
    | "failed"
    | "done"
    | "woke",
  limited: boolean,
): string {
  switch (icon) {
    case "connection":
      return gt`This device is not connected to the thread's machine.`;
    case "working":
      return gt`The agent is working.`;
    case "waiting":
      return gt`The agent is waiting for a background task, such as a CI run.`;
    case "input":
      return gt`The agent asked you a question and waits for your reply.`;
    case "action":
      return gt`The agent waits for you to do something outside this thread.`;
    case "request":
      return gt`A guest sent a request that waits for you.`;
    case "approval":
      return gt`The agent asks for your permission to go on.`;
    case "failed":
      return limited
        ? gt`The usage limit of this account is reached.`
        : gt`The last turn stopped on an error.`;
    case "done":
      return gt`The agent has finished, and you have not opened the thread since.`;
    case "woke":
      return gt`This thread was snoozed and is back.`;
  }
}

/** What the dot of a folded project or thread says about the threads it hides. */
export function hiddenThreadsMeaning(gt: GT, dot: ProjectFolderDot): string {
  switch (dot) {
    case "attention":
      return gt`A hidden thread is waiting for you.`;
    case "failed":
      return gt`A hidden thread stopped on an error.`;
    case "unread":
      return gt`A hidden thread has finished, and you have not opened it since.`;
    case "working":
      return gt`A hidden thread is working.`;
  }
}
