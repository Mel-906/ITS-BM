#!/bin/bash
#
# ITS Book Management System - Initial Setup Script
#
# Usage: sudo ./setup.sh
#
# This script performs the initial setup for deploying ITS-BM:
# - Creates the its-bm user and group
# - Creates required directories
# - Sets up permissions
# - Registers the systemd service
# - Creates Nginx configuration symlink
#

set -euo pipefail

# ============================================================
# Configuration
# ============================================================

SERVICE_USER="its-bm"
SERVICE_GROUP="its-bm"

APP_DIR="/opt/its-bm"
DATA_DIR="/var/lib/its-bm"
LOG_DIR="/var/log/its-bm"
CONFIG_DIR="/etc/its-bm"
BACKUP_DIR="/var/backups/its-bm"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEPLOY_DIR="$(dirname "${SCRIPT_DIR}")"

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
# Main Setup
# ============================================================

check_root

log "Starting ITS-BM initial setup..."

# ============================================================
# Create User and Group
# ============================================================

log "Creating service user and group..."

if ! getent group "${SERVICE_GROUP}" > /dev/null 2>&1; then
    groupadd --system "${SERVICE_GROUP}"
    log "Created group: ${SERVICE_GROUP}"
else
    log "Group already exists: ${SERVICE_GROUP}"
fi

if ! id "${SERVICE_USER}" > /dev/null 2>&1; then
    useradd \
        --system \
        --gid "${SERVICE_GROUP}" \
        --home-dir "${APP_DIR}" \
        --shell /usr/sbin/nologin \
        --comment "ITS Book Management System" \
        "${SERVICE_USER}"
    log "Created user: ${SERVICE_USER}"
else
    log "User already exists: ${SERVICE_USER}"
fi

# ============================================================
# Create Directories
# ============================================================

log "Creating directories..."

# Application directory
mkdir -p "${APP_DIR}/api"
mkdir -p "${APP_DIR}/web/dist"
log "Created: ${APP_DIR}"

# Data directory
mkdir -p "${DATA_DIR}/covers"
log "Created: ${DATA_DIR}"

# Log directory
mkdir -p "${LOG_DIR}"
log "Created: ${LOG_DIR}"

# Config directory
mkdir -p "${CONFIG_DIR}"
log "Created: ${CONFIG_DIR}"

# Backup directory
mkdir -p "${BACKUP_DIR}"
log "Created: ${BACKUP_DIR}"

# ============================================================
# Set Permissions
# ============================================================

log "Setting permissions..."

# Application directory (read-only for service)
chown -R root:${SERVICE_GROUP} "${APP_DIR}"
chmod -R 755 "${APP_DIR}"

# Data directory (read-write for service)
chown -R ${SERVICE_USER}:${SERVICE_GROUP} "${DATA_DIR}"
chmod -R 750 "${DATA_DIR}"

# Log directory (read-write for service)
chown -R ${SERVICE_USER}:${SERVICE_GROUP} "${LOG_DIR}"
chmod -R 750 "${LOG_DIR}"

# Config directory (read-only for service, contains secrets)
chown -R root:${SERVICE_GROUP} "${CONFIG_DIR}"
chmod 750 "${CONFIG_DIR}"

# Backup directory
chown -R root:${SERVICE_GROUP} "${BACKUP_DIR}"
chmod 750 "${BACKUP_DIR}"

log "Permissions set successfully"

# ============================================================
# Copy Environment Template
# ============================================================

if [ -f "${DEPLOY_DIR}/.env.example" ] && [ ! -f "${CONFIG_DIR}/.env" ]; then
    log "Copying environment template..."
    cp "${DEPLOY_DIR}/.env.example" "${CONFIG_DIR}/.env"
    chown root:${SERVICE_GROUP} "${CONFIG_DIR}/.env"
    chmod 640 "${CONFIG_DIR}/.env"
    log "Created: ${CONFIG_DIR}/.env (please edit with actual values)"
