#!/bin/sh
set -e

mkdir -p /app/public/cards /app/docs/prompts
chown -R nextjs:nodejs /app/public/cards /app/legacy /app/prisma /app/docs

npx prisma migrate deploy
su-exec nextjs npx prisma db seed
exec su-exec nextjs node server.js
