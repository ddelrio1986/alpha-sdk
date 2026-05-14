#!/usr/bin/env bash
set -euo pipefail

echo "📚 Generating API documentation..."
npm run docs
echo "✅ TypeDoc output written to docs/api/"
