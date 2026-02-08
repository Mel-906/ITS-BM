#!/bin/bash
#
# ITS Book Management System - Deployment Script
#
# Usage: sudo ./deploy.sh [--no-restart]
#
# This script deploys built application files and restarts the service.
# Options:
#   --no-restart    Skip service restart (useful for initial deployment)
#

set -euo pipefail

# ============================================================
# Configuration
# ============================================================

SERVICE_USER="its-bm"
SERVICE_GROUP="its-bm"

APP_DIR="/opt/its-bm"
API_DEST="${APP_DIR}/api"
WEB_DEST="${APP_DIR}/web/dist"

# Source directories (relative to project root)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$(dirname "${SCRIPT_DIR}")")"
API_SRC="${PROJECT_ROOT}/apps/api/dist"
WEB_SRC="${PROJECT_ROOT}/apps/web/dist"

# Options
RESTART_SERVICE=true

# ============================================================
# Helper Functions
# ============================================================

log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1"
}

error() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] ERROR: $1" >&2
    exit 1
}

check_root() {
    if [ "$EUID" -ne 0 ]; then
        error "This script must be run as root (use sudo)"
    fi
}

# ============================================================
# Parse Arguments
# ============================================================

while [[ $# -gt 0 ]]; do
    case $1 in
        --no-restart)
            RESTART_SERVICE=false
            shift
            ;;
        *)
            error "Unknown option: $1"
            ;;
    esac
done

# ============================================================
# Main Deployment
# ============================================================

check_root

log "Starting ITS-BM deployment..."
log "Project root: ${PROJECT_ROOT}"

# ============================================================
# Validate Source Files
# ============================================================

log "Validating source files..."

if [ ! -d "${API_SRC}" ]; then
    error "API build not found: ${API_SRC}"
fi

if [ ! -d "${WEB_SRC}" ]; then
    error "Web build not found: ${WEB_SRC}"
fi

log "Source files validated"

# ============================================================
# Stop Service (if running and restart is enabled)
# ============================================================

if [ "${RESTART_SERVICE}" = true ]; then
    if systemctl is-active --quiet its-bm; then
        log "Stopping its-bm service..."
        systemctl stop its-bm
    fi
fi

# ============================================================
# Backup Current Deployment
# ============================================================

BACKUP_TIMESTAMP=$(date +%Y%m%d_%H%M%S)

if [ -d "${API_DEST}/dist" ]; then
    log "Backing up current API deployment..."
    mv "${API_DEST}/dist" "${API_DEST}/dist.backup.${BACKUP_TIMESTAMP}"
fi

# ============================================================
# Deploy API
# ============================================================

log "Deploying API..."

mkdir -p "${API_DEST}"

# Copy built files
cp -r "${API_SRC}" "${API_DEST}/dist"

# Copy package.json and other necessary files
if [ -f "${PROJECT_ROOT}/apps/api/package.json" ]; then
    cp "${PROJECT_ROOT}/apps/api/package.json" "${API_DEST}/"
fi

# Set ownership
chown -R root:${SERVICE_GROUP} "${API_DEST}"
chmod -R 755 "${API_DEST}"

log "API deployed successfully"

# ============================================================
# Deploy Web
# ============================================================

log "Deploying Web..."

# Remove old web files
if [ -d "${WEB_DEST}" ]; then
    rm -rf "${WEB_DEST}"
fi

mkdir -p "${WEB_DEST}"

# Copy built files
cp -r "${WEB_SRC}"/* "${WEB_DEST}/"

# Set ownership
chown -R root:${SERVICE_GROUP} "${WEB_DEST}"
chmod -R 755 "${WEB_DEST}"

log "Web deployed successfully"

# ============================================================
# Install/Update Dependencies (if needed)
# ============================================================

if [ -f "${API_DEST}/package.json" ]; then
    log "Checking for production dependencies..."

    cd "${API_DEST}"

    if [ -f "package-lock.json" ] || [ -f "pnpm-lock.yaml" ]; then
        log "Installing production dependencies..."

        if command -v pnpm &> /dev/null; then
            pnpm install --prod --frozen-lockfile 2>/dev/null || true
        elif command -v npm &> /dev/null; then
            npm ci --production 2>/dev/null || npm install --production
        fi
    fi
fi

# ============================================================
# Cleanup Old Backups
# ============================================================

log "Cleaning up old backups..."

# Keep only the 3 most recent backups
find "${API_DEST}" -maxdepth 1 -name "dist.backup.*" -type d | \
    sort -r | tail -n +4 | xargs -r rm -rf

# ============================================================
# Restart Service
# ============================================================

if [ "${RESTART_SERVICE}" = true ]; then
    log "Starting its-bm service..."
    systemctl start its-bm

    # Wait a moment and check status
    sleep 2

    if systemctl is-active --quiet its-bm; then
        log "Service started successfully"
    else
        log "WARNING: Service may not have started correctly"
        log "Check status with: systemctl status its-bm"
        log "Check logs with: journalctl -u its-bm -f"
    fi
fi

# ============================================================
# Summary
# ============================================================

log ""
log "============================================================"
log "Deployment Complete"
log "============================================================"
log ""
log "API deployed to: ${API_DEST}"
log "Web deployed to: ${WEB_DEST}"
log ""
log "Useful commands:"
log "  systemctl status its-bm     - Check service status"
log "  journalctl -u its-bm -f     - Follow service logs"
log "  tail -f /var/log/its-bm/*.log - View application logs"
log ""

exit 0
