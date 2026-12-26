#!/bin/bash
# export every .efkproj in $1 (an ABSOLUTE path) to .efk with the Effekseer editor, headless.
# EFK = the editor binary (Effekseer1.80.8Linux/Tool/Effekseer). Any export that timed out is tried once more.
cd "$1"
one() { timeout 60 xvfb-run -a "${EFK:?set EFK to the editor binary}" -cui -in "$1" -e "${1%.efkproj}.efk" >/dev/null 2>&1; }
for f in "$1"/*.efkproj; do
  one "$f" &
  while [ $(jobs -r | wc -l) -ge 3 ]; do sleep 0.2; done
done
wait
for f in "$1"/*.efkproj; do [ -s "${f%.efkproj}.efk" ] || one "$f"; done
