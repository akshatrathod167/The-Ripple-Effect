from pydantic import BaseModel
from typing import List, Optional, Dict, Any

class ImpactQuery(BaseModel):
    source_node: str
    max_depth: int = 10

class ImpactNodeResult(BaseModel):
    node: str
    impact_level: str    # "direct", "indirect", or "root"
    path: List[str]
    responsible_employee: Optional[str] = None
    responsible_leader: Optional[str] = None
    is_confidential: bool = False
    status: Optional[str] = None
    notify_owner: bool = True
    redacted_context: Optional[str] = None

class ImpactAnalysisResult(BaseModel):
    source_node: str
    total_impacted: int
    direct_count: int
    indirect_count: int
    impacts: List[ImpactNodeResult]
    cycles_detected: bool
    message: Optional[str]
