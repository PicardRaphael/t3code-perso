#!/usr/bin/env bash
# Format, lint, typecheck et tests des fichiers que nous modifions par rapport à un tag upstream.
# Usage : verifier.sh vX.Y.Z, avec le Node de package.json dans le PATH.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
tag="${1:?tag upstream requis}"
root="$PWD"
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0 CI=true
# Chromium reste dans le dépôt : un cache partagé pourrait être nettoyé par un autre projet.
export PLAYWRIGHT_BROWSERS_PATH="$(cygpath -m "$root")/node_modules/.cache/ms-playwright"
logs="$(mktemp -d)"

pnpm="$(sed -nE 's/.*"packageManager":[[:space:]]*"([^"+]+).*/\1/p' package.json)"
# build-web.sh n'installe pas le plugin de lint du dépôt.
npx -y "$pnpm" install --frozen-lockfile --filter . --filter "@t3tools/web..." \
  --filter "@t3tools/oxlint-plugin-t3code..." >"$logs/install.log" 2>&1 || { tail -30 "$logs/install.log"; exit 1; }
(cd apps/web && node_modules/.bin/playwright install chromium) >"$logs/playwright.log" 2>&1 ||
  { tail -30 "$logs/playwright.log"; exit 1; }

mapfile -t files < <({
  git diff --name-only --diff-filter=d "$tag" -- apps packages
  git ls-files --others --exclude-standard -- apps packages
} | grep -E '\.tsx?$' | sort -u)
(( ${#files[@]} > 0 )) || { echo "aucun fichier modifié par rapport à $tag"; exit 1; }

# Les tests modifiés, et ceux placés à côté d'un fichier modifié.
tests="$(for file in "${files[@]}"; do
  case "$file" in *.test.ts | *.test.tsx) echo "$file"; continue ;; esac
  for test in "${file%.*}".test.ts "${file%.*}".test.tsx "${file%.*}".browser.test.tsx; do
    if [[ -f "$test" ]]; then echo "$test"; fi
  done
done | sort -u)"

check() {
  local out="$logs/check.txt" code=0
  node_modules/.bin/effect-tsgo vp check "${files[@]}" >"$out" 2>&1 || code=$?
  sed -i 's/\x1b\[[0-9;]*m//g' "$out"
  if (( code == 0 )); then return 0; fi
  # Erreurs de lint héritées de Melvynx.
  if grep -q '^Found 2 errors and 0 warnings' "$out" && ! grep -q 'typescript(' "$out" &&
    grep -q 'no-restricted-imports' "$out" && grep -q 'src/lib/interfaceIcons.ts' "$out" &&
    grep -q 'prefer-namespace-import' "$out" && grep -q 'useAskingThreads.browser.test.tsx' "$out"; then
    echo "les 2 erreurs de lint connues, rien de nouveau" >>"$out"
    return 0
  fi
  return 1
}

run_tests() {
  local dir="$1"; shift
  (cd "$dir" && "$root/node_modules/.bin/vp" test run "$@")
}

names=(check) pids=()
check & pids+=($!)
for dir in $(echo "$tests" | cut -d/ -f1,2 | sort -u); do
  mapfile -t selected < <(echo "$tests" | grep "^$dir/" | sed "s|^$dir/||")
  name="tests-${dir//\//-}"
  names+=("$name")
  run_tests "$dir" "${selected[@]}" >"$logs/$name.txt" 2>&1 & pids+=($!)
done

failed=0
for i in "${!pids[@]}"; do
  if wait "${pids[$i]}"; then echo "OK    ${names[$i]}"; else echo "ÉCHEC ${names[$i]}"; failed=1; fi
  tail -"$( ((failed)) && echo 60 || echo 8)" "$logs/${names[$i]}.txt"
done
echo "logs : $logs"
exit "$failed"