else
    log "Environment file already exists or template not found"
fi

# ============================================================
# Register systemd Service
# ============================================================

log "Registering systemd service..."

SYSTEMD_DIR="/etc/systemd/system"
SERVICE_FILE="${DEPLOY_DIR}/systemd/its-bm.service"

if [ -f "${SERVICE_FILE}" ]; then
    cp "${SERVICE_FILE}" "${SYSTEMD_DIR}/its-bm.service"
    chmod 644 "${SYSTEMD_DIR}/its-bm.service"

    systemctl daemon-reload
    systemctl enable its-bm.service

    log "systemd service registered and enabled"
else
    log "WARNING: Service file not found: ${SERVICE_FILE}"
fi

# ============================================================
# Setup Nginx Configuration
# ============================================================

log "Setting up Nginx configuration..."

NGINX_AVAILABLE="/etc/nginx/sites-available"
NGINX_ENABLED="/etc/nginx/sites-enabled"
NGINX_CONF="${DEPLOY_DIR}/nginx/its-bm.conf"

if [ -d "${NGINX_AVAILABLE}" ] && [ -f "${NGINX_CONF}" ]; then
    cp "${NGINX_CONF}" "${NGINX_AVAILABLE}/its-bm.conf"

    if [ ! -L "${NGINX_ENABLED}/its-bm.conf" ]; then
        ln -s "${NGINX_AVAILABLE}/its-bm.conf" "${NGINX_ENABLED}/its-bm.conf"
    fi

    log "Nginx configuration installed"
    log "NOTE: Edit ${NGINX_AVAILABLE}/its-bm.conf to set your domain"
    log "NOTE: Run 'nginx -t' to test configuration"
else
    log "WARNING: Nginx directories not found or config file missing"
fi

# ============================================================
# Setup logrotate
# ============================================================

log "Setting up logrotate..."

LOGROTATE_DIR="/etc/logrotate.d"
LOGROTATE_CONF="${DEPLOY_DIR}/logrotate/its-bm"

if [ -d "${LOGROTATE_DIR}" ] && [ -f "${LOGROTATE_CONF}" ]; then
    cp "${LOGROTATE_CONF}" "${LOGROTATE_DIR}/its-bm"
    chmod 644 "${LOGROTATE_DIR}/its-bm"
    log "logrotate configuration installed"
else
    log "WARNING: logrotate directory not found or config file missing"
fi

# ============================================================
# Setup Backup Cron Job
# ============================================================

log "Setting up backup cron job..."

BACKUP_SCRIPT="${DEPLOY_DIR}/scripts/backup.sh"
CRON_FILE="/etc/cron.d/its-bm-backup"

if [ -f "${BACKUP_SCRIPT}" ]; then
    cat > "${CRON_FILE}" << EOF
# ITS Book Management System - Daily Backup
# Runs at 3:00 AM daily
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/sbin:/bin:/usr/sbin:/usr/bin

0 3 * * * root ${BACKUP_SCRIPT} >> /var/log/its-bm/backup.log 2>&1
EOF
    chmod 644 "${CRON_FILE}"
    log "Backup cron job installed (runs daily at 3:00 AM)"
else
    log "WARNING: Backup script not found: ${BACKUP_SCRIPT}"
fi

# ============================================================
# Summary
# ============================================================

log ""
log "============================================================"
log "ITS-BM Initial Setup Complete"
log "============================================================"
log ""
log "Next steps:"
log "1. Edit ${CONFIG_DIR}/.env with your configuration"
log "2. Edit /etc/nginx/sites-available/its-bm.conf with your domain"
log "3. Obtain SSL certificate: certbot certonly --webroot -w /var/www/certbot -d your-domain.com"
log "4. Deploy application files using deploy.sh"
log "5. Start the service: systemctl start its-bm"
log "6. Reload Nginx: nginx -t && systemctl reload nginx"
log ""

exit 0
