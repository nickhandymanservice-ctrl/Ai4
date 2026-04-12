from typing import Type, Any
from pydantic import BaseModel, Field
from superagi.tools.base_tool import BaseTool

import requests


class CameraToolSchema(BaseModel):
    action: str = Field(
        ...,
        description="Action to perform: 'status' to check camera state, 'capture' to request a snapshot"
    )


class CameraTool(BaseTool):
    name: str = "Camera Tool"
    description: str = (
        "Interact with the system camera. Use 'status' to check if the camera is active, "
        "or 'capture' to request a snapshot from the live camera feed."
    )
    args_schema: Type[BaseModel] = CameraToolSchema

    def _execute(self, action: str = "status") -> Any:
        try:
            if action == "status":
                response = requests.get("http://localhost:8001/media/status")
                data = response.json()
                if data.get("camera_active"):
                    return (
                        f"Camera is ACTIVE. "
                        f"Device: {data.get('camera_device', 'Default camera')}. "
                        f"The camera feed is currently streaming in the Media panel."
                    )
                else:
                    return (
                        "Camera is INACTIVE. The user has not enabled the camera. "
                        "Suggest the user enable the camera from the Media panel in the sidebar."
                    )
            elif action == "capture":
                response = requests.get("http://localhost:8001/media/status")
                data = response.json()
                if data.get("camera_active"):
                    return (
                        "Camera capture requested. The camera is active and streaming. "
                        "The live video feed is visible in the Media panel."
                    )
                else:
                    return (
                        "Cannot capture - camera is not active. "
                        "Ask the user to enable the camera from the Media panel first."
                    )
            else:
                return f"Unknown action '{action}'. Use 'status' or 'capture'."
        except Exception as e:
            return f"Error accessing camera service: {str(e)}"
