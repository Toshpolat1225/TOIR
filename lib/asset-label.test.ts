// Run with: npm run test:unit
import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { assetInline } from "./asset-label.ts"

describe("assetInline", () => {
  it("name then inventory number", () => assert.equal(assetInline("Тепловоз ТЭМ2", "37017"), "Тепловоз ТЭМ2 · Инв. № 37017"))
  it("only the number, or only the name", () => {
    assert.equal(assetInline(null, "37017"), "Инв. № 37017")
    assert.equal(assetInline("Тепловоз", " "), "Тепловоз")
  })
  it("nothing known", () => assert.equal(assetInline("", ""), "—"))
})
