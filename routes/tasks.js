const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { pool } = require('../db/database');
const { authMiddleware, requireProjectAdmin, requireProjectMember } = require('../middleware/auth');

// GET /api/projects/:projectId/tasks
router.get('/:projectId/tasks', authMiddleware, requireProjectMember, async (req, res) => {
  const projectId = parseInt(req.params.projectId);
  try {
    const result = await pool.query(`
      SELECT t.*, u.name AS "assigneeName", c.name AS "creatorName"
      FROM tasks t
      LEFT JOIN users u ON u.id = t."assigneeId"
      LEFT JOIN users c ON c.id = t."createdBy"
      WHERE t."projectId" = $1
      ORDER BY t."createdAt" DESC
    `, [projectId]);
    res.json(result.rows);
  } catch (e) { res.status(500).json({ error: 'Server error' }); }
});

// POST /api/projects/:projectId/tasks
router.post('/:projectId/tasks', authMiddleware, requireProjectMember, [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('priority').optional().isIn(['Low', 'Medium', 'High']),
  body('status').optional().isIn(['Todo', 'In Progress', 'Done']),
  body('dueDate').optional({ nullable: true }).isISO8601()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  const projectId = parseInt(req.params.projectId);
  const { title, description, priority, status, assigneeId, dueDate } = req.body;
  try {
    const result = await pool.query(`
      INSERT INTO tasks("projectId", title, description, priority, status, "assigneeId", "dueDate", "createdBy")
      VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *
    `, [projectId, title, description || '', priority || 'Medium', status || 'Todo',
        assigneeId || null, dueDate || null, req.user.id]);
    const task = result.rows[0];
    if (task.assigneeId) {
      const u = await pool.query('SELECT name FROM users WHERE id=$1', [task.assigneeId]);
      task.assigneeName = u.rows[0]?.name;
    }
    res.status(201).json(task);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Server error' }); }
});

// PUT /api/projects/:projectId/tasks/:taskId
router.put('/:projectId/tasks/:taskId', authMiddleware, requireProjectMember, async (req, res) => {
  const projectId = parseInt(req.params.projectId);
  const taskId = parseInt(req.params.taskId);
  const { title, description, priority, status, assigneeId, dueDate } = req.body;
  try {
    const existing = await pool.query('SELECT * FROM tasks WHERE id=$1 AND "projectId"=$2', [taskId, projectId]);
    if (!existing.rows.length) return res.status(404).json({ error: 'Task not found' });
    const task = existing.rows[0];

    if (req.projectRole === 'Member') {
      const hasDisallowed = Object.keys(req.body).some(k => !['status'].includes(k));
      if (hasDisallowed && task.assigneeId !== req.user.id && task.createdBy !== req.user.id) {
        return res.status(403).json({ error: 'Members can only edit tasks they created or are assigned to' });
      }
    }

    const result = await pool.query(`
      UPDATE tasks SET
        title = COALESCE($1, title),
        description = COALESCE($2, description),
        priority = COALESCE($3, priority),
        status = COALESCE($4, status),
        "assigneeId" = $5,
        "dueDate" = $6,
        "updatedAt" = NOW()
      WHERE id=$7 AND "projectId"=$8 RETURNING *
    `, [title || task.title, description ?? task.description,
        priority || task.priority, status || task.status,
        assigneeId !== undefined ? (assigneeId || null) : task.assigneeId,
        dueDate !== undefined ? (dueDate || null) : task.dueDate,
        taskId, projectId]);

    const updated = result.rows[0];
    if (updated.assigneeId) {
      const u = await pool.query('SELECT name FROM users WHERE id=$1', [updated.assigneeId]);
      updated.assigneeName = u.rows[0]?.name;
    }
    res.json(updated);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Server error' }); }
});

// DELETE /api/projects/:projectId/tasks/:taskId
router.delete('/:projectId/tasks/:taskId', authMiddleware, requireProjectAdmin, async (req, res) => {
  const taskId = parseInt(req.params.taskId);
  try {
    await pool.query('DELETE FROM tasks WHERE id=$1', [taskId]);
    res.json({ message: 'Task deleted' });
  } catch (e) { res.status(500).json({ error: 'Server error' }); }
});

module.exports = router;
