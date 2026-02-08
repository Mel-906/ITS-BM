import { describe, it, expect } from "vitest";
import {
  normalizeIsbn,
  isValidIsbn10,
  isValidIsbn13,
  validateIsbn,
} from "../lib/isbn";

describe("ISBN ユーティリティ", () => {
  describe("normalizeIsbn", () => {
    it("ハイフンを除去する", () => {
      expect(normalizeIsbn("978-4-297-13890-5")).toBe("9784297138905");
    });

    it("前後の空白を除去する", () => {
      expect(normalizeIsbn("  9784297138905  ")).toBe("9784297138905");
    });

    it("ハイフンなしはそのまま返す", () => {
      expect(normalizeIsbn("9784297138905")).toBe("9784297138905");
    });
  });

  describe("isValidIsbn10", () => {
    it("有効な ISBN-10 を受け入れる", () => {
      expect(isValidIsbn10("4873117437")).toBe(true);
    });

    it("チェックディジット X を受け入れる", () => {
      expect(isValidIsbn10("477415377X")).toBe(true);
    });

    it("小文字 x も受け入れる", () => {
      expect(isValidIsbn10("477415377x")).toBe(true);
    });

    it("不正なチェックディジットを拒否する", () => {
      expect(isValidIsbn10("4873117438")).toBe(false);
    });

    it("桁数が異なる場合は拒否する", () => {
      expect(isValidIsbn10("123456789")).toBe(false);
      expect(isValidIsbn10("12345678901")).toBe(false);
    });

    it("数字以外を含む場合は拒否する", () => {
      expect(isValidIsbn10("48731174ab")).toBe(false);
    });
  });

  describe("isValidIsbn13", () => {
    it("有効な ISBN-13 を受け入れる", () => {
      expect(isValidIsbn13("9784297138905")).toBe(true);
    });

    it("不正なチェックディジットを拒否する", () => {
      expect(isValidIsbn13("9784297138900")).toBe(false);
    });

    it("桁数が異なる場合は拒否する", () => {
      expect(isValidIsbn13("978429713890")).toBe(false);
      expect(isValidIsbn13("97842971389050")).toBe(false);
    });

    it("数字以外を含む場合は拒否する", () => {
      expect(isValidIsbn13("978429713890a")).toBe(false);
    });
  });

  describe("validateIsbn", () => {
    it("有効な ISBN-13 は null を返す", () => {
      expect(validateIsbn("9784297138905")).toBeNull();
    });

    it("有効な ISBN-10 は null を返す", () => {
      expect(validateIsbn("4873117437")).toBeNull();
    });

    it("ハイフン付き ISBN も検証できる", () => {
      expect(validateIsbn("978-4-297-13890-5")).toBeNull();
    });

    it("不正な ISBN-13 はエラーメッセージを返す", () => {
      const result = validateIsbn("9784297138900");
      expect(result).toContain("ISBN-13");
    });

    it("不正な ISBN-10 はエラーメッセージを返す", () => {
      const result = validateIsbn("4873117438");
      expect(result).toContain("ISBN-10");
    });

    it("桁数が合わない場合はエラーメッセージを返す", () => {
      const result = validateIsbn("12345");
      expect(result).toContain("10桁");
    });
  });
});
