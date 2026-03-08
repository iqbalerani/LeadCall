from fastapi import APIRouter, Query

from db.firestore import get_call_volume, get_dashboard_stats

router = APIRouter()


@router.get("/stats")
async def get_stats():
    return await get_dashboard_stats()


@router.get("/call-volume")
async def get_volume(period: str = Query(default="7d")):
    return await get_call_volume(period)

