import json
from tv_setup import get_ssh, run_cmd

ssh = get_ssh()
print("=== FINAL VERIFICATION ===")

# 1. listApps check
out, _ = run_cmd(ssh, "luna-send -n 1 luna://com.webos.applicationManager/listApps '{}'")
data = json.loads(out)
apps = {app['id']: app for app in data.get('apps', [])}

# GreenRadio
greenradio_present = 'org.greenradio.app' in apps
out_gr_disk, _ = run_cmd(ssh, "ls -ld /media/developer/apps/usr/palm/applications/org.greenradio.app 2>/dev/null")
print(f"GreenRadio in listApps: {greenradio_present}, on disk: {bool(out_gr_disk)}")
assert not greenradio_present, "GreenRadio should not be in listApps"
assert not out_gr_disk, "GreenRadio should not be on disk"

# YouTube AdFree
yt_app = apps.get('youtube.leanback.v4')
print(f"YouTube in listApps: {bool(yt_app)}")
if yt_app:
    print(f"  Title: {yt_app.get('title')}")
    print(f"  Folder: {yt_app.get('folderPath')}")
    print(f"  Version: {yt_app.get('version')}")
assert yt_app, "YouTube AdFree must be in listApps"
assert yt_app.get('folderPath') == '/media/developer/apps/usr/palm/applications/youtube.leanback.v4'
assert yt_app.get('title') == 'YouTube AdFree'

out_cryptofs, _ = run_cmd(ssh, "ls -ld /media/cryptofs/apps/usr/palm/applications/youtube.leanback.v4 2>/dev/null")
out_img, _ = run_cmd(ssh, "ls -ld /media/cryptofs/apps/usr/palm/data/images/youtube.leanback.v4 2>/dev/null")
out_mount, _ = run_cmd(ssh, "mount | grep -i youtube")
assert not out_cryptofs, "Stock YouTube should not be in cryptofs"
assert not out_img, "Stock YouTube image should not be in cryptofs"
assert not out_mount, "Stock YouTube should not be mounted"

# Moonlight
moonlight_app = apps.get('com.limelight.webos')
print(f"Moonlight in listApps: {bool(moonlight_app)}")
if moonlight_app:
    print(f"  Title: {moonlight_app.get('title')}")
    print(f"  Folder: {moonlight_app.get('folderPath')}")
    print(f"  Version: {moonlight_app.get('version')}")
assert moonlight_app, "Moonlight must be in listApps"
assert moonlight_app.get('folderPath') == '/media/developer/apps/usr/palm/applications/com.limelight.webos'

print("\nALL VERIFICATION CHECKS PASSED PERFECTLY!")
ssh.close()
