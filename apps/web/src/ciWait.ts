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
