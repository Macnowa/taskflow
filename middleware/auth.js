const jwt = require('jsonwebtoken');
const { readDB } = require('../db/database');

const JWT_SECRET = process.env.JWT_SECRET || 'taskflow_secret_key_change_in_prod';

function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token provided' });

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const db = readDB();
    const user = db.users.find(u => u.id === decoded.id);
    if (!user) return res.status(401).json({ error: 'User not found' });
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

function requireProjectAdmin(req, res, next) {
  const db = readDB();
  const projectId = parseInt(req.params.projectId || req.body.projectId);
  const project = db.projects.find(p => p.id === projectId);

  if (!project) return res.status(404).json({ error: 'Project not found' });

  if (project.ownerId === req.user.id) return next();

  const member = db.projectMembers.find(
    m => m.projectId === projectId && m.userId === req.user.id && m.role === 'Admin'
  );
  if (!member) return res.status(403).json({ error: 'Admin access required' });
  next();
}

function requireProjectMember(req, res, next) {
  const db = readDB();
  const projectId = parseInt(req.params.projectId || req.body.projectId);
  const project = db.projects.find(p => p.id === projectId);

  if (!project) return res.status(404).json({ error: 'Project not found' });

  if (project.ownerId === req.user.id) {
    req.projectRole = 'Admin';
    return next();
  }

  const member = db.projectMembers.find(
    m => m.projectId === projectId && m.userId === req.user.id
  );
  if (!member) return res.status(403).json({ error: 'Not a project member' });
  req.projectRole = member.role;
  next();
}

module.exports = { authMiddleware, requireProjectAdmin, requireProjectMember, JWT_SECRET };
