# Operations

Start with a read-only Redis account and a private network. Use Redis ACLs and isolated databases for access control. Name filtering hides some common session and credential keys but cannot identify sensitive content in arbitrary values. Server metrics and `DBSIZE` extend beyond the prefix.

## Search and inspect

Use Exact match for a known key. Name and glob searches use incremental SCAN. Continue to the next page even if an intermediate page is empty. Value search reads up to 8 KiB per string. Soon means within one hour. The JSON preview preserves the original text for copying.

## Why is a key missing?

1. Run `PING` and `DBSIZE` in the same profile. A nonzero total can include keys outside your prefix.
2. Check `EXISTS` with the relative key name. With the prefix `store:`, use `cart:42` in Redis Eye and `store:cart:42` in redis-cli.
3. If the key exists, check `TTL` and `TYPE`. A short expiry can explain a disappearing result. For a hash, try `HGET` or `HMGET` instead of `GET`.

```sh
redis-cli --scan --pattern 'store:cart:*'
```

Explorer handles [SCAN](https://redis.io/docs/latest/commands/scan/) internally. In redis-cli, follow each returned cursor until it reaches zero. A changing dataset may yield duplicates.

## Opt in to edits

The standalone CLI enables edits only with `REDIS_EYE_WRITE=1` for its single profile or `writable: true` in a configuration file. Embedded use also requires `write: true` from the authorized identity. Limit edits to relative prefixes.

```ts
const profile = {
  id: "store",
  prefix: "store:",
  writable: true,
  writePrefixes: ["cart:"]
};
```

This example permits edits to `store:cart:42`. An empty `writePrefixes` denies all edits. Omitting it allows every otherwise eligible key. The console remains read-only.

Confirm the exact relative name. New strings use SET NX. Existing keys need a complete versioned snapshot. Updates use WATCH and a transaction. String replacements retain expiry. If PEXPIRETIME is unavailable, the version only distinguishes persistent from expiring. Deletion unlinks the key immediately. Never blindly retry an interrupted write. Refresh first.

## Limits and audit

Strings over 256 KiB, binary data, partial snapshots and streams are read-only. A connection has a 4 MiB response budget. One handler allows six active operations and up to 80 reads and 10 mutations per ten seconds. Apply host login limits separately.

History retains 100 recent mutation attempts in memory. Supply `audit(event)` for durable logging. Events contain time, profile, subject, operation, a short key fingerprint and outcome. An `unknownOutcome` calls for inspecting the key again. A failed audit sink cannot undo a write.

## Troubleshooting

- **401**. Check the dashboard password or host session. Use the username `admin` in CLI mode.
- **403**. Match the browser origin exactly and preserve origin and request headers in the proxy. Check write permissions and prefixes.
- **Empty results**. Check the profile, database, relative key name, filters and scan cursor. Verify with `PING` and `DBSIZE`.
- **Offline or ACL error**. Check the endpoint, TLS, credentials and allowed Redis commands from the Node host.
