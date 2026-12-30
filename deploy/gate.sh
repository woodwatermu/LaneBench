#!/bin/bash
set -euo pipefail
# This is the only allowed command for the GitHub Actions SSH identity.
[[ ${SSH_ORIGINAL_COMMAND-} =~ ^release\ ([0-9a-f]{40})$ ]] || exit 64
printf '%s\n' "${BASH_REMATCH[1]}" | /usr/bin/sudo -n /usr/local/sbin/gamebench-release
