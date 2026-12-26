import { describe, expect, it } from "vitest";
import { matchesOwnership } from "@/app/wall-filters";

describe("matchesOwnership", () => {
  it("keeps everyone's memories for 'all', only mine for 'mine', only others for 'shared'", () => {
    const authors = ["me", "other"];
    expect(authors.filter((a) => matchesOwnership(a, "me", "all"))).toEqual(["me", "other"]);
    expect(authors.filter((a) => matchesOwnership(a, "me", "mine"))).toEqual(["me"]);
    expect(authors.filter((a) => matchesOwnership(a, "me", "shared"))).toEqual(["other"]);
  });
});
