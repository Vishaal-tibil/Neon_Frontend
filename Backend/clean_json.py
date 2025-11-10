import json, os

IN = "C:/VS Studio/VS STUDIO/Neon/fashion_metadata_final.json"
OUT_DIR = "C:/VS Studio/VS STUDIO/Neon/Backend/Data"
OUT = f"{OUT_DIR}/posts.json"

# ensure folder exists
os.makedirs(OUT_DIR, exist_ok=True)

data = json.load(open(IN, "r", encoding="utf-8"))
cleaned = []

for item in data:
    path = item.get("local_images")
    if not path:
        continue

    filename = os.path.basename(path)

    cleaned.append({
        "timestamp": item.get("timestamp") or None,
        "hashtags": item.get("hashtags") or [],
        "followersCount": item.get("followersCount") or 0,
        "likesCount": item.get("likesCount") or 0,
        "caption": item.get("caption") or "",
        "locationName": item.get("locationName") or "",
        "url": item.get("url") or "",
        "imageName": filename
    })

with open(OUT, "w", encoding="utf-8") as f:
    json.dump(cleaned, f, indent=2)

print("OK:", OUT)
