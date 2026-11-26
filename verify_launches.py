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
        print(f"STDOUT:\n{out}")
    if err:
        print(f"STDERR:\n{err}")
    return out, err

def main():
    ssh = paramiko.SSHClient()
    ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    ssh.connect(TV_IP, port=22, username=TV_USER, password=TV_PASS, timeout=10)
    sftp = ssh.open_sftp()

    print("=== TESTING YOUTUBE LAUNCH ===")
    out, _ = run_cmd(ssh, """luna-send -n 1 -d luna://com.webos.applicationManager/launch '{"id":"youtube.leanback.v4"}'""")
    yt_launch = json.loads(out)
    assert yt_launch.get('returnValue') is True, f"Failed to launch YouTube: {yt_launch}"
    print("YouTube launch returned success!")
    time.sleep(4)

    # Check foreground app
    out, _ = run_cmd(ssh, """luna-send -n 1 -d luna://com.webos.applicationManager/getForegroundAppInfo '{}'""")
    print("Foreground app info:", out)

    # Capture YouTube screenshot
    run_cmd(ssh, """luna-send -n 1 -d luna://com.webos.service.capture/executeOneShot '{"path":"/tmp/screenshot_yt.png","method":"DISPLAY"}'""")
    sftp.get('/tmp/screenshot_yt.png', 'tv_screenshot_youtube.png')
    print("Saved tv_screenshot_youtube.png locally.")

    # Close YouTube
    run_cmd(ssh, """luna-send -n 1 -d luna://com.webos.applicationManager/close '{"id":"youtube.leanback.v4"}'""")
    time.sleep(2)

    print("\n=== TESTING MOONLIGHT LAUNCH ===")
    out, _ = run_cmd(ssh, """luna-send -n 1 -d luna://com.webos.applicationManager/launch '{"id":"com.limelight.webos"}'""")
    ml_launch = json.loads(out)
    assert ml_launch.get('returnValue') is True, f"Failed to launch Moonlight: {ml_launch}"
    print("Moonlight launch returned success!")
    time.sleep(4)

    # Check foreground app
    out, _ = run_cmd(ssh, """luna-send -n 1 -d luna://com.webos.applicationManager/getForegroundAppInfo '{}'""")
    print("Foreground app info:", out)

    # Check moonlight processes
    run_cmd(ssh, "ps | grep -i limelight | grep -v grep")

    # Capture Moonlight screenshot
    run_cmd(ssh, """luna-send -n 1 -d luna://com.webos.service.capture/executeOneShot '{"path":"/tmp/screenshot_moonlight.png","method":"DISPLAY"}'""")
    sftp.get('/tmp/screenshot_moonlight.png', 'tv_screenshot_moonlight.png')
    print("Saved tv_screenshot_moonlight.png locally.")

    sftp.close()
    ssh.close()
    print("\nALL LAUNCH AND SCREENSHOT TESTS COMPLETED SUCCESSFULLY!")

if __name__ == '__main__':
    main()
