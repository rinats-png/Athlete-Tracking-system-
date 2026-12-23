#!/bin/bash
# vorschau.sh <arbeitsbaum> <bau> <port>
cd "$1"; exec npx vite preview --outDir "$2" --host 127.0.0.1 --port "$3" --strictPort
