import { describe, expect, test } from "bun:test";
import { getOmpQualityMenuItems } from "../src/presentation/omp/quality-menu.ts";
import { getPiQualityMenuItems } from "../src/presentation/pi/quality-menu.ts";
import { getQualityMenuItems } from "../src/presentation/quality-menu.ts";

describe("quality menu host projections", () => {
  test("exposes the complete shared menu contract identically to Pi and OMP", () => {
    const sharedItems = getQualityMenuItems();

    expect(getPiQualityMenuItems()).toEqual(sharedItems);
    expect(getOmpQualityMenuItems()).toEqual(sharedItems);
  });
});
