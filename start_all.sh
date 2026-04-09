#!/bin/bash

# Start backend
cd backend
node index.js &
BACKEND_PID=$!

# Start frontend
cd ../frontend
npm run dev &
FRONTEND_PID=$!

echo "Both servers are starting..."
echo "Backend: http://localhost:5000"
echo "Frontend: http://localhost:5173"

# Wait for both background processes
wait $BACKEND_PID $FRONTEND_PID
