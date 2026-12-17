#!/usr/bin/env bash
# Draws the Petty Court icon/splash/favicon in code with ImageMagick.
set -e
cd "$(dirname "$0")/.."
mkdir -p assets

gavel_art() {
  local OUT=$1
  magick -size 1024x1024 xc:none \
    -fill '#FFC53D' -draw "circle 512,410 512,230" \
    -fill none -stroke '#E8B92E' -strokewidth 16 -draw "circle 512,410 512,230" -stroke none \
    -fill '#FFF6E9' -draw "push graphic-context translate 512,512 rotate -38 rectangle -46,-350 46,-140 pop graphic-context" \
    -fill '#FFC53D' -stroke '#B98A1B' -strokewidth 12 -draw "push graphic-context translate 512,512 rotate -38 roundrectangle -256,-470 256,-330 60,60 pop graphic-context" \
    -fill '#E8402A' -draw "push graphic-context translate 512,512 rotate -38 rectangle -256,-57 256,57 pop graphic-context" -stroke none \
    -fill '#FFF6E9' -draw "ellipse 512,905 115,46 0,360" "$OUT"
}

# main icon: plum rounded square + art
magick -size 1024x1024 xc:none \
  -fill '#17131F' -draw "roundrectangle 0,0 1023,1023 200,200" \
  \( -size 1024x1024 xc:none -fill none \
     -fill '#FFC53D' -draw "circle 512,410 512,230" \
     -fill none -stroke '#E8B92E' -strokewidth 16 -draw "circle 512,410 512,230" -stroke none \
     -fill '#FFF6E9' -draw "push graphic-context translate 512,512 rotate -38 rectangle -46,-350 46,-140 pop graphic-context" \
     -fill '#FFC53D' -stroke '#B98A1B' -strokewidth 12 -draw "push graphic-context translate 512,512 rotate -38 roundrectangle -256,-470 256,-330 60,60 pop graphic-context" \
     -fill '#E8402A' -draw "push graphic-context translate 512,512 rotate -38 rectangle -256,-57 256,57 pop graphic-context" -stroke none \
     -fill '#FFF6E9' -draw "ellipse 512,905 115,46 0,360" \) \
  -compose over -composite assets/icon.png

# adaptive icon foreground (transparent bg)
gavel_art /tmp/fg.png
cp /tmp/fg.png assets/adaptive-icon.png

# favicon 48
magick -size 48x48 xc:none \
  -fill '#17131F' -draw "roundrectangle 0,0 47,47 10,10" \
  \( -size 48x48 xc:none \
     -fill '#FFC53D' -draw "circle 24,19 24,11" \
     -fill '#FFF6E9' -draw "push graphic-context translate 24,24 rotate -38 rectangle -3,-18 3,-7 pop graphic-context" \
     -fill '#FFC53D' -draw "push graphic-context translate 24,24 rotate -38 roundrectangle -12,-23 12,-16 3,3 pop graphic-context" \
     -fill '#E8402A' -draw "push graphic-context translate 24,24 rotate -38 rectangle -12,-3 12,3 pop graphic-context" \
     -fill '#FFF6E9' -draw "ellipse 24,43 5,2 0,360" \) \
  -compose over -composite assets/favicon.png

# splash: full-bleed plum with centered icon art
magick -size 1284x2778 xc:'#17131F' \
  \( -size 1024x1024 xc:none \
     -fill '#FFC53D' -draw "circle 512,410 512,230" \
     -fill none -stroke '#E8B92E' -strokewidth 16 -draw "circle 512,410 512,230" -stroke none \
     -fill '#FFF6E9' -draw "push graphic-context translate 512,512 rotate -38 rectangle -46,-350 46,-140 pop graphic-context" \
     -fill '#FFC53D' -stroke '#B98A1B' -strokewidth 12 -draw "push graphic-context translate 512,512 rotate -38 roundrectangle -256,-470 256,-330 60,60 pop graphic-context" \
     -fill '#E8402A' -draw "push graphic-context translate 512,512 rotate -38 rectangle -256,-57 256,57 pop graphic-context" -stroke none \
     -fill '#FFF6E9' -draw "ellipse 512,905 115,46 0,360" \
     -resize 760x760 \) \
  -gravity center -compose over -composite assets/splash.png

identify assets/icon.png assets/favicon.png assets/splash.png assets/adaptive-icon.png
