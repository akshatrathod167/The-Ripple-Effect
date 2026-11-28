from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.dependencies import get_current_user, require_manager
from app.models.user import User
from app.models.decision import Decision, DecisionStatus
from app.schemas.impact import ImpactAnalysisResult, ImpactQuery
from app.services.impact_engine import analyze_impact, save_impact_to_db

router = APIRouter(prefix="/api/impact", tags=["Impact Analysis"])

@router.post("/analyze", response_model=ImpactAnalysisResult)
def analyze(body: ImpactQuery, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Run impact analysis from a source node (PS-02 dataset or local deps)."""
    result = analyze_impact(body.source_node, db, max_depth=body.max_depth)
    return result

@router.post("/decisions/{decision_id}/analyze", response_model=ImpactAnalysisResult)
def analyze_decision_impact(
    decision_id: int,
    source_node: str = Query(..., description="Starting node for impact traversal"),
    db: Session = Depends(get_db),
    manager: User = Depends(require_manager),
):
    d = db.query(Decision).filter(Decision.id == decision_id).first()
    if not d:
        raise HTTPException(404, "Decision not found")
    if d.status == DecisionStatus.draft:
        raise HTTPException(400, "Cannot run impact analysis on a draft decision")
    result = analyze_impact(source_node, db)
    save_impact_to_db(decision_id, result, db)
    db.commit()
    return result

@router.get("/decisions/{decision_id}/results", response_model=ImpactAnalysisResult)
def get_decision_impact(decision_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    from app.models.impact import ImpactRecord, ImpactLevel
    from app.schemas.impact import ImpactNodeResult
    records = db.query(ImpactRecord).filter(ImpactRecord.decision_id == decision_id).all()
    if not records:
        raise HTTPException(404, "No impact analysis found for this decision")
    impacts = [
        ImpactNodeResult(
            node=r.affected_node,
            impact_level=r.impact_level.value,
            path=r.dependency_path or [],
            responsible_employee=r.responsible_employee,
            responsible_leader=r.responsible_leader,
            is_confidential=r.is_confidential == "yes",
        )
        for r in records
    ]
    direct_count = sum(1 for i in impacts if i.impact_level == "direct")
    indirect_count = sum(1 for i in impacts if i.impact_level == "indirect")
    return ImpactAnalysisResult(
        source_node="(stored)",
        total_impacted=len(impacts),
        direct_count=direct_count,
        indirect_count=indirect_count,
        impacts=impacts,
        cycles_detected=False,
        message=None,
    )
