#!/usr/bin/env bash
# FIXERR MUSIC: two-session concurrency test (LOCAL STACK ONLY).
# Proves row locks in create_order: two simultaneous exclusive purchases of the same
# beat, and two simultaneous purchases of the last unit of a variant -> exactly one wins.
# COMMITS data to the local database; run `npx supabase db reset` afterwards.
set -u
DB="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
case "$DB" in *127.0.0.1*|*localhost*) ;; *) echo "refusing: local database only"; exit 2;; esac

psql "$DB" -q -v ON_ERROR_STOP=1 <<'SQL'
insert into auth.users (id, email, email_confirmed_at, aud, role) values
  ('99999999-0000-4000-8000-000000000001', 'conc1@example.test', now(), 'authenticated', 'authenticated'),
  ('99999999-0000-4000-8000-000000000002', 'conc2@example.test', now(), 'authenticated', 'authenticated')
on conflict do nothing;
update public.inventory set quantity = 1 where variant_id = '00000000-0000-4000-a000-000000000512';
SQL

order_sql() { # $1 number, $2 user, $3 kind
  if [ "$3" = beat ]; then
    items='[{"kind":"beat","ref_id":"00000000-0000-4000-a000-000000000402","license_id":"00000000-0000-4000-a000-000000000305","unit_usd_cents":49999,"quantity":1}]'; total=49999
  else
    items='[{"kind":"product","ref_id":"00000000-0000-4000-a000-000000000512","unit_usd_cents":3000,"quantity":1}]'; total=3000
  fi
  cat <<SQL
begin;
set local role service_role;
select public.create_order('{"number":"$1","user_id":"$2","email":"c@example.test","customer_name":"Conc","fulfillment":"pickup","currency":"USD","subtotal_usd_cents":$total,"discount_usd_cents":0,"shipping_usd_cents":0,"total_usd_cents":$total,"total_cents":$total,"items":$items}'::jsonb) ->> 'status';
select pg_sleep(2);
commit;
SQL
}

run_pair() { # $1 kind
  order_sql "$2" 99999999-0000-4000-8000-000000000001 "$1" | psql "$DB" -At > "$TMPDIR_/s1.out" 2>&1 & p1=$!
  sleep 0.5
  order_sql "$3" 99999999-0000-4000-8000-000000000002 "$1" | psql "$DB" -At > "$TMPDIR_/s2.out" 2>&1 & p2=$!
  wait $p1; wait $p2
  ok=$(cat "$TMPDIR_"/s1.out "$TMPDIR_"/s2.out | grep -c '^awaiting_payment$')
  rej=$(cat "$TMPDIR_"/s1.out "$TMPDIR_"/s2.out | grep -cE "$4")
  echo "[$1] session1: $(tr '\n' ' ' < "$TMPDIR_/s1.out")"
  echo "[$1] session2: $(tr '\n' ' ' < "$TMPDIR_/s2.out")"
  if [ "$ok" = 1 ] && [ "$rej" = 1 ]; then echo "PASS: concurrent $1 purchase -> exactly one succeeded"; else echo "FAIL: concurrent $1 purchase (ok=$ok rejected=$rej)"; FAILED=1; fi
}

TMPDIR_=$(mktemp -d); FAILED=0
run_pair beat    FX-2612-C0000001 FX-2612-C0000002 'beat_unavailable'
run_pair product FX-2612-C0000003 FX-2612-C0000004 'out_of_stock'
rm -rf "$TMPDIR_"
exit $FAILED
