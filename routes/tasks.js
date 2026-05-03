const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { readDB, writeDB, getNextId } = require('../db/database');
const { authMiddleware, requireProjectAdmin, requireProjectMember } = require('../middleware/auth');

// GET /api/projects/:projectId/tasks
router.get('/:projectId/tasks', authMiddleware, requireProjectMember, (req, res) => {
  const db = readDB();
  const projectId = parseInt(req.params.projectId);
  const tasks = db.tasks.filter(t => t.projectId === projectId).map(t => {
    const assignee = t.assigneeId ? db.users.find(u => u.id === t.assigneeId) : null;
    const creator = db.users.find(u => u.id === t.createdBy);
    return { ...t, assigneeName: assignee?.name, creatorName: creator?.name };
  });
  res.json(tasks);
});

// POST /api/projects/:projectId/tasks
router.post('/:projectId/tasks', authMiddleware, requireProjectMember, [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('priority').optional().isIn(['Low', 'Medium', 'High']),
  body('status').optional().isIn(['Todo', 'In Progress', 'Done']),
  body('dueDate').optional().isISO8601().withMessage('Invalid date format')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db = readDB();
  const projectId = parseInt(req.params.projectId);
  const { title, description, priority, status, assigneeId, dueDate } = req.body;

  // Validate assignee is a project member
  if (assigneeId) {
    const project = db.projects.find(p => p.id === projectId);
    const isOwner = project.ownerId === parseInt(assigneeId);
    const isMember = db.projectMembers.find(m => m.projectId === projectId && m.userId === parseInt(assigneeId));
    if (!isOwner && !isMember) return res.status(400).json({ error: 'Assignee must be a project member' });
  }

  const task = {
    id: getNextId('tasks'),
    projectId,
    title,
    description: description || '',
    priority: priority || 'Medium',
    status: status || 'Todo',
    assigneeId: assigneeId ? parseInt(assigneeId) : null,
    dueDate: dueDate || null,
    createdBy: req.user.id,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  db.tasks.push(task);
  writeDB(db);

  const assignee = task.assigneeId ? db.users.find(u => u.id === task.assigneeId) : null;
  res.status(201).json({ ...task, assigneeName: assignee?.name });
});

// PUT /api/projects/:projectId/tasks/:taskId
router.put('/:projectId/tasks/:taskId', authMiddleware, requireProjectMember, [
  body('title').optional().trim().notEmpty(),
  body('priority').optional().isIn(['Low', 'Medium', 'High']),
  body('status').optional().isIn(['Todo', 'In Progress', 'Done']),
  body('dueDate').optional({ nullable: true }).isISO8601().withMessage('Invalid date')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db = readDB();
  const taskId = parseInt(req.params.taskId);
  const projectId = parseInt(req.params.projectId);

  const idx = db.tasks.findIndex(t => t.id === taskId && t.projectId === projectId);
  if (idx === -1) return res.status(404).json({ error: 'Task not found' });

  // Members can only update status on assigned tasks; admins can edit all
  const task = db.tasks[idx];
  if (req.projectRole === 'Member') {
    const allowedFields = ['status'];
    const hasDisallowedFields = Object.keys(req.body).some(k => !allowedFields.includes(k));
    if (hasDisallowedFields && task.assigneeId !== req.user.id && task.createdBy !== req.user.id) {
      return res.status(403).json({ error: 'Members can only edit tasks they created or are assigned to' });
    }
  }

  const updated = {
    ...task,
    ...req.body,
    id: taskId,
    projectId,
    assigneeId: req.body.assigneeId !== undefined ? (req.body.assigneeId ? parseInt(req.body.assigneeId) : null) : task.assigneeId,
    updatedAt: new Date().toISOString()
  };

  db.tasks[idx] = updated;
  writeDB(db);

  const assignee = updated.assigneeId ? db.users.find(u => u.id === updated.assigneeId) : null;
  res.json({ ...updated, assigneeName: assignee?.name });
});

// DELETE /api/projects/:projectId/tasks/:taskId
router.delete('/:projectId/tasks/:taskId', authMiddleware, requireProjectAdmin, (req, res) => {
  const db = readDB();
  const taskId = parseInt(req.params.taskId);
  db.tasks = db.tasks.filter(t => t.id !== taskId);
  writeDB(db);
  res.json({ message: 'Task deleted' });
});

module.exports = router;
