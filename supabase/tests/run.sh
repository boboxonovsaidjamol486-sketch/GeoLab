#!/usr/bin/env bash
# Lokal sinov: bir marta toza baza tayyorlanadi (shim + migratsiyalar + yordamchilar), har bir test fayli
# uning NUSXASIDA (template) ishlaydi: testlar bir-biriga ta'sir qilmaydi.
# Ishlatish: su postgres -c "bash supabase/tests/run.sh"   (PostgreSQL 15+ va psql kerak)
set -euo pipefail
BASE=geolab_base
DIR="$(cd "$(dirname "$0")/.." && pwd)"
PSQL="psql -v ON_ERROR_STOP=1 -q -X"
psql -X -q -c "drop database if exists $BASE" -c "create database $BASE" postgres
$PSQL -d $BASE -f "$DIR/tests/00_supabase_shim.sql"
for f in "$DIR"/migrations/*.sql; do echo "migratsiya: $(basename "$f")"; $PSQL -d $BASE -f "$f"; done
$PSQL -d $BASE -f "$DIR/tests/helpers.sql"
for t in "$DIR"/tests/*.test.sql; do
  DB="geolab_t_$(basename "$t" .test.sql)"
  psql -X -q -c "drop database if exists $DB" -c "create database $DB template $BASE" postgres
  $PSQL -d "$DB" -f "$t"
  psql -X -q -c "drop database $DB" postgres
done
