"""Generate the MOD filmstrip from scratch using the Python standard library."""
from pathlib import Path
import struct
import zlib


def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))


def pixel(x, y, frame):
    offset = abs(y - (82 - frame))
    if abs(x) <= 6 and offset <= 7:
        if abs(x) == 6 or offset == 7:
            return bytes.fromhex("172127ff")
        if offset == 0:
            return bytes.fromhex("f7f6efff")
        return bytes.fromhex("36434cff" if offset < 6 else "617079ff")
    if abs(x) <= 1 and 5 <= y <= 84:
        return bytes.fromhex("1c252aff")
    return bytes(4)


frames = 75
rows = bytearray()
for y in range(90):
    rows.append(0)
    for frame in range(frames):
        for x in range(-18, 18):
            rows.extend(pixel(x, y, frame))
header = struct.pack(">IIBBBBB", 36 * frames, 90, 8, 6, 0, 0, 0)
png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b"")
Path("modgui/slider.png").write_bytes(png)
