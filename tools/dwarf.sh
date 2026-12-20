#!/usr/bin/env bash
# Build the MOD bundles from one source tree. No connection to the pedal.
set -euo pipefail
cd "$(dirname "$0")/.."
compiler=${ARM:-aarch64-linux-g++}
out="$PWD/build/release"
mkdir -p "$out"
stage=$(mktemp -d "$PWD/build/pack.XXXXXXXX")
trap 'rm -rf "$stage"' EXIT
bundle=ZaMultiCompX2Extended.lv2
name=ZaMultiCompX2-Extended-1.0.2
make dpf/Makefile.plugins.mk
# Generate the TTL with a native build of the exact same processor.
mkdir "$stage/native"
cp -r Makefile plugin modgui modgui.ttl COPYING CREDITS.md NOTICE.DPF NOTICE.LV2 "$stage/native"
ln -s "$PWD/dpf" "$stage/native/dpf"
make -C "$stage/native" NOOPT=true PKG_CONFIG=false
pack() {
    tar --sort=name --mtime=@0 --owner=0 --group=0 --numeric-owner \
        -C "$1" -czf "$out/$name-$2.tar.gz" "$bundle"
}
pack "$stage/native/bin" MOD-Desktop-Linux-x86_64
mkdir "$stage/arm"
cp -r plugin "$stage/arm"
ln -s "$PWD/dpf" "$stage/arm/dpf"
CFLAGS=-mcpu=cortex-a35 CXXFLAGS=-mcpu=cortex-a35 \
    make -C "$stage/arm/plugin" lv2 NOOPT=true PKG_CONFIG=false \
    CC="${compiler%g++}gcc" CXX="$compiler" CROSS_COMPILING=true
cp -r "$stage/native/bin/$bundle" "$stage/payload"
cp "$stage/arm/bin/$bundle/ZaMultiCompX2Extended.so" "$stage/payload/"
"${STRIP:-${compiler%g++}strip}" --strip-unneeded "$stage/payload/ZaMultiCompX2Extended.so"
mv "$stage/payload" "$stage/$bundle"
pack "$stage" Dwarf
