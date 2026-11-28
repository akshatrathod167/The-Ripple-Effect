#!/usr/bin/env python3
import os
import sys

# Add project root to sys.path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.database import SessionLocal
from app.models.dependency import Dependency, DependencyType

def seed():
    db = SessionLocal()
    sample_deps = [
        # Adopt Microservices cascade
        ('Adopt Microservices', 'Auth Service Split', 'Architecture redesign', 'high', 'no'),
        ('Adopt Microservices', 'CI/CD Pipeline Overhaul', 'Docker & Kubernetes rollout', 'medium', 'no'),
        ('Auth Service Split', 'User Database Migration', 'Postgres sharding', 'critical', 'yes'),
        ('Auth Service Split', 'Frontend OAuth Integration', 'Token storage update', 'high', 'no'),
        ('CI/CD Pipeline Overhaul', 'Automated Integration Tests', 'E2E testing suite', 'medium', 'no'),
        ('Frontend OAuth Integration', 'Mobile App Release V2', 'Client update for App Store', 'high', 'no'),
        ('Mobile App Release V2', 'Customer Support Training', 'New login flow guides', 'low', 'no'),

        # Node samples matching typical PS-02 challenge inputs
        ('Node-A', 'Node-B', 'Core system API dependency', 'high', 'no'),
        ('Node-A', 'Node-C', 'Security audit dependency', 'medium', 'no'),
        ('Node-B', 'Node-D', 'Payment gateway downstream', 'critical', 'no'),
        ('Node-C', 'Node-E', 'Confidential regulatory review', 'high', 'yes'),
        ('Node-D', 'Node-F', 'Client billing report', 'low', 'no'),
    ]

    for src, tgt, desc, wt, conf in sample_deps:
        exists = db.query(Dependency).filter(
            Dependency.source_node == src,
            Dependency.target_node == tgt
        ).first()
        if not exists:
            db.add(Dependency(
                source_id=1,
                target_id=2,
                dep_type=DependencyType.dataset,
                source_node=src,
                target_node=tgt,
                description=desc,
                weight=wt,
                is_confidential=conf,
            ))
    db.commit()
    print("Demo dependencies successfully seeded!")

if __name__ == '__main__':
    seed()
