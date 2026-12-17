HARBOR & PINE - THE MARK
========================
A pine tree made of three stacked, notched tiers (left face pine, right face deep pine)
standing on two harbor wave lines, with a lantern-amber moon. Flat colours only.

Files
  mark.svg        full colour, viewBox 0 0 64 64
  mark-mono.svg   identical geometry, every fill/stroke = currentColor
  (the icon/splash PNGs in ../images are rendered from this same geometry)

Palette used
  pine #1F5A46   deep pine #123D30   lantern amber #F2B134   lake teal #2E6F84
  (on dark backgrounds the app icon recolours it: tree + waves paper #F4EFE6, right face #D8CFBC, moon amber)

How to transcribe to react-native-svg
  <Svg viewBox="0 0 64 64"> ... children in the order below (back to front) ... </Svg>
  rect -> <Rect>, polygon -> <Polygon>, circle -> <Circle>, path -> <Path>.
  Attribute names map 1:1 (stroke-width -> strokeWidth, stroke-linecap -> strokeLinecap, ...).
  For the mono version replace every colour by your tint prop (e.g. color).
  Only shapes below are used: no groups, gradients, filters, text or transforms.

Shapes (draw order, back to front). Each line = element name + its attributes.
rect x="29.5" y="40" width="5" height="14" fill="#123D30"
polygon points="32,4 42,22 32,17.5 31.6,17.4 31.6,5.1" fill="#123D30"
polygon points="32,4 32,17.5 22,22" fill="#1F5A46"
polygon points="32,13.5 47,35 32,28.5 31.6,28.4 31.6,14.5" fill="#123D30"
polygon points="32,13.5 32,28.5 17,35" fill="#1F5A46"
polygon points="32,23.5 52,48 32,40 31.6,39.9 31.6,24.4" fill="#123D30"
polygon points="32,23.5 32,40 12,48" fill="#1F5A46"
circle cx="50" cy="12" r="4.5" fill="#F2B134"
path d="M7 54 Q12 50.4 17 54 Q22 57.6 27 54 Q32 50.4 37 54 Q42 57.6 47 54 Q52 50.4 57 54" fill="none" stroke="#2E6F84" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"
path d="M17 60 Q22 63.6 27 60 Q32 56.4 37 60 Q42 63.6 47 60" fill="none" stroke="#2E6F84" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"

Mono shapes: same lines with every "#RRGGBB" replaced by currentColor (fill="none" stays on the two wave paths).
