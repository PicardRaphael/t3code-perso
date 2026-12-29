import { describe, expect, it } from "vite-plus/test";

import { askingThreadKeys, resolveSubchatDots, sortThreadsByStatus } from "./projectStatusOrder";

type Thread = Parameters<typeof resolveSubchatDots>[0][number] & { readonly id: string };

const thread = (id: string, over: Partial<Thread> = {}): Thread => ({
  id,
  hasPendingApprovals: false,
  hasPendingUserInput: false,
  pendingSubagentRequest: null,
  pendingGuestMessageCount: 0,
  runtime: null,
  blockedOnThreadWait: false,
  connectionPhase: undefined,
  remoteWorking: false,
  latestRun: null,
  ...over,
});
const running = { runtime: { status: "running" } } as Partial<Thread>;
const keyOf = (entry: { readonly id: string }) => entry.id;

describe("project status order", () => {
  it("lists what waits for the user first and keeps each status in its order", () => {
    const sections = {
      a: "done",
      b: "working",
      c: "request",
      d: "review",
      e: "request",
    } as const;
    const ids = ["a", "b", "c", "d", "e"] as const;
    expect(sortThreadsByStatus(ids, (id) => sections[id])).toEqual(["c", "e", "d", "b", "a"]);
  });

  it("counts a question only on a finished thread that is not a sub-chat", () => {
    const threads = [thread("root"), thread("child"), thread("busy", running)];
    expect(
      askingThreadKeys(
        threads,
        keyOf,
        new Map([["child", "root"]]),
        new Set(["root", "child", "busy"]),
      ),
    ).toEqual(new Set(["root"]));
  });

  it("raises a nested sub-chat's request to every parent, even through a parent cycle", () => {
    const threads = [
      thread("root"),
      thread("mid", running),
      thread("leaf", { hasPendingApprovals: true }),
    ];
    const dots = resolveSubchatDots(
      threads,
      keyOf,
      new Map([
        ["mid", "root"],
        ["leaf", "mid"],
      ]),
    );
    expect(dots).toEqual(
      new Map([
        ["root", "attention"],
        ["mid", "attention"],
      ]),
    );
    const cycle = new Map([
      ["root", "mid"],
      ["mid", "root"],
    ]);
    expect(resolveSubchatDots(threads, keyOf, cycle).get("root")).toBe("working");
  });
});
