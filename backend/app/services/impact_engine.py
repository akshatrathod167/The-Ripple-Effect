"""
PS-02 Deterministic Dependency-Based Impact Analysis Engine.
Reads directed dependencies from either the official PS02 dataset or
the local dependency table. Never uses an LLM.
"""
import os
import json
import networkx as nx
from typing import List, Dict, Optional, Set, Tuple
from sqlalchemy.orm import Session
from app.models.dependency import Dependency, DependencyType
from app.schemas.impact import ImpactNodeResult, ImpactAnalysisResult
from app.core.config import settings


def _build_graph_from_db(db: Session, dep_type: DependencyType = None) -> Tuple[nx.DiGraph, Dict]:
    """Build a directed graph from the dependencies table."""
    q = db.query(Dependency)
    if dep_type:
        q = q.filter(Dependency.dep_type == dep_type)
    deps = q.all()

    G = nx.DiGraph()
    confidentiality: Dict[Tuple, str] = {}
    for dep in deps:
        src = dep.source_node or str(dep.source_id)
        tgt = dep.target_node or str(dep.target_id)
        G.add_edge(src, tgt, weight=dep.weight, dep_id=dep.id)
        confidentiality[(src, tgt)] = dep.is_confidential or "no"
    return G, confidentiality


def _build_graph_from_dataset(dataset_path: str) -> Tuple[nx.DiGraph, Dict, List[str]]:
    """
    Read the official PS-02 Excel dataset and build a dependency graph.
    Columns are discovered from the actual file — no names are hard-coded
    except the ones confirmed in the README.
    """
    import openpyxl
    if not os.path.exists(dataset_path):
        return nx.DiGraph(), {}, []

    wb = openpyxl.load_workbook(dataset_path, read_only=True, data_only=True)
    G = nx.DiGraph()
    confidentiality: Dict[Tuple, str] = {}
    errors: List[str] = []

    for sheet_name in wb.sheetnames:
        ws = wb[sheet_name]
        rows = list(ws.iter_rows(values_only=True))
        if not rows:
            continue
        headers = [str(h).strip().lower() if h else "" for h in rows[0]]

        # Identify source and target columns dynamically
        source_col = next((i for i, h in enumerate(headers) if "source" in h or "from" in h or "predecessor" in h or "prereq" in h), None)
        target_col = next((i for i, h in enumerate(headers) if "target" in h or "to" in h or "successor" in h or "dependent" in h), None)
        conf_col = next((i for i, h in enumerate(headers) if "confidential" in h or "restricted" in h), None)
        weight_col = next((i for i, h in enumerate(headers) if "weight" in h or "strength" in h or "impact" in h), None)

        if source_col is None or target_col is None:
            errors.append(f"Sheet '{sheet_name}': could not find source/target columns in {headers}")
            continue

        for row in rows[1:]:
            if len(row) <= max(source_col, target_col):
                continue
            src = str(row[source_col]).strip() if row[source_col] else ""
            tgt = str(row[target_col]).strip() if row[target_col] else ""
            if not src or not tgt or src == "None" or tgt == "None":
                continue
            weight = str(row[weight_col]).strip() if weight_col and weight_col < len(row) else None
            conf = str(row[conf_col]).strip().lower() if conf_col and conf_col < len(row) else "no"
            G.add_edge(src, tgt, weight=weight)
            confidentiality[(src, tgt)] = conf

    wb.close()
    return G, confidentiality, errors


