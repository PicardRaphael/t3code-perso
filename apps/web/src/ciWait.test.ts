import type { RepositoryIdentity } from "@t3tools/contracts/environment";
import { SourceControlProviderKind } from "@t3tools/contracts/sourceControl";
import type { ThreadPullRequestLink } from "@t3tools/contracts/threadPullRequest";
import { describe, expect, it } from "vite-plus/test";

import { ciPullRequestUrl, parseCiWait } from "./ciWait";

describe("parseCiWait", () => {
  it.each([
    ["Attend le verdict de la CI du dernier commit de la PR 367", "367"],
    ["Wait for checks on PR #12", "12"],
    ["Surveille le pipeline de la pull request 80", "80"],
    ["Watch the Bitbucket pipeline", null],
    ["Attend la CI", null],
  ])("reads %j", (label, pullRequest) => {
    expect(parseCiWait(label)).toEqual({ pullRequest });
  });

  it.each([
    "Attend la fin de celui-ci",
    "Lance le pipeline d'import des données",
    "Relit la PR 367",
    "Compile l'interface",
    "npm ci",
  ])("ignores %j", (label) => {
    expect(parseCiWait(label)).toBeNull();
  });
});

describe("ciPullRequestUrl", () => {
  const link = (repository: string, number: number): ThreadPullRequestLink => ({
    host: "bitbucket.org",
    repository,
    number,
    url: `https://bitbucket.org/${repository}/pull-requests/${number}`,
    source: "agent",
    linkedAt: "2026-12-29T12:00:00.000Z",
    snapshot: null,
    stack: null,
  });
  const project: RepositoryIdentity = {
    canonicalKey: "bitbucket.org/team/web",
    locator: {
      source: "git-remote",
      remoteName: "origin",
      remoteUrl: "https://bitbucket.org/team/web.git",
    },
    provider: SourceControlProviderKind.make("bitbucket"),
    owner: "team",
    name: "web",
  };

  it("takes the thread's link over the project's repository", () => {
    expect(ciPullRequestUrl("371", [link("team/api", 370), link("team/api", 371)], project)).toBe(
      "https://bitbucket.org/team/api/pull-requests/371",
    );
  });

  it("builds the page from the project when the thread has no such link", () => {
    expect(ciPullRequestUrl("12", [link("team/api", 371)], project)).toBe(
      "https://bitbucket.org/team/web/pull-requests/12",
    );
  });

  it("gives nothing when it cannot tell which repository is meant", () => {
    expect(ciPullRequestUrl("7", [link("team/api", 7), link("team/web", 7)], project)).toBeNull();
    expect(ciPullRequestUrl("7", [], null)).toBeNull();
  });
});
