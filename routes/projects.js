const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { pool } = require('../db/database');
const { authMiddleware, requireProjectAdmin, requireProjectMember } = require('../middleware/auth');

// GET /api/projects
router.get('/', authMiddleware, async (req, res) => {
  const uid = req.user.id;
  try {
    const result = await pool.query(`
      SELECT DISTINCT p.*,
        u.name AS "ownerName",
        (SELECT COUNT(*) FROM project_members pm WHERE pm."projectId" = p.id) + 1 AS "memberCount",
        (SELECT COUNT(*) FROM tasks t WHERE t."projectId" = p.id) AS "taskCount",
        (SELECT COUNT(*) FROM tasks t WHERE t."projectId" = p.id AND t.status = 'Done') AS "completedCount",
        CASE WHEN p."ownerId" = $1 THEN 'Admin'
             ELSE (SELECT role FROM project_members WHERE "projectId"=p.id AND "userId"=$1)
        END AS role
      FROM projects p
      JOIN users u ON u.id = p."ownerId"
      WHERE p."ownerId" = $1
         OR p.id IN (SELECT "projectId" FROM project_members WHERE "userId" = $1)
      ORDER BY p."createdAt" DESC
    `, [uid]);
    res.json(result.rows);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Server error' }); }
});

// POST /api/projects
router.post('/', authMiddleware, [
  body('name').trim().notEmpty().withMessage('Project name is required')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  const { name, description } = req.body;
  try {
    const result = await pool.query(
      'INSERT INTO projects(name, description, "ownerId") VALUES($1,$2,$3) RETURNING *',
      [name, description || '', req.user.id]
    );
    res.status(201).json(result.rows[0]);
  } catch (e) { res.status(500).json({ error: 'Server error' }); }
});

// GET /api/projects/:projectId
router.get('/:projectId', authMiddleware, requireProjectMember, async (req, res) => {
  const projectId = parseInt(req.params.projectId);
  try {
    const proj = await pool.query('SELECT * FROM projects WHERE id=$1', [projectId]);
    const project = proj.rows[0];

    const membersRes = await pool.query(`
      SELECT pm.*, u.name, u.email FROM project_members pm
      JOIN users u ON u.id = pm."userId"
      WHERE pm."projectId" = $1
    `, [projectId]);

    const ownerRes = await pool.query('SELECT id, name, email FROM users WHERE id=$1', [project.ownerId]);
    const owner = ownerRes.rows[0];
    const members = [
      { userId: owner.id, name: owner.name, email: owner.email, role: 'Admin', isOwner: true },
      ...membersRes.rows.map(m => ({ ...m, userId: m.userId }))
    ];

    const tasksRes = await pool.query(`
      SELECT t.*, u.name AS "assigneeName" FROM tasks t
      LEFT JOIN users u ON u.id = t."assigneeId"
      WHERE t."projectId" = $1
      ORDER BY t."createdAt" DESC
    `, [projectId]);

    res.json({ ...project, members, tasks: tasksRes.rows, role: req.projectRole });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Server error' }); }
});

// PUT /api/projects/:projectId
router.put('/:projectId', authMiddleware, requireProjectAdmin, [
  body('name').trim().notEmpty()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  const { name, description } = req.body;
  const projectId = parseInt(req.params.projectId);
  try {
    const result = await pool.query(
      'UPDATE projects SET name=$1, description=$2 WHERE id=$3 RETURNING *',
      [name, description || '', projectId]
    );
    res.json(result.rows[0]);
  } catch (e) { res.status(500).json({ error: 'Server error' }); }
});

// DELETE /api/projects/:projectId
router.delete('/:projectId', authMiddleware, async (req, res) => {
  const projectId = parseInt(req.params.projectId);
  try {
    const proj = await pool.query('SELECT * FROM projects WHERE id=$1', [projectId]);
    if (!proj.rows.length) return res.status(404).json({ error: 'Not found' });
    if (proj.rows[0].ownerId !== req.user.id) return res.status(403).json({ error: 'Only owner can delete' });
    await pool.query('DELETE FROM projects WHERE id=$1', [projectId]);
    res.json({ message: 'Project deleted' });
  } catch (e) { res.status(500).json({ error: 'Server error' }); }
});

// POST /api/projects/:projectId/members
router.post('/:projectId/members', authMiddleware, requireProjectAdmin, [
  body('email').isEmail(),
  body('role').isIn(['Admin', 'Member'])
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  const projectId = parseInt(req.params.projectId);
  const { email, role } = req.body;
  try {
    const userRes = await pool.query('SELECT * FROM users WHERE email=$1', [email]);
    if (!userRes.rows.length) return res.status(404).json({ error: 'User not found with that email' });
    const userToAdd = userRes.rows[0];

    const proj = await pool.query('SELECT * FROM projects WHERE id=$1', [projectId]);
    if (proj.rows[0].ownerId === userToAdd.id) return res.status(400).json({ error: 'User is project owner' });

    const existing = await pool.query(
      'SELECT id FROM project_members WHERE "projectId"=$1 AND "userId"=$2',
      [projectId, userToAdd.id]
    );
    if (existing.rows.length) return res.status(400).json({ error: 'User already a member' });

    const result = await pool.query(
      'INSERT INTO project_members("projectId","userId",role) VALUES($1,$2,$3) RETURNING *',
      [projectId, userToAdd.id, role]
    );
    res.status(201).json({ ...result.rows[0], name: userToAdd.name, email: userToAdd.email, userId: userToAdd.id });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Server error' }); }
});

// DELETE /api/projects/:projectId/members/:userId
router.delete('/:projectId/members/:userId', authMiddleware, requireProjectAdmin, async (req, res) => {
  const projectId = parseInt(req.params.projectId);
  const userId = parseInt(req.params.userId);
  try {
    await pool.query('DELETE FROM project_members WHERE "projectId"=$1 AND "userId"=$2', [projectId, userId]);
    res.json({ message: 'Member removed' });
  } catch (e) { res.status(500).json({ error: 'Server error' }); }
});

module.exports = router;
