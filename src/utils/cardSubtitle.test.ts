import { describe, expect, it } from "vitest";
import { cardSubtitle } from "./cardSubtitle";

describe("cardSubtitle", () => {
  it("drops the address already shown as the name, keeps the city", () => {
    expect(cardSubtitle("בוגרשוב 13", "בוגרשוב 13 תל אביב", "תל אביב")).toBe("תל אביב");
    expect(cardSubtitle("השקמה 49 בת ים", "השקמה 49 בת ים", "בת ים")).toBe("");
    expect(cardSubtitle("בן יהודה 59 תל אביב", "בן יהודה 59, תל אביב", "תל אביב")).toBe("");
  });

  it("keeps the full address when the name is not the address", () => {
    expect(cardSubtitle("ערבי נחל", "ערבי נחל 28, תל אביב", "תל אביב")).toBe("ערבי נחל 28, תל אביב");
    expect(cardSubtitle("פרויקט הים", "הרצל 5, בת ים", "בת ים")).toBe("הרצל 5, בת ים");
  });

  it("falls back to the city when there is no address", () => {
    expect(cardSubtitle("בוגרשוב 13", "", "תל אביב")).toBe("תל אביב");
  });
});
