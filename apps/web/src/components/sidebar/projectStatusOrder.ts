import {
  resolveProjectFolderDot,
  type ProjectFolderDot,
} from "@t3tools/client-runtime/state/thread-list";
import type { ThreadListRowStatusInput } from "@t3tools/client-runtime/state/thread-status";

import type { SidebarStatusSection } from "./sidebarStatusSections";

/** Inside a project, busy threads come before read ones: there are few rows and nothing folds. */
const PROJECT_STATUS_RANK: Record<SidebarStatusSection, number> = {
  request: 0,
  review: 1,
  working: 2,
  done: 3,
};

/** Threads by status, each status in the order given. */
export function sortThreadsByStatus<T>(
  threads: readonly T[],
  sectionOf: (thread: T) => SidebarStatusSection,
): T[] {
  return threads.toSorted(
    (left, right) => PROJECT_STATUS_RANK[sectionOf(left)] - PROJECT_STATUS_RANK[sectionOf(right)],
  );
}

/**
 * The finished threads whose last reply asks the user something. A sub-chat's reply goes to its
 * parent, so it never counts.
 */
export function askingThreadKeys<T extends ThreadListRowStatusInput>(
  threads: readonly T[],
  keyOf: (thread: T) => string,
  parents: ReadonlyMap<string, string>,
  asking: ReadonlySet<string>,
): Set<string> {
  return new Set(
    threads.flatMap((thread) => {
      const key = keyOf(thread);
      if (!asking.has(key) || parents.has(key)) return [];
      const dot = resolveProjectFolderDot([thread]);
      return dot === null || dot === "unread" ? [key] : [];
    }),
  );
}

/** For each thread with sub-chats, the dot its row shows for them while they are folded away. */
export function resolveSubchatDots<T extends ThreadListRowStatusInput>(
  threads: readonly T[],
  keyOf: (thread: T) => string,
  parents: ReadonlyMap<string, string>,
): Map<string, ProjectFolderDot> {
  const descendants = new Map<string, T[]>();
  for (const thread of threads) {
    const seen = new Set([keyOf(thread)]);
    let parent = parents.get(keyOf(thread));
    while (parent !== undefined && !seen.has(parent)) {
      seen.add(parent);
      const list = descendants.get(parent);
      if (list) list.push(thread);
      else descendants.set(parent, [thread]);
      parent = parents.get(parent);
    }
  }
  const dots = new Map<string, ProjectFolderDot>();
  for (const [key, list] of descendants) {
    const dot = resolveProjectFolderDot(list);
    if (dot !== null) dots.set(key, dot);
  }
  return dots;
}
