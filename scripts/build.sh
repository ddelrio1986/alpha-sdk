#!/usr/bin/env bash
set -euo pipefail

echo "🔨 Building pulseer-sdk..."
npm run clean
npm run build
echo "✅ Build complete. Output in dist/"
