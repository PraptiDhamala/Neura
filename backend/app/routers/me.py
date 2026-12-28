# app/routers/me.py
# URLs for a logged in student. It contains calls to services

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.deps import get_current_user
from app.db.models import User
from app.db.session import get_db
from app.schemas.auth import Message
from app.schemas.dashboard import DashboardOut, FeedbackIn, WhyOut
from app.services import dashboard_service, recommend_service

router = APIRouter(prefix="/me",tags=["me"])

@router.get("/dashboard", response_model = DashboardOut)
def dashboard(course_id: int | None = None, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    #Everything dashboard shows. course_id is optional i.e defaults to first course
    return dashboard_service.build_dashboard(db, user, course_id)

@router.get("/recommendations/{concept_id}/why", response_model = WhyOut)
def why(concept_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    # see why this concept is next button
    return recommend_service.explain(db, user.id, concept_id)

@router.post("/recommendations/{concept_id}/feedback", response_model = Message)
def feedback( concept_id: int, body : FeedbackIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    #Yes or not yet buttons
    recommend_service.save_feedback(db, user.id, concept_id, body.useful)
    return {"message": "Thanks for the feedback."}



