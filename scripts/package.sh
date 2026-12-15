#!/bin/sh
set -eu
cd "$(dirname "$0")/.."

version=$(node -p "require('./manifest.json').version")
mkdir -p dist
archive="dist/X-Shield-$version.zip"
# Write a fresh archive so files removed since the previous build cannot linger.
out=$(mktemp -d dist/.build.XXXXXXXX)
zip -Xq "$out/extension.zip" manifest.json content.js Policy.md \
  _locales/*/messages.json core/*.js detectors/*.js data/catalog.js data/SOURCES.md \
  ui/*.js ui/*.css popup/*.html popup/*.js popup/*.css \
  images/logo/[0-9]*.png images/404cto.png images/verify/32.png images/dangerous/32.png
unzip -tq "$out/extension.zip"
mv "$out/extension.zip" "$archive"
rmdir "$out"
printf '%s\n' "$archive"
