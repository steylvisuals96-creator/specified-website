#!/usr/bin/env bash
# Start een eigen tijdelijke database; gebruikt nooit DATABASE_URL of productie.
set -euo pipefail
export LC_ALL="${LC_ALL:-C}"
cd "$(dirname "$0")/.."
node --experimental-strip-types --test tests/statistiek.test.ts
testmap="$(mktemp -d /private/tmp/specified-statistiektest.XXXXXX)"
cleanup() {
  pg_ctl -D "$testmap/data" -m immediate stop >/dev/null 2>&1 || true
  python3 - "$testmap" <<'PY'
import shutil, sys
from pathlib import Path
p = Path(sys.argv[1])
if p.parent == Path('/private/tmp') and p.name.startswith('specified-statistiektest.'):
    shutil.rmtree(p)
PY
}
trap cleanup EXIT
initdb -D "$testmap/data" -A trust --no-locale --encoding=UTF8 >/dev/null
pg_ctl -D "$testmap/data" -l "$testmap/log" -o "-k $testmap -h '' -p 55440" start >/dev/null
psql -X -q -h "$testmap" -p 55440 -d postgres -v ON_ERROR_STOP=1 \
  -f tests/revisies-bootstrap.sql \
  -f tests/statistieken-bootstrap.sql \
  -f supabase/migrations/20261115_01_beheer_schema.sql \
  -f supabase/migrations/20261115_03_rolfuncties_naar_privaat.sql \
  -f supabase/migrations/20261123_01_tweestap_in_rls.sql \
  -f supabase/migrations/20261126_02_tweestap_verplicht_in_rls.sql \
  -f supabase/migrations/20261206_01_leads.sql \
  -f supabase/migrations/20261207_01_leads_toestemming.sql \
  -f supabase/migrations/20261208_02_lead_dossier.sql \
  -f supabase/migrations/20261208_03_statistieken.sql \
  -f supabase/migrations/20261208_04_herkomstvraag.sql \
  -f tests/statistieken.sql
