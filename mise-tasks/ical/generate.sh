#!/usr/bin/env bash
#MISE description="MリーグとMトーナメントの日程を取得してiCalを生成する"

exec bun run src/fetcher.ts
