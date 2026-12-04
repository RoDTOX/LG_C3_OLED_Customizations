# Homebar Custom Redesign (webOS 6.5 / LG OLED C1)

Custom UI redesign, unified Dark OLED Glass icon pack, smooth crossfade animation, and debloat configuration for **Homebar (`org.rawin.launcher` v0.20.3)** running in **System Home (`native-home`)** mode on rooted webOS 6.5.3.

![Live Preview](screenshots/homebar_redesign_live.png)

## Highlights

- **Dynamic Top-Left Weather Card (`W2` compact):**
  - Dark OLED Glass card whose gradient, border, and colored vector icons adapt to live weather conditions (warm amber for clear/sun, cool sky blue for partly cloudy/rain, icy cyan for snow, indigo at night).
  - Subtle floating animation on the main weather icon (active only while Homebar is in foreground).
  - Compact 5-day forecast (`76px` columns).
- **Animated Top-Right Status & Clock Card (`C2` combined):**
  - Compact OLED Glass card with a subtle living aura smoothly cycling `emerald -> sky -> amber`.
  - Left column: active source/app (`• Live TV`) + sunrise/sunset time (`Apus`/`Rasarit`) and live `RAM XX%`.
  - Right column: bold clock + Romanian date underneath.
- **Tiered Bottom Dock (`D2`) & Refined Hints (`H1`):**
  - First 5 primary apps (`Netflix`, `YouTube`, `Spotify`, `Moonlight`, `Radio`) at 100% size and opacity.
  - Thin vertical divider separating 4 secondary apps (`Plex`, `Chromium`, `Pinball`, `2048`) at 72% scale and 0.68 opacity (brightening to 1.0 on focus).
  - Aerial screensaver hidden from dock while continuing to run in background.
  - Single `•••` config button on the right (with `Apps`, `Inputs`, and `Close background apps` placed at the top of its menu).
  - Subtle monochrome outline hints on Home that fade out smoothly (`600ms`) after `3.5s`.
- **Unified Dark OLED Glass Icons:**
  - 10 custom `256x256` PNG icons loaded via `/var/lib/webosbrew/homebar-icons/` hook in `service.js`, including custom Moonlight (gaming crescent) and VibeRadio (Hi-Fi rotary tuner) icons.
- **Smooth Crossfade & Performance:**
  - `380ms InOutCubic` opacity + `28px` vertical lift on open/close with Wayland sync (`45ms` `showAnimTimer`, `420ms` `hideTimer`).
  - `powerOnScreen: "liveTv"`, `homeAutoLaunch: "on"`, `timeout: 60s`.
  - Preload disabled for unused apps (`config/preload-off`).

## Directory Structure

```text
homebar/
├── app/
│   ├── Panel.qml               # Redesigned Homebar UI (QtQuick 2.4 / ES5)
│   └── main.qml                # Smooth crossfade & Wayland surface sync
├── service/
│   ├── setup.js                # Open-Meteo weather (with sunrise/sunset) & /stats
│   └── service.js              # Custom icon override hook (/var/lib/webosbrew/homebar-icons)
├── icons/                      # 10 unified Dark OLED Glass 256x256 PNGs
├── config/
│   ├── homebar_state.json      # Favourites, hidden apps, and Homebar settings
│   └── preload-off             # /var/lib/webos-debloat/preload-off
├── scripts/
│   ├── apply-homebar-mods.sh   # On-TV backup/apply helper
│   └── restore_homebar.py      # PC-side restore script via SSH/SFTP
└── screenshots/
    └── homebar_redesign_live.png
```

## Restore on TV

Requires Python 3 with `paramiko` and Homebar `v0.20.3` installed in System Home (`native-home`) mode:

```bash
set TV_HOST=192.168.1.60
set TV_PASS=<your-tv-ssh-password>
python homebar/scripts/restore_homebar.py
```
