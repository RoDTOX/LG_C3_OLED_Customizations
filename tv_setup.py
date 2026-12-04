import paramiko
import json
import os
import sys
import time

TV_IP = "192.168.1.59"
TV_USER = "root"
TV_PASS = "alpine"

def get_ssh():
    ssh = paramiko.SSHClient()
    ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    ssh.connect(TV_IP, port=22, username=TV_USER, password=TV_PASS, timeout=10)
    return ssh

def run_cmd(ssh, cmd):
    print(f"\n>>> Running: {cmd}")
    stdin, stdout, stderr = ssh.exec_command(cmd)
    out = stdout.read().decode('utf-8', errors='replace').strip()
    err = stderr.read().decode('utf-8', errors='replace').strip()
    if out:
        print(f"STDOUT:\n{out}")
    if err:
        print(f"STDERR:\n{err}")
    return out, err

def step1_remove_greenradio(ssh):
    print("\n--- STEP 1: Remove GreenRadio ---")
    run_cmd(ssh, "ps | grep -i greenradio | grep -v grep")
    run_cmd(ssh, "rm -rf /media/developer/apps/usr/palm/applications/org.greenradio.app")
    run_cmd(ssh, "luna-send -n 1 luna://com.webos.applicationManager/rescan '{}'")

def step2_fix_youtube(ssh):
    print("\n--- STEP 2: Fix YouTube AdFree ---")
    # Check if youtube running
    run_cmd(ssh, "luna-send -n 1 luna://com.webos.applicationManager/close '{\"id\":\"youtube.leanback.v4\"}'")
    time.sleep(1)
    
    # Try stock app removal via appInstallService
    print("Calling appInstallService/remove for stock youtube...")
    run_cmd(ssh, "luna-send -n 1 luna://com.webos.appInstallService/remove '{\"id\":\"youtube.leanback.v4\"}'")
    time.sleep(2)
    
    # Check if cryptofs or squashfs still present
    out, _ = run_cmd(ssh, "ls -ld /media/cryptofs/apps/usr/palm/applications/youtube.leanback.v4 2>/dev/null")
    out2, _ = run_cmd(ssh, "mount | grep -i youtube")
    
    if "/media/squashfs/apps/youtube.leanback.v4" in out2 or "youtube.leanback.v4" in out:
        print("Stock YouTube still mounted or in cryptofs. Cleaning up manually...")
        # Unmount any mounts
        run_cmd(ssh, "umount -l /var/palm/jail/youtube.leanback.v4/media/cryptofs/apps/usr/palm/applications/youtube.leanback.v4 2>/dev/null || true")
        run_cmd(ssh, "umount -l /media/cryptofs/apps/usr/palm/applications/youtube.leanback.v4 2>/dev/null || true")
        run_cmd(ssh, "umount -l /media/squashfs/apps/youtube.leanback.v4 2>/dev/null || true")
        run_cmd(ssh, "rm -rf /media/cryptofs/apps/usr/palm/data/images/youtube.leanback.v4")
        run_cmd(ssh, "rm -rf /media/cryptofs/apps/usr/palm/applications/youtube.leanback.v4")
    
    # Rescan applicationManager
    print("Calling applicationManager rescan...")
    run_cmd(ssh, "luna-send -n 1 luna://com.webos.applicationManager/rescan '{}'")

def check_status(ssh):
    print("\n--- Verifying Apps ---")
    out, _ = run_cmd(ssh, "luna-send -n 1 luna://com.webos.applicationManager/listApps '{}'")
    try:
        data = json.loads(out)
        apps = {app['id']: app.get('folderPath', '') for app in data.get('apps', [])}
        for target in ['youtube.leanback.v4', 'org.greenradio.app', 'com.limelight.webos']:
            print(f"RESULT {target}: {apps.get(target, 'NOT_INSTALLED')}")
        return apps
    except Exception as e:
        print("Failed to parse listApps JSON:", e)
        return {}

if __name__ == '__main__':
    ssh = get_ssh()
    step1_remove_greenradio(ssh)
    step2_fix_youtube(ssh)
    check_status(ssh)
    ssh.close()
