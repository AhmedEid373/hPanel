#!/bin/bash

# Start backend
echo "==> Starting backend on :8080..."
export PATH=$PATH:/usr/local/go/bin
cd "$(dirname "$0")/../backend"
go run . &
BACKEND_PID=$!

# Start frontend dev server
echo "==> Starting frontend dev server on :5173..."
cd ../frontend
npm run dev &
FRONTEND_PID=$!

trap "kill $BACKEND_PID $FRONTEND_PID" EXIT
wait
