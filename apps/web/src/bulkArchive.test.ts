import * as Cause from "effect/Cause";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { describe, expect, it } from "vite-plus/test";

import { archiveThreadsInTurn } from "./bulkArchive";

const busy = new Error("busy");
const offline = new Error("offline");

describe("archiveThreadsInTurn", () => {
  it("goes on after a busy or failing thread and counts each apart", async () => {
    const outcomes: Record<string, Error | null> = { a: null, b: busy, c: offline, d: null };
    const result = await archiveThreadsInTurn({
      targets: ["a", "b", "c", "d", "gone"],
      isBusyError: (error) => error === busy,
      archive: async (target, onArchived) => {
        const error = outcomes[target];
        if (error) return AsyncResult.failure(Cause.fail(error));
        // A thread that already left the list succeeds without being archived here.
        if (error === null) onArchived();
        return AsyncResult.success(undefined);
      },
    });
    expect(result).toEqual({
      archived: ["a", "d"],
      busyCount: 1,
      failedCount: 1,
      firstError: offline,
    });
  });

  it("counts a thread as archived when only the navigation after it fails", async () => {
    const result = await archiveThreadsInTurn({
      targets: ["a"],
      isBusyError: () => false,
      archive: async (_target, onArchived) => {
        onArchived();
        return AsyncResult.failure(Cause.fail(offline));
      },
    });
    expect(result).toMatchObject({ archived: ["a"], failedCount: 0 });
  });
});
