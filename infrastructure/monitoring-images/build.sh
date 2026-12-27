#!/bin/bash
# build.sh <repository> <tag> <commit> <folder for the web interface, or -> <packages>
# Stops if the tag no longer points to the reviewed commit.
set -euo pipefail
repo=$1 tag=$2 commit=$3 ui=$4 name=${1#*/}; shift 4
git clone -q --depth 1 -b "$tag" "https://github.com/$repo" .
[ "$(git rev-parse HEAD)" = "$commit" ]
if [ "$ui" != - ]; then
  file=$name-web-ui-${tag#v}.tar.gz release=https://github.com/$repo/releases/download/$tag
  curl -fsSLO "$release/$file"
  curl -fsSL "$release/sha256sums.txt" | grep " $file\$" | sha256sum -c -
  tar xzf "$file" -C "$ui"
fi
[ "$name" != prometheus ] || bash scripts/compress_assets.sh
go get golang.org/x/net@v0.64.0
v=github.com/prometheus/common/version
go build -trimpath -tags netgo,builtinassets -o /out/ \
  -ldflags "-s -w -X $v.Version=${tag#v} -X $v.Revision=$commit -X main.version=$tag" "$@"
