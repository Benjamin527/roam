#!/bin/sh
set -eu
cd "$(dirname "$0")"
umask 077
out=${BACKUP_DIR:-"$HOME/roam-backups"}
mkdir -p "$out"
file=$(mktemp "$out/roam-$(date -u +%Y%m%d-%H%M%S)-XXXXXX")
trap 'rm -f "$file"' EXIT
docker compose exec -T roam node --input-type=module -e '
import {DatabaseSync} from "node:sqlite";
import {unlinkSync,createReadStream} from "node:fs";
import {pipeline} from "node:stream/promises";
import {randomUUID} from "node:crypto";
const f="/data/"+randomUUID()+".sqlite";
const db=new DatabaseSync("/data/roam.sqlite");
try {
  db.exec("PRAGMA busy_timeout=5000");
  db.prepare("VACUUM INTO ?").run(f);
  db.close();
  const check=new DatabaseSync(f,{readOnly:true});
  if(check.prepare("PRAGMA quick_check").get().quick_check!=="ok")throw Error("Invalid snapshot");
  check.close();
  await pipeline(createReadStream(f),process.stdout);
} finally { try{unlinkSync(f)}catch{} }
' > "$file"
test -s "$file"
mv "$file" "$file.sqlite"
trap - EXIT
printf '备份完成 %s.sqlite\n' "$file"
