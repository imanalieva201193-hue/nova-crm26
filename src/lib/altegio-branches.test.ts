import { describe, expect, it } from "vitest";
import { altegioBranchChoices, toggleAltegioBranch } from "./altegio-branches";

describe("Altegio branch choices", () => {
  it("adds abd2 alongside the existing Moscow mapping for Nova Clinic 2", () => {
    expect(toggleAltegioBranch(["moskovskaya"], "moskovskaya", "abd2")).toEqual({ branch_codes: ["moskovskaya", "abd2"], branch_code: "moskovskaya" });
  });
  it("allows multiple branch choices without duplicates", () => {
    expect(altegioBranchChoices(["abd2", "abd3", "asanbay", "abd2"], "moskovskaya")).toEqual(["moskovskaya", "abd2", "abd3", "asanbay"]);
  });
  it("removes a choice and keeps the remaining options", () => {
    expect(toggleAltegioBranch(["moskovskaya", "abd2"], "moskovskaya", "moskovskaya")).toEqual({ branch_codes: ["abd2"], branch_code: "abd2" });
  });
  it("allows clearing all branch choices", () => {
    expect(toggleAltegioBranch(["abd2"], "abd2", "abd2")).toEqual({ branch_codes: [], branch_code: null });
  });
});