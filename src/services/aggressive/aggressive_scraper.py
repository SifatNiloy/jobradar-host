#!/usr/bin/env python3
"""
Wrapper forwarding to direct_scraper.py
"""
import os
import sys

target = os.path.join(os.path.dirname(__file__), "..", "direct", "direct_scraper.py")
os.execv(sys.executable, [sys.executable, target] + sys.argv[1:])
