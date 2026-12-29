import { describe, expect, it } from "vite-plus/test";

import { parseCiWait } from "./ciWait";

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
