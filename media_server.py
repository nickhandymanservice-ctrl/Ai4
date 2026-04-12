"""
Standalone media server - activates Camera and Microphone tools.
Run this when the full SuperAGI stack (Postgres/Redis) is not available.
Provides the /media/status API that the frontend and agent tools use.
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from superagi.controllers.media import router as media_router

app = FastAPI(title="SuperAGI Media Server")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(media_router, prefix="/media")


@app.get("/")
def root():
    return {"status": "Media server running", "endpoints": ["/media/status"]}
