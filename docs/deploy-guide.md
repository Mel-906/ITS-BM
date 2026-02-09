# デプロイ手順書

Docker がインストール済みの Linux 環境に ITS Book Management System をデプロイする全手順。

---

## 前提条件

- Ubuntu 22.04 LTS 以降（他の Linux でも可）
- Docker Engine + Docker Compose v2 がインストール済み
- Git がインストール済み
- ポート 80（または任意のポート）が空いていること

---

## 1. リポジトリの取得

```bash
cd /opt
git clone https://github.com/Mel-906/ITS-BM.git its-bm
cd its-bm
```

---

## 2. 環境変数の設定

テンプレートから `.env` を作成します。

```bash
cp .env.docker .env
```

`.env` を編集して以下の値を設定します。

```bash
vi .env
```

### 必須項目

```dotenv
# PostgreSQL パスワード（任意の文字列）
POSTGRES_PASSWORD=ここに安全なパスワードを設定

# JWT シークレット（以下のコマンドで生成）
#   openssl rand -base64 64
JWT_SECRET=ここに生成した文字列を設定
```

### Discord OAuth（Web ログインを使う場合）

Discord Developer Portal (https://discord.com/developers/applications) でアプリを作成し、以下を設定します。

```dotenv
DISCORD_CLIENT_ID=あなたのクライアントID
DISCORD_CLIENT_SECRET=あなたのクライアントシークレット
DISCORD_REDIRECT_URI=http://your-domain.com/auth/callback
```

### API Key（Discord Bot 連携を使う場合）

```bash
# API Key を生成
openssl rand -hex 32
```

```dotenv
API_KEY=生成した値を設定
```

### 管理者設定

```dotenv
# 管理者の Discord ユーザー ID（カンマ区切りで複数指定可）
ADMIN_USER_IDS=123456789012345678

# 管理者ロール名（カンマ区切り）
ADMIN_ROLE_NAMES=Admin
```

### ポート設定

```dotenv
# ホスト側の公開ポート（デフォルト: 80）
HOST_PORT=80
```

---

## 3. ビルドと起動

```bash
docker compose up -d --build
```

このコマンドで以下が自動実行されます:

1. **db** — PostgreSQL 16 コンテナを起動
2. **migrate** — DB マイグレーション実行（テーブル作成）
3. **api** — API サーバーをビルド・起動（ポート 3000）
4. **web** — Web フロントエンドをビルドし Nginx で配信（ポート 80）

初回ビルドには数分かかります。

---

## 4. 起動確認

### コンテナの状態確認

```bash
docker compose ps
```

4つのサービスすべてが `Up (healthy)` または `Exited (0)`（migrate のみ）であれば正常です。

```
NAME          STATUS
db            Up (healthy)
migrate       Exited (0)
api           Up (healthy)
web           Up
```

### ヘルスチェック

```bash
curl http://localhost/health
```

```json
{"status":"ok","timestamp":"2026-02-09T..."}
```

### ログの確認

```bash
# 全サービスのログ
docker compose logs

# API のログのみ（リアルタイム追跡）
docker compose logs -f api

# Web（Nginx）のログのみ
docker compose logs -f web
```

---

## 5. 動作確認が完了したら

ブラウザで `http://<サーバーIP>` にアクセスし、Web UI が表示されることを確認します。

---

## 運用コマンド

### 停止

```bash
docker compose down
```

### 再起動

```bash
docker compose restart
```

### コードを更新してデプロイ

```bash
cd /opt/its-bm
git pull
docker compose up -d --build
```

### DB のデータを保持したまま再ビルド

```bash
docker compose down
docker compose up -d --build
```

`pgdata` ボリュームにデータが保存されているため、コンテナを削除してもデータは消えません。

### データを含めて完全リセット

```bash
docker compose down -v
docker compose up -d --build
```

`-v` でボリュームも削除されるため、**DB データがすべて消えます**。

---

## バックアップと復元

### DB バックアップ

```bash
docker compose exec db pg_dump -U its_bm its_bm | gzip > backup_$(date +%Y%m%d).sql.gz
```

### DB 復元

```bash
gunzip -c backup_20260209.sql.gz | docker compose exec -T db psql -U its_bm its_bm
```

### 表紙画像のバックアップ

```bash
docker compose cp api:/var/lib/its-bm/covers ./covers_backup
```

---

## HTTPS 対応（本番環境）

本番で HTTPS を使う場合、ホスト側にリバースプロキシ（Nginx/Caddy 等）を立てるのが最も簡単です。

### 例: ホスト側の Nginx + Let's Encrypt

```bash
# Nginx と Certbot をインストール
apt install -y nginx certbot python3-certbot-nginx

# docker-compose.yml の HOST_PORT をローカルのみに変更
# .env で HOST_PORT=127.0.0.1:8080 に設定
```

`/etc/nginx/sites-available/its-bm.conf`:

```nginx
server {
    listen 80;
    server_name bm.example.com;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
# 有効化
ln -s /etc/nginx/sites-available/its-bm.conf /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx

# SSL 証明書の取得
certbot --nginx -d bm.example.com
```

---

## トラブルシューティング

### コンテナが起動しない

```bash
# 詳細ログを確認
docker compose logs api
docker compose logs db
```

### DB 接続エラー

```bash
# DB コンテナが起動しているか確認
docker compose ps db

# DB コンテナに直接接続
docker compose exec db psql -U its_bm -d its_bm
```

### マイグレーションの再実行

```bash
docker compose run --rm migrate
```

### ビルドキャッシュのクリア

```bash
docker compose build --no-cache
docker compose up -d
```

### ポートが既に使われている

```bash
# 80 番ポートを使っているプロセスを確認
ss -tlnp | grep :80

# .env で別のポートに変更
HOST_PORT=8080
```

---

## アーキテクチャ

```
                    ┌─────────────────────────────────────┐
                    │         Docker Network               │
  :80               │  (its-bm-net)                        │
  ─────────►  ┌─────┴──────┐    ┌──────┐    ┌──────────┐  │
  ブラウザ    │ web (Nginx) ├───►│  api ├───►│ db       │  │
              │  :80        │    │ :3000│    │ Postgres │  │
              │             │    │      │    │ :5432    │  │
              │ - SPA 配信  │    │ Hono │    │          │  │
              │ - API proxy │    │      │    │ pgdata   │  │
              └─────────────┘    └──────┘    └──────────┘  │
                                   │                       │
                              covers volume                │
                    └─────────────────────────────────────┘
```

| サービス | 役割 | イメージ |
|---------|------|---------|
| db | PostgreSQL データベース | `postgres:16-alpine` |
| migrate | DB マイグレーション（起動時に1回実行） | API Dockerfile `migrate` ステージ |
| api | Hono API サーバー | API Dockerfile `production` ステージ |
| web | Nginx (SPA 配信 + API リバースプロキシ) | Web Dockerfile + `nginx:1.25-alpine` |
