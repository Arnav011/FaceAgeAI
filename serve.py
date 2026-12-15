"""Run FaceAge AI locally: python serve.py"""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import os
import webbrowser

ROOT = Path(__file__).resolve().parent
os.chdir(ROOT)
HOST, PORT = "127.0.0.1", 8000
url = f"http://{HOST}:{PORT}"
print(f"FaceAge AI is running at {url}")
print("Press Ctrl+C to stop. Camera access is allowed on localhost.")
try:
    webbrowser.open(url)
except Exception:
    pass
ThreadingHTTPServer((HOST, PORT), SimpleHTTPRequestHandler).serve_forever()
