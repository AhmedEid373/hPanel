#!/bin/bash
set -e

echo "==> Building frontend..."
cd "$(dirname "$0")/../frontend"
npm run build

echo "==> Building backend..."
cd ../backend
export PATH=$PATH:/usr/local/go/bin
go build -o panel .

echo "==> Done! Run: ./backend/panel"
