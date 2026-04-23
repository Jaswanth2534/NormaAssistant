# Setup and Run Instructions

Follow these steps to get the project up and running:

## 1. Install Backend Dependencies
Navigate to the `backend` directory and install the required packages:
```bash
cd backend
npm install
# Ensure a .env file is present with DATABASE_URL and AI API keys.
cd ..
```

## 2. Install Frontend Dependencies
Navigate to the `frontend` directory and install the required packages:
```bash
cd frontend
npm install
# Ensure a .env file is present with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.
cd ..
```

## 3. Start the Application
Run the startup script from the root directory to launch both the Backend and Frontend servers:
```bash
./start_all.sh
```

---
**Backend:** http://localhost:5000  
**Frontend:** http://localhost:5173