#!/bin/sh
set -eu
: "${FIXTURES:?isolated test packages directory}"
: "${PG_BIN:?PostgreSQL 17 bin directory}"
dir=$(mktemp -d /private/tmp/snaptrip-local.XXXXXXXX)
chmod 700 "$dir"
trap 'if test -s "$dir/data/postmaster.pid"; then "$PG_BIN/pg_ctl" -D "$dir/data" -m fast -w stop; fi; case "$dir" in /private/tmp/snaptrip-local.????????) rm -rf "$dir";; esac' EXIT
"$PG_BIN/initdb" --no-locale -E UTF8 -U companion -A trust -D "$dir/data" >/dev/null
"$PG_BIN/pg_ctl" -D "$dir/data" -l "$dir/log" -o "-p 54963 -k $dir -c listen_addresses='' -c unix_socket_permissions=0700" -w start
git show 5a4aeb3a6815c554e33de4219bae84b6c90c9e01:prisma/schema.prisma > "$dir/base.prisma"
node_modules/.bin/prisma migrate diff --from-empty --to-schema "$dir/base.prisma" --script > "$dir/schema.sql"
cat prisma/migrations/20261230220000_companion/migration.sql >> "$dir/schema.sql"
SOCKET="$dir" node --import "$FIXTURES/node_modules/tsx/dist/loader.mjs" tests/companion/journeys.mjs "$@"
