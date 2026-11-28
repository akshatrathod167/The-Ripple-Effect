from pydantic import BaseModel
from typing import List, Optional, Dict, Any

class ImpactQuery(BaseModel):
    source_node: str
    max_depth: int = 10

class ImpactNodeResult(BaseModel):
    node: str
    impact_level: str    # "direct" or "indirect"
    path: List[str]
    responsible_employee: Optional[str]
    responsible_leader: Optional[str]
    is_confidential: bool

class ImpactAnalysisResult(BaseModel):
    source_node: str
    total_impacted: int
    direct_count: int
    indirect_count: int
    impacts: List[ImpactNodeResult]
    cycles_detected: bool
    message: Optional[str]
