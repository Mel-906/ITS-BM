# インフラ設計

## サーバー構成

```
┌─────────────────────────────────────────────────────────────────────┐
│                         Proxmox 環境                                │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌─────────────────────────────┐    ┌─────────────────────────────┐ │
│  │  VM: ITS-BM Server          │    │  VM: PostgreSQL Server      │ │
│  │  Ubuntu 24.04 LTS           │    │  Ubuntu 24.04 LTS           │ │
│  │                             │    │                             │ │
│  │  - Nginx                    │    │  - PostgreSQL 16            │ │
│  │  - Node.js 20 LTS           │    │  - pg_dump (バックアップ)    │ │
│  │  - ITS-BM API (systemd)     │    │                             │ │
│  │  - 表紙画像ストレージ        │    │                             │ │
│  │                             │    │                             │ │
│  └─────────────────────────────┘    └─────────────────────────────┘ │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

---

## ディレクトリ構成（サーバー）

```
/opt/its-bm/                    # アプリケーション
├── api/                        # API サーバー
│   ├── dist/                   # ビルド済み JS
│   ├── node_modules/
│   └── package.json
└── web/                        # Web アプリ（ビルド済み）
    └── dist/
        ├── index.html
        ├── assets/
        └── ...

/var/lib/its-bm/                # データ
└── covers/                     # 表紙画像
    ├── a1b2c3d4.jpg
    └── ...

/var/log/its-bm/                # ログ
├── access.log
├── app.log
└── error.log

/etc/its-bm/                    # 設定
└── .env                        # 環境変数
```

---

## 環境変数

### `/etc/its-bm/.env`

```env
# ===== Database =====
DATABASE_URL=postgresql://its_bm:password@192.168.x.x:5432/its_bm

# ===== Discord OAuth =====
DISCORD_CLIENT_ID=your_client_id
DISCORD_CLIENT_SECRET=your_client_secret
DISCORD_REDIRECT_URI=https://bm.example.com/auth/discord/callback

# ===== JWT =====
JWT_SECRET=your_jwt_secret_key
JWT_EXPIRES_IN=7d

# ===== API =====
API_KEY=your_api_key_for_discord_bot
ADMIN_USER_IDS=123456789012345678,987654321098765432
ADMIN_ROLE_NAMES=管理者,Admin

# ===== Server =====
PORT=3000
NODE_ENV=production
LOG_LEVEL=info
LOG_DIR=/var/log/its-bm

# ===== Storage =====
COVERS_DIR=/var/lib/its-bm/covers

# ===== External API =====
OPENBD_API_URL=https://api.openbd.jp/v1
```

---

## systemd サービス

### `/etc/systemd/system/its-bm.service`

```ini
[Unit]
Description=ITS-BM API Server
After=network.target

[Service]
Type=simple
User=its-bm
Group=its-bm
WorkingDirectory=/opt/its-bm/api
EnvironmentFile=/etc/its-bm/.env
ExecStart=/usr/bin/node dist/main.js
Restart=on-failure
RestartSec=10

# Security
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/var/lib/its-bm /var/log/its-bm

# Logging
StandardOutput=append:/var/log/its-bm/app.log
StandardError=append:/var/log/its-bm/error.log

[Install]
WantedBy=multi-user.target
```

### サービス管理コマンド

```bash
# 起動
sudo systemctl start its-bm

# 停止
sudo systemctl stop its-bm

# 再起動
sudo systemctl restart its-bm

# 状態確認
sudo systemctl status its-bm

# ログ確認
sudo journalctl -u its-bm -f

# 自動起動有効化
sudo systemctl enable its-bm
```

---

## Nginx 設定

### `/etc/nginx/sites-available/its-bm`

```nginx
server {
    listen 80;
    server_name bm.example.com;

    # HTTPS へリダイレクト
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name bm.example.com;

    # SSL 証明書（Let's Encrypt）
    ssl_certificate /etc/letsencrypt/live/bm.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/bm.example.com/privkey.pem;

    # SSL 設定
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256;
    ssl_prefer_server_ciphers off;

    # アクセスログ
    access_log /var/log/its-bm/access.log;

    # API
    location /api/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Auth
    location /auth/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Web アプリ（静的ファイル）
    location / {
        root /opt/its-bm/web/dist;
        try_files $uri $uri/ /index.html;

        # キャッシュ設定
        location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2)$ {
            expires 1y;
            add_header Cache-Control "public, immutable";
        }
    }

    # 表紙画像
    location /covers/ {
        alias /var/lib/its-bm/covers/;
        expires 7d;
        add_header Cache-Control "public";
    }
}
```

---

## PostgreSQL 設定

### データベース作成

```sql
-- ユーザー作成
CREATE USER its_bm WITH PASSWORD 'your_password';

