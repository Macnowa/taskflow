const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { readDB, writeDB, getNextId } = require('../db/database');
const { authMiddleware, requireProjectAdmin, requireProjectMember } = require('../middleware/auth');

// GET /api/projects - list projects for current user
router.get('/', authMiddleware, (req, res) => {
  const db = readDB();
  const userId = req.user.id;

  const memberProjectIds = db.projectMembers
    .filter(m => m.userId === userId)
    .map(m => m.projectId);

  const projects = db.projects
    .filter(p => p.ownerId === userId || memberProjectIds.includes(p.id))
    .map(p => {
      const owner = db.users.find(u => u.id === p.ownerId);
      const members = db.projectMembers.filter(m => m.projectId === p.id);
      const tasks = db.tasks.filter(t => t.projectId === p.id);
      const role = p.ownerId === userId ? 'Admin' :
        db.projectMembers.find(m => m.projectId === p.id && m.userId === userId)?.role;
      return {
        ...p,
        ownerName: owner?.name,
        memberCount: members.length + 1,
        taskCount: tasks.length,
        completedCount: tasks.filter(t => t.status === 'Done').length,
        role
      };
    });

  res.json(projects);
});

// POST /api/projects - create project
router.post('/', authMiddleware, [
  body('name').trim().notEmpty().withMessage('Project name is required'),
  body('description').optional().trim()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { name, description } = req.body;
  const db = readDB();

  const project = {
    id: getNextId('projects'),
    name,
    description: description || '',
    ownerId: req.user.id,
    createdAt: new Date().toISOString()
  };

  db.projects.push(project);
  writeDB(db);
  res.status(201).json(project);
});

// GET /api/projects/:projectId
router.get('/:projectId', authMiddleware, requireProjectMember, (req, res) => {
  const db = readDB();
  const projectId = parseInt(req.params.projectId);
  const project = db.projects.find(p => p.id === projectId);

  const members = db.projectMembers
    .filter(m => m.projectId === projectId)
    .map(m => {
      const user = db.users.find(u => u.id === m.userId);
      return { ...m, name: user?.name, email: user?.email };
    });

  const owner = db.users.find(u => u.id === project.ownerId);
  members.unshift({ userId: owner.id, name: owner.name, email: owner.email, role: 'Admin', isOwner: true });

  const tasks = db.tasks.filter(t => t.projectId === projectId).map(t => {
    const assignee = t.assigneeId ? db.users.find(u => u.id === t.assigneeId) : null;
    return { ...t, assigneeName: assignee?.name };
  });

  res.json({ ...project, members, tasks, role: req.projectRole });
});

// PUT /api/projects/:projectId
router.put('/:projectId', authMiddleware, requireProjectAdmin, [
  body('name').trim().notEmpty().withMessage('Project name is required')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db = readDB();
  const projectId = parseInt(req.params.projectId);
  const idx = db.projects.findIndex(p => p.id === projectId);

  db.projects[idx] = { ...db.projects[idx], ...req.body, id: projectId };
  writeDB(db);
  res.json(db.projects[idx]);
});

// DELETE /api/projects/:projectId
router.delete('/:projectId', authMiddleware, (req, res) => {
  const db = readDB();
  const projectId = parseInt(req.params.projectId);
  const project = db.projects.find(p => p.id === projectId);

  if (!project) return res.status(404).json({ error: 'Not found' });
  if (project.ownerId !== req.user.id) return res.status(403).json({ error: 'Only owner can delete' });

  db.projects = db.projects.filter(p => p.id !== projectId);
  db.projectMembers = db.projectMembers.filter(m => m.projectId !== projectId);
  db.tasks = db.tasks.filter(t => t.projectId !== projectId);
  writeDB(db);
  res.json({ message: 'Project deleted' });
});

// POST /api/projects/:projectId/members - add member
router.post('/:projectId/members', authMiddleware, requireProjectAdmin, [
  body('email').isEmail().withMessage('Valid email required'),
  body('role').isIn(['Admin', 'Member']).withMessage('Role must be Admin or Member')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db = readDB();
  const projectId = parseInt(req.params.projectId);
  const { email, role } = req.body;

  const userToAdd = db.users.find(u => u.email === email);
  if (!userToAdd) return res.status(404).json({ error: 'User not found with that email' });

  const project = db.projects.find(p => p.id === projectId);
  if (project.ownerId === userToAdd.id) return res.status(400).json({ error: 'User is project owner' });

  const existing = db.projectMembers.find(m => m.projectId === projectId && m.userId === userToAdd.id);
  if (existing) return res.status(400).json({ error: 'User already a member' });

  const member = {
    id: getNextId('projectMembers'),
    projectId,
    userId: userToAdd.id,
    role,
    joinedAt: new Date().toISOString()
  };

  db.projectMembers.push(member);
  writeDB(db);
  res.status(201).json({ ...member, name: userToAdd.name, email: userToAdd.email });
});

// PUT /api/projects/:projectId/members/:userId - update member role
router.put('/:projectId/members/:userId', authMiddleware, requireProjectAdmin, [
  body('role').isIn(['Admin', 'Member']).withMessage('Role must be Admin or Member')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db = readDB();
  const projectId = parseInt(req.params.projectId);
  const userId = parseInt(req.params.userId);
  const { role } = req.body;

  const idx = db.projectMembers.findIndex(m => m.projectId === projectId && m.userId === userId);
  if (idx === -1) return res.status(404).json({ error: 'Member not found' });

  db.projectMembers[idx].role = role;
  writeDB(db);

  const user = db.users.find(u => u.id === userId);
  res.json({ ...db.projectMembers[idx], name: user?.name, email: user?.email });
});

// DELETE /api/projects/:projectId/members/:userId
router.delete('/:projectId/members/:userId', authMiddleware, requireProjectAdmin, (req, res) => {
  const db = readDB();
  const projectId = parseInt(req.params.projectId);
  const userId = parseInt(req.params.userId);

  db.projectMembers = db.projectMembers.filter(
    m => !(m.projectId === projectId && m.userId === userId)
  );
  writeDB(db);
  res.json({ message: 'Member removed' });
});

module.exports = router;
