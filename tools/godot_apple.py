"""Package the Apple Silicon slice of this project's universal Godot export.

Run with the universal ZIP and a private output ZIP, both outside the checkout.
This preserves the embedded signature. It does not notarize the application.
"""
from argparse import ArgumentParser
from copy import copy
from pathlib import Path
from plistlib import loads
from struct import unpack_from
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED

ARM64 = 0x0100000C


def apple_binary(binary: bytes) -> bytes:
    magic, count = unpack_from(">II", binary)
    if magic != 0xCAFEBABE or count != 2:
        raise ValueError("Expected a universal macOS template")
    records = [unpack_from(">5I", binary, 8 + 20 * i) for i in range(count)]
    (arm,) = [record for record in records if record[0] == ARM64]
    offset, length = arm[2:4]
    code = binary[offset:offset + length]
    if len(code) != length or unpack_from("<II", code) != (0xFEEDFACF, ARM64):
        raise ValueError("Missing or truncated arm64 executable")
    commands, = unpack_from("<I", code, 16)
    cursor = 32
    for _ in range(commands):
        command, size = unpack_from("<II", code, cursor)
        if command == 0x1D:  # LC_CODE_SIGNATURE
            start, size = unpack_from("<II", code, cursor + 8)
            if start + size <= length and code[start:start + 4] == bytes.fromhex("fade0cc0"):
                return code
            break
        cursor += size
    raise ValueError("Cannot locate the embedded signature in the arm64 slice")


def package(source: Path, destination: Path):
    if source.resolve() == destination.resolve():
        raise ValueError("Keep the universal archive separate")
    with TemporaryDirectory(dir=destination.parent) as folder, ZipFile(source) as src:
        tmp = Path(folder) / "app.zip"
        plist, = [n for n in src.namelist() if n.endswith(".app/Contents/Info.plist")]
        pack, = [n for n in src.namelist() if n.endswith(".pck")]
        props = loads(src.read(plist))
        exe = plist.removesuffix("Info.plist") + "MacOS/" + props["CFBundleExecutable"]
        if not (src.getinfo(exe).external_attr >> 16) & 0o111:
            raise ValueError("The exported app lacks executable permissions")
        with ZipFile(tmp, "w", compression=ZIP_DEFLATED, compresslevel=6) as dst:
            for entry in src.infolist():
                data = src.read(entry)
                if entry.filename == exe:
                    data = apple_binary(data)
                # Writing ZipInfo changes its offsets. Keep the input readable.
                dst.writestr(copy(entry), data)
        with ZipFile(tmp) as check:
            if check.testzip() or src.read(pack) != check.read(pack):
                raise ValueError("The archive failed the round trip")
        tmp.replace(destination)
        print(props["CFBundleVersion"], destination, destination.stat().st_size, "bytes")


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    package(args.source, args.destination)
