"""One-time local setup. Never save the root credential in app settings."""
import argparse
import base64
import getpass
import http.client
import json
import re
import subprocess
import sys


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--backup", action="store_true",
                        help="Grant folder Viewer and configure the private demo-backup environment")
    backup = parser.parse_args().backup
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
    access = "Viewer" if backup else "Manager"
    if backup:
        repo = "julesuuu/oneclickcredentials-backups"
        scope = ["--repo", repo, "--env", "demo-backup"]
        visibility = subprocess.check_output(
            ["gh", "repo", "view", repo, "--json", "visibility", "--jq", ".visibility"],
            text=True,
        ).strip()
        if visibility != "PRIVATE":
            sys.exit("Expected a private backup repository.")
        app_key = key
        key = getpass.getpass("occ-backup API key number (hidden): ").strip()
        if not key.isdecimal() or key == app_key:
            sys.exit("Expected a separate backup key.")
        print(f"Will set CLOUDINARY_CLOUD_NAME and CLOUDINARY_API_SECRET in {repo}:demo-backup.")
    print(f"Cloud: {cloud}. Target API key ends in {key[-4:]}.")
    if input(f"Grant {access} on occ-profiles and proceed? Type yes: ") != "yes":
        sys.exit("Cancelled.")
    root = getpass.getpass("Root API key number (hidden): ").strip()
    if not root.isdecimal() or root == key:
        sys.exit("Expected a separate root key.")
    secret = getpass.getpass("Root API secret (hidden): ").strip()
    auth = base64.b64encode(f"{root}:{secret}".encode()).decode()

    def request(path, data=None, credential=auth):
        conn = http.client.HTTPSConnection("api.cloudinary.com", timeout=15)
        try:
            conn.request("POST" if data else "GET", f"/v1_1/{cloud}/{path}",
                         json.dumps(data) if data else None,
                         {"Authorization": "Basic " + credential, "Content-Type": "application/json"})
            response = conn.getresponse()
            if not 200 <= response.status < 300:
                sys.exit(f"Cloudinary returned HTTP {response.status}. Check permissions.")
            return json.loads(response.read() or b"{}")
        finally:
            conn.close()

    if backup:
        backup_secret = getpass.getpass("occ-backup API secret (hidden): ").strip()
        if not backup_secret or backup_secret == secret:
            sys.exit("Expected a separate backup secret.")
        credential = base64.b64encode(f"{key}:{backup_secret}".encode()).decode()
        if request("ping", credential=credential).get("status") != "ok":
            sys.exit("Backup credential check failed.")

    folders = request("folders?max_results=500")["folders"]
    folder = next((f for f in folders if f["path"] == "occ-profiles"), None)
    if not folder or not re.fullmatch(r"[\w-]+", folder.get("external_id", "")):
        sys.exit("Could not identify the top-level occ-profiles folder.")
    path = "folder_operations/invite/" + folder["external_id"]
    role = "cld::role::folder::" + access.lower()

    def granted():
        roles = {r["id"] for p in request(path)["shared_with"]
                 if p["type"] == "apiKey" and str(p["id"]) == key for r in p["roles"]}
        if backup and roles - {role}:
            sys.exit("Backup key has additional folder roles. Review before continuing.")
        return role in roles

    if not granted():
        request(path, {"operation": "add", "principal": {"type": "apiKey", "id": key},
                       "roles": [role]})
        if not granted():
            sys.exit("Grant not confirmed. Check the folder permissions.")
    print(f"Verified {access} access on occ-profiles.")
    if backup:
        subprocess.run(["gh", "variable", "set", "CLOUDINARY_CLOUD_NAME", *scope],
                       input=cloud, text=True, check=True)
        subprocess.run(["gh", "secret", "set", "CLOUDINARY_API_SECRET", *scope],
                       input=backup_secret, text=True, check=True)
        print("Configured demo-backup. Encrypted recovery still needs verification.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, subprocess.SubprocessError, http.client.HTTPException):
        sys.exit("Setup could not be verified. Check .env.local and Cloudinary access.")
