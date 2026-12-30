#!/bin/bash
# Installed by the operator. Deployments cannot modify this script, the unit,
# the proxy or the SSH policy. Never run code from the working tree as root.
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
umask 022
read -r revision
[[ $revision =~ ^[0-9a-f]{40}$ ]] || exit 64
exec 9>/run/lock/gamebench-release.lock
flock -w 90 9
base=/opt/gamebench
repository=https://github.com/woodwatermu/LaneBench.git
release=$base/releases/$revision
prior=$(readlink -e "$base/current" || true)
stage=$(mktemp -d "$base/.incoming.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
chmod 0711 "$stage"
install -d -o gamebench-fetch -g gamebench-fetch -m 0700 "$stage/work"
fetch() {
 runuser -u gamebench-fetch -- env -i PATH=/usr/bin:/bin HOME=/nonexistent GIT_TERMINAL_PROMPT=0 \
   timeout 150 git -c credential.helper= "$@"
}
current_head() {
 fetch ls-remote --exit-code "$repository" refs/heads/main | cut -f1
}
if [[ $(current_head) != "$revision" ]]; then
 echo "The requested revision is not the current main branch" >&2
 exit 65
fi
if [[ ! -d $release ]]; then
 fetch clone --quiet --depth=1 --single-branch --branch main --no-tags "$repository" "$stage/work/src"
 [[ $(fetch -C "$stage/work/src" rev-parse HEAD) == "$revision" ]]
 [[ -f $stage/work/src/deploy/cloud.mjs && -f $stage/work/src/Platform/web/index.html ]]
 if find "$stage/work/src" -type l -print -quit | grep -q .; then
  echo "Release must not contain symbolic links" >&2
  exit 66
 fi
 # No checkout code is run by the privileged installer. Use only the
 # operator's fixed CLI and build script, as the unprivileged fetch user.
 runuser -u gamebench-fetch -- env -i PATH=/usr/bin:/bin HOME=/nonexistent \
   timeout 45 /usr/local/libexec/gamebench-bundle /usr/local/libexec/gamebench-esbuild "$stage/work/src"
 chown root:root "$stage/work"
 rm -rf -- "$stage/work/src/.git"
 chown -R root:root "$stage/work/src"
 chmod -R go-w,a+rX "$stage/work/src"
 mv -T "$stage/work/src" "$release"
fi
switch_to() {
 ln -s -- "$1" "$stage/next"
 mv -Tf -- "$stage/next" "$base/current"
}
healthy() {
 local rev=$1
 for _ in {1..24}; do
  if curl --connect-timeout 1 --max-time 2 -fsS http://127.0.0.1:4180/healthz 2>/dev/null | grep -F "\"revision\":\"$rev\"" >/dev/null &&
     curl --max-time 3 -fsS http://127.0.0.1:4180/bench/ | grep -F 'GameBench' >/dev/null &&
     curl --max-time 3 -fsS http://127.0.0.1:4181/ | grep -F 'ArcBench' >/dev/null; then
    return 0
  fi
  sleep 1
 done
 return 1
}
if [[ $prior == "$release" ]] && healthy "$revision"; then
 echo "Already healthy: $revision"
 exit 0
fi
[[ $(current_head) == "$revision" ]]
switch_to "$release"
if ! systemctl restart gamebench.service || ! healthy "$revision"; then
 echo 'Health check failed. Restoring the previous release.' >&2
 if [[ -n $prior && $prior != "$release" ]]; then
   switch_to "$prior"
   systemctl restart gamebench.service
   healthy "${prior##*/}"
 else
   systemctl stop gamebench.service
 fi
 exit 1
fi
echo "Running $revision"
# Keep the active and previous targets plus the four newest releases.
while read -r path; do
 [[ $path == "$release" || $path == "$prior" ]] && continue
 [[ ${path##*/} =~ ^[0-9a-f]{40}$ ]] && rm -rf -- "$path"
done < <(find "$base/releases" -mindepth 1 -maxdepth 1 -type d -printf '%T@ %p\n' | sort -rn | tail -n +5 | cut -d' ' -f2-)
