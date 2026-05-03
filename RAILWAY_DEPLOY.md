# TaskFlow — Railway Deployment Guide

## What is Railway?
Railway is a cloud platform that lets you deploy apps from GitHub in minutes. It's free to start (Hobby plan gives $5 credit/month, enough for a small app).

---

## Step 1: Push Your Code to GitHub

### 1a. Create a GitHub account (if you don't have one)
Go to https://github.com and sign up.

### 1b. Create a new GitHub repository
1. Click the **+** icon (top-right) → **New repository**
2. Name it: `taskflow`
3. Keep it **Public** (or Private — both work)
4. Click **Create repository**

### 1c. Upload your code to GitHub
Open your terminal/command prompt in the `taskflow` folder:

```bash
git init
git add .
git commit -m "Initial commit - TaskFlow app"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/taskflow.git
git push -u origin main
```

> **Note:** Replace `YOUR_USERNAME` with your actual GitHub username.

---

## Step 2: Create a Railway Account

1. Go to https://railway.app
2. Click **Start a New Project**
3. Sign up with **GitHub** (recommended — makes deployment easier)

---

## Step 3: Deploy to Railway

### 3a. Create a new project
1. After logging in, click **New Project**
2. Select **Deploy from GitHub repo**
3. Connect your GitHub account if prompted
4. Select your `taskflow` repository

### 3b. Railway auto-detects your app
Railway will detect it's a Node.js app and auto-configure everything.

### 3c. Set Environment Variables
1. Click on your deployed service
2. Go to **Variables** tab
3. Click **New Variable** and add these:

| Variable | Value |
|----------|-------|
| `JWT_SECRET` | `any_long_random_string_like_this_abc123xyz789` |
| `NODE_ENV` | `production` |

> **Important:** `PORT` is set automatically by Railway — do NOT set it manually.

### 3d. Deploy!
1. Click **Deploy** — Railway builds and starts your app
2. Wait ~1-2 minutes for the build to complete
3. Click **View Logs** to watch the progress

---

## Step 4: Get Your Public URL

1. Go to your service → **Settings** tab
2. Under **Domains**, click **Generate Domain**
3. You'll get a URL like: `https://taskflow-production-xxxx.up.railway.app`

That's your live app! 🎉

---

## Verify It's Working

Visit your Railway URL. You should see the TaskFlow login page.

Test these API endpoints:
- `https://your-url.railway.app/api/health` → should return `{"status":"ok"}`
- Sign up, create a project, add tasks

---

## Important Notes for the Assessment

### Database Persistence
This app uses a JSON file as a database (`data.json`). On Railway's free tier, the filesystem **resets on each deploy**. For a production app, you should:

**Option A (Recommended for assessment):** Use Railway's free PostgreSQL addon
- In Railway dashboard → **New** → **Database** → **PostgreSQL**
- This gives you a real persistent database

**Option B:** The JSON file works fine for demonstration purposes during assessment review.

### If You Want to Add PostgreSQL (Upgrade Path)
1. In Railway: **New** → **Database** → **Add PostgreSQL**
2. Copy the `DATABASE_URL` from the Variables tab
3. Install pg: `npm install pg`
4. The app can be upgraded to use SQL — the data models are all defined clearly in `db/database.js`

---

## Troubleshooting

### Build fails?
- Check that `package.json` has `"start": "node server.js"` in scripts
- Check the Logs tab for the specific error

### App crashes on startup?
- Check Variables tab — make sure `JWT_SECRET` is set
- View the Deploy Logs for error messages

### Can't access the URL?
- Make sure you generated a domain in Settings → Domains
- Wait 1-2 min after deployment completes

---

## Project Structure Summary

```
taskflow/
├── server.js              # Main Express server
├── package.json           # Dependencies & start script
├── .env.example           # Environment variables template
├── .gitignore
├── db/
│   └── database.js        # JSON file database layer
├── middleware/
│   └── auth.js            # JWT auth + RBAC middleware
├── routes/
│   ├── auth.js            # POST /api/auth/signup, /login, GET /me
│   ├── projects.js        # CRUD projects + member management
│   ├── tasks.js           # CRUD tasks per project
│   └── dashboard.js       # GET /api/dashboard stats
└── public/
    ├── index.html         # Full SPA frontend
    └── js/
        └── app.js         # Frontend JavaScript
```

## API Endpoints Reference

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | /api/auth/signup | No | Register |
| POST | /api/auth/login | No | Login |
| GET | /api/auth/me | Yes | Current user |
| GET | /api/dashboard | Yes | Stats & overview |
| GET | /api/projects | Yes | List my projects |
| POST | /api/projects | Yes | Create project |
| GET | /api/projects/:id | Yes+Member | Project details |
| PUT | /api/projects/:id | Yes+Admin | Update project |
| DELETE | /api/projects/:id | Yes+Owner | Delete project |
| POST | /api/projects/:id/members | Yes+Admin | Add member |
| DELETE | /api/projects/:id/members/:uid | Yes+Admin | Remove member |
| GET | /api/projects/:id/tasks | Yes+Member | List tasks |
| POST | /api/projects/:id/tasks | Yes+Member | Create task |
| PUT | /api/projects/:id/tasks/:tid | Yes+Member | Update task |
| DELETE | /api/projects/:id/tasks/:tid | Yes+Admin | Delete task |

## Role-Based Access Control

| Action | Owner | Admin | Member |
|--------|-------|-------|--------|
| View project | ✅ | ✅ | ✅ |
| Add/remove members | ✅ | ✅ | ❌ |
| Create tasks | ✅ | ✅ | ✅ |
| Edit any task | ✅ | ✅ | ❌* |
| Delete tasks | ✅ | ✅ | ❌ |
| Delete project | ✅ | ❌ | ❌ |

*Members can edit tasks they created or are assigned to
