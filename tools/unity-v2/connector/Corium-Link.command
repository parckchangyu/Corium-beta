#!/bin/bash
cd "$(dirname "$0")" || exit 1
"./bin/Corium-Link" "$@"
status=$?
if [[ "$status" -ne 0 && "$#" -eq 0 && -t 0 ]]; then
  printf '\nEnter 키를 누르면 종료합니다.\n'
  read -r _
fi
exit "$status"
