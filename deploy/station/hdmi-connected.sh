#!/bin/bash
# Saída 0 se algum conector de vídeo externo (HDMI/DP) estiver ligado.
# Usado pelo ham-cockpit-vfo.service (ExecCondition) e pelo udev de hot-plug.
set -euo pipefail

connected() {
  local f status name
  for f in /sys/class/drm/card*-*; do
    [[ -d "$f" ]] || continue
    name="$(basename "$f")"
    [[ "$name" == *HDMI* || "$name" == *DP* || "$name" == *DVI* ]] || continue
    [[ -r "$f/status" ]] || continue
    status="$(tr -d ' \n\r' <"$f/status" 2>/dev/null || true)"
    if [[ "$status" == "connected" ]]; then
      return 0
    fi
  done
  return 1
}

if connected; then
  exit 0
fi
exit 1