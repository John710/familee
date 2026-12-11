/**
 * Familee - the archive search matching: exact beats prefix beats substring
 * beats subsequence, and Cyrillic queries match case-insensitively.
 */

import assert from "node:assert/strict";
import test from "node:test";

import { bestScore, matchesQuery, normalizeQuery, scoreMatch } from "@/lib/search";

test("scoreMatch ranks exact, prefix, substring and subsequence in that order", () => {
    assert.equal(scoreMatch("Ivanov", "ivanov"), 0);
    assert.equal(scoreMatch("Ivanova", "ivanov"), 1);
    assert.equal(scoreMatch("Petr Ivanov", "ivanov"), 2);
    assert.equal(scoreMatch("Ilyin VAnov", "ivanov"), 3);
    assert.equal(scoreMatch("Sidorov", "ivanov"), null);
});

test("matching is case-insensitive, including Cyrillic", () => {
    assert.equal(scoreMatch("ИВАНОВ", "иванов"), 0);
    assert.equal(scoreMatch("Мой Дом", "дом"), 2);
    assert.equal(matchesQuery("Страница", "стра"), true);
});

test("an empty query matches nothing", () => {
    assert.equal(scoreMatch("anything", ""), null);
    assert.equal(scoreMatch("anything", "   "), null);
    assert.equal(matchesQuery("anything", ""), false);
});

test("bestScore takes the best field", () => {
    assert.equal(bestScore(["nothing here", "Ivanov"], "ivanov"), 0);
    assert.equal(bestScore(["nothing", "Petr Ivanov"], "ivanov"), 2);
    assert.equal(bestScore(["nothing"], "ivanov"), null);
});

test("normalizeQuery trims and lowercases", () => {
    assert.equal(normalizeQuery("  Ivanov "), "ivanov");
});
