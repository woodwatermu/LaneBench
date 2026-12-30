#!/bin/bash
# Install only the pinned Linux x86-64 CLI into an operator-specified location.
# No npm lifecycle hooks, system package changes or runtime network access.
set -euo pipefail
test "$(uname -sm)" = 'Linux x86_64'
test "$#" = 1
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
curl --proto '=https' --fail --silent --show-error --max-time 60 --retry 3 \
 'https://registry.npmjs.org/@esbuild/linux-x64/-/linux-x64-0.25.10.tgz' -o "$work/dist.tgz"
expected='QSX81KhFoZGwenVyPoberggdW1nrQZSvfVDAIUXr3WqLRZGZqWk/P4T8p2SP+de2Sr5HPcvjhcJzEiulKgnxtA=='
actual=$(openssl dgst -sha512 -binary "$work/dist.tgz" | openssl base64 -A)
[[ "$expected" == "$actual" ]]
tar -xOzf "$work/dist.tgz" package/bin/esbuild >"$work/esbuild"
chmod 0755 "$work/esbuild"
test "$("$work/esbuild" --version)" = '0.25.10'
install -m 0755 "$work/esbuild" "$1"
