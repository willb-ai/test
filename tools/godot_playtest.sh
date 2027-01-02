#!/usr/bin/env bash
# Run against the import in godot/ or against an exported .pck supplied as $1.
# Each route gets a new user:// directory, even on a developer's own machine.
set -eu
root=$(cd "$(dirname "$0")/.." && pwd)
work=$(mktemp -d "${TMPDIR:-/tmp}/168-playtest.XXXXXXXX")
echo "Route logs in $work"
target=(--path "$root/godot")
if [ "$#" -gt 0 ]; then
  [ -f "$1" ] || { echo "Pack not found $1" >&2; exit 2; }
  target=(--main-pack "$1")
else
  godot --headless --single-threaded-scene "${target[@]}" --import > "$work/import.log" 2>&1
  if grep -E 'ERROR:|SCRIPT ERROR:' "$work/import.log"; then exit 1; fi
fi

check_route() {
  local name=$1 home log
  shift
  home=$(mktemp -d "$work/168-menu.XXXXXXXX")
  log="$work/$name${1:+-$1}${2:+-$2}.log"
  printf '%s %s  ' "$name" "$*"
  if ! HOME="$home" XDG_DATA_HOME="$home/data" godot --headless --single-threaded-scene \
    "${target[@]}" --fixed-fps 60 --script "$root/tools/godot_$name.gd" -- "$@" > "$log" 2>&1 ||
     grep -Eq 'ERROR:|^FAIL|leaked at exit|Program crashed' "$log"; then
    echo "Failed. See $log" >&2
    tail -25 "$log" >&2
    exit 1
  fi
  echo "OK"
}

check_route menus
check_route costumes
check_route motion
check_route surf
check_route recovery
check_route first_steps
check_route drill
check_route witness
check_route transitions
check_route camp
check_route walk spring
check_route walk spring tap
check_route walk powder
check_route ride puna
check_route ride puna rescue
check_route ride puna rough
check_route ride banos
check_route ride banos ford
check_route ride banos rough
check_route square
check_route square scale
for route in sierra spur vilcaconga rush cusco shadow escape; do
  check_route highroads "$route"
done
check_route los_reyes
check_route los_reyes wait
