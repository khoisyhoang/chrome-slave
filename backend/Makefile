.PHONY: dev typecheck

dev:
	uv run uvicorn main:app --app-dir src --reload --host 0.0.0.0 --port 8000

typecheck:
	uv run pyright