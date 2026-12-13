# Shared helpers for the browser tests: serves tests/site (a TEST COPY of the game) and opens it in headless Chromium.
import os, sys, threading, http.server, socketserver, functools
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, 'site')
THREE = os.path.join(HERE, 'node_modules', 'three', 'build', 'three.min.js')

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

def serve():
    s = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); s.allow_reuse_address = True
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s, s.server_address[1]

def launch(p, port, logs):
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
    pg = b.new_context(viewport={'width': 320, 'height': 200}).new_page()   # tiny viewport: software GL cannot draw the full scene
    def route(r):
        u = r.request.url
        if 'three@0.149.0' in u: r.fulfill(path=THREE, content_type='application/javascript')
        elif 'peerjs' in u or 'google' in u or 'jsdelivr' in u: r.abort()
        else: r.continue_()
    pg.route('**/*', route)
    pg.on('console', lambda m: logs.append(('console.' + m.type, m.text)))
    pg.on('pageerror', lambda e: logs.append(('pageerror', str(e))))
    pg.goto(f'http://127.0.0.1:{port}/index.html')
    return b, pg
