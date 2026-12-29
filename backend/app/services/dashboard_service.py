#app/services/dashboard_service.py
#Builds the whole dashboard answer in one go, so the page needs a single request.

from sqlalchemy.orm import Session
from app.db.models.user import User
#from app.services import mastery_service as ms
#from app.services import recommend_service as rs

def build_dashboard(db: Session, user: User, course_id: int | None) -> dict:
    course_id = ms.resolve_course_id(db, course_id)
    concepts = ms.fetch_concepts(db, user.id, course_id)
    attempts, correct= ms.attempt_totals(db, user.id, course_id)
    shelf = ms.chapters(concepts)

    recommended, current = None, None
    ranked = rs.get_recommendations(db, course_id, concepts) if concepts else []
    if ranked:
        top = ranked[0]
        c= next(x for x in concepts if x["id"] == top.concept_id)
        recommended = {"concept_id": c["id"], "name": c["name"], "topic": c["topic"], "reason": top.reason,"mastery": round(c["mastery"] * 100), "priority": round(top.priority)}
        current = next((s["number"] for s in shelf if s["title"] == (c["topic"] or "Other")), None)  

    return{
        "name":user.name,
        "first_name": user.name.split()[0].title(),
        "course_id": course_id,
        "current_chapter": current,
        "stats": ms.overview(concepts, attempts, correct),
        "mastery_by_concept": ms. mastery_by_concept(concepts),
        "recommended": recommended,
    }
