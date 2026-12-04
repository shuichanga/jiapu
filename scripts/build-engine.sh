#!/usr/bin/env bash
# EdgeOne Pages 构建期脚本：拉取排版引擎私有仓 → 构建引擎 → 产物并入前端 dist/genealogy/
# 凭证来自 EdgeOne 环境变量 GITHUB_ENGINE_TOKEN（只读、仅授权 ZPPaiBan），不落代码
set -e

ROOT_DIR="$(pwd)"
ENGINE_DIR=/tmp/engine

# 1. 拉取引擎（浅克隆）
rm -rf "$ENGINE_DIR"
git clone --depth 1 "https://x-access-token:${GITHUB_ENGINE_TOKEN}@github.com/shuichanga/ZPPaiBan.git" "$ENGINE_DIR"

# 2. 构建引擎
cd "$ENGINE_DIR"
if [ -f package-lock.json ]; then
  npm ci
else
  npm install
fi
npm run build

# 3. 回到前端根目录，构建 jiapu
cd "$ROOT_DIR"
npm run build

# 4. 引擎产物并入前端产物
mkdir -p dist/genealogy
cp -r "$ENGINE_DIR"/dist/* dist/genealogy/

echo "engine dist merged into dist/genealogy/"
