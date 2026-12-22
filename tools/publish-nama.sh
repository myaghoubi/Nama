#!/usr/bin/env bash
# انتشار نسخهٔ مبهم‌شدهٔ همین نسخه در مخزن Nama (کلون محلی: NAMA_DIR، پیش‌فرض ../nama)
# پیام کامیت از changelog.json (ورودی نسخهٔ جاری) ساخته می‌شود تا تاریخچهٔ گیت Nama هم مفصل و خوانا باشد.
set -euo pipefail
NAMA_DIR="${NAMA_DIR:-../nama}"
VER=$(node -p "require('./version.json').version")
# بالاترین سطح مبهم‌سازی به javascript-obfuscator نیاز دارد؛ اگر نبود نصبش کن (در node_modules محلی، خارج از گیت)
node -e "require(process.env.JO_DIR||'javascript-obfuscator')" 2>/dev/null || npm i javascript-obfuscator --no-save --no-audit --no-fund
node tools/obfuscate.mjs
MSG_FILE=$(node tools/changelog-msg.mjs "$VER")
find "$NAMA_DIR" -mindepth 1 -maxdepth 1 ! -name .git ! -name README.md -exec rm -rf {} +
cp -a dist-nama/. "$NAMA_DIR"/
cd "$NAMA_DIR"
git add -A
if git diff --cached --quiet; then echo "تغییری برای انتشار نیست"; rm -f "$MSG_FILE"; exit 0; fi
git commit -q -F "$MSG_FILE"
rm -f "$MSG_FILE"
git fetch -q origin main
git merge-base --is-ancestor origin/main HEAD || git rebase origin/main
git push -q origin HEAD:main
git ls-remote --heads origin main
