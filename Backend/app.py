from flask import Flask, jsonify, send_from_directory, request
from flask_cors import CORS
import json, os

app = Flask(__name__)
CORS(app)

BASE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(BASE, "Data", "posts.json")
ORIGINAL = os.path.join(BASE, "Images", "originals")
THUMBS = os.path.join(BASE, "Images", "thumbs")

def load_posts():
    return json.load(open(DATA, "r", encoding="utf-8"))

@app.route("/images/<path:name>")
def img(name):
    return send_from_directory(ORIGINAL, name)

@app.route("/thumbs/<path:name>")
def thumb(name):
    return send_from_directory(THUMBS, name)

@app.route("/api/metadata")
def metadata():
    offset = int(request.args.get("offset", 0))
    limit = int(request.args.get("limit", 80))
    posts = load_posts()
    total = len(posts)
    page = posts[offset: offset+limit]

    for p in page:
        p["thumb"] = p["imageName"].split(".")[0] + ".webp"

    return jsonify({"total": total, "items": page})

app.run(port=5000, debug=True)
