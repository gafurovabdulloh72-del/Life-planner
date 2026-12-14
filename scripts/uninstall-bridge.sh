#!/bin/bash
set -euo pipefail
LABEL="uz.abdulloh.lifedesk.bridge"
launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
rm -f "$HOME/Library/LaunchAgents/$LABEL.plist"
echo "Ko'prik o'chirildi. Sozlama va ma'lumot fayllari o'z joyida qoldi."
