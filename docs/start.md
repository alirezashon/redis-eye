# Quick start

Use Node.js 22.17 or later and a running Redis instance. For a tour without a server, [open the demo](../play/). It uses sample data in your browser.

## Install in your project

```sh
npm i @alirezashon/redis-eye
```

The full package name matters. The unscoped package is a different project. The CLI connects to `redis://127.0.0.1:6379/0` by default. Set `REDIS_URL` before starting to select a different server or database.

## Start the dashboard

Use a separate dashboard password of at least 12 characters. In PowerShell, the following commands generate one and display it once in your terminal. Keep it private.

```powershell
$env:REDIS_EYE_PASSWORD = node -p "require('node:crypto').randomBytes(24).toString('base64url')"
$env:REDIS_EYE_PASSWORD
npx --no-install redis-eye
```

In Bash, enter your own password at the hidden prompt.

```bash
read -rs -p 'Dashboard password: ' REDIS_EYE_PASSWORD
export REDIS_EYE_PASSWORD
npx --no-install redis-eye
```

Open [http://127.0.0.1:4312/redis](http://127.0.0.1:4312/redis). The username is `admin`. If the port is occupied, set `REDIS_EYE_PORT` and update the address. Stop with Ctrl+C.

## Check the connection

In Console, run these commands one at a time.

```text
PING
DBSIZE
```

Expect `PONG` followed by a key count for the entire selected database. A zero count means the connection works and the database is empty. Use Explorer to select a key. Open Overview to compare memory, throughput and latency.

## Inspect a shopping cart

Open the [sample store](../play/) and search for `cart:*`. Select `cart:42`. In Console, use [TYPE](commands/type/) to choose the right reader, then [GET](commands/get/) to see the JSON and [TTL](commands/ttl/) to check the remaining lifetime.

```text
TYPE cart:42
GET cart:42
TTL cart:42
```

The demo reports `string`, a cart with three items and `1800` seconds left. These sample values stay fixed. In your own database, run the commands separately and expect the lifetime to decrease.

## Change language or font

The menu remembers English, Persian or Arabic in this browser. To change the default for new visitors, configure the environment before starting.

```powershell
$env:REDIS_EYE_LANGUAGE = "fa"
$env:REDIS_EYE_RTL_FONT = "tanha"
```

Use `ar` for Arabic. Tanha is optional. Only Persian and Arabic pages request the local font when enabled. The package has no runtime dependencies. The web server and Redis endpoint run on your own infrastructure.
