const fs = require('fs');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data.json');

const defaultData = {
  users: [],
  projects: [],
  projectMembers: [],
  tasks: [],
  nextId: { users: 1, projects: 1, projectMembers: 1, tasks: 1 }
};

function readDB() {
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(defaultData, null, 2));
    return JSON.parse(JSON.stringify(defaultData));
  }
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
}

function writeDB(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

function getNextId(table) {
  const db = readDB();
  const id = db.nextId[table];
  db.nextId[table]++;
  writeDB(db);
  return id;
}

module.exports = { readDB, writeDB, getNextId };
