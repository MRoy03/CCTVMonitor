"""Retries creating the Ampere A1.Flex Always-Free instance until Oracle has
capacity. "Out of host capacity" is common for this shape in busy regions --
this is a known, expected condition, not a bug -- so it just backs off and
tries again rather than giving up.

Run on the existing cctv-check (E2.1.Micro) VM so it keeps retrying reliably
even when your own machine is off:
    pip install oci
    python3 oci_retry_launch.py

Requires ~/.oci/config set up first (see migration notes in this same
directory, infra/A1_FLEX_MIGRATION.md).

Writes progress to ~/.oci/retry_status.json after every attempt, which the
backend's GET /api/v1/system/oci-retry-status endpoint reads back -- so
checking on this doesn't require SSHing in and reading a log file by hand.
"""

import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import oci

POLL_INTERVAL_SECONDS = 180  # ~3 min -- gentle enough not to hammer the API
DISPLAY_NAME = "cip-backend-a1flex"
SHAPE = "VM.Standard.A1.Flex"
OCPUS = 1
MEMORY_IN_GBS = 6
BOOT_VOLUME_SIZE_GB = 50
STATUS_PATH = Path.home() / ".oci" / "retry_status.json"


def write_status(**fields) -> None:
    STATUS_PATH.parent.mkdir(parents=True, exist_ok=True)
    payload = {"last_checked": datetime.now(timezone.utc).isoformat(), **fields}
    STATUS_PATH.write_text(json.dumps(payload))


def wait_for_public_ip(compute, network, compartment_id: str, instance_id: str) -> str | None:
    for _ in range(30):  # up to ~5 min
        instance = compute.get_instance(instance_id).data
        if instance.lifecycle_state == "RUNNING":
            attachments = compute.list_vnic_attachments(
                compartment_id, instance_id=instance_id
            ).data
            if attachments:
                vnic = network.get_vnic(attachments[0].vnic_id).data
                return vnic.public_ip
        time.sleep(10)
    return None


def main() -> None:
    config = oci.config.from_file()  # ~/.oci/config, default profile
    compute = oci.core.ComputeClient(config)
    identity = oci.identity.IdentityClient(config)
    network = oci.core.VirtualNetworkClient(config)

    compartment_id = config["tenancy"]  # root compartment, matches prior setup

    ads = identity.list_availability_domains(compartment_id).data
    if not ads:
        write_status(state="error", message="No availability domains found")
        print("No availability domains found -- check tenancy/region config.")
        sys.exit(1)

    images = compute.list_images(
        compartment_id,
        operating_system="Canonical Ubuntu",
        operating_system_version="24.04",
        shape=SHAPE,
    ).data
    if not images:
        write_status(state="error", message="No matching Ubuntu 24.04 image found")
        print("No matching Ubuntu 24.04 image found for this shape.")
        sys.exit(1)
    image_id = images[0].id

    vcns = network.list_vcns(compartment_id).data
    if not vcns:
        write_status(state="error", message="No VCN found")
        print("No VCN found -- expected to reuse the existing one from the E2.1.Micro setup.")
        sys.exit(1)
    subnets = network.list_subnets(compartment_id, vcn_id=vcns[0].id).data
    if not subnets:
        write_status(state="error", message="No subnet found in the existing VCN")
        print("No subnet found in the existing VCN.")
        sys.exit(1)
    subnet_id = subnets[0].id

    with open("ssh_public_key.pub") as f:
        ssh_public_key = f.read().strip()

    attempt = 0
    while True:
        attempt += 1
        for ad in ads:
            try:
                print(f"Attempt {attempt}: trying {ad.name}...")
                result = compute.launch_instance(
                    oci.core.models.LaunchInstanceDetails(
                        compartment_id=compartment_id,
                        availability_domain=ad.name,
                        display_name=DISPLAY_NAME,
                        shape=SHAPE,
                        shape_config=oci.core.models.LaunchInstanceShapeConfigDetails(
                            ocpus=OCPUS, memory_in_gbs=MEMORY_IN_GBS
                        ),
                        image_id=image_id,
                        create_vnic_details=oci.core.models.CreateVnicDetails(
                            subnet_id=subnet_id, assign_public_ip=True
                        ),
                        source_details=oci.core.models.InstanceSourceViaImageDetails(
                            image_id=image_id, boot_volume_size_in_gbs=BOOT_VOLUME_SIZE_GB
                        ),
                        metadata={"ssh_authorized_keys": ssh_public_key},
                    )
                )
                print(f"SUCCESS: instance {result.data.id} launching in {ad.name}")
                write_status(
                    state="provisioning",
                    attempt=attempt,
                    availability_domain=ad.name,
                    instance_id=result.data.id,
                )
                public_ip = wait_for_public_ip(compute, network, compartment_id, result.data.id)
                write_status(
                    state="succeeded",
                    attempt=attempt,
                    availability_domain=ad.name,
                    instance_id=result.data.id,
                    public_ip=public_ip,
                )
                return
            except oci.exceptions.ServiceError as e:
                if "Out of host capacity" in str(e.message):
                    print(f"  {ad.name}: out of capacity, trying next AD/retry")
                    continue
                if e.status == 429 or "Too many requests" in str(e.message):
                    # Transient rate limiting, not a reason to give up -- back
                    # off longer than the normal poll interval and retry.
                    print(f"  rate limited, waiting {POLL_INTERVAL_SECONDS * 2}s...")
                    write_status(
                        state="waiting",
                        attempt=attempt,
                        message="Rate limited by OCI, backing off",
                    )
                    time.sleep(POLL_INTERVAL_SECONDS * 2)
                    continue
                write_status(state="error", attempt=attempt, message=str(e.message))
                raise
        write_status(
            state="waiting",
            attempt=attempt,
            message="Out of capacity on all availability domains",
        )
        print(f"All ADs out of capacity, waiting {POLL_INTERVAL_SECONDS}s...")
        time.sleep(POLL_INTERVAL_SECONDS)


if __name__ == "__main__":
    main()
