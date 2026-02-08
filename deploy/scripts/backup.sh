#!/bin/bash
#
# ITS Book Management System - Backup Script
#
# Usage: ./backup.sh
#
# This script creates backups of the PostgreSQL database and cover images.
# Old backups (older than 7 days) are automatically deleted.
#

set -euo pipefail

# ============================================================
# Configuration - Replace these placeholders with actual values
# ============================================================

# Database settings
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-its_bm}"
DB_USER="${DB_USER:-its_bm}"
# DB_PASSWORD should be set via environment variable or .pgpass

# Backup settings
BACKUP_DIR="${BACKUP_DIR:-/var/backups/its-bm}"
COVERS_DIR="${COVERS_DIR:-/var/lib/its-bm/covers}"
RETENTION_DAYS="${RETENTION_DAYS:-7}"

# ============================================================
# Script
# ============================================================

# Create timestamp
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
DATE_DIR=$(date +%Y%m%d)

# Create backup directory if it doesn't exist
DAILY_BACKUP_DIR="${BACKUP_DIR}/${DATE_DIR}"
mkdir -p "${DAILY_BACKUP_DIR}"

# Logging function
log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1"
}

log "Starting backup process..."

# ============================================================
# Database Backup
# ============================================================

DB_BACKUP_FILE="${DAILY_BACKUP_DIR}/db_${TIMESTAMP}.sql.gz"

log "Creating database backup: ${DB_BACKUP_FILE}"

pg_dump \
    -h "${DB_HOST}" \
    -p "${DB_PORT}" \
    -U "${DB_USER}" \
    -d "${DB_NAME}" \
    --no-password \
    --format=plain \
    --no-owner \
    --no-privileges \
    | gzip > "${DB_BACKUP_FILE}"

if [ $? -eq 0 ]; then
    log "Database backup completed successfully"
    log "Database backup size: $(du -h "${DB_BACKUP_FILE}" | cut -f1)"
else
    log "ERROR: Database backup failed"
    exit 1
fi

# ============================================================
# Cover Images Backup
# ============================================================

if [ -d "${COVERS_DIR}" ]; then
    COVERS_BACKUP_FILE="${DAILY_BACKUP_DIR}/covers_${TIMESTAMP}.tar.gz"

    log "Creating covers backup: ${COVERS_BACKUP_FILE}"

    tar -czf "${COVERS_BACKUP_FILE}" -C "$(dirname "${COVERS_DIR}")" "$(basename "${COVERS_DIR}")"

    if [ $? -eq 0 ]; then
        log "Covers backup completed successfully"
        log "Covers backup size: $(du -h "${COVERS_BACKUP_FILE}" | cut -f1)"
    else
        log "ERROR: Covers backup failed"
        exit 1
    fi
else
    log "WARNING: Covers directory not found: ${COVERS_DIR}"
fi

# ============================================================
# Cleanup Old Backups
# ============================================================

log "Cleaning up backups older than ${RETENTION_DAYS} days..."

# Find and delete old backup directories
find "${BACKUP_DIR}" -mindepth 1 -maxdepth 1 -type d -mtime +${RETENTION_DAYS} -exec rm -rf {} \;

# Also clean up any stray files in the backup root
find "${BACKUP_DIR}" -maxdepth 1 -type f -mtime +${RETENTION_DAYS} -delete

DELETED_COUNT=$(find "${BACKUP_DIR}" -mindepth 1 -maxdepth 1 -type d -mtime +${RETENTION_DAYS} 2>/dev/null | wc -l)
log "Cleanup completed"

# ============================================================
# Summary
# ============================================================

log "Backup process completed successfully"
log "Backup location: ${DAILY_BACKUP_DIR}"

# List backup directory contents
log "Current backups:"
ls -lh "${DAILY_BACKUP_DIR}"

exit 0
