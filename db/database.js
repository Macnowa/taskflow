const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : false
});

async function initDB() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      "createdAt" TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS projects (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      "ownerId" INTEGER REFERENCES users(id) ON DELETE CASCADE,
      "createdAt" TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS project_members (
      id SERIAL PRIMARY KEY,
      "projectId" INTEGER REFERENCES projects(id) ON DELETE CASCADE,
      "userId" INTEGER REFERENCES users(id) ON DELETE CASCADE,
      role TEXT DEFAULT 'Member',
      "joinedAt" TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE("projectId", "userId")
    );
    CREATE TABLE IF NOT EXISTS tasks (
      id SERIAL PRIMARY KEY,
      "projectId" INTEGER REFERENCES projects(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      priority TEXT DEFAULT 'Medium',
      status TEXT DEFAULT 'Todo',
      "assigneeId" INTEGER REFERENCES users(id) ON DELETE SET NULL,
      "dueDate" TIMESTAMPTZ,
      "createdBy" INTEGER REFERENCES users(id) ON DELETE SET NULL,
      "createdAt" TIMESTAMPTZ DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ DEFAULT NOW()
    );
  `);
  console.log('Database tables ready');
}

initDB().catch(err => console.error('DB init error:', err));

module.exports = { pool };
