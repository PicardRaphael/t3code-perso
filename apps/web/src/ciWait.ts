import type { RepositoryIdentity } from "@t3tools/contracts/environment";
import type { ThreadPullRequestLink } from "@t3tools/contracts/threadPullRequest";
import { projectChangeRequestUrl } from "@t3tools/client-runtime/change-request-links";
import { sourceControlClients } from "@t3tools/client-runtime/source-control-clients";
import { visibleThreadPullRequests } from "@t3tools/client-runtime/thread-pull-requests";

/** Only the agent's own words say a task waits for CI, so lowercase « ci » (« celui-ci ») is out. */
const CI = /(?<![\p{L}\p{N}_-])CI(?![\p{L}\p{N}_-])/u;
const CI_ANY_CASE = /github actions|bitbucket pipelines?/iu;
const PIPELINE = /(?<!\p{L})(?:pipelines?|checks)(?!\p{L})/iu;
const PULL_REQUEST = /(?<!\p{L})(?:PR|pull request)\s*(?:n°\s*)?#?(\d+)/iu;

/** The CI run a background task watches, read from its description. Null for any other task. */
export function parseCiWait(label: string): { readonly pullRequest: string | null } | null {
  const pullRequest = PULL_REQUEST.exec(label)?.[1] ?? null;
  const watchesCi =
    CI.test(label) || CI_ANY_CASE.test(label) || (pullRequest !== null && PIPELINE.test(label));
  return watchesCi ? { pullRequest } : null;
}

/**
 * The page of the pull request a CI wait names: the thread's own link, else the project's
 * repository. Null when two linked repositories share the number, since either could be meant.
 */
export function ciPullRequestUrl(
  pullRequest: string,
  links: ReadonlyArray<ThreadPullRequestLink>,
  identity: RepositoryIdentity | null | undefined,
): string | null {
  const number = Number(pullRequest);
  const urls = new Set(
    visibleThreadPullRequests(links)
      .filter((link) => link.number === number)
      .map((link) => link.url),
  );
  if (urls.size > 0) return urls.size === 1 ? ([...urls][0] ?? null) : null;
  const repository = sourceControlClients.repositorySelector(identity);
  return repository ? projectChangeRequestUrl(identity, repository, number) : null;
}
