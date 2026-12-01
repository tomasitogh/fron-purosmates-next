#!/usr/bin/env bash
# Chequeos de higiene del repo (corre en CI y se puede correr local).
# Falla si hay archivos que no deberían estar versionados, marcas de conflicto
# de git sin resolver o algo que parece una credencial.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
status=0

# 1. Archivos basura: scripts de parcheo sueltos, borradores, backups, .DS_Store, .env reales.
junk=$(git ls-files | grep -E '(^|/)(patch_[^/]*\.py|scratch[^/]*|[^/]*\.(backup|bak|orig|rej|tsbuildinfo)|\.DS_Store|\.env(\.(local|production|development))?)$' || true)
if [ -n "$junk" ]; then
  echo "::error::Archivos que no deberían estar en el repo (borralos o sumalos a .gitignore):"
  echo "$junk"
  status=1
fi

# 2. Marcas de conflicto de merge sin resolver.
conflicts=$(git grep -nIE '^(<<<<<<<|>>>>>>>) ' -- ':!*.md' || true)
if [ -n "$conflicts" ]; then
  echo "::error::Hay marcas de conflicto de git sin resolver:"
  echo "$conflicts"
  status=1
fi

# 3. Credenciales pegadas en el código (patrones de alta certeza).
secrets=$(git grep -nIE -e '-----BEGIN [A-Z ]*PRIVATE KEY-----' \
  -e '\b(sk|rk)_live_[A-Za-z0-9]{16,}' \
  -e '\bAKIA[0-9A-Z]{16}\b' \
  -e '\bre_[A-Za-z0-9]{8}_[A-Za-z0-9]{16,}' \
  -e '\bAPP_USR-[0-9]{10,}-' \
  -- ':!scripts/ci/check-repo.sh' || true)
if [ -n "$secrets" ]; then
  echo "::error::Parece haber una credencial en el código. Movela a una variable de entorno y rotala:"
  echo "$secrets" | cut -c1-120
  status=1
fi

if [ "$status" = 0 ]; then echo "Repo limpio ✔"; fi
exit $status