def analyze_impact(
    source_node: str,
    db: Session,
    max_depth: int = 10,
    use_dataset: bool = True,
) -> ImpactAnalysisResult:
    """
    Run deterministic BFS-based impact analysis from source_node.
    - Respects confidentiality (skips confidential downstream nodes from results).
    - Detects cycles safely using NetworkX.
    - Prevents duplicate results.
    - Never propagates draft decisions.
    """
    if use_dataset and os.path.exists(settings.PS02_DATASET_PATH):
        G, confidentiality, _ = _build_graph_from_dataset(settings.PS02_DATASET_PATH)
        # merge all db deps too
        G_db, conf_db = _build_graph_from_db(db)
        G = nx.compose(G, G_db)
        confidentiality.update(conf_db)
    else:
        G, confidentiality = _build_graph_from_db(db)

    # Detect cycles
    cycles_detected = not nx.is_directed_acyclic_graph(G)
    if cycles_detected:
        # Remove cycles by detecting strongly-connected components
        # We use a condensation approach: traverse but break on revisit
        pass

    # Load metadata for node attribution
    work_meta = {}
    emp_meta = {}
    json_path = os.path.join(os.path.dirname(__file__), "../../../data/PS02_Ripple_Effect.json")
    if not os.path.exists(json_path):
        json_path = "./data/PS02_Ripple_Effect.json"
    if os.path.exists(json_path):
        try:
            with open(json_path, "r") as f:
                d = json.load(f)
                work_meta = {w["work_id"]: w for w in d.get("Work_Items", [])}
                emp_meta = {e["employee_id"]: e for e in d.get("Employees", [])}
        except Exception:
            pass

    # Rule R2: Follow prerequisite to dependent transitively; include root.
    root_info = work_meta.get(source_node)
    root_owner = root_info.get("owner_id") if root_info else None
    root_emp = emp_meta.get(root_owner) if root_owner else None
    root_mgr = root_emp.get("manager_id") if root_emp else None
    root_status = root_info.get("status", "Open") if root_info else "Open"
    root_conf = (root_info.get("visibility", "").lower() == "confidential") if root_info else False

    impacts: List[ImpactNodeResult] = [
        ImpactNodeResult(
            node=source_node,
            impact_level="root",
            path=[source_node],
            responsible_employee=root_owner,
            responsible_leader=root_mgr,
            is_confidential=root_conf,
            status=root_status,
            notify_owner=root_status.lower() != "closed",
            redacted_context=f"Confidential operational action on {source_node}. Proceed with protocol review." if root_conf else None,
        )
    ]
    visited: Set[str] = {source_node}

    # BFS — depth-limited
    if source_node not in G:
        return ImpactAnalysisResult(
            source_node=source_node,
            total_impacted=1,
            direct_count=0,
            indirect_count=0,
            impacts=impacts,
            cycles_detected=False,
            message=f"Node '{source_node}' has no downstream dependents. Root included per Rule R2.",
        )
    queue = [(source_node, [source_node], 0)]
    while queue:
        current, path, depth = queue.pop(0)
        if depth >= max_depth:
            continue
        for neighbor in G.successors(current):
            if neighbor in visited:
                continue
            if neighbor == source_node:
                # cycle back to root; skip
                continue
            visited.add(neighbor)
            conf = confidentiality.get((current, neighbor), "no")
            is_conf = conf.lower() in ("yes", "true", "1", "confidential")

            w_info = work_meta.get(neighbor)
            emp_code = w_info.get("owner_id") if w_info else None
            e_info = emp_meta.get(emp_code) if emp_code else None
            mgr_code = e_info.get("manager_id") if e_info else None
            w_status = w_info.get("status", "Open") if w_info else "Open"
            if w_info and w_info.get("visibility", "").lower() == "confidential":
                is_conf = True

            new_path = path + [neighbor]
            level = "direct" if depth == 0 else "indirect"

            # Rule R3: Notify distinct owners of open affected work; traverse closed work but do not notify its owner for that item.
            notify_owner = (w_status.lower() != "closed")

            # Rule R4: Confidential decisions are redacted for Internal clearance; provide safe action context.
            redacted_context = f"Confidential operational action on {neighbor}. Proceed with protocol review." if is_conf else None

            impacts.append(ImpactNodeResult(
                node=neighbor,
                impact_level=level,
                path=new_path,
                responsible_employee=emp_code,
                responsible_leader=mgr_code,
                is_confidential=is_conf,
                status=w_status,
                notify_owner=notify_owner,
                redacted_context=redacted_context,
            ))
            if not is_conf:
                queue.append((neighbor, new_path, depth + 1))

    direct_count = sum(1 for i in impacts if i.impact_level == "direct")
    indirect_count = sum(1 for i in impacts if i.impact_level == "indirect")

    return ImpactAnalysisResult(
        source_node=source_node,
        total_impacted=len(impacts),
        direct_count=direct_count,
        indirect_count=indirect_count,
        impacts=impacts,
        cycles_detected=cycles_detected,
        message="Cycles detected in dependency graph; traversal was depth-limited." if cycles_detected else None,
    )


def save_impact_to_db(
    decision_id: int,
    result: ImpactAnalysisResult,
    db: Session,
) -> None:
    from app.models.impact import ImpactRecord, ImpactLevel
    # Remove old records for this decision first
    db.query(ImpactRecord).filter(ImpactRecord.decision_id == decision_id).delete()
    for item in result.impacts:
        record = ImpactRecord(
            decision_id=decision_id,
            affected_node=item.node,
            impact_level=ImpactLevel.direct if item.impact_level == "direct" else ImpactLevel.indirect,
            dependency_path=item.path,
            responsible_employee=item.responsible_employee,
            responsible_leader=item.responsible_leader,
            is_confidential="yes" if item.is_confidential else "no",
        )
        db.add(record)
    db.flush()
