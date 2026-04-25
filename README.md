# LiveChat — Java + React Real-Time Chat

Temporary chat rooms. 4-digit codes. No accounts. Close browser = done.

## Tech Stack
- **Backend**: Java 17 + Spring Boot 3 + WebSocket (STOMP over SockJS)
- **Frontend**: React 18 + @stomp/stompjs + sockjs-client

---

## Run Locally

### Backend
```bash
cd backend
mvn clean package -DskipTests
java -jar target/chatapp-backend.jar
# Runs on http://localhost:8080
```

### Frontend
```bash
cd frontend
npm install
npm start
# Runs on http://localhost:3000
```

The frontend talks to `localhost:8080` by default (via `REACT_APP_BACKEND_URL`).

---

## Deploy to Render (Step by Step)

### Step 1 — Push to GitHub
```bash
git init
git add .
git commit -m "initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/chatapp.git
git push -u origin main
```

### Step 2 — Deploy Backend (Web Service)
1. Go to https://render.com → New → Web Service
2. Connect your GitHub repo
3. Settings:
   - **Name**: `chatapp-backend`
   - **Root Directory**: `backend`
   - **Environment**: Java
   - **Build Command**: `mvn clean package -DskipTests`
   - **Start Command**: `java -jar target/chatapp-backend.jar`
   - **Plan**: Free
4. Click **Create Web Service**
5. Wait for it to deploy. Copy the URL (e.g. `https://chatapp-backend.onrender.com`)

### Step 3 — Deploy Frontend (Static Site)
1. Go to Render → New → Static Site
2. Connect same GitHub repo
3. Settings:
   - **Name**: `chatapp-frontend`
   - **Root Directory**: `frontend`
   - **Build Command**: `npm install && npm run build`
   - **Publish Directory**: `build`
4. Add Environment Variable:
   - Key: `REACT_APP_BACKEND_URL`
   - Value: your backend URL from Step 2 (e.g. `https://chatapp-backend.onrender.com`)
5. Click **Create Static Site**

### Step 4 — Done!
Share your frontend URL with friends. They open it, enter a name, one person creates a room and shares the 4-digit code, others join. Chat live. Close browser = session ends.

---

## How It Works
- `POST /api/create-room` → generates random 4-digit code, stores room in memory
- `GET /api/room/{code}` → checks if room exists before joining
- WebSocket `/ws` (SockJS) → STOMP messaging on `/topic/room/{code}`
- Rooms are deleted when last person leaves
- No database — everything is in-memory. Server restart = all rooms gone.

---

## Notes for Render Free Tier
- Free tier services spin down after 15 min of inactivity (cold start ~30 sec)
- For always-on, upgrade to paid plan
- Frontend is always instant (static site)
