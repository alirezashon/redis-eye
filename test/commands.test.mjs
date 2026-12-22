import assert from "node:assert/strict";
import { test } from "node:test";
import { commands, planCommand, suggestCommands } from "../dist/commands.mjs";

test("plans each advertised example and provides localized completion", () => {
  assert.equal(
    new Set(commands.map((command) => command.name)).size,
    commands.length,
  );
  for (const command of commands) {
    assert.match(command.name, /^[A-Z]+$/u);
    assert.ok(command.usage.startsWith(command.name));
    assert.equal(planCommand(command.example).args[0], command.name);
    for (const language of ["en", "fa", "ar"])
      assert.ok(command.description[language]);
  }
  assert.deepEqual(
    suggestCommands("   ge"),
    commands.filter(({ name }) => name.startsWith("GE")),
  );
  assert.deepEqual(
    suggestCommands("XRANGE key"),
    commands.filter(({ name }) => name === "XRANGE"),
  );
  assert.deepEqual(suggestCommands(""), commands);
  assert.deepEqual(suggestCommands("CONFIG"), []);
});

test("preserves key and field text and normalizes fixed command syntax", () => {
  assert.deepEqual(
    planCommand(
      String.raw` hmget "پرونده کاربر" 'some "field"' "quote\"slash\\path" '' `,
    ),
    {
      args: ["HMGET", "پرونده کاربر", 'some "field"', 'quote"slash\\path', ""],
      keyIndex: 1,
    },
  );
  assert.deepEqual(planCommand('memory usage "cache key" samples 20'), {
    args: ["MEMORY", "USAGE", "cache key", "SAMPLES", "20"],
    keyIndex: 2,
  });
  assert.deepEqual(planCommand("info MEMORY"), {
    args: ["INFO", "memory"],
    keyIndex: null,
  });
  assert.deepEqual(planCommand("ping\t"), { args: ["PING"], keyIndex: null });
});

test("rejects commands outside the allowlist and disallowed subcommands", () => {
  for (const command of [
    "SET key value",
    "GETDEL key",
    "GETEX key",
    'EVAL "return 1" 0',
    "FCALL some-function 0",
    "KEYS *",
    "SCAN 0",
    "RANDOMKEY",
    "AUTH secret",
    "HELLO 3",
    "SELECT 2",
    "QUIT",
    "SUBSCRIBE a",
    "CONFIG GET *",
    "CLIENT LIST",
    "MONITOR",
    "FLUSHDB",
    "GETALL key",
    "HGETALL key",
    "SMEMBERS key",
    "XREAD STREAMS key 0",
    "MEMORY DOCTOR key",
    "OBJECT HELP key",
    "INFO all",
    "INFO default",
    "INFO commandstats",
    "ZRANGE key 0 1 BYSCORE",
  ]) {
    assert.throws(() => planCommand(command), { code: "unsafe" }, command);
  }
});

test("rejects malformed syntax, control characters and extra or missing arguments", () => {
  for (const command of [
    "",
    " ",
    "GET",
    'GET ""',
    'GET "unfinished',
    'GET "key"extra',
    'GET un"quoted"',
    "GET un\\quoted",
    'GET "bad\\q"',
    "TIME\nGET key",
    'GET "key\x00"',
    "GET key\r",
    "PING payload",
    "INFO",
    "INFO MEMORY CPU",
    "DBSIZE 0",
    "EXISTS a b",
    "GEODIST key a",
    "MEMORY USAGE a SAMPLES",
    "XRANGE key - +",
    "XRANGE key example + COUNT 1",
    "LRANGE key 0 2.0",
    "LRANGE key 0 01",
  ]) {
    assert.throws(() => planCommand(command), { code: "syntax" }, command);
  }
});

test("checks bounded ranges, sampling, input and inspected fields", () => {
  for (const command of [
    "LRANGE key 0 -1",
    "LRANGE key 0 100",
    "LRANGE key -101 -1",
    "LINDEX key 10001",
    "GETRANGE key -10001 -9999",
    "GETRANGE key 0 4096",
    "ZREVRANGE key 0 -1",
    "SRANDMEMBER key -1",
    "SRANDMEMBER key 101",
    "HRANDFIELD key 101",
    "MEMORY USAGE key SAMPLES 0",
    "XRANGE key - + COUNT 0",
    "XREVRANGE key + - COUNT 101",
    `HMGET key ${"field ".repeat(17)}`,
    `GET ${"a".repeat(1025)}`,
    "a".repeat(8193),
  ]) {
    assert.throws(
      () => planCommand(command),
      { code: "limit" },
      command.slice(0, 60),
    );
  }
  for (const command of [
    "LRANGE key -100 -1",
    "LINDEX key -10000",
    "GETRANGE key 0 4095",
    "ZRANGE key 0 99 withscores",
    "SRANDMEMBER key 100",
    "MEMORY USAGE key SAMPLES 100",
    "XREVRANGE key + - COUNT 100",
    `HMGET key ${"field ".repeat(16)}`,
    `GET ${"a".repeat(1024)}`,
  ]) {
    assert.doesNotThrow(() => planCommand(command), command.slice(0, 60));
  }
});
