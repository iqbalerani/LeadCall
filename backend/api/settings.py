from fastapi import APIRouter

from db.firestore import get_call_settings, update_call_settings
from db.models import SettingsUpdate

router = APIRouter()


@router.get("")
async def get_settings():
    return (await get_call_settings()).model_dump(mode="json")


@router.patch("")
async def patch_settings(payload: SettingsUpdate):
    updated = await update_call_settings(payload)
    return updated.model_dump(mode="json")
