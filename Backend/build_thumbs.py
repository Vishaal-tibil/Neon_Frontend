from PIL import Image
import os

ORIGINAL = r"C:\VS Studio\VS STUDIO\Neon\Backend\Images\originals"
THUMBS = r"C:\VS Studio\VS STUDIO\Neon\Backend\Images\thumbs"

os.makedirs(THUMBS, exist_ok=True)

for f in os.listdir(ORIGINAL):
    if not f.lower().endswith((".jpg",".jpeg",".png",".webp")):
        continue
    src = os.path.join(ORIGINAL, f)
    out = os.path.join(THUMBS, f.rsplit(".",1)[0] + ".webp")

    if os.path.exists(out):
        continue

    try:
        img = Image.open(src).convert("RGB")
        img.thumbnail((512,512))
        img.save(out, "WEBP", quality=80)
        print("Created:", out)
    except:
        pass
