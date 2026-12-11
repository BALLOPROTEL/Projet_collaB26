"""Verify the Jenkins image curl protocol restrictions with isolated local fixtures."""
import http.server
import pathlib
import ssl
import subprocess
import tempfile
import threading


IMAGE = "collector-jenkins-proof:ci"
POLICY = ["--proto", "=https", "--proto-redir", "=https"]
http_requests = []


class PlainHandler(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def do_GET(self):
        http_requests.append(self.path)
        body = b"unexpected HTTP access"
        self.send_response(200)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


class SecureHandler(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def do_GET(self):
        if self.path == "/downgrade":
            self.send_response(302)
            self.send_header("Location", f"http://127.0.0.1:{plain.server_port}/target")
            self.send_header("Content-Length", "0")
            self.end_headers()
        elif self.path == "/redirect":
            self.send_response(302)
            self.send_header("Location", "/ok")
            self.send_header("Content-Length", "0")
            self.end_headers()
        else:
            body = b"fixture OK"
            self.send_response(200)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)


def run_curl(cert, url):
    return subprocess.run(
        ["docker", "run", "--rm", "--network", "host",
         "-v", f"{cert}:/fixture-ca.pem:ro", "--entrypoint", "curl", IMAGE,
         "-fsSL", *POLICY, "--cacert", "/fixture-ca.pem", "--max-time", "10", url],
        capture_output=True, text=True, timeout=30, check=False,
    )


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as directory:
        cert = pathlib.Path(directory) / "cert.pem"
        key = pathlib.Path(directory) / "key.pem"
        subprocess.run(
            ["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1",
             "-subj", "/CN=localhost", "-addext", "subjectAltName=IP:127.0.0.1",
             "-keyout", str(key), "-out", str(cert)],
            check=True, capture_output=True,
        )
        cert.chmod(0o644)
        with http.server.ThreadingHTTPServer(("127.0.0.1", 0), PlainHandler) as plain, \
             http.server.ThreadingHTTPServer(("127.0.0.1", 0), SecureHandler) as secure:
            context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
            context.load_cert_chain(cert, key)
            secure.socket = context.wrap_socket(secure.socket, server_side=True)
            threads = [threading.Thread(target=server.serve_forever, daemon=True)
                       for server in (plain, secure)]
            for thread in threads:
                thread.start()
            try:
                base = f"https://127.0.0.1:{secure.server_port}"
                positive = run_curl(cert, base + "/redirect")
                if positive.returncode != 0 or positive.stdout != "fixture OK":
                    raise RuntimeError(f"HTTPS redirect failed: {positive.stderr}")
                direct = run_curl(cert, f"http://127.0.0.1:{plain.server_port}/direct")
                downgrade = run_curl(cert, base + "/downgrade")
                if direct.returncode != 1 or downgrade.returncode != 1 or http_requests:
                    raise RuntimeError("HTTP protocol restrictions not enforced")
                print("JENKINS HTTPS POLICY: PASS (HTTPS redirect, HTTP rejected, downgrade rejected)")
            finally:
                for server in (plain, secure):
                    server.shutdown()
                for thread in threads:
                    thread.join()
