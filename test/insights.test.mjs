import assert from "node:assert/strict";
import test from "node:test";
import { describeValue, inferPatterns } from "../dist/insights.mjs";

test("groups key structures and ranks them using unique sample keys", () => {
  const keys = [
    "visits:10:status",
    "visits:12:status",
    "visits:10:status",
    "visits:14:status",
    "media/2788c48e-21e9-4702-a45e-65b33e0eab1c.jpg",
    "media/6509f4ac-a76f-47ce-8fc4-9f2da3344eee.jpg",
    "digest:1f2e3d4c5b6a7980",
    "digest:0a9b8c7d6e5f4321",
    "users/élodie/profile",
    "users/李/profile",
    "app:feature:enabled",
    "app:feature:version",
  ];
  const patterns = inferPatterns(keys);
  assert.deepEqual(patterns[0], {
    pattern: "visits:*:status",
    count: 3,
    example: keys[0],
  });
  for (const pattern of ["media/*.jpg", "digest:*", "users/*/profile"]) {
    assert.equal(patterns.find((entry) => entry.pattern === pattern).count, 2);
  }
  assert.ok(patterns.some(({ pattern }) => pattern === "app:feature:enabled"));
});

test("limits segmentation and signature work while grouping later numeric keys", () => {
  const deepKey = "a:".repeat(500) + "23";
  assert.deepEqual(inferPatterns([deepKey]), [
    { pattern: deepKey, count: 1, example: deepKey },
  ]);

  const longKeys = Array.from(
    { length: 1_990 },
    (_, index) => `prefix:${"x".repeat(950)}:${index}:a-a:b-b:c-c:d-d`,
  );
  const patterns = inferPatterns([
    ...longKeys,
    "items:1",
    "items:2",
    "items:3",
  ]);
  assert.equal(patterns.find(({ pattern }) => pattern === "items:*")?.count, 3);
});

test("escapes literal Redis glob syntax and limits results", () => {
  assert.deepEqual(inferPatterns(["ز:[*?]\\:4", "ز:[*?]\\:5"]), [
    { pattern: "ز:\\[\\*\\?\\]\\\\:*", count: 2, example: "ز:[*?]\\:4" },
  ]);
  assert.deepEqual(inferPatterns([]), []);
  assert.equal(
    inferPatterns(Array.from({ length: 40 }, (_, index) => `literal-${index}`))
      .length,
    24,
  );
  assert.deepEqual(inferPatterns([...Array(2000).fill("a"), "outside"]), [
    { pattern: "a", count: 1, example: "a" },
  ]);
});

test("describes nested JSON and preserves oversized numbers and original lexemes in previews", () => {
  const result = describeValue(
    '{"id":90071992547409931,"large":1e999,"negative":-0,"items":[{"a":true},null],"note":"a\\\"[b]"}',
  );
  assert.equal(result.format, "json");
  assert.equal(
    result.shape,
    '{ "id": number, "large": number, "negative": number, "items": [{ "a": boolean } | null], "note": string }',
  );
  assert.match(result.pretty, /"id": 90071992547409931/);
  assert.match(result.pretty, /"large": 1e999/);
  assert.match(result.pretty, /"negative": -0/);
  assert.match(result.pretty, /"note": "a\\"\[b\]"/);
  assert.deepEqual(
    describeValue(" [ { } , [ ] ] ").pretty,
    "[\n  {},\n  []\n]",
  );
});

test("classifies scalar and markup formats and bounds JSON work", () => {
  const formats = [
    ["2.5e44", "number"],
    ["TRUE", "boolean"],
    ["2026-12-05T12:00Z", "date"],
    ["2026-02-30", "text"],
    ["https://example.com/a", "url"],
    ["https://", "text"],
    ["<!DOCTYPE html><html></html>", "html"],
    ["<p>سلام</p>", "html"],
    ["<invoice><id>1</id></invoice>", "xml"],
    ["<invoice></wrong>", "text"],
    ['<?xml version="1.0"?><invoice/>', "xml"],
    ["{invalid}", "text"],
    ["سلام", "text"],
  ];
  for (const [input, format] of formats)
    assert.equal(describeValue(input).format, format, input);
  const deep = describeValue("[".repeat(300) + "0" + "]".repeat(300));
  assert.equal(deep.format, "json");
  assert.equal(deep.pretty, undefined);
  assert.deepEqual(describeValue("[" + " ".repeat(40_000) + "]"), {
    format: "json",
    shape: "[]",
  });
});

test("describes large UTF-8 JSON up to the byte limit without formatting it", () => {
  const previewLimit = '["' + "é".repeat(16_382) + '"]';
  assert.equal(
    describeValue(previewLimit).pretty,
    '[\n  "' + "é".repeat(16_382) + '"\n]',
  );
  assert.deepEqual(describeValue(previewLimit.replace('"]', 'é"]')), {
    format: "json",
    shape: "[string]",
  });
  const maxValue = '["' + "é".repeat(131_070) + '"]';
  assert.deepEqual(describeValue(maxValue), {
    format: "json",
    shape: "[string]",
  });
  assert.deepEqual(describeValue(maxValue.replace('"]', 'é"]')), {
    format: "text",
  });
  assert.deepEqual(describeValue(maxValue.slice(0, -1)), { format: "text" });

  const wide = Object.fromEntries(
    Array.from({ length: 8_000 }, (_, index) => [`field${index}`, index]),
  );
  const description = describeValue(JSON.stringify(wide));
  assert.equal(description.format, "json");
  assert.match(
    description.shape,
    /^\{ "field0": number, .*"field7": number, … \}$/,
  );
  assert.equal(description.pretty, undefined);
});
