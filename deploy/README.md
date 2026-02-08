# ITS Book Management System - デプロイガイド

本ドキュメントでは、ITS Book Management System（ITS-BM）のサーバーへのデプロイ手順を説明します。

## 目次

1. [前提条件](#前提条件)
2. [初回セットアップ手順](#初回セットアップ手順)
3. [更新デプロイ手順](#更新デプロイ手順)
4. [バックアップ・リストア手順](#バックアップリストア手順)
5. [トラブルシューティング](#トラブルシューティング)

---

## 前提条件

### システム要件

- **OS**: Ubuntu 22.04 LTS 以降（または同等のLinuxディストリビューション）
- **CPU**: 2コア以上
- **RAM**: 2GB以上
- **ディスク**: 20GB以上

### 必要なソフトウェア

以下のソフトウェアが事前にインストールされている必要があります：

| ソフトウェア | バージョン | 用途 |
|-------------|-----------|------|
| Node.js | 20.x LTS | APIサーバー実行 |
| PostgreSQL | 15.x | データベース |
| Nginx | 1.18+ | リバースプロキシ |
| Certbot | 最新版 | SSL証明書取得 |

#### インストールコマンド例

```bash
# Node.js (NodeSource)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# PostgreSQL
sudo apt-get install -y postgresql postgresql-contrib

# Nginx
sudo apt-get install -y nginx

# Certbot
sudo apt-get install -y certbot python3-certbot-nginx
```

### ネットワーク要件

- ポート 80 (HTTP) と 443 (HTTPS) が外部からアクセス可能
- ドメイン名が設定済み（DNS Aレコード）

---

## 初回セットアップ手順

### 1. データベースの準備

```bash
# PostgreSQLに接続
sudo -u postgres psql

# データベースとユーザーを作成
CREATE USER its_bm WITH PASSWORD 'your_secure_password';
CREATE DATABASE its_bm OWNER its_bm;
GRANT ALL PRIVILEGES ON DATABASE its_bm TO its_bm;
\q
```

### 2. デプロイファイルの配置

```bash
# リポジトリをクローンまたはファイルを転送
git clone https://github.com/your-org/its-bm.git /tmp/its-bm-deploy

# または、ビルド済みファイルを転送
scp -r ./deploy user@server:/tmp/its-bm-deploy/
```

### 3. セットアップスクリプトの実行

```bash
# スクリプトに実行権限を付与
chmod +x /tmp/its-bm-deploy/deploy/scripts/*.sh

# 初回セットアップを実行
sudo /tmp/its-bm-deploy/deploy/scripts/setup.sh
```

このスクリプトにより以下が自動的に行われます：
- `its-bm` ユーザー/グループの作成
- 必要なディレクトリの作成と権限設定
- systemdサービスの登録
- Nginx設定のインストール
- logrotate設定のインストール
- バックアップcronジョブの設定

### 4. 環境変数の設定

```bash
# 環境変数ファイルを編集
sudo nano /etc/its-bm/.env
```

`.env.example` を参考に、以下の値を設定してください：

- `DATABASE_URL`: PostgreSQLの接続URL
- `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`: Discord OAuth設定
- `JWT_SECRET`: 十分に長いランダムな文字列
- その他必要な設定

### 5. SSL証明書の取得

```bash
# Certbotでワイルドカード以外のSSL証明書を取得
sudo certbot certonly --webroot -w /var/www/certbot -d bm.example.com

# 自動更新の確認
sudo certbot renew --dry-run
```

### 6. Nginx設定の調整

```bash
# ドメイン名を実際の値に変更
sudo nano /etc/nginx/sites-available/its-bm.conf

# 設定をテスト
sudo nginx -t

# Nginxを再起動
sudo systemctl reload nginx
```

### 7. アプリケーションのビルドとデプロイ

開発環境でビルドを実行：

```bash
# 依存関係のインストール
pnpm install

# API・Webのビルド
pnpm build
```

サーバーにビルドファイルを転送後、デプロイスクリプトを実行：

```bash
sudo /path/to/deploy/scripts/deploy.sh
```

### 8. サービスの起動と確認

```bash
# サービス起動
sudo systemctl start its-bm

# ステータス確認
sudo systemctl status its-bm

# ログ確認
sudo journalctl -u its-bm -f
```

### 9. 動作確認

```bash
# APIヘルスチェック
curl https://bm.example.com/api/health

# Webアプリケーションにアクセス
# ブラウザで https://bm.example.com を開く
```

---

## 更新デプロイ手順

### 1. ビルドの実行

開発環境で：

```bash
git pull origin main
pnpm install
pnpm build
```

### 2. ビルドファイルの転送

```bash
# ビルドファイルをサーバーに転送
rsync -avz --delete apps/api/dist/ user@server:/tmp/its-bm-update/apps/api/dist/
rsync -avz --delete apps/web/dist/ user@server:/tmp/its-bm-update/apps/web/dist/
```

### 3. デプロイスクリプトの実行

サーバーで：

```bash
sudo /path/to/deploy/scripts/deploy.sh
```

このスクリプトは以下を行います：
- 現在のデプロイをバックアップ
- 新しいファイルをコピー
- systemdサービスを再起動

### 4. 確認

```bash
# サービスステータス確認
sudo systemctl status its-bm

# ログで起動を確認
sudo tail -f /var/log/its-bm/api.log
```

---

## バックアップ・リストア手順

### 自動バックアップ

セットアップスクリプトにより、毎日3:00にバックアップが自動実行されます。

- バックアップ先: `/var/backups/its-bm/`
- 保持期間: 7日間

### 手動バックアップ

```bash
sudo /path/to/deploy/scripts/backup.sh
```

### バックアップ内容

各バックアップディレクトリには以下が含まれます：
- `db_YYYYMMDD_HHMMSS.sql.gz`: PostgreSQLダンプ
- `covers_YYYYMMDD_HHMMSS.tar.gz`: 表紙画像アーカイブ

### リストア手順

#### データベースのリストア

```bash
# サービス停止
sudo systemctl stop its-bm

# データベースをリストア
gunzip -c /var/backups/its-bm/20240101/db_20240101_030000.sql.gz | \
  sudo -u postgres psql its_bm

# サービス再開
sudo systemctl start its-bm
```

#### 表紙画像のリストア

```bash
# 現在のファイルをバックアップ
sudo mv /var/lib/its-bm/covers /var/lib/its-bm/covers.old

# リストア
sudo tar -xzf /var/backups/its-bm/20240101/covers_20240101_030000.tar.gz \
  -C /var/lib/its-bm/

# 権限設定
sudo chown -R its-bm:its-bm /var/lib/its-bm/covers
```

---

## トラブルシューティング

### サービスが起動しない

```bash
# 詳細なエラーログを確認
sudo journalctl -u its-bm -n 100 --no-pager

# 設定ファイルの権限を確認
ls -la /etc/its-bm/.env

# Node.jsが正しくインストールされているか確認
node --version
```

よくある原因：
- 環境変数の設定ミス（`/etc/its-bm/.env`）
- データベース接続エラー
- ポートが既に使用されている

### 502 Bad Gateway

Nginxが502エラーを返す場合：

```bash
# APIサービスが動作しているか確認
sudo systemctl status its-bm

# ポートがリッスンされているか確認
sudo ss -tlnp | grep 3000

# Nginxエラーログを確認
sudo tail -f /var/log/nginx/its-bm.error.log
```

### SSL証明書の問題

```bash
# 証明書の有効期限を確認
sudo certbot certificates

# 証明書を手動で更新
sudo certbot renew

# Nginxを再起動
sudo systemctl reload nginx
```

### データベース接続エラー

```bash
# PostgreSQLが動作しているか確認
sudo systemctl status postgresql

# 接続テスト
psql -h localhost -U its_bm -d its_bm

# PostgreSQL認証設定を確認
sudo cat /etc/postgresql/15/main/pg_hba.conf
```

### ディスク容量不足

```bash
# ディスク使用量を確認
df -h

# 大きなファイルを探す
sudo du -sh /var/log/its-bm/*
sudo du -sh /var/lib/its-bm/covers

# 古いバックアップを手動削除
sudo rm -rf /var/backups/its-bm/20230101
```

### ログの確認方法

```bash
# APIサーバーログ
sudo tail -f /var/log/its-bm/api.log
sudo tail -f /var/log/its-bm/api-error.log

# systemdジャーナル
sudo journalctl -u its-bm -f

# Nginxログ
sudo tail -f /var/log/nginx/its-bm.access.log
sudo tail -f /var/log/nginx/its-bm.error.log

# バックアップログ
sudo tail -f /var/log/its-bm/backup.log
```

---

## ディレクトリ構成

```
/opt/its-bm/              # アプリケーション
├── api/                  # APIサーバー
│   ├── dist/            # コンパイル済みJS
│   └── package.json
└── web/
    └── dist/            # ビルド済みフロントエンド

/var/lib/its-bm/          # データ
└── covers/              # 表紙画像

/var/log/its-bm/          # ログ
├── api.log
├── api-error.log
└── backup.log

/etc/its-bm/              # 設定
└── .env                 # 環境変数

/var/backups/its-bm/      # バックアップ
└── YYYYMMDD/
    ├── db_*.sql.gz
    └── covers_*.tar.gz
```

---

## 関連ファイル

| ファイル | 説明 |
|---------|------|
| `/etc/systemd/system/its-bm.service` | systemdサービス定義 |
| `/etc/nginx/sites-available/its-bm.conf` | Nginx設定 |
| `/etc/logrotate.d/its-bm` | ログローテーション設定 |
| `/etc/cron.d/its-bm-backup` | バックアップcronジョブ |
