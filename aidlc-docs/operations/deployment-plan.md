# Deployment Plan

Nothing is deployed yet: the project runs with `docker compose up` on one computer. This plan says how to put it on a server for the shop. Addresses that end in `.example` are placeholders.

## Environments

| | Local | Staging | Production |
|---|---|---|---|
| Purpose | Development and demos | Try a release before the shop gets it | The shop's daily work |
| Address | `http://localhost:8080` | `https://staging.boipara.example` | `https://desk.boipara.example` |
| Data | Demo people and orders | Demo people and orders | Real data, never copied to the other two |
| Starts from | The code | Images of the release | The same images that passed on staging |
| Postman file | `local` | `staging` | `production`, reading only |

## What runs

One server with Docker Compose is enough for one shop. It runs the three containers of `docker-compose.yml`:

- **web**: nginx with the screens; it forwards `/api/` to the api container.
- **api**: NestJS. Run **one** copy, because it counts failed sign-ins in memory.
- **db**: PostgreSQL 17 on a volume, reachable only from the api container.

A reverse proxy on the server holds the HTTPS certificate, sends port 80 to 443 and forwards to the web container. Only ports 80 and 443 are open to the internet.

## Settings

| Setting | Staging and production |
|---|---|
| `POSTGRES_PASSWORD` | Long and random, different in each environment |
| `JWT_SECRET` | Long and random, for example from `openssl rand -base64 48`; different in each environment |
| `COOKIE_SECURE` | `true`, because the site runs on HTTPS |
| `CORS_ORIGINS` | The address of the site |
| `SEED_PASSWORD` | Staging only |
| `VERSION` | The release, for example `1.0.0` |

They are kept in a password manager and in `.env` on the server, readable only by the account that runs Docker. They are never committed.

`docker-compose.yml` falls back to local values when a setting is missing, and its api container loads demo data into an empty database. Both are right for a demo and wrong for production. This file on the server, `compose.server.yml`, changes that:

```yaml
services:
  db:
    restart: unless-stopped
    environment:
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?}

  api:
    image: registry.example/boipara-api:${VERSION:?}
    build: !reset null
    restart: unless-stopped
    # No demo data. On staging, leave this line out.
    command: ['sh', '-c', 'node dist/database/migrate.js && node dist/main.js']
    environment:
      PGPASSWORD: ${POSTGRES_PASSWORD:?}
      JWT_SECRET: ${JWT_SECRET:?}
      CORS_ORIGINS: ${CORS_ORIGINS:?}
      COOKIE_SECURE: 'true'
    ports: !reset []

  web:
    image: registry.example/boipara-web:${VERSION:?}
    build: !reset null
    restart: unless-stopped
    ports: !override
      - '127.0.0.1:8080:8080'
```

`!reset` and `!override` need Docker Compose 2.24.4 or newer.

## Release

1. Merge to `main`. Continue only when CI is green: lint, all tests on Node 20 and 22, and the containers start.
2. Tag the commit, build the api and web images, and push them to the registry with that version.
3. **Staging:** set `VERSION`, then run the start command below. Run the Postman collection with the staging environment, and walk through the leave approval and book fair stories in the browser.
4. **Production:** choose a time when the shop is closed. Make a backup (below), set `VERSION`, and run the same command.
5. Check: `/api/v1/health` answers `{"status":"ok","database":"up"}`, the owner can sign in, and the logs show no errors for 15 minutes.

```bash
docker compose -f docker-compose.yml -f compose.server.yml pull
docker compose -f docker-compose.yml -f compose.server.yml up -d --wait
```

The api container applies new migrations before it starts. If one fails, the API does not start; go to **Going back**.

### The first time in production

The database starts empty, and only an owner can add employees. Add the first owner once, from the server. The password is typed, so it does not stay in the shell history:

```bash
read -rp 'Name: ' OWNER_NAME; read -rp 'Email: ' OWNER_EMAIL; read -rsp 'Password: ' OWNER_PASSWORD
export OWNER_NAME OWNER_EMAIL OWNER_PASSWORD
docker compose -f docker-compose.yml -f compose.server.yml exec -T \
  -e OWNER_NAME -e OWNER_EMAIL -e OWNER_PASSWORD api node - <<'JS'
const { openDatabase } = require('/app/dist/database/database');
const { employees } = require('/app/dist/database/schema');
const { hash, argon2id } = require('/app/node_modules/argon2');
(async () => {
  const { OWNER_NAME: name, OWNER_EMAIL, OWNER_PASSWORD: password } = process.env;
  if (!name || !OWNER_EMAIL || password.length < 10) throw new Error('Name, email and 10 characters are needed');
  const { db, close } = openDatabase(process.env.DATABASE_URL);
  if ((await db.$count(employees)) > 0) throw new Error('There are employees already');
  const passwordHash = await hash(password, { type: argon2id });
  const email = OWNER_EMAIL.trim().toLowerCase();
  const createdAt = new Date();
  await db.insert(employees).values({ name, email, role: 'owner', department: 'Management', passwordHash, createdAt });
  await close();
  console.log('Owner added');
})().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
JS
unset OWNER_NAME OWNER_EMAIL OWNER_PASSWORD
```

The owner then signs in and adds everyone else.

## Backup and restore

- **Every night, and before every release:** a dump of the database, encrypted and copied to another place. Keep 14 daily and 6 monthly ones. A dump holds personal data, so only the owner and the person who runs the server may open it.
- **Every three months:** restore the newest dump into an empty database and sign in, to prove that it works.
- **At worst** a day of work is lost, and a restore should take under an hour. The owner agrees to both before the first release.

```bash
docker compose exec -T db pg_dump -U boipara -Fc boipara > "boipara-$(date +%F).dump"
docker compose exec -T db pg_restore -U boipara -d boipara --clean --if-exists < boipara-2026-12-23.dump
```

Stop the api container before a restore and start it after.

## Going back

1. Set `VERSION` to the last good release and run the start command. This is enough when the release had no migration, or when the old code still works with the new tables.
2. Otherwise stop the api, restore the dump made before the release, then do step 1. Work saved after the release is lost, so tell the shop first.

Migrations only go forward. To keep step 1 possible, a release adds columns and tables; a later release removes the old ones.

## Watching it

| What | How | Act when |
|---|---|---|
| The site is up | An outside check on `https://desk.boipara.example/api/v1/health` every minute | It fails 3 times in a row |
| Errors | The api container writes JSON logs with a request id and no names, emails or phone numbers | A 500 appears |
| Disk | The volume of the database and the logs; Docker keeps at most 5 files of 10 MB for each container | It is 80% full |
| Backups | The newest dump | It is older than 26 hours |
| Certificate | The reverse proxy renews it | It ends within 14 days |

A person who reports a problem gives the `request_id` from the error; the same id is in the logs.

## Before the first release

- [ ] The server, the domain name, the image registry and the person who runs the server are chosen.
- [ ] Docker's log rotation is set (`max-size` 10m, `max-file` 5).
- [ ] The settings above are new and random; none is a local value from `.env.example`.
- [ ] The three images start on staging, and the Postman collection passes there.
- [ ] A backup was restored once.
- [ ] The owner agrees who may see employee and leave data, and for how long it is kept.
