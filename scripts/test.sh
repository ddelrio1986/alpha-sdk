#!/usr/bin/env bash
set -euo pipefail

echo "🧪 Running pulseer-sdk test suite..."
npm test

echo ""
echo "📊 Generating coverage report..."
npm run test:coverage
echo "✅ Coverage report written to coverage/"
