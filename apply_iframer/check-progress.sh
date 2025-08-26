#!/bin/bash

echo "=== 求人応募システム開発 進捗状況 $(date +%Y/%m/%d' '%H:%M) ==="
echo ""

# フェーズごとの進捗チェック
echo "📊 フェーズ別進捗"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Phase 1
if [ -d "frontend" ] && [ -f "frontend/package.json" ]; then
    echo "✅ フェーズ1: Next.jsセットアップ完了"
else
    echo "🔄 フェーズ1: 基盤構築中..."
fi

# Phase 2
if [ -d "frontend/components" ] && [ "$(ls -A frontend/components 2>/dev/null)" ]; then
    echo "🔄 フェーズ2: フロントエンド開発中..."
else
    echo "⏳ フェーズ2: 待機中"
fi

# Phase 3
if [ -d "gas" ] && [ "$(ls -A gas/*.js 2>/dev/null)" ]; then
    echo "🔄 フェーズ3: バックエンド開発中..."
else
    echo "⏳ フェーズ3: 待機中"
fi

echo ""
echo "👥 Worker状態"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Worker状態チェック
for i in 1 2 3; do
    if [ -f "../tmp/worker${i}_done.txt" ]; then
        echo "Worker${i}: ✅ タスク完了（次タスク待機中）"
    else
        echo "Worker${i}: 🔄 作業中"
    fi
done

echo ""
echo "📁 成果物状況"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# ディレクトリ存在チェック
[ -d "frontend" ] && echo "✅ frontend/ ディレクトリ" || echo "❌ frontend/ ディレクトリ"
[ -d "gas" ] && echo "✅ gas/ ディレクトリ" || echo "❌ gas/ ディレクトリ"
[ -d "test-data" ] && echo "✅ test-data/ ディレクトリ" || echo "❌ test-data/ ディレクトリ"
[ -d "docs" ] && echo "✅ docs/ ディレクトリ" || echo "❌ docs/ ディレクトリ"

# ファイル数カウント
if [ -d "frontend/components" ]; then
    COMPONENT_COUNT=$(find frontend/components -name "*.tsx" 2>/dev/null | wc -l)
    echo "📦 コンポーネント数: ${COMPONENT_COUNT}個"
fi

if [ -d "gas" ]; then
    GAS_COUNT=$(find gas -name "*.js" 2>/dev/null | wc -l)
    echo "📜 GASスクリプト数: ${GAS_COUNT}個"
fi

echo ""
echo "⚠️  ブロッカー/警告"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# 環境変数チェック
if [ -f "frontend/.env.local" ]; then
    echo "✅ .env.local 設定済み"
else
    echo "⚠️  .env.local が未設定です"
fi

# パッケージインストール状態
if [ -d "frontend/node_modules" ]; then
    echo "✅ 依存パッケージインストール済み"
else
    echo "⚠️  npm install が必要です"
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "詳細は MASTER_TASKS.md を参照してください"