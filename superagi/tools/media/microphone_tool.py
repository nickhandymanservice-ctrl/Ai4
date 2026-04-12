from typing import Type, Any
from pydantic import BaseModel, Field
from superagi.tools.base_tool import BaseTool

import requests


class MicrophoneToolSchema(BaseModel):
    action: str = Field(
        ...,
        description="Action to perform: 'status' to check microphone state, 'listen' to start listening"
    )


class MicrophoneTool(BaseTool):
    name: str = "Microphone Tool"
    description: str = (
        "Interact with the system microphone. Use 'status' to check if the microphone is active, "
        "or 'listen' to start monitoring audio input from the live microphone feed."
    )
    args_schema: Type[BaseModel] = MicrophoneToolSchema

    def _execute(self, action: str = "status") -> Any:
        try:
            if action == "status":
                response = requests.get("http://localhost:8001/media/status")
                data = response.json()
                if data.get("microphone_active"):
                    return (
                        f"Microphone is ACTIVE. "
                        f"Device: {data.get('microphone_device', 'Default microphone')}. "
                        f"Audio input is currently being captured in the Media panel."
                    )
                else:
                    return (
                        "Microphone is INACTIVE. The user has not enabled the microphone. "
                        "Suggest the user enable the microphone from the Media panel in the sidebar."
                    )
            elif action == "listen":
                response = requests.get("http://localhost:8001/media/status")
                data = response.json()
                if data.get("microphone_active"):
                    return (
                        "Microphone is active and listening. "
                        "Audio input with real-time visualization is available in the Media panel."
                    )
                else:
                    return (
                        "Cannot listen - microphone is not active. "
                        "Ask the user to enable the microphone from the Media panel first."
                    )
            else:
                return f"Unknown action '{action}'. Use 'status' or 'listen'."
        except Exception as e:
            return f"Error accessing microphone service: {str(e)}"
