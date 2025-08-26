### なぜうまくいったのか（原因と対処のまとめ）

このプロジェクトが正常起動するまでに発生していた問題は、主に以下の2点でした。

- ① `.env.local` の形式不備（dotenv ではなく JSON を直接貼り付けていた）
- ② nginx の設定ファイルにおける文法不整合（`http` コンテキストに `location` ブロックを定義）

それぞれの原因・対処・検証結果を以下に整理します。

### ① `.env.local` の形式不備

– 症状
- `docker-compose up -d` 実行時に以下のエラーが発生：
  - `failed to read .../frontend/.env.local: line 3: unexpected character "\"" in variable name "\"client_email\": ..."`

– 原因
- `docker-compose.yml` では `frontend/.env.local` を `env_file` として読み込みます。`env_file` は dotenv 形式（`KEY=VALUE`）のみが有効ですが、ファイル内に JSON（例：サービスアカウントの `client_email` 等）がそのまま貼られていたため、パースに失敗しました。

– 対処
- `.env.local` を正しい dotenv 形式に置き換えました（必要に応じて既存ファイルをバックアップ）。
- JSON を扱う必要がある場合は、JSONそのものを貼るのではなく、Base64 文字列にして `GOOGLE_CREDENTIALS_BASE64` に格納します。

例（今回の最小構成）:
```env
NODE_ENV=development
PORT=3000
NEXT_PUBLIC_ALLOWED_ORIGINS=http://localhost:3000,http://localhost:8080,http://127.0.0.1:3000
NEXT_PUBLIC_IFRAME_DOMAIN=http://localhost:3000
NEXT_PUBLIC_GAS_API_URL=http://localhost:3000/api/mock
GOOGLE_CREDENTIALS_BASE64=e30=
```

– 検証
- 再度 `docker-compose up -d` を実行 → フロントエンドのビルド・起動が正常に進みました。

### ② nginx 設定の文法不整合

– 症状
- フロントは起動するが、`nginx` コンテナが再起動を繰り返す（`Restarting`）。`/health` が安定しない。

– 原因
- `nginx/nginx.conf` は `http` コンテキストで `cors.conf` を `include` していますが、`cors.conf` 内に `location` ブロックが定義されていました。`location` は `server`（または `location`）コンテキストでのみ有効で、`http` コンテキスト直下には置けないため、起動時に構文エラーとなっていました。

– 対処
- `nginx/cors.conf` から `location ~* ^.+\.(OPTIONS)$ { ... }` ブロックを削除し、`http` レベルで有効な `map` と `add_header` のみ残しました。
-（必要であれば）`OPTIONS` の個別ハンドリングは `nginx.conf` の `server {}` 内に定義してください。

– 検証
- `docker-compose restart nginx` 後、`docker ps` で `apply_iframer-nginx-1` が `Up` となることを確認。
- `curl http://localhost:8080/health` → `healthy` を確認。

### 追加メモ（再発防止と補足）

- dotenv と JSON の取り扱い
  - `.env.local` は必ず `KEY=VALUE` 形式で記述してください。
  - JSON 資材はそのまま貼り付けず、Base64 にして `GOOGLE_CREDENTIALS_BASE64` 等で扱うのが安全です。

- nginx のインクルード設計
  - `nginx.conf` で `http` レベルに `cors.conf` を `include` する場合、`cors.conf` 内には `map` や `add_header` など `http` レベルで有効なディレクティブのみを置きます。
  - `location` や `proxy_pass` 等は `server {}` 内に配置してください。必要であれば `server` 用の別ファイルを作り、`server` ブロック内で `include` する構成に分離すると安全です。

- docker-compose の警告
  - `version: '3.8'` に関する「obsolete」警告は Compose V2 では一般的な注意で、現状は動作に影響しません。静音化したい場合は `version` 行を削除しても構いません。

### 最終確認ポイント

- アプリ: `http://localhost:3000`
- 代理（nginx）: `http://localhost:8080/health` → `healthy`
- デモページ: `scripts/iframe-resize-demo.html`（iframe 自動リサイズ・postMessage 動作の可視化）

以上の対応により、`frontend`/`nginx` の双方が正常起動し、ローカルデモが可能になりました。


