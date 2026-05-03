# TaskFlow - Project & Task Management System

A full-stack web application for managing projects and tasks with role-based access control. Built with Node.js, Express, and vanilla JavaScript.

![TaskFlow Logo](https://via.placeholder.com/800x200/4A90E2/FFFFFF?text=TaskFlow)

## 🚀 Features

### 🔐 Authentication
- User registration and login
- JWT-based authentication
- Secure password hashing

![Login Page](https://via.placeholder.com/600x400/4A90E2/FFFFFF?text=Login+Screenshot)
![Signup Page](https://via.placeholder.com/600x400/4A90E2/FFFFFF?text=Signup+Screenshot)

### 📊 Dashboard
- Overview of all projects and tasks
- Statistics and progress tracking
- Quick access to recent activities

![Dashboard](https://via.placeholder.com/800x600/4A90E2/FFFFFF?text=Dashboard+Screenshot)

### 📁 Project Management
- Create, edit, and delete projects
- Project ownership and member management
- Role-based permissions (Admin, Member)

![Project List](https://via.placeholder.com/800x600/4A90E2/FFFFFF?text=Projects+List+Screenshot)
![Create Project](https://via.placeholder.com/600x400/4A90E2/FFFFFF?text=Create+Project+Screenshot)
![Project Members](https://via.placeholder.com/600x400/4A90E2/FFFFFF?text=Project+Members+Screenshot)

### ✅ Task Management
- Create, update, and delete tasks within projects
- Task status tracking (To Do, In Progress, Done)
- Assign tasks to project members
- Task comments and updates

![Task List](https://via.placeholder.com/800x600/4A90E2/FFFFFF?text=Tasks+List+Screenshot)
![Create Task](https://via.placeholder.com/600x400/4A90E2/FFFFFF?text=Create+Task+Screenshot)
![Task Details](https://via.placeholder.com/600x400/4A90E2/FFFFFF?text=Task+Details+Screenshot)

### 👥 User Roles & Permissions
- **Project Owner**: Full control over project and members
- **Project Admin**: Can manage tasks and members
- **Project Member**: Can view and update assigned tasks

## 🛠️ Tech Stack

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **JWT** - Authentication
- **bcryptjs** - Password hashing
- **express-validator** - Input validation
- **CORS** - Cross-origin resource sharing

### Frontend
- **Vanilla JavaScript** - No frameworks, pure JS
- **HTML5** - Semantic markup
- **CSS3** - Responsive styling
- **Fetch API** - HTTP requests

### Database
- **JSON File** - Simple file-based storage (development)
- **PostgreSQL** - Production-ready database (recommended)

## 📦 Installation

### Prerequisites
- Node.js 18+
- npm or yarn

### Local Development

1. **Clone the repository**
   ```bash
   git clone https://github.com/Macnowa/taskflow.git
   cd taskflow
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` and set:
   - `JWT_SECRET`: A long, random string for JWT signing
   - `PORT`: Server port (default: 3000)
   - `DB_PATH`: Database file path (default: ./data.json)

4. **Start the development server**
   ```bash
   npm run dev
   ```

5. **Open your browser**
   ```
   http://localhost:3000
   ```

## 🚀 Deployment

### Railway (Recommended)
1. Push code to GitHub
2. Connect Railway to your GitHub repo
3. Set environment variables in Railway dashboard
4. Deploy automatically

See [RAILWAY_DEPLOY.md](RAILWAY_DEPLOY.md) for detailed instructions.

### Other Platforms
- Render.com
- Fly.io
- Heroku

## 📡 API Endpoints

### Authentication
- `POST /api/auth/signup` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user info

### Projects
- `GET /api/projects` - List user's projects
- `POST /api/projects` - Create new project
- `PUT /api/projects/:id` - Update project
- `DELETE /api/projects/:id` - Delete project
- `POST /api/projects/:id/members` - Add project member
- `DELETE /api/projects/:id/members/:userId` - Remove member

### Tasks
- `GET /api/projects/:projectId/tasks` - List project tasks
- `POST /api/projects/:projectId/tasks` - Create task
- `PUT /api/projects/:projectId/tasks/:taskId` - Update task
- `DELETE /api/projects/:projectId/tasks/:taskId` - Delete task

### Dashboard
- `GET /api/dashboard` - Dashboard statistics

## 🏗️ Project Structure

```
taskflow/
├── server.js              # Main Express server
├── package.json           # Dependencies & scripts
├── .env.example           # Environment variables template
├── .gitignore
├── db/
│   └── database.js        # JSON file database layer
├── middleware/
│   └── auth.js            # JWT authentication & RBAC
├── routes/
│   ├── auth.js            # Authentication endpoints
│   ├── projects.js        # Project CRUD & members
│   ├── tasks.js           # Task management
│   └── dashboard.js       # Dashboard statistics
└── public/
    ├── index.html         # Single-page application
    └── js/
        └── app.js         # Frontend JavaScript
```

## 🔒 Security Features

- JWT token-based authentication
- Password hashing with bcrypt
- Input validation and sanitization
- CORS protection
- Role-based access control (RBAC)
- Secure environment variable handling

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 📞 Support

If you have any questions or issues, please open an issue on GitHub or contact the maintainers.

---

**Built with ❤️ using Node.js and Express**