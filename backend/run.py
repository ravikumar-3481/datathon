import uvicorn
import os
import sys

if __name__ == "__main__":
    # Ensure workspace root is in path
    current_dir = os.path.dirname(os.path.abspath(__file__))
    workspace_root = os.path.dirname(current_dir)
    if workspace_root not in sys.path:
        sys.path.insert(0, workspace_root)
        
    print("Launching Karnataka State Police Crime Intelligence Backend...")
    uvicorn.run("backend.app.main:app", host="127.0.0.1", port=8000, reload=True)
