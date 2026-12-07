#!/usr/bin/env bash
# Linux: run ./start-linux.sh (or: bash start-linux.sh) to start the website.
cd "$(dirname "$0")" && exec bash scripts/portable/launch.sh "$@"
