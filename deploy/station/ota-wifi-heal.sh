#!/bin/bash
# Após OTA: religa Wi‑Fi STA ou o AP Ham Cockpit se o uplink sumiu (NM/wlan preso).
set -u
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
TAG=ham-cockpit-ota-wifi-heal
NET=/opt/ham-cockpit/bin/station-net
CONFIG=/opt/ham-cockpit/net/config.json
WLAN="${HAMCOCKPIT_WLAN:-${CATBRIDGE_WLAN:-wlan0}}"

log() { logger -t "$TAG" "$*"; }

has_default_route() {
  ip -4 route show default 2>/dev/null | grep -q .
}

wifi_sta_active() {
  nmcli -t -f NAME,TYPE con show --active 2>/dev/null \
    | awk -F: '$2=="802-11-wireless" && $1!="Ham-Cockpit-AP" && $1!="Hotspot" {print $1; exit}'
}

nm_managed_wlan() {
  [[ -d "/sys/class/net/$WLAN" ]] || return 0
  nmcli device set "$WLAN" managed yes 2>/dev/null || true
  pkill -f '/etc/ham-cockpit/hostapd-ap.conf' 2>/dev/null || true
}

if ! systemctl is-active --quiet NetworkManager.service 2>/dev/null; then
  log "NetworkManager inativo — nada a fazer"
  exit 0
fi

rfkill unblock wifi 2>/dev/null || true
rfkill unblock wlan 2>/dev/null || true
nmcli radio wifi on 2>/dev/null || true
nm_managed_wlan

if has_default_route; then
  sta="$(wifi_sta_active || true)"
  log "uplink OK${sta:+ (STA $sta)}"
  exit 0
fi

if [[ -x "$NET" ]]; then
  pref=wifi
  if [[ -f "$CONFIG" ]]; then
    pref="$(python3 - "$CONFIG" <<'PY' 2>/dev/null || echo wifi
import json, sys
try:
    d = json.load(open(sys.argv[1], encoding="utf-8"))
except Exception:
    print("wifi")
else:
    print("ethernet" if d.get("link") == "ethernet" else "wifi")
PY
)"
  fi
  "$NET" link "$pref" >/dev/null 2>&1 || true
  sleep 3
  if ! has_default_route && [[ "$pref" == "ethernet" ]]; then
    "$NET" failover >/dev/null 2>&1 || true
    sleep 3
  elif ! has_default_route; then
    "$NET" failover >/dev/null 2>&1 || true
    sleep 3
  fi
fi

if has_default_route; then
  log "uplink restaurado após heal"
  exit 0
fi

if [[ -z "$(wifi_sta_active || true)" ]]; then
  systemctl start --no-block ham-cockpit-ap.service 2>/dev/null || true
  log "sem rota default — agendou ham-cockpit-ap (192.168.4.1)"
fi
exit 0