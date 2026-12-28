#!/bin/bash
# Respaldo de la base de datos. Uso:
#   ./backup.sh             crea una copia y borra las de más de 14 días
#   ./backup.sh --verificar además la restaura en una base temporal y compara las ventas
# Cron diario a las 2:30 (crontab -e):
#   30 2 * * * /ruta/a/tribu-dulce/backup.sh >> /ruta/a/tribu-dulce/backups/backup.log 2>&1

set -Eeuo pipefail
umask 077 # las copias contienen datos de clientes: solo las lee su dueño

cd "$(dirname "$0")"

KEEP_DAYS=14
DIR="backups"
FILE="$DIR/tribu_$(date +%F_%H%M%S).dump"

in_db() { docker compose exec -T postgres sh -c "$1"; }

mkdir -p "$DIR"
trap 'rm -f "$FILE.tmp"; echo "ERROR: el respaldo del $(date) NO se completó" >&2' ERR

in_db 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > "$FILE.tmp"
# pg_restore --list falla si el archivo está vacío o cortado
in_db 'pg_restore --list' < "$FILE.tmp" > /dev/null
mv "$FILE.tmp" "$FILE"
echo "Respaldo creado: $FILE ($(du -h "$FILE" | cut -f1))"

if [ "${1:-}" = "--verificar" ]; then
  CHECK="restore_check"
  in_db "dropdb --if-exists -U \"\$POSTGRES_USER\" $CHECK && createdb -U \"\$POSTGRES_USER\" $CHECK"
  in_db "pg_restore -U \"\$POSTGRES_USER\" -d $CHECK --exit-on-error" < "$FILE"
  RESTORED=$(in_db "psql -U \"\$POSTGRES_USER\" -d $CHECK -tAc 'SELECT count(*) FROM sales'")
  CURRENT=$(in_db 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT count(*) FROM sales"')
  in_db "dropdb -U \"\$POSTGRES_USER\" $CHECK"
  echo "Restauración correcta: $RESTORED ventas en la copia, $CURRENT en la base actual"
fi

# Solo se borran copias viejas después de crear una buena
find "$DIR" -name 'tribu_*.dump' -mtime +$KEEP_DAYS -delete
