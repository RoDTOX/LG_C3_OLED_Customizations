import paramiko

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect('192.168.1.38', port=22, username='root', password='alpine', timeout=10)

def run(cmd):
    print(f"\nCMD: {cmd}")
    _, stdout, stderr = ssh.exec_command(cmd)
    out = stdout.read().decode('utf-8', errors='replace').strip()
    err = stderr.read().decode('utf-8', errors='replace').strip()
    print("OUT:", out)
    if err:
        print("ERR:", err)
    return out

run("cat /usr/share/luna-service2/services.d/com.webos.service.capture.service")
run("""luna-send -n 1 -d luna://com.webos.service.capture/executeOneShot '{"path":"/tmp/screenshot.png","method":"DISPLAY"}'""")
run("ls -l /tmp/screenshot.png")

ssh.close()
