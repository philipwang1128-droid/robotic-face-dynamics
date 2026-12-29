"""Spyder entry point. Open this file in the project root and press Run."""
from pathlib import Path
import sys

# Run from the project directory even if the IDE uses another working directory.
ROOT = Path(__file__).resolve().parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from face_dynamics.__main__ import run

if __name__ == "__main__":
    run(out=ROOT / "build")