-- データベース作成
CREATE DATABASE its_bm OWNER its_bm;

-- 拡張機能
\c its_bm
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
```

### 接続許可（`pg_hba.conf`）

```
# ITS-BM サーバーからの接続を許可
host    its_bm    its_bm    192.168.x.x/32    scram-sha-256
```

### リモート接続（`postgresql.conf`）

```
listen_addresses = '*'
```

---

## バックアップ

### バックアップスクリプト

`/opt/its-bm-backup/backup.sh`:

```bash
#!/bin/bash

BACKUP_DIR="/var/backups/its-bm"
DATE=$(date +%Y%m%d_%H%M%S)
RETENTION_DAYS=7

# ディレクトリ作成
mkdir -p $BACKUP_DIR

# データベースダンプ
PGPASSWORD="your_password" pg_dump \
  -h 192.168.x.x \
  -U its_bm \
  -d its_bm \
  -F c \
  -f "$BACKUP_DIR/its_bm_$DATE.dump"

# 表紙画像のバックアップ
tar -czf "$BACKUP_DIR/covers_$DATE.tar.gz" /var/lib/its-bm/covers/

# 古いバックアップの削除
find $BACKUP_DIR -name "its_bm_*.dump" -mtime +$RETENTION_DAYS -delete
find $BACKUP_DIR -name "covers_*.tar.gz" -mtime +$RETENTION_DAYS -delete

echo "Backup completed: $DATE"
```

### cron 設定

```bash
# 毎日 3:00 にバックアップ
0 3 * * * /opt/its-bm-backup/backup.sh >> /var/log/its-bm/backup.log 2>&1
```

### リストア手順

```bash
# データベースのリストア
pg_restore -h 192.168.x.x -U its_bm -d its_bm -c its_bm_YYYYMMDD.dump

# 表紙画像のリストア
tar -xzf covers_YYYYMMDD.tar.gz -C /
```

---

## ログローテーション

### `/etc/logrotate.d/its-bm`

```
/var/log/its-bm/*.log {
    daily
    rotate 14
    compress
    delaycompress
    missingok
    notifempty
    create 640 its-bm its-bm
    postrotate
        systemctl reload its-bm > /dev/null 2>&1 || true
    endscript
}
```

---

## デプロイ手順

### 初回セットアップ

```bash
# 1. ユーザー作成
sudo useradd -r -s /bin/false its-bm

# 2. ディレクトリ作成
sudo mkdir -p /opt/its-bm/{api,web}
sudo mkdir -p /var/lib/its-bm/covers
sudo mkdir -p /var/log/its-bm
sudo mkdir -p /etc/its-bm

# 3. 権限設定
sudo chown -R its-bm:its-bm /opt/its-bm
sudo chown -R its-bm:its-bm /var/lib/its-bm
sudo chown -R its-bm:its-bm /var/log/its-bm

# 4. 環境変数ファイル作成
sudo vim /etc/its-bm/.env

# 5. アプリケーションデプロイ
sudo cp -r api/dist/* /opt/its-bm/api/
sudo cp -r web/dist/* /opt/its-bm/web/

# 6. systemd サービス登録
sudo cp its-bm.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable its-bm
sudo systemctl start its-bm

# 7. Nginx 設定
sudo cp its-bm.nginx /etc/nginx/sites-available/its-bm
sudo ln -s /etc/nginx/sites-available/its-bm /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### 更新デプロイ

```bash
# 1. ビルド済みファイルを転送
scp -r api/dist/* server:/opt/its-bm/api/
scp -r web/dist/* server:/opt/its-bm/web/

# 2. サービス再起動
ssh server "sudo systemctl restart its-bm"
```

---

## 監視

### ヘルスチェック

```bash
# API ヘルスチェック
curl -f http://localhost:3000/api/health || echo "API is down"
```

### 簡易監視スクリプト

```bash
#!/bin/bash
if ! curl -sf http://localhost:3000/api/health > /dev/null; then
    systemctl restart its-bm
    echo "ITS-BM restarted at $(date)" >> /var/log/its-bm/watchdog.log
fi
```

cron で定期実行:

```bash
*/5 * * * * /opt/its-bm-backup/healthcheck.sh
```
