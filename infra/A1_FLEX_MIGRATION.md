# Migrating from the E2.1.Micro VM to Ampere A1.Flex

Once `oci_retry_launch.py` succeeds and the new instance is running, follow
this to move the deployed app over. Nothing on the small VM needs to be
touched first — both VMs can run simultaneously (separate Always-Free
pools), so this is a zero-downtime cutover.

## 0. One-time setup for the retry script

1. On the `cctv-check` VM: `pip install oci`
2. Create `~/.oci/config` with the four values from generating the API
   key (tenancy OCID, user OCID, region, fingerprint) plus the path to the
   downloaded private key:
   ```
   [DEFAULT]
   user=ocid1.user.oc1..xxxx
   fingerprint=xx:xx:...
   tenancy=ocid1.tenancy.oc1..xxxx
   region=<region>
   key_file=~/.oci/oci_api_key.pem
   ```
3. Put the matching SSH *public* key (not the OCI API key — your normal
   login key, same one used for the E2.1.Micro VM is fine, reused across
   both) at `infra/ssh_public_key.pub` next to the script.
4. Run it: `python3 oci_retry_launch.py` — leave it running (e.g. in
   `tmux`/`screen`, or as a one-off systemd unit) until it prints SUCCESS.

## 1. Point real YOLO detection at the new VM

Unlike the E2.1.Micro setup, this VM has enough RAM (6GB) for real
detection — install the `local-inference` extra this time:

```
ssh -i <key> ubuntu@<new-ip>
sudo apt-get update && sudo apt-get install -y software-properties-common git ffmpeg
sudo add-apt-repository -y ppa:deadsnakes/ppa && sudo apt-get update
sudo apt-get install -y python3.13 python3.13-venv
git clone --depth 1 https://github.com/MRoy03/CCTVMonitor.git ~/cip
cd ~/cip/backend
python3.13 -m venv .venv
.venv/bin/pip install --upgrade pip
.venv/bin/pip install -e ".[local-inference]"
```

## 2. Open port 8000 at the OS level

Same Oracle-specific gotcha as before — the default iptables rules block
everything but SSH:

```
sudo iptables -I INPUT 5 -p tcp --dport 8000 -m state --state NEW -j ACCEPT
sudo netfilter-persistent save
```

(No new OCI Security List rule needed — the retry script reuses the same
VCN/subnet as the E2.1.Micro VM, so the existing ingress rule for port 8000
already covers this instance too.)

## 3. Copy over `.env` with two changes

Same production `.env` as the small VM, but:
- `AI_PROVIDER_MODE=local` (real detection now, not stub)
- `BACKEND_PUBLIC_URL=http://<new-ip>:8000`

## 4. systemd services

Reuse the same three unit files (`cip-app`, `cip-worker`, `cip-stream-manager`)
from the E2.1.Micro setup, same content, just installed on this VM. With
6GB headroom, `cip-worker` can likely drop `--pool=solo` back to a small
`--concurrency` prefork pool if you want more parallelism later — not
required to get started.

## 5. Verify before cutting over

```
curl http://<new-ip>:8000/docs   # from your own machine, confirms external reachability
```

Re-run the same API verification pass we did on the small VM (register,
login, upload a video, confirm real — not stub — detections this time).

## 6. Cut over

Update Vercel's `BACKEND_URL` env var to `http://<new-ip>:8000` and redeploy
(same as the original Fly→Oracle cutover). Once confirmed working, decide
whether to keep the E2.1.Micro VM running as a spare or stop it — either is
fine, it costs nothing either way.
