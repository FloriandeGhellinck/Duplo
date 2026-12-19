#!/usr/bin/env python3
"""Tiny static server for BriqueBox (gzip for catalog.json)."""
import gzip
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PUBLIC = Path(__file__).parent / "public"


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(PUBLIC), **kwargs)

    def send_head(self):
        if self.path.endswith(".json") and "gzip" in self.headers.get("Accept-Encoding", ""):
            data = gzip.compress((PUBLIC / self.path.lstrip("/")).read_bytes(), compresslevel=6)
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Encoding", "gzip")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return None
        return super().send_head()


if __name__ == "__main__":
    print("BriqueBox sur http://localhost:8000")
    ThreadingHTTPServer(("0.0.0.0", 8000), Handler).serve_forever()
