from fastapi import APIRouter
from pydantic import BaseModel
from typing import Optional

router = APIRouter()


class MediaStatusUpdate(BaseModel):
    camera_active: bool = False
    microphone_active: bool = False
    camera_device: Optional[str] = None
    microphone_device: Optional[str] = None


# In-memory media status store
_media_status = {
    "camera_active": False,
    "microphone_active": False,
    "camera_device": None,
    "microphone_device": None,
}


@router.get("/status")
def get_media_status():
    """Get current media device status."""
    return _media_status


@router.put("/status")
def update_media_status(status: MediaStatusUpdate):
    """Update media device status from the frontend."""
    _media_status["camera_active"] = status.camera_active
    _media_status["microphone_active"] = status.microphone_active
    _media_status["camera_device"] = status.camera_device
    _media_status["microphone_device"] = status.microphone_device
    return _media_status
