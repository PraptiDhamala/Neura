# The exact JSON dashboard receives
from pydantic import BaseModel

class ChapterOut(BaseModel):
    number: int
    title: str
    concepts: int
    mastery: int | None # None= no evidence in this chapter yet

class StatsOut(BaseModel):
    average_mastery: int  # percent
    evidence: int          # attempts so far
    accuracy: int | None    # percent, None before first attempt
    correct_attempts: int   
    concepts_ready: int     #concepts at 70% or more
    concepts_total: int

class ConceptMasteryOut(BaseModel):
    concept_id: int
    name: str
    topic: str | None
    mastery: int
    evidence: int

class RecommendedOut(BaseModel):
    concept_id: int
    name: str
    topic: str | None
    reason: str
    mastery: int
    priority: int

class DashboardOut(BaseModel):
    name: str
    first_name: str
    course_id: int
    chapters: list[ChapterOut]
    current_chapter: int | None
    stats: StatsOut
    mastery_by_concept: list[ConceptMasteryOut]
    recommended: RecommendedOut | None

class FeedbackIn(BaseModel):
    useful: bool

class WhySignalOut(BaseModel):
    key: str
    label: str
    weight: int # 50,25,15,10
    value: int   # 0-100
    points: float # weight x value, what it adds to the priority

class WhyOut(BaseModel):
    concept_id: int
    name: str
    priority: int
    reason: str
    signals: list[WhySignalOut]
