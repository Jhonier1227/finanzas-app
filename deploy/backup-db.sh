#!/usr/bin/env bash
# Backup semanal de la base de datos (RNF-07).
# Instalación en el PC viejo:
#   chmod +x ~/finanzas-app/deploy/backup-db.sh
#   crontab -e  →  0 3 * * 0  /home/stiven/finanzas-app/deploy/backup-db.sh
# (domingo 3 AM; copias en ~/finanzas-backups/, conserva las últimas 8)
set -euo pipefail

DB_PATH="/home/stiven/finanzas-app-data/finanzas.db"
BACKUP_DIR="/home/stiven/finanzas-backups"
STAMP="$(date +%Y%m%d-%H%M%S)"

mkdir -p "$BACKUP_DIR"

# Verificar que la base de datos existe
if [[ ! -f "$DB_PATH" ]]; then
  echo "ERROR: Base de datos no encontrada en $DB_PATH" >&2
  exit 1
fi

# Verificar integridad antes de copiar
if ! sqlite3 "$DB_PATH" "PRAGMA integrity_check;" | grep -q "ok"; then
  echo "ERROR: Integridad de la BD comprometida" >&2
  exit 1
fi

# .backup de sqlite3 hace una copia consistente aunque la app esté corriendo
sqlite3 "$DB_PATH" ".backup '$BACKUP_DIR/finanzas.db.$(date +%F)'"

# Conserva solo las últimas 8 copias
ls -t "$BACKUP_DIR"/finanzas.db.* 2>/dev/null | tail -n +9 | xargs -r rm -f

echo "Backup creado: $BACKUP_DIR/finanzas.db.$(date +%F)"
