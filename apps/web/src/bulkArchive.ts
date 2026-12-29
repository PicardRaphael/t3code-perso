import {
  type AtomCommandResult,
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";

/**
 * Archives threads one after the other. A thread that started working since the menu opened is
 * counted as skipped, not as a failure, and one failure does not stop the rest.
 */
export async function archiveThreadsInTurn<Target>(input: {
  readonly targets: ReadonlyArray<Target>;
  readonly isBusyError: (error: unknown) => boolean;
  readonly archive: (
    target: Target,
    onArchived: () => void,
  ) => Promise<AtomCommandResult<unknown, unknown>>;
}) {
  const archived: Target[] = [];
  let busyCount = 0;
  let failedCount = 0;
  let firstError: unknown = null;
  for (const target of input.targets) {
    let didArchive = false;
    const result = await input.archive(target, () => {
      didArchive = true;
    });
    if (didArchive) archived.push(target);
    if (result._tag === "Success" || didArchive) continue;
    if (isAtomCommandInterrupted(result)) break;
    const error = squashAtomCommandFailure(result);
    if (input.isBusyError(error)) busyCount++;
    else {
      failedCount++;
      firstError ??= error;
    }
  }
  return { archived, busyCount, failedCount, firstError };
}
