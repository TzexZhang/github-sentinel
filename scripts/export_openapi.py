"""Export the live FastAPI contract for deterministic frontend generation."""

import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from app.main import create_app  # noqa: E402  # Root supports direct script execution.


OUTPUT = ROOT / "frontend" / "openapi.json"


def main() -> None:
    """Write the current application schema as stable UTF-8 JSON."""
    schema = create_app().openapi()
    serialized = json.dumps(schema, ensure_ascii=False, indent=2, sort_keys=True)
    OUTPUT.write_text(f"{serialized}\n", encoding="utf-8")


if __name__ == "__main__":
    main()
