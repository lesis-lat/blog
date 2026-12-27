import { expect, test } from "vitest";
import { normalizeText, slugify } from "../../src/scripts/modules/text.ts";

test("normalizeText ignores case, accents and outer spaces", () => {
  expect(normalizeText("  Ofuscação DE Dados ")).toBe("ofuscacao de dados");
  expect(normalizeText(null)).toBe("");
});

test("slugify keeps only letters, numbers and single hyphens", () => {
  expect(slugify(" O que é  isso? - Parte 2!")).toBe("o-que-e-isso-parte-2");
  expect(slugify("???")).toBe("");
});
