import paramiko
import json
import time

TV_IP = "192.168.1.38"
TV_USER = "root"
TV_PASS = "alpine"

def run_cmd(ssh, cmd):
    print(f"\n>>> Running: {cmd}")
    stdin, stdout, stderr = ssh.exec_command(cmd)
    out = stdout.read().decode('utf-8', errors='replace').strip()
    err = stderr.read().decode('utf-8', errors='replace').strip()
    if out:
        print(f"STDOUT: {out}")
    if err:
        print(f"STDERR: {err}")
    return out, err

def main():
    ssh = paramiko.SSHClient()
    ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    ssh.connect(TV_IP, port=22, username=TV_USER, password=TV_PASS, timeout=10)
    print("SSH connection successful!")

    # 1. listApps check
    out, _ = run_cmd(ssh, "luna-send -n 1 luna://com.webos.applicationManager/listApps '{}'")
    data = json.loads(out)
    apps = {app['id']: app for app in data.get('apps', [])}

    print("\n--- CHECK 1: GreenRadio ---")
    greenradio_in_list = 'org.greenradio.app' in apps
    out_gr_disk, _ = run_cmd(ssh, "ls -ld /media/developer/apps/usr/palm/applications/org.greenradio.app 2>/dev/null")
    print(f"GreenRadio in listApps: {greenradio_in_list}, on disk: {bool(out_gr_disk)}")
    assert not greenradio_in_list, "GreenRadio must not be in listApps"
    assert not out_gr_disk, "GreenRadio must not be on disk"

    print("\n--- CHECK 2: YouTube AdFree ---")
    yt_app = apps.get('youtube.leanback.v4')
    assert yt_app is not None, "youtube.leanback.v4 not found in listApps"
    print(f"YouTube title: {yt_app.get('title')}")
    print(f"YouTube folderPath: {yt_app.get('folderPath')}")
    assert yt_app.get('folderPath') == '/media/developer/apps/usr/palm/applications/youtube.leanback.v4', f"Unexpected folderPath: {yt_app.get('folderPath')}"

    print("\n--- CHECK 3: Moonlight ---")
    ml_app = apps.get('com.limelight.webos')
    assert ml_app is not None, "com.limelight.webos not found in listApps"
    print(f"Moonlight title: {ml_app.get('title')}")
    print(f"Moonlight folderPath: {ml_app.get('folderPath')}")
    assert ml_app.get('folderPath') == '/media/developer/apps/usr/palm/applications/com.limelight.webos', f"Unexpected folderPath: {ml_app.get('folderPath')}"

    # Check capture service availability
    print("\n--- CHECK Capture Services ---")
    run_cmd(ssh, "ls /var/luna/services/ | grep -i capture || true")
    run_cmd(ssh, "ls /usr/share/luna-service2/services.d/ | grep -i capture || true")

    ssh.close()

if __name__ == '__main__':
    main()
