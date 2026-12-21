import { describe, expect, it } from "vitest";
import { canOpenWorkspace } from "@/components/rekaofela-model";

describe("Assigned workspace access", () => {
  it("opens Kitchen only for assigned admins", () => {
    expect(canOpenWorkspace("admin", "admin")).toBe(true);
    expect(canOpenWorkspace("driver", "admin")).toBe(false);
    expect(canOpenWorkspace("customer", "admin")).toBe(false);
    expect(canOpenWorkspace(undefined, "admin")).toBe(false);
  });
  it("opens Driver only for assigned drivers", () => {
    expect(canOpenWorkspace("driver", "driver")).toBe(true);
    expect(canOpenWorkspace("admin", "driver")).toBe(false);
    expect(canOpenWorkspace("customer", "driver")).toBe(false);
    expect(canOpenWorkspace(undefined, "driver")).toBe(false);
  });
});