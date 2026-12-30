"""One-time local setup. Never save the root credential in app settings."""
import base64
import getpass
import http.client
import json
import re
import subprocess
import sys


def main():
    if not sys.stdin.isatty() or not sys.stdout.isatty():
        sys.exit("Run from an interactive terminal.")
    target = subprocess.check_output([
        "node", "-e",
        "const env=require('node:util').parseEnv(require('node:fs').readFileSync('.env.local','utf8'));"
        "const url=new URL(env.CLOUDINARY_URL);console.log(url.hostname,url.username);",
    ], text=True, stderr=subprocess.DEVNULL).split()
    cloud, key = target
    if not re.fullmatch(r"[a-z0-9_-]+", cloud) or not key.isdecimal():
        sys.exit("Check CLOUDINARY_URL in .env.local.")
    print(f"Cloud: {cloud}. Target API key ends in {key[-4:]}.")
    if input("Grant Manager on occ-profiles to this key? Type yes: ") != "yes":
        sys.exit("Cancelled.")
    root = getpass.getpass("Root API key number (hidden): ").strip()
    if not root.isdecimal() or root == key:
        sys.exit("Expected a separate root key.")
    secret = getpass.getpass("Root API secret (hidden): ").strip()
    auth = base64.b64encode(f"{root}:{secret}".encode()).decode()

    def request(path, data=None):
        conn = http.client.HTTPSConnection("api.cloudinary.com", timeout=15)
        try:
            conn.request("POST" if data else "GET", f"/v1_1/{cloud}/{path}",
                         json.dumps(data) if data else None,
                         {"Authorization": "Basic " + auth, "Content-Type": "application/json"})
            response = conn.getresponse()
            if not 200 <= response.status < 300:
                sys.exit(f"Cloudinary returned HTTP {response.status}. Check permissions.")
            return json.loads(response.read() or b"{}")
        finally:
            conn.close()

    folders = request("folders?max_results=500")["folders"]
    folder = next((f for f in folders if f["path"] == "occ-profiles"), None)
    if not folder or not re.fullmatch(r"[\w-]+", folder.get("external_id", "")):
        sys.exit("Could not identify the top-level occ-profiles folder.")
    path = "folder_operations/invite/" + folder["external_id"]
    role = "cld::role::folder::manager"

    def granted():
        return any(p["type"] == "apiKey" and str(p["id"]) == key
                   and any(r["id"] == role for r in p["roles"])
                   for p in request(path)["shared_with"])

    if not granted():
        request(path, {"operation": "add", "principal": {"type": "apiKey", "id": key},
                       "roles": [role]})
        if not granted():
            sys.exit("Grant not confirmed. Check the folder permissions.")
    print("Verified Manager access on occ-profiles.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, subprocess.SubprocessError, http.client.HTTPException):
        sys.exit("Setup could not be verified. Check .env.local and Cloudinary access.")
