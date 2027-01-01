#!/usr/bin/env python3
"""已并入全量同步：转发到 sync_plugins.py（清单 upstream-manifest.json）。"""
import runpy
import sys
from pathlib import Path

sys.argv = [str(Path(__file__).with_name("sync_plugins.py"))] + \
    [a for a in sys.argv[1:] if a != "--update-readme"]
runpy.run_path(sys.argv[0], run_name="__main__")
