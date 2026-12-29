import { ProjectId } from "@t3tools/contracts/baseSchemas";
import type { RuntimeMode } from "@t3tools/contracts/providerPolicy";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import { DEFAULT_SERVER_SETTINGS } from "@t3tools/contracts/settings";
import { describe, expect, it } from "vite-plus/test";

import { forEachLimited, resolveRuntimeModeReset } from "./runtimeModeReset";

const projectId = ProjectId.make("project");
const providerInstanceId = ProviderInstanceId.make("claude");
const settings = { ...DEFAULT_SERVER_SETTINGS, defaultRuntimeMode: "auto" as RuntimeMode };
const reset = (runtimeMode: RuntimeMode, supportedRuntimeModes?: ReadonlyArray<RuntimeMode>) =>
  resolveRuntimeModeReset(
    { runtimeMode, projectId, providerInstanceId },
    settings,
    supportedRuntimeModes ? [{ instanceId: providerInstanceId, supportedRuntimeModes }] : [],
  );

describe("resolveRuntimeModeReset", () => {
  it("only ever lowers a thread's mode", () => {
    expect(reset("full-access")).toBe("auto");
    expect(reset("auto")).toBeNull();
    expect(reset("auto-accept-edits")).toBeNull();
    expect(reset("approval-required")).toBeNull();
  });

  it("uses the project's own default", () => {
    const own = {
      ...settings,
      projectSettingsOverrides: { [projectId]: { defaultRuntimeMode: "full-access" as const } },
    };
    expect(
      resolveRuntimeModeReset(
        { runtimeMode: "full-access", projectId, providerInstanceId },
        own,
        [],
      ),
    ).toBeNull();
  });

  it("stays quiet when the settings are unknown or the provider lacks the default", () => {
    expect(
      resolveRuntimeModeReset(
        { runtimeMode: "full-access", projectId, providerInstanceId },
        null,
        [],
      ),
    ).toBeNull();
    expect(reset("full-access", ["approval-required", "full-access"])).toBeNull();
  });
});

it("forEachLimited runs every item within the limit", async () => {
  let running = 0;
  let most = 0;
  const seen: number[] = [];
  await forEachLimited([1, 2, 3, 4, 5, 6, 7], 3, async (item) => {
    most = Math.max(most, ++running);
    await Promise.resolve();
    seen.push(item);
    running -= 1;
  });
  expect(seen).toHaveLength(7);
  expect(most).toBe(3);
});
