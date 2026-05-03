const express = require('express');
const router = express.Router();
const { pool } = require('../db/database');
const { authMiddleware } = require('../middleware/auth');

router.get('/', authMiddleware, async (req, res) => {
  const uid = req.user.id;
  try {
    const projectIds = await pool.query(`
      SELECT p.id FROM projects p
      WHERE p."ownerId" = $1
         OR p.id IN (SELECT "projectId" FROM project_members WHERE "userId" = $1)
    `, [uid]);
    const ids = projectIds.rows.map(r => r.id);
    if (!ids.length) {
      return res.json({ stats: { totalProjects:0, totalTasks:0, myTasks:0, completedTasks:0, inProgressTasks:0, todoTasks:0, overdueTasks:0 }, overdueTasks:[], recentTasks:[] });
    }

    const idList = ids.join(',');
    const [statsRes, myTasksRes, overdueRes, recentRes] = await Promise.all([
      pool.query(`SELECT COUNT(*) AS total FROM tasks WHERE "projectId" = ANY($1)`, [ids]),
      pool.query(`SELECT * FROM tasks WHERE "projectId" = ANY($1) AND "assigneeId" = $2`, [ids, uid]),
      pool.query(`
        SELECT t.*, p.name AS "projectName" FROM tasks t
        JOIN projects p ON p.id = t."projectId"
        WHERE t."projectId" = ANY($1) AND t."assigneeId" = $2
          AND t."dueDate" < NOW() AND t.status != 'Done'
        ORDER BY t."dueDate" ASC LIMIT 5
      `, [ids, uid]),
      pool.query(`
        SELECT t.*, p.name AS "projectName", u.name AS "assigneeName" FROM tasks t
        JOIN projects p ON p.id = t."projectId"
        LEFT JOIN users u ON u.id = t."assigneeId"
        WHERE t."projectId" = ANY($1)
        ORDER BY t."updatedAt" DESC LIMIT 10
      `, [ids])
    ]);

    const myTasks = myTasksRes.rows;
    res.json({
      stats: {
        totalProjects: ids.length,
        totalTasks: parseInt(statsRes.rows[0].total),
        myTasks: myTasks.length,
        completedTasks: myTasks.filter(t => t.status === 'Done').length,
        inProgressTasks: myTasks.filter(t => t.status === 'In Progress').length,
        todoTasks: myTasks.filter(t => t.status === 'Todo').length,
        overdueTasks: overdueRes.rows.length
      },
      overdueTasks: overdueRes.rows,
      recentTasks: recentRes.rows
    });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Server error' }); }
});

module.exports = router;
