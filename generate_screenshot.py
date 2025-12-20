#!/usr/bin/env python3
from PIL import Image, ImageDraw, ImageFont

# Pebble screen size
WIDTH = 144
HEIGHT = 168

# Create black background
img = Image.new('RGB', (WIDTH, HEIGHT), color='black')
draw = ImageDraw.Draw(img)

# Try to use system font, fallback to default
try:
    title_font = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 18)
    text_font = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 13)
except:
    title_font = ImageFont.load_default()
    text_font = ImageFont.load_default()

# Draw centered text
text_lines = [
    "Sunset &",
    "Sunrise",
    "",
    "to",
    "",
    "Timeline"
]

y_offset = 40
for line in text_lines:
    if line:  # Skip empty lines for spacing
        bbox = draw.textbbox((0, 0), line, font=title_font)
        text_width = bbox[2] - bbox[0]
        x = (WIDTH - text_width) // 2
        draw.text((x, y_offset), line, fill='white', font=title_font)
    y_offset += 22

# Save the image
output_path = 'pebble-screenshot.png'
img.save(output_path)
print(f"Screenshot created: {output_path}")
print(f"Size: {WIDTH}x{HEIGHT}px")
