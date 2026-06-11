import urllib.request
import json
import time
import subprocess
import os
import sys

def test_endpoints():
    api_base = "http://127.0.0.1:8000/api/v1"
    
    endpoints = [
        ("/", "http://127.0.0.1:8000/"),
        ("/analytics/hotspots", f"{api_base}/analytics/hotspots"),
        ("/analytics/alerts", f"{api_base}/analytics/alerts"),
        ("/analytics/mo-clusters", f"{api_base}/analytics/mo-clusters"),
        ("/network/full", f"{api_base}/network/full"),
        ("/offenders", f"{api_base}/offenders"),
        ("/incidents", f"{api_base}/incidents"),
        ("/audit-logs", f"{api_base}/audit-logs")
    ]
    
    all_passed = True
    print("\n--- Verifying API Endpoints ---")
    
    for name, url in endpoints:
        success = False
        # Retry up to 3 times for the first endpoint in case uvicorn is still binding
        retries = 3 if name == "/" else 1
        
        for attempt in range(retries):
            try:
                req = urllib.request.Request(url)
                with urllib.request.urlopen(req) as response:
                    status = response.getcode()
                    body = json.loads(response.read().decode())
                    print(f"[PASS] {name} - Code: {status}")
                    success = True
                    break
            except Exception as e:
                if attempt < retries - 1:
                    time.sleep(2)
                else:
                    print(f"[FAIL] {name} - Error: {e}")
                    
        if not success:
            all_passed = False
            
    # Test POST /predict/risk-grid
    try:
        url = f"{api_base}/predict/risk-grid"
        data = json.dumps({}).encode('utf-8')
        req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json'})
        with urllib.request.urlopen(req) as response:
            status = response.getcode()
            body = json.loads(response.read().decode())
            print(f"[PASS] POST /predict/risk-grid - Code: {status} (Grid Cells Count: {len(body)})")
    except Exception as e:
        print(f"[FAIL] POST /predict/risk-grid - Error: {e}")
        all_passed = False
        
    return all_passed

if __name__ == "__main__":
    print("Starting FastAPI Backend process for testing...")
    python_exec = os.path.join(".venv", "Scripts", "python.exe")
    if not os.path.exists(python_exec):
        python_exec = "python"
        
    # Start server
    proc = subprocess.Popen([python_exec, "backend/run.py"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    
    # Wait for startup
    print("Waiting 10 seconds for backend to start up...")
    time.sleep(10)
    
    try:
        passed = test_endpoints()
        if passed:
            print("\nAll Backend tests completed successfully!")
            sys.exit(0)
        else:
            print("\nSome tests failed. Check logs.")
            sys.exit(1)
    finally:
        print("Terminating testing backend server...")
        proc.terminate()
        proc.wait()
