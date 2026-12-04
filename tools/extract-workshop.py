#!/usr/bin/env python3
"""Verify and extract the studied Fiona components from local Garry's Mod archives.

    python tools/extract-workshop.py --character 268873519.gma \
        --weapons 446241122.gma --output /tmp/fiona-study

Accepts raw GMAD v3 or the LZMA-wrapped file supplied by Steam. Either archive
can be studied alone. The destination is a new Source game-content directory.
Re-running with an already verified destination simply checks its contents.
"""
import argparse
import hashlib
import json
import lzma
import os
import struct
import sys
import tempfile
from contextlib import ExitStack
from pathlib import Path

MANIFEST = Path(__file__).with_name("workshop-sources.json")
CHUNK = 1024 * 1024


def exact(stream, size):
    data = stream.read(size)
    if len(data) != size:
        raise ValueError("Truncated GMA data")
    return data


def cstring(stream, limit):
    data = bytearray()
    for _ in range(limit):
        char = exact(stream, 1)
        if char == b"\0":
            return bytes(data)
        data.extend(char)
    raise ValueError("Unterminated GMA string")


def read_index(stream):
    if exact(stream, 5) != b"GMAD\x03":
        raise ValueError("Expected a version 3 Garry's Mod archive")
    exact(stream, 16)  # Steam ID and creation time
    while cstring(stream, 4096):
        pass  # Required content package names
    for _ in range(3):
        cstring(stream, 256 * 1024)  # Title, description and author
    exact(stream, 4)  # Addon version
    entries = {}
    offset = 0
    for _ in range(65536):
        number, = struct.unpack("<I", exact(stream, 4))
        if not number:
            return stream.tell(), entries
        name = cstring(stream, 4096).decode("utf-8", errors="surrogateescape")
        size, _crc = struct.unpack("<qI", exact(stream, 12))
        if size < 0 or name in entries:
            raise ValueError("Invalid or duplicated GMA index entry")
        entries[name] = (offset, size)
        offset += size
    raise ValueError("GMA index exceeds supported size")


def hash_stream(stream, remaining=None, sink=None):
    digest = hashlib.sha256()
    while remaining is None or remaining > 0:
        amount = CHUNK if remaining is None else min(CHUNK, remaining)
        data = stream.read(amount)
        if not data:
            if remaining is None:
                break
            raise ValueError("Truncated GMA payload")
        digest.update(data)
        if sink is not None:
            sink.write(data)
        if remaining is not None:
            remaining -= len(data)
    return digest.hexdigest()


def extract(archive, specification, into):
    with ExitStack() as stack:
        source = stack.enter_context(archive.open("rb"))
        magic = source.read(4)
        source.seek(0)
        stream = source
        if magic != b"GMAD":
            stream = stack.enter_context(lzma.LZMAFile(source))
        base, entries = read_index(stream)
        wanted = specification["files"]
        for name, record in wanted.items():
            if name not in entries or entries[name][1] != record["size"]:
                raise ValueError(f"{archive.name} lacks the expected version of {name}")
        # Ascending archive offsets avoid decompressing earlier content again.
        for name in sorted(wanted, key=lambda p: entries[p][0]):
            relative, size = entries[name]
            destination = into / name  # Only paths from the shipped manifest.
            destination.parent.mkdir(parents=True, exist_ok=True)
            stream.seek(base + relative)
            with destination.open("xb") as file:
                digest = hash_stream(stream, size, file)
            if digest != wanted[name]["sha256"]:
                raise ValueError(f"SHA-256 mismatch in {archive.name}: {name}")


def verify_existing(folder, wanted):
    for name, record in wanted.items():
        dest = folder / name
        if not dest.is_file():
            raise ValueError(f"Destination exists without {name}. Choose a new output directory.")
        with dest.open("rb") as file:
            if dest.stat().st_size != record["size"] or hash_stream(file) != record["sha256"]:
                raise ValueError(f"Destination differs at {name}. Choose a new output directory.")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--character", type=Path, help="Local GMA for Workshop item 268873519")
    parser.add_argument("--weapons", type=Path, help="Local GMA for Workshop item 446241122")
    parser.add_argument("--output", type=Path, required=True, help="New directory for selected models and materials")
    args = parser.parse_args()
    archives = {k: v for k, v in vars(args).items() if k in ("character", "weapons") and v is not None}
    if not archives:
        parser.error("Supply --character, --weapons, or both")
    sources = json.loads(MANIFEST.read_text(encoding="utf-8"))["sources"]
    output = args.output.resolve()
    output.parent.mkdir(parents=True, exist_ok=True)
    wanted = {name: record for key in archives for name, record in sources[key]["files"].items()}
    # Publish the directory only after both source archives pass every digest.
    with tempfile.TemporaryDirectory(dir=output.parent, prefix=".fiona-study-") as tmp:
        stage = Path(tmp) / "game"
        stage.mkdir()
        for key, archive in archives.items():
            extract(archive, sources[key], stage)
        if output.exists():
            verify_existing(output, wanted)
        else:
            try:
                os.rename(stage, output)
            except OSError:
                if not output.is_dir():
                    raise
                verify_existing(output, wanted)
    print(f"Verified {len(wanted)} model and material files in {output}")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, EOFError, lzma.LZMAError) as error:
        sys.exit(str(error))
