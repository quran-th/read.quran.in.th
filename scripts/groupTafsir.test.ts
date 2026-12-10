// Run: npx tsx scripts/groupTafsir.test.ts
import assert from "node:assert/strict";
import { groupConsecutiveIdentical } from "../app/utils/groupTafsir";

type V = { n: number; t: string };
const run = (verses: V[]) => groupConsecutiveIdentical(verses, (v) => v.t).map((g) => g.map((v) => v.n));

assert.deepEqual(run([{ n: 1, t: "a" }, { n: 2, t: "b" }, { n: 3, t: "b" }, { n: 4, t: "c" }]), [[1], [2, 3], [4]], "consecutive identical");
assert.deepEqual(run([{ n: 1, t: "a" }, { n: 2, t: "b" }, { n: 3, t: "a" }]), [[1], [2], [3]], "non-consecutive identical");
assert.deepEqual(run([{ n: 7, t: "x" }]), [[7]], "single");
assert.deepEqual(run([]), [], "empty list");
assert.deepEqual(run([{ n: 1, t: " a  b\n" }, { n: 2, t: "a b" }, { n: 3, t: "a\tb " }]), [[1, 2, 3]], "whitespace variants");
assert.deepEqual(run([{ n: 1, t: "" }, { n: 2, t: "" }, { n: 3, t: "  " }]), [[1], [2], [3]], "blank never groups");

console.log("groupConsecutiveIdentical: all tests passed");
