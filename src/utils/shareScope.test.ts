import { describe, expect, it } from "vitest";
import { buildScopeInput } from "./shareScope";

describe("buildScopeInput", () => {
  it("sends just the scope for project and all, ignoring ticked projects", () => {
    expect(buildScopeInput("project", new Set(["b"]))).toEqual({ ok: true, input: { scope: "project" } });
    expect(buildScopeInput("all", new Set(["b"]))).toEqual({ ok: true, input: { scope: "all" } });
  });
  it("sends the ticked projects for selected", () => {
    expect(buildScopeInput("selected", new Set(["b", "c"]))).toEqual({ ok: true, input: { scope: "selected", projectIds: ["b", "c"] } });
  });
  it("refuses selected with nothing ticked", () => {
    expect(buildScopeInput("selected", new Set())).toEqual({ ok: false });
  });
});
