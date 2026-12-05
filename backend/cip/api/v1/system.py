import json
from pathlib import Path

from fastapi import APIRouter, Depends

from cip.api.deps import get_current_user
from cip.models.user import User
from cip.settings import get_settings

router = APIRouter(prefix="/system", tags=["system"])


@router.get("/oci-retry-status")
def oci_retry_status(current_user: User = Depends(get_current_user)) -> dict:
    """Surfaces infra/oci_retry_launch.py's progress (polling for Ampere
    A1.Flex capacity) in the UI, so checking on it doesn't require SSHing
    into the VM and reading a log file by hand.
    """
    path = Path(get_settings().oci_retry_status_path)
    if not path.exists():
        return {"state": "not_running"}
    try:
        return json.loads(path.read_text())
    except (json.JSONDecodeError, OSError):
        return {"state": "unknown"}
