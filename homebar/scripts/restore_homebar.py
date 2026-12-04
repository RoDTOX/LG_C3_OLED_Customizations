"""Restore Homebar v0.20.3 UI redesign, custom Dark OLED icons, and config to rooted webOS TV."""

import json
import os
import sqlite3
import tempfile
import time
import paramiko

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TV_HOST = os.environ.get("TV_HOST", "192.168.1.60")
TV_USER = os.environ.get("TV_USER", "root")
TV_PASS = os.environ.get("TV_PASS", "")


def run_ssh(client, cmd):
    _, stdout, stderr = client.exec_command(cmd)
    out = stdout.read().decode("utf-8", errors="replace").strip()
    err = stderr.read().decode("utf-8", errors="replace").strip()
    rc = stdout.channel.recv_exit_status()
    return rc, out, err


def main():
    if not TV_PASS:
        raise SystemExit("Set TV_PASS environment variable before running restore_homebar.py")

    c = paramiko.SSHClient()
    c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    c.connect(TV_HOST, 22, TV_USER, TV_PASS, timeout=10)
    sftp = c.open_sftp()

    run_ssh(c, "mkdir -p /var/lib/webosbrew/homebar-icons /var/lib/webosbrew/homebar-mods-backup /var/lib/webos-debloat")

    uploads = [
        (os.path.join(BASE_DIR, "app", "Panel.qml"), "/media/developer/apps/usr/palm/applications/org.rawin.launcher/Panel.qml"),
        (os.path.join(BASE_DIR, "app", "main.qml"), "/media/developer/apps/usr/palm/applications/org.rawin.launcher/main.qml"),
        (os.path.join(BASE_DIR, "service", "setup.js"), "/media/developer/apps/usr/palm/services/org.rawin.launcher.service/setup.js"),
        (os.path.join(BASE_DIR, "service", "service.js"), "/media/developer/apps/usr/palm/services/org.rawin.launcher.service/service.js"),
        (os.path.join(BASE_DIR, "scripts", "apply-homebar-mods.sh"), "/var/lib/webosbrew/apply-homebar-mods.sh"),
        (os.path.join(BASE_DIR, "config", "preload-off"), "/var/lib/webos-debloat/preload-off"),
    ]
    for lpath, rpath in uploads:
        sftp.put(lpath, rpath)
        print(f"Uploaded {rpath}")

    run_ssh(c, "chmod +x /var/lib/webosbrew/apply-homebar-mods.sh")

    # Upload all Dark OLED icons
    icons_dir = os.path.join(BASE_DIR, "icons")
    for fname in sorted(os.listdir(icons_dir)):
        if fname.endswith(".png"):
            sftp.put(os.path.join(icons_dir, fname), f"/var/lib/webosbrew/homebar-icons/{fname}")
    print("Uploaded custom Dark OLED icons.")

    # Stop Homebar before restoring SQLite state
    run_ssh(c, "sh /var/lib/webosbrew/rawin-launcher-home/native-home.sh stop")
    time.sleep(1.5)

    with open(os.path.join(BASE_DIR, "config", "homebar_state.json"), "r", encoding="utf-8") as f:
        state = json.load(f)

    remote_dbs = [
        "/home/root/.local/share/com.webos.app.home/QML/OfflineStorage/Databases/9969c85c6e1c20a73a4ac456d46e31f7.sqlite",
        "/home/root/.local/share/org.rawin.launcher/QML/OfflineStorage/Databases/9969c85c6e1c20a73a4ac456d46e31f7.sqlite",
    ]
    with tempfile.TemporaryDirectory() as td:
        for i, rdb in enumerate(remote_dbs):
            _, exists, _ = run_ssh(c, f"test -f {rdb} && echo YES || echo NO")
            if exists != "YES":
                continue
            ldb = os.path.join(td, f"db_{i}.sqlite")
            sftp.get(rdb, ldb)
            conn = sqlite3.connect(ldb)
            cur = conn.cursor()
            for key, val in state.items():
                cur.execute("INSERT OR REPLACE INTO kv(k, v) VALUES(?, ?)", (key, json.dumps(val)))
            conn.commit()
            conn.close()
            sftp.put(ldb, rdb)
            print(f"Restored SQLite state to {rdb}")

    # Restart Homebar service & launch
    run_ssh(c, "pkill -f org.rawin.launcher.service || true")
    run_ssh(
        c,
        'luna-send -n 1 -f luna://com.webos.applicationManager/launch \'{"id":"com.webos.app.home","params":{"activateType":"home","launchType":"homeKey"}}\'',
    )
    print("Homebar restored and launched.")

    sftp.close()
    c.close()


if __name__ == "__main__":
    main()
