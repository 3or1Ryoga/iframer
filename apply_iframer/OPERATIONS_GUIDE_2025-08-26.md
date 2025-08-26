### 運用レポート（2025-08-26）

このドキュメントは、本日までに実施した作業の要約と、今後の継続運用に向けたガイド（親サイト/子サイト、GAS運用）を記録したものです。

---

### 1. 今日までに実施したこと（要約）

- 環境修復
  - `.env.local` を dotenv 形式（KEY=VALUE）に修正し、`GOOGLE_CREDENTIALS_BASE64` を利用する指針を確立
  - `nginx/cors.conf` の `http` レベルに誤って置かれていた `location` 設定を排除し、再起動ループを解消
  - `docker-compose` にてフロント/プロキシが正常起動、`http://localhost:8080/health` が healthy を返すことを確認

- iframe デモ動作確認
  - 親HTML（`index.html` / `scripts/iframe-resize-demo.html`）で、子（Next.js）との postMessage による高さ調整を確認

- 応募フォームページの追加/表示
  - `frontend/src/app/apply/page.tsx` を作成し、`ApplicationForm` を表示
  - バリデーション循環依存エラー（yup.when 自己参照）を修正
  - useEffect の依存過多に起因する「Maximum update depth exceeded」を修正（依存をプロパティ単位に分解、shallow 比較導入）

- ドキュメント整備
  - `WHY_IT_WORKED_JA.md` を追加し、障害原因と対処を記録

---

### 2. 今後の実運用フロー（親サイト/子サイトの役割）

- 親サイト（顧客側の本サイト）
  - 役割: `<iframe>` で応募フォームを埋め込む。postMessage の `resize`（高さ調整）、`success`/`error`（送信結果）を受け取って UI に反映
  - 実装ポイント:
    - `<iframe src="https://apply.yourdomain.com/apply?job=123">` のように子サイトURLを指定
    - 親ページに postMessage リスナーを実装して高さ調整と結果反映
    - 親CSPで `frame-src`（または `child-src`）に子ドメインを許可、`X-Frame-Options: DENY` を避ける

- 子サイト（当プロジェクトの Next.js アプリ）
  - 役割: 応募フォームのUI、バリデーション、GAS連携、postMessage による親連携
  - 実装ポイント:
    - 埋め込み用ページ（例: `/apply`）を提供
    - `.env.local` に顧客の親オリジンを `NEXT_PUBLIC_ALLOWED_ORIGINS` で列挙
    - nginx の `cors.conf` にも必要に応じて許可オリジンを追加
    - 送信先 `NEXT_PUBLIC_GAS_API_URL` を各テナント/環境に合わせて管理

---

### 3. GAS（顧客ごとの運用方法）

- 基本方針
  - `apply_iframer/gas` の `.gs` をベースに、顧客ごとに GAS プロジェクトを作成して Web アプリとしてデプロイ
  - 顧客A/B/C でスプレッドシートや通知先が異なる場合は、各GASにスクリプトプロパティ（SHEET_ID、NOTIFICATION_EMAIL、許可オリジン など）を設定

- デプロイ手順（最短）
  1) `script.google.com` で新規プロジェクト → `.gs` ファイルを作成し、コード反映
  2) スクリプトプロパティに顧客固有値（Spreadsheet ID、通知メール、許可オリジン等）を設定
  3) デプロイ → 新しいデプロイ → 種類: Web アプリ → 実行ユーザ: 自分 → アクセス: 全員 → URL 発行
  4) 子サイトの `.env.local` に `NEXT_PUBLIC_GAS_API_URL` を設定（顧客ごとに環境を分ける）

- マルチテナント設計の例
  - URL パラメータ（`?tenant=foo`）でテナントを識別し、子サイトがテナント定義から GAS URL を選択
  - あるいは Vercel/環境変数でテナントごとにデプロイ/エイリアスを分ける

- セキュリティ要点
  - CORS ヘッダを GAS 応答に付与（`Access-Control-Allow-Origin` は運用ドメインのみに絞る）
  - スコープ（Gmail/Drive/Sheets）承認、エラーログの最小化、入力のサニタイズ

---

### 4. 推奨チェックリスト

- 親サイト
  - [ ] `<iframe>` で子URLを読み込める
  - [ ] postMessage `resize` を受けて高さ更新
  - [ ] `success`/`error` 受信でUI反映
  - [ ] CSP/ヘッダで子ドメインを許可

- 子サイト
  - [ ] `/apply` 等の埋め込みページを提供
  - [ ] `NEXT_PUBLIC_ALLOWED_ORIGINS` に親オリジンを設定
  - [ ] `NEXT_PUBLIC_GAS_API_URL` を設定
  - [ ] `http://localhost:8080/health` が healthy

- GAS
  - [ ] Webアプリとしてデプロイし、URL取得
  - [ ] スプレッドシートへの書き込み/通知テスト
  - [ ] CORS 設定と許可オリジンの確認

---

### 5. 既知のハマりどころ（再発防止）

- `.env.local` に JSON を直接貼らない（必ず Base64 で1行に）
- nginx の include コンテキストに注意（`http` レベルに `location` を置かない）
- CORS はオリジン完全一致（http/https、ホスト、ポート）
- react-hook-form の `formState` を useEffect 依存に丸ごと入れない
- yup の `.when('自分自身')` は循環依存になるので避ける

---

### 6. 次の一歩（推奨）

- 親HTMLでの埋め込み体験を先に固める（`/apply` を `<iframe>` で読み込み、高さと結果連携確認）
- その後、GASを本番URLで接続し、実際にシート書き込み/通知まで E2E を確認


