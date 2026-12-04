#!/bin/sh
# Save/re-apply Homebar custom mods (maxFavourites=12, 5-day weather, smooth crossfade, custom icons)
# Usage: sh /var/lib/webosbrew/apply-homebar-mods.sh [apply|restore-orig]
set -eu
BACKUP_DIR=/var/lib/webosbrew/homebar-mods-backup
PANEL=/media/developer/apps/usr/palm/applications/org.rawin.launcher/Panel.qml
MAINQ=/media/developer/apps/usr/palm/applications/org.rawin.launcher/main.qml
SETUP=/media/developer/apps/usr/palm/services/org.rawin.launcher.service/setup.js
SERVICE=/media/developer/apps/usr/palm/services/org.rawin.launcher.service/service.js

case "${1:-apply}" in
  apply)
    if [ -f "$BACKUP_DIR/Panel.qml.mod" ] && [ -f "$BACKUP_DIR/main.qml.mod" ] && [ -f "$BACKUP_DIR/setup.js.mod" ] && [ -f "$BACKUP_DIR/service.js.mod" ]; then
      cp -p "$PANEL" "$BACKUP_DIR/Panel.qml.pre-reapply.bak" 2>/dev/null || true
      cp -p "$MAINQ" "$BACKUP_DIR/main.qml.pre-reapply.bak" 2>/dev/null || true
      cp -p "$SETUP" "$BACKUP_DIR/setup.js.pre-reapply.bak" 2>/dev/null || true
      cp -p "$SERVICE" "$BACKUP_DIR/service.js.pre-reapply.bak" 2>/dev/null || true
      cp -p "$BACKUP_DIR/Panel.qml.mod" "$PANEL"
      cp -p "$BACKUP_DIR/main.qml.mod" "$MAINQ"
      cp -p "$BACKUP_DIR/setup.js.mod" "$SETUP"
      cp -p "$BACKUP_DIR/service.js.mod" "$SERVICE"
      node -c "$SETUP"
      node -c "$SERVICE"
      rm -f /media/developer/apps/usr/palm/applications/org.rawin.launcher/cache/* 2>/dev/null || true
      echo "Applied custom Panel.qml, main.qml, setup.js, and service.js from $BACKUP_DIR"
    else
      echo "Missing .mod snapshots in $BACKUP_DIR" >&2
      exit 1
    fi
    ;;
  restore-orig)
    if [ -f "$BACKUP_DIR/Panel.qml.v0.20.3.orig" ] && [ -f "$BACKUP_DIR/main.qml.v0.20.3.orig" ] && [ -f "$BACKUP_DIR/setup.js.v0.20.3.orig" ] && [ -f "$BACKUP_DIR/service.js.v0.20.3.orig" ]; then
      cp -p "$BACKUP_DIR/Panel.qml.v0.20.3.orig" "$PANEL"
      cp -p "$BACKUP_DIR/main.qml.v0.20.3.orig" "$MAINQ"
      cp -p "$BACKUP_DIR/setup.js.v0.20.3.orig" "$SETUP"
      cp -p "$BACKUP_DIR/service.js.v0.20.3.orig" "$SERVICE"
      echo "Restored original v0.20.3 files"
    else
      echo "Missing .orig backups in $BACKUP_DIR" >&2
      exit 1
    fi
    ;;
  *)
    echo "Usage: $0 [apply|restore-orig]" >&2
    exit 2
    ;;
esac

PID=$(ps -eo pid,comm | awk '/org.rawin.launc/ {print $1}' | head -n 1 || true)
[ -n "$PID" ] && kill "$PID" 2>/dev/null || true
sleep 1
luna-send -n 1 luna://org.rawin.launcher.service/ping '{}' >/dev/null 2>&1 || true
sh /var/lib/webosbrew/rawin-launcher-home/native-home.sh stop >/dev/null 2>&1 || true
sleep 1
luna-send -n 1 luna://com.webos.applicationManager/launch '{"id":"com.webos.app.home","params":{"preload":true},"keepAlive":true}' >/dev/null 2>&1 || true
echo "Homebar services restarted."
