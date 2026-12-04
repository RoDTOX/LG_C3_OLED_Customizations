import os
import io
import json
import math
import struct
import tarfile
import zlib
import time
import posixpath
from tv_setup import get_ssh, run_cmd

APP_ID = "com.rodtox.viberadio"
APP_VERSION = "1.1.0"
LOCAL_APP_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "radio-webos-app")
LOCAL_IPK_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), f"{APP_ID}_{APP_VERSION}_all.ipk")
REMOTE_APP_DIR = f"/media/developer/apps/usr/palm/applications/{APP_ID}"


def build_ipk(app_dir, out_ipk):
    """Build a valid webOS .ipk (ar archive of debian-binary, control.tar.gz, data.tar.gz)."""
    data_buf = io.BytesIO()
    total_size = 0
    with tarfile.open(fileobj=data_buf, mode="w:gz", format=tarfile.GNU_FORMAT) as tar:
        for root, _, files in os.walk(app_dir):
            for fname in files:
                fpath = os.path.join(root, fname)
                rel = os.path.relpath(fpath, app_dir).replace("\\", "/")
                arcname = f"./usr/palm/applications/{APP_ID}/{rel}"
                total_size += os.path.getsize(fpath)
                tar.add(fpath, arcname=arcname)
    data_bytes = data_buf.getvalue()

    control_txt = (
        f"Package: {APP_ID}\n"
        f"Version: {APP_VERSION}\n"
        "Section: misc\n"
        "Priority: optional\n"
        "Architecture: all\n"
        f"Installed-Size: {total_size}\n"
        "Maintainer: RoDTOX\n"
        "Description: VibeRadio\n"
        "webOS-Package-Format-Version: 2\n"
    ).encode("utf-8")

    ctrl_buf = io.BytesIO()
    with tarfile.open(fileobj=ctrl_buf, mode="w:gz", format=tarfile.GNU_FORMAT) as tar:
        info = tarfile.TarInfo("./control")
        info.size = len(control_txt)
        info.mode = 0o644
        tar.addfile(info, io.BytesIO(control_txt))
    ctrl_bytes = ctrl_buf.getvalue()

    def ar_entry(name, payload):
        hdr = f"{name:<16}{int(time.time()):<12}0     0     100644  {len(payload):<10}`\n".encode("ascii")
        pad = b"\n" if len(payload) % 2 else b""
        return hdr + payload + pad

    with open(out_ipk, "wb") as f:
        f.write(b"!<arch>\n")
        f.write(ar_entry("debian-binary", b"2.0\n"))
        f.write(ar_entry("control.tar.gz", ctrl_bytes))
        f.write(ar_entry("data.tar.gz", data_bytes))
    print(f"  Built IPK: {out_ipk} ({os.path.getsize(out_ipk)} bytes)")


def make_png(width, height, path):
    """Generate a clean Spotify-green Radio icon PNG without external deps."""
    rows = []
    cx, cy = width / 2.0, height / 2.0
    max_r = width * 0.46

    for y in range(height):
        row = bytearray([0])  # filter type 0
        for x in range(width):
            dx = x - cx
            dy = y - cy
            dist = math.hypot(dx, dy)

            # Rounded dark background
            r, g, b, a = 5, 7, 9, 255

            # Outer Apple Music Rose-Red circle
            if dist <= max_r:
                # Subtle radial gradient (#FA243C -> #D6132A)
                t = dist / max_r
                r = int(214 + 36 * (1 - t))
                g = int(19 + 17 * (1 - t))
                b = int(42 + 18 * (1 - t))

                # Crisp white radio waves + center dot
                wave1 = abs(dist - max_r * 0.42) < width * 0.045
                wave2 = abs(dist - max_r * 0.68) < width * 0.045
                dot = dist < max_r * 0.16
                in_arc = abs(dx) > abs(dy) * 0.45

                if dot or ((wave1 or wave2) and in_arc):
                    r, g, b = 255, 255, 255

            row.extend((r, g, b, a))
        rows.append(bytes(row))

    raw = b"".join(rows)
    compressed = zlib.compress(raw, 9)

    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png_bytes = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", compressed) + chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png_bytes)


def sftp_mkdir_p(sftp, remote_dir):
    parts = remote_dir.strip("/").split("/")
    cur = ""
    for p in parts:
        cur += "/" + p
        try:
            sftp.stat(cur)
        except IOError:
            sftp.mkdir(cur)


def upload_dir(sftp, local_dir, remote_dir):
    sftp_mkdir_p(sftp, remote_dir)
    for item in os.listdir(local_dir):
        lpath = os.path.join(local_dir, item)
        rpath = posixpath.join(remote_dir, item)
        if os.path.isdir(lpath):
            upload_dir(sftp, lpath, rpath)
        else:
            sftp.put(lpath, rpath)
            print(f"  Uploaded {rpath}")


def main():
    print("1. Generating app icons & IPK...")
    make_png(80, 80, os.path.join(LOCAL_APP_DIR, "icon.png"))
    make_png(130, 130, os.path.join(LOCAL_APP_DIR, "largeIcon.png"))
    build_ipk(LOCAL_APP_DIR, LOCAL_IPK_PATH)

    print("2. Connecting to TV...")
    ssh = get_ssh()
    sftp = ssh.open_sftp()

    print(f"3. Installing {LOCAL_IPK_PATH} on TV...")
    run_cmd(ssh, f"luna-send -n 1 luna://com.webos.applicationManager/close '{{\"id\":\"{APP_ID}\"}}' 2>/dev/null || true")
    remote_ipk = f"/tmp/{APP_ID}.ipk"
    sftp.put(LOCAL_IPK_PATH, remote_ipk)
    run_cmd(ssh, f"luna-send -n 1 luna://com.webos.appInstallService/dev/install '{{\"id\":\"{APP_ID}\",\"ipkUrl\":\"{remote_ipk}\",\"subscribe\":false}}'")
    time.sleep(3)

    out, _ = run_cmd(ssh, "luna-send -n 1 luna://com.webos.applicationManager/listApps '{}'")
    apps = {a["id"]: a for a in json.loads(out).get("apps", [])}
    assert APP_ID in apps, f"{APP_ID} not found in listApps!"
    print(f"Verified {APP_ID} installed: title={apps[APP_ID].get('title')}, folder={apps[APP_ID].get('folderPath')}")

    print("5. Launching Radio app on TV...")
    run_cmd(ssh, f"luna-send -n 1 luna://com.webos.applicationManager/launch '{{\"id\":\"{APP_ID}\"}}'")
    time.sleep(4)

    print("6. Capturing TV screenshot...")
    run_cmd(ssh, """luna-send -n 1 -d luna://com.webos.service.capture/executeOneShot '{"path":"/tmp/radio_screenshot.png","method":"DISPLAY"}'""")
    local_shot = os.path.join(os.path.dirname(os.path.abspath(__file__)), "tv_screenshot_radio.png")
    sftp.get("/tmp/radio_screenshot.png", local_shot)
    print(f"Saved screenshot to {local_shot}")

    sftp.close()
    ssh.close()
    print("DONE!")


if __name__ == "__main__":
    main()
