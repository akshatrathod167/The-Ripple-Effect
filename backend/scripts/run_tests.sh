#!/bin/bash
cd "$(dirname "$0")/.."
pytest tests/ -v --tb=short 2>&1 | tee test_results.txt
echo "Test results saved to test_results.txt"
