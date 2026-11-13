#!/usr/bin/env bash
# cascade.sh — commit + push every sub repo first, then record their SHAs in the parent.
#
# Answers: "I changed code in one or more submodules — how do I ship it without
# losing commits on a detached HEAD or leaving a pointer that CI cannot check out?"
#
# Usage (from the main repo root):
#   tools/cascade.sh "feat: short message"   commit dirty repos with this message, then push
#   tools/cascade.sh                         push only; pointer-only changes get an automatic message
#   DRY_RUN=1 tools/cascade.sh "msg"         print every write command, run none of them
#
# Order, per repo (children before parents, nested submodules included):
#   1. refuse a detached HEAD or the wrong branch (branch = `branch =` in .gitmodules)
#   2. fast-forward to origin/<branch> when the local copy has no commits of its own
#      (this is what keeps a nested copy of a shared repo in step)
#   3. commit if dirty -> push <branch>
#   4. sub repos only: fast-forward origin/<main> to <branch> (MAIN_TRACKS_DEV=1)
#      CI that checks out submodules recursively can only reach SHAs on the default branch
# The main repo itself pushes ROOT_BRANCH only — its main moves through pull requests.
#
# A shared repo that is also nested inside another sub repo: if the embedder is listed
# before it in .gitmodules, the nested copy lags one run — just run the script again.
set -euo pipefail

DEFAULT_ROOT_BRANCH="{{ROOT_BRANCH}}"
DEFAULT_MAIN_BRANCH="{{MAIN_BRANCH}}"
case "$DEFAULT_ROOT_BRANCH" in *"{{"*) DEFAULT_ROOT_BRANCH=dev ;; esac
case "$DEFAULT_MAIN_BRANCH" in *"{{"*) DEFAULT_MAIN_BRANCH=main ;; esac
ROOT_BRANCH="${ROOT_BRANCH:-$DEFAULT_ROOT_BRANCH}"
MAIN_BRANCH="${MAIN_BRANCH:-$DEFAULT_MAIN_BRANCH}"
MAIN_TRACKS_DEV="${MAIN_TRACKS_DEV:-1}"
MSG="${1:-}"

# Any DRY_RUN value other than empty/0 means dry — a typo must not turn into a real push.
run() { echo "+ $*"; case "${DRY_RUN:-0}" in 0|"") "$@" ;; esac; }
die() { echo "!! $*" >&2; exit 1; }

# cascade <dir> <branch> <depth> <label>
cascade() {
  local branch="$2" depth="$3" dir="$4"
  (
    cd "$1"
    echo "== $dir ($branch)"
    local cur
    cur=$(git symbolic-ref -q --short HEAD) \
      || die "$dir: detached HEAD — run 'git -C $dir checkout $branch' (and fast-forward) BEFORE committing anything there"
    [ "$cur" = "$branch" ] || die "$dir: on branch '$cur', expected '$branch' (see .gitmodules)"

    git fetch -q origin "$branch" 2>/dev/null || true
    if git rev-parse -q --verify "origin/$branch" >/dev/null \
       && ! git merge-base --is-ancestor "origin/$branch" HEAD \
       && git merge-base --is-ancestor HEAD "origin/$branch"; then
      run git merge -q --ff-only "origin/$branch"
    fi

    if [ -f .gitmodules ]; then
      local key path name sub_branch
      while read -r key path; do
        name=${key#submodule.}; name=${name%.path}
        sub_branch=$(git config -f .gitmodules --get "submodule.$name.branch" || echo "$ROOT_BRANCH")
        cascade "$path" "$sub_branch" $((depth + 1)) "${dir%/.}/$path"
      done < <(git config -f .gitmodules --get-regexp '^submodule\..*\.path$')
    fi

    if [ -n "$(git status --porcelain)" ]; then
      local m="$MSG"
      if [ -z "$m" ]; then
        [ -z "$(git status --porcelain --ignore-submodules=all)" ] \
          || die "$dir: uncommitted changes and no commit message given"
        m="chore: bump submodule pointers"
      fi
      run git add -A
      run git commit -q -m "$m"
    fi

    run git push -q origin "$branch"
    if [ "$depth" -gt 0 ] && [ "$MAIN_TRACKS_DEV" = 1 ] && [ "$branch" != "$MAIN_BRANCH" ]; then
      run git push -q origin "$branch:$MAIN_BRANCH" \
        || die "$dir: origin/$MAIN_BRANCH is not an ancestor of $branch — resolve by hand, never force"
    fi
  )
}

cd "$(git rev-parse --show-toplevel)"
cascade . "$ROOT_BRANCH" 0 .
echo "done"
