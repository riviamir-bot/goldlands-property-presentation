import { describe, expect, it } from "vitest";
import { leadSearchFilter } from "./leadSearch";

describe("leadSearchFilter", () => {
  it("strips filter syntax and matches phones without the prefix", () => {
    expect(leadSearchFilter('a),id.neq."x"')).not.toMatch(/[()"]/);
    expect(leadSearchFilter("050-123 4567")).toContain("normalized_phone.ilike.*501234567*");
    expect(leadSearchFilter(" ,")).toBeNull();
  });
});
