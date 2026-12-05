#!/usr/bin/env python3
"""Serve Twinkle Karts for local play.

    python3 tools/serve.py 8765     # then open http://localhost:8765/
"""
import argparse
import http.server
import os
import socketserver

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".mjs": "text/javascript",
        ".webmanifest": "application/manifest+json",
        ".svg": "image/svg+xml",
    }

    def end_headers(self):
        # No caching while developing, so refreshes always show new code.
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

def main():
    ap = argparse.ArgumentParser(description="Serve the game")
    ap.add_argument("port", nargs="?", type=int, default=8765)
    args = ap.parse_args()
    os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("", args.port), Handler) as httpd:
        print(f"🌈 Twinkle Karts ready at http://localhost:{args.port}/")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nBye, little racers! 💖")

if __name__ == "__main__":
    main()
