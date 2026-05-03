const jwt = require('jsonwebtoken');
const { pool } = require('../db/database');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('Missing JWT_SECRET environment variable. Create a .env file with JWT_SECRET set.');
}

async function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token provided' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const result = await pool.query('SELECT * FROM users WHERE id=$1', [decoded.id]);
    if (!result.rows.length) return res.status(401).json({ error: 'User not found' });
    req.user = result.rows[0];
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

async function requireProjectAdmin(req, res, next) {
  const projectId = parseInt(req.params.projectId || req.body.projectId);
  try {
    const proj = await pool.query('SELECT * FROM projects WHERE id=$1', [projectId]);
    if (!proj.rows.length) return res.status(404).json({ error: 'Project not found' });
    const project = proj.rows[0];
    if (project.ownerId === req.user.id) return next();
    const mem = await pool.query(
      'SELECT * FROM project_members WHERE "projectId"=$1 AND "userId"=$2 AND role=$3',
      [projectId, req.user.id, 'Admin']
    );
    if (!mem.rows.length) return res.status(403).json({ error: 'Admin access required' });
    next();
  } catch (e) { res.status(500).json({ error: 'Server error' }); }
}

async function requireProjectMember(req, res, next) {
  const projectId = parseInt(req.params.projectId || req.body.projectId);
  try {
    const proj = await pool.query('SELECT * FROM projects WHERE id=$1', [projectId]);
    if (!proj.rows.length) return res.status(404).json({ error: 'Project not found' });
    const project = proj.rows[0];
    if (project.ownerId === req.user.id) { req.projectRole = 'Admin'; return next(); }
    const mem = await pool.query(
      'SELECT * FROM project_members WHERE "projectId"=$1 AND "userId"=$2',
      [projectId, req.user.id]
    );
    if (!mem.rows.length) return res.status(403).json({ error: 'Not a project member' });
    req.projectRole = mem.rows[0].role;
    next();
  } catch (e) { res.status(500).json({ error: 'Server error' }); }
}

module.exports = { authMiddleware, requireProjectAdmin, requireProjectMember, JWT_SECRET };
