const express = require('express');
const router = express.Router();
const { readDB } = require('../db/database');
const { authMiddleware } = require('../middleware/auth');

// GET /api/dashboard - overview for current user
router.get('/', authMiddleware, (req, res) => {
  const db = readDB();
  const userId = req.user.id;
  const now = new Date();

  const memberProjectIds = db.projectMembers
    .filter(m => m.userId === userId)
    .map(m => m.projectId);

  const myProjectIds = db.projects
    .filter(p => p.ownerId === userId || memberProjectIds.includes(p.id))
    .map(p => p.id);

  const allTasks = db.tasks.filter(t => myProjectIds.includes(t.projectId));
  const myTasks = allTasks.filter(t => t.assigneeId === userId);

  const overdueTasks = myTasks.filter(t =>
    t.dueDate && new Date(t.dueDate) < now && t.status !== 'Done'
  ).map(t => {
    const project = db.projects.find(p => p.id === t.projectId);
    return { ...t, projectName: project?.name };
  });

  const recentTasks = allTasks
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
    .slice(0, 10)
    .map(t => {
      const project = db.projects.find(p => p.id === t.projectId);
      const assignee = t.assigneeId ? db.users.find(u => u.id === t.assigneeId) : null;
      return { ...t, projectName: project?.name, assigneeName: assignee?.name };
    });

  res.json({
    stats: {
      totalProjects: myProjectIds.length,
      totalTasks: allTasks.length,
      myTasks: myTasks.length,
      completedTasks: myTasks.filter(t => t.status === 'Done').length,
      inProgressTasks: myTasks.filter(t => t.status === 'In Progress').length,
      todoTasks: myTasks.filter(t => t.status === 'Todo').length,
      overdueTasks: overdueTasks.length
    },
    overdueTasks: overdueTasks.slice(0, 5),
    recentTasks
  });
});

module.exports = router;
