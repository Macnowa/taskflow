let token = localStorage.getItem('tf_token');
let currentUser = null;
let currentProject = null;
let allProjects = [];

const API = '/api';

async function api(path, opts = {}) {
  const res = await fetch(API + path, {
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  const data = await res.json();
  if (!res.ok) throw data;
  return data;
}

function toast(msg, type = 'success') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `show ${type}`;
  setTimeout(() => el.className = '', 3000);
}

function showLoading(show = true) {
  document.getElementById('loading-overlay').style.display = show ? 'flex' : 'none';
}

function openModal(id) { document.getElementById('modal-' + id).classList.add('open'); }
function closeModal(id) { document.getElementById('modal-' + id).classList.remove('open'); }

function statusClass(s) {
  if (s === 'Done') return 'done';
  if (s === 'In Progress') return 'inprogress';
  return 'todo';
}

function priorityClass(p) { return p.toLowerCase(); }

function isOverdue(task) {
  return task.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'Done';
}

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function initials(name) {
  return (name || '?').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

// ── AUTH ──
function switchTab(tab) {
  document.getElementById('login-form').style.display = tab === 'login' ? '' : 'none';
  document.getElementById('signup-form').style.display = tab === 'signup' ? '' : 'none';
  document.querySelectorAll('.auth-tab').forEach((el, i) => {
    el.classList.toggle('active', (i === 0 && tab === 'login') || (i === 1 && tab === 'signup'));
  });
}

async function login() {
  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-password').value;
  try {
    const data = await api('/auth/login', { method: 'POST', body: { email, password } });
    token = data.token;
    localStorage.setItem('tf_token', token);
    currentUser = data.user;
    startApp();
  } catch (err) {
    document.getElementById('login-error').textContent = err.error || 'Login failed';
  }
}

async function signup() {
  const name = document.getElementById('signup-name').value;
  const email = document.getElementById('signup-email').value;
  const password = document.getElementById('signup-password').value;
  try {
    const data = await api('/auth/signup', { method: 'POST', body: { name, email, password } });
    token = data.token;
    localStorage.setItem('tf_token', token);
    currentUser = data.user;
    startApp();
  } catch (err) {
    document.getElementById('signup-error').textContent = err.errors?.[0]?.msg || err.error || 'Signup failed';
  }
}

function logout() {
  token = null;
  currentUser = null;
  localStorage.removeItem('tf_token');
  document.getElementById('auth-screen').style.display = 'flex';
  document.getElementById('app').style.display = 'none';
}

async function startApp() {
  if (!token) return;
  try {
    currentUser = await api('/auth/me');
    document.getElementById('auth-screen').style.display = 'none';
    document.getElementById('app').style.display = 'block';
    document.getElementById('sidebar-name').textContent = currentUser.name;
    document.getElementById('sidebar-email').textContent = currentUser.email;
    document.getElementById('sidebar-avatar').textContent = initials(currentUser.name);
    loadDashboard();
  } catch (e) { logout(); }
}

// ── NAVIGATION ──
function showPage(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('page-' + name)?.classList.add('active');
  const navMap = { dashboard: 0, projects: 1, 'my-tasks': 2 };
  const idx = navMap[name];
  if (idx !== undefined) document.querySelectorAll('.nav-item')[idx]?.classList.add('active');
  if (name === 'dashboard') loadDashboard();
  else if (name === 'projects') loadProjects();
  else if (name === 'my-tasks') loadMyTasks();
}

function switchDetailTab(tab) {
  document.querySelectorAll('#page-project-detail .tab').forEach((t, i) => {
    t.classList.toggle('active', (i === 0 && tab === 'tasks') || (i === 1 && tab === 'members'));
  });
  document.getElementById('detail-tasks-tab').style.display = tab === 'tasks' ? '' : 'none';
  document.getElementById('detail-members-tab').style.display = tab === 'members' ? '' : 'none';
}

// ── DASHBOARD ──
async function loadDashboard() {
  try {
    showLoading(true);
    const data = await api('/dashboard');
    showLoading(false);
    const s = data.stats;
    const hour = new Date().getHours();
    const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    document.getElementById('dash-greeting').textContent = `${greet}, ${currentUser.name}`;

    const statCards = [
      { num: s.totalProjects, label: 'Projects', type: 'lime', icon: '◫' },
      { num: s.myTasks,       label: 'My Tasks',  type: 'dark', icon: '✓' },
      { num: s.todoTasks,     label: 'To Do',     type: 'white', icon: '○' },
      { num: s.inProgressTasks, label: 'In Progress', type: 'white', icon: '◑' },
      { num: s.completedTasks, label: 'Completed', type: 'white', icon: '●' },
      { num: s.overdueTasks,  label: 'Overdue',   type: 'white', icon: '!' }
    ];

    document.getElementById('stats-grid').innerHTML = statCards.map(c => `
      <div class="stat-card ${c.type}">
        <div>
          <div class="stat-num">${c.num}</div>
          <div class="stat-label" ${c.label === 'Overdue' && c.num > 0 ? 'style="color:#A32D2D"' : ''}>${c.label}</div>
        </div>
        <div class="stat-icon">${c.icon}</div>
      </div>
    `).join('');

    const overdueEl = document.getElementById('overdue-list');
    if (!data.overdueTasks.length) {
      overdueEl.innerHTML = `<div class="empty"><div class="empty-icon">✓</div><div class="empty-text">All caught up!</div><div class="empty-sub">No overdue tasks</div></div>`;
    } else {
      overdueEl.innerHTML = data.overdueTasks.map(t => `
        <div class="member-item">
          <div><div class="member-name">${t.title}</div><div class="member-email">${t.projectName} · Due ${formatDate(t.dueDate)}</div></div>
          <span class="status-badge ${statusClass(t.status)}">${t.status}</span>
        </div>
      `).join('');
    }

    const recentEl = document.getElementById('recent-list');
    recentEl.innerHTML = !data.recentTasks.length
      ? `<div class="empty" style="color:#aaa"><div class="empty-sub" style="color:#aaa">No activity yet</div></div>`
      : data.recentTasks.map(t => `
        <div class="dark-task-row">
          <div>
            <div style="font-size:13px;font-weight:700;color:#fff">${t.title}</div>
            <div style="font-size:11px;color:#888;margin-top:2px">${t.projectName}${t.assigneeName ? ` · ${t.assigneeName}` : ''}</div>
          </div>
          <span class="status-badge ${statusClass(t.status)}">${t.status}</span>
        </div>
      `).join('');
  } catch (e) { 
    showLoading(false);
    console.error(e); 
  }
}

// ── PROJECTS ──
async function loadProjects() {
  try {
    showLoading(true);
    allProjects = await api('/projects');
    showLoading(false);
    const grid = document.getElementById('projects-grid');
    if (!allProjects.length) {
      grid.innerHTML = `<div class="empty" style="grid-column:1/-1"><div class="empty-icon">◫</div><div class="empty-text">No projects yet</div><div class="empty-sub">Create your first project</div></div>`;
      return;
    }
    grid.innerHTML = allProjects.map(p => {
      const pct = p.taskCount ? Math.round((p.completedCount / p.taskCount) * 100) : 0;
      return `
        <div class="project-card" onclick="openProject(${p.id})" style="cursor:pointer">
          <span class="role-badge ${p.role === 'Admin' ? 'admin' : 'member'}">${p.role}</span>
          <div class="project-name">${p.name}</div>
          <div class="project-desc">${p.description || 'No description'}</div>
          <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
          <div class="project-meta">
            <span>${p.memberCount} members</span>
            <span>${p.completedCount}/${p.taskCount} tasks</span>
            <span>${pct}% done</span>
          </div>
        </div>`;
    }).join('');
  } catch (e) { 
    showLoading(false);
    console.error(e); 
  }
}

async function createProject() {
  const name = document.getElementById('cp-name').value.trim();
  const description = document.getElementById('cp-desc').value.trim();
  if (!name) { document.getElementById('cp-error').textContent = 'Name is required'; return; }
  try {
    showLoading(true);
    await api('/projects', { method: 'POST', body: { name, description } });
    closeModal('create-project');
    document.getElementById('cp-name').value = '';
    document.getElementById('cp-desc').value = '';
    document.getElementById('cp-error').textContent = '';
    showLoading(false);
    toast('Project created! ✦');
    loadProjects();
  } catch (e) {
    showLoading(false);
    document.getElementById('cp-error').textContent = e.error || 'Failed to create project';
  }
}

// ── PROJECT DETAIL ──
async function openProject(id) {
  try {
    showLoading(true);
    currentProject = await api(`/projects/${id}`);
    document.getElementById('detail-project-name').innerHTML = `${currentProject.name} <span class="star">✦</span>`;
    document.getElementById('detail-project-desc').textContent = currentProject.description || '';
    document.getElementById('btn-add-member').style.display = currentProject.role === 'Admin' ? '' : 'none';

    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-project-detail').classList.add('active');
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    document.querySelectorAll('.nav-item')[1].classList.add('active');

    switchDetailTab('tasks');
    renderDetailTasks();
    renderMembers();
    showLoading(false);
  } catch (e) { 
    showLoading(false);
    toast('Failed to load project', 'error'); 
  }
}

function renderDetailTasks() {
  if (!currentProject) return;
  const statusFilter = document.getElementById('filter-status').value;
  const priorityFilter = document.getElementById('filter-priority').value;
  const isAdmin = currentProject.role === 'Admin';

  let tasks = currentProject.tasks;
  if (statusFilter) tasks = tasks.filter(t => t.status === statusFilter);
  if (priorityFilter) tasks = tasks.filter(t => t.priority === priorityFilter);

  const tbody = document.getElementById('tasks-tbody');
  if (!tasks.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:40px;color:var(--muted);font-weight:600">No tasks found</td></tr>`;
    return;
  }
  tbody.innerHTML = tasks.map(t => `
    <tr>
      <td>
        <div style="font-weight:700">${t.title}</div>
        ${t.description ? `<div style="font-size:11px;color:var(--muted);margin-top:2px">${t.description.slice(0,60)}${t.description.length > 60 ? '…' : ''}</div>` : ''}
      </td>
      <td>
        ${t.assigneeName
          ? `<div style="display:flex;align-items:center;gap:8px"><div class="avatar" style="width:28px;height:28px;font-size:10px">${initials(t.assigneeName)}</div><span style="font-weight:600">${t.assigneeName}</span></div>`
          : `<span style="color:#bbb;font-weight:600">—</span>`}
      </td>
      <td><span class="status-badge ${statusClass(t.status)}">${t.status}</span></td>
      <td><span class="priority-badge ${priorityClass(t.priority)}">${t.priority}</span></td>
      <td>
        ${t.dueDate
          ? `<span class="${isOverdue(t) ? 'overdue-tag' : ''}" style="font-weight:600">${formatDate(t.dueDate)}${isOverdue(t) ? ' !' : ''}</span>`
          : '<span style="color:#bbb">—</span>'}
      </td>
      <td>
        <div style="display:flex;gap:6px">
          <button class="edit-btn" onclick="openEditTask(${t.id})">Edit</button>
          ${isAdmin ? `<button class="btn btn-danger btn-sm" onclick="deleteTask(${t.id})">Del</button>` : ''}
        </div>
      </td>
    </tr>
  `).join('');
}

function renderMembers() {
  if (!currentProject) return;
  const isAdmin = currentProject.role === 'Admin';
  document.getElementById('members-list').innerHTML = currentProject.members.map(m => `
    <div class="member-item">
      <div style="display:flex;align-items:center;gap:12px">
        <div class="avatar">${initials(m.name)}</div>
        <div><div class="member-name">${m.name}${m.isOwner ? ' 👑' : ''}</div><div class="member-email">${m.email}</div></div>
      </div>
      <div style="display:flex;align-items:center;gap:10px">
        ${isAdmin && !m.isOwner ? `
          <select class="select-input" style="width:auto;padding:5px 8px;font-size:12px" onchange="updateMemberRole(${m.userId}, this.value)">
            <option value="Member" ${m.role === 'Member' ? 'selected' : ''}>Member</option>
            <option value="Admin" ${m.role === 'Admin' ? 'selected' : ''}>Admin</option>
          </select>
          <button class="btn btn-danger btn-sm" onclick="removeMember(${m.userId})">Remove</button>
        ` : `<span class="role-pill ${m.role === 'Admin' ? 'admin' : 'member'}">${m.role}</span>`}
      </div>
    </div>
  `).join('');
}

// ── TASKS ──
async function createTask() {
  const title = document.getElementById('ct-title').value.trim();
  if (!title) { document.getElementById('ct-error').textContent = 'Title is required'; return; }
  const body = {
    title,
    description: document.getElementById('ct-desc').value.trim(),
    priority: document.getElementById('ct-priority').value,
    status: document.getElementById('ct-status').value,
    assigneeId: document.getElementById('ct-assignee').value || null,
    dueDate: document.getElementById('ct-due').value || null
  };
  try {
    showLoading(true);
    const task = await api(`/projects/${currentProject.id}/tasks`, { method: 'POST', body });
    currentProject.tasks.push(task);
    closeModal('create-task');
    document.getElementById('ct-title').value = '';
    document.getElementById('ct-desc').value = '';
    document.getElementById('ct-priority').value = 'Medium';
    document.getElementById('ct-status').value = 'Todo';
    document.getElementById('ct-assignee').value = '';
    document.getElementById('ct-due').value = '';
    document.getElementById('ct-error').textContent = '';
    showLoading(false);
    renderDetailTasks();
    toast('Task created! ✦');
  } catch (e) {
    showLoading(false);
    document.getElementById('ct-error').textContent = e.errors?.[0]?.msg || e.error || 'Failed';
  }
}

function openEditTask(taskId) {
  const task = currentProject.tasks.find(t => t.id === taskId);
  if (!task) return;
  document.getElementById('et-id').value = task.id;
  document.getElementById('et-title').value = task.title;
  document.getElementById('et-desc').value = task.description || '';
  document.getElementById('et-priority').value = task.priority;
  document.getElementById('et-status').value = task.status;
  document.getElementById('et-due').value = task.dueDate ? task.dueDate.split('T')[0] : '';
  const sel = document.getElementById('et-assignee');
  sel.innerHTML = '<option value="">Unassigned</option>' +
    currentProject.members.map(m => `<option value="${m.userId}" ${task.assigneeId === m.userId ? 'selected' : ''}>${m.name}</option>`).join('');
  openModal('edit-task');
}

async function updateTask() {
  const id = parseInt(document.getElementById('et-id').value);
  const body = {
    title: document.getElementById('et-title').value.trim(),
    description: document.getElementById('et-desc').value.trim(),
    priority: document.getElementById('et-priority').value,
    status: document.getElementById('et-status').value,
    assigneeId: document.getElementById('et-assignee').value || null,
    dueDate: document.getElementById('et-due').value || null
  };
  try {
    showLoading(true);
    const updated = await api(`/projects/${currentProject.id}/tasks/${id}`, { method: 'PUT', body });
    const idx = currentProject.tasks.findIndex(t => t.id === id);
    currentProject.tasks[idx] = updated;
    closeModal('edit-task');
    showLoading(false);
    renderDetailTasks();
    toast('Task updated!');
  } catch (e) {
    showLoading(false);
    document.getElementById('et-error').textContent = e.error || 'Failed to update';
  }
}

async function deleteTask(taskId) {
  if (!confirm('Delete this task? This cannot be undone.')) return;
  try {
    showLoading(true);
    await api(`/projects/${currentProject.id}/tasks/${taskId}`, { method: 'DELETE' });
    currentProject.tasks = currentProject.tasks.filter(t => t.id !== taskId);
    showLoading(false);
    renderDetailTasks();
    toast('Task deleted');
  } catch (e) { 
    showLoading(false);
    toast('Failed to delete', 'error'); 
  }
}

// ── MEMBERS ──
async function addMember() {
  const email = document.getElementById('am-email').value.trim();
  const role = document.getElementById('am-role').value;
  if (!email) { document.getElementById('am-error').textContent = 'Email is required'; return; }
  try {
    showLoading(true);
    const member = await api(`/projects/${currentProject.id}/members`, { method: 'POST', body: { email, role } });
    currentProject.members.push(member);
    closeModal('add-member');
    document.getElementById('am-email').value = '';
    document.getElementById('am-role').value = 'Member';
    document.getElementById('am-error').textContent = '';
    showLoading(false);
    renderMembers();
    toast('Member added! ✦');
  } catch (e) {
    showLoading(false);
    document.getElementById('am-error').textContent = e.errors?.[0]?.msg || e.error || 'Failed';
  }
}

async function removeMember(userId) {
  if (!confirm('Remove this member from the project?')) return;
  try {
    showLoading(true);
    await api(`/projects/${currentProject.id}/members/${userId}`, { method: 'DELETE' });
    currentProject.members = currentProject.members.filter(m => m.userId !== userId);
    showLoading(false);
    renderMembers();
    toast('Member removed');
  } catch (e) { 
    showLoading(false);
    toast('Failed to remove', 'error'); 
  }
}

async function updateMemberRole(userId, newRole) {
  try {
    const updated = await api(`/projects/${currentProject.id}/members/${userId}`, { 
      method: 'PUT', 
      body: { role: newRole } 
    });
    const idx = currentProject.members.findIndex(m => m.userId === userId);
    if (idx !== -1) currentProject.members[idx].role = updated.role;
    renderMembers();
    toast(`Role updated to ${newRole}`);
  } catch (e) { 
    toast('Failed to update role', 'error');
    renderMembers();
  }
}

// ── MY TASKS ──
async function loadMyTasks() {
  try {
    showLoading(true);
    const projects = await api('/projects');
    const allTasks = [];
    for (const p of projects) {
      const tasks = await api(`/projects/${p.id}/tasks`);
      tasks.filter(t => t.assigneeId === currentUser.id).forEach(t => {
        allTasks.push({ ...t, projectName: p.name });
      });
    }
    window._myTasks = allTasks;
    showLoading(false);
    renderMyTasks();
  } catch (e) { 
    showLoading(false);
    console.error(e); 
  }
}

function renderMyTasks() {
  const tasks = window._myTasks || [];
  const statusFilter = document.getElementById('mytask-status').value;
  const filtered = statusFilter ? tasks.filter(t => t.status === statusFilter) : tasks;
  const tbody = document.getElementById('mytasks-tbody');
  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:40px;color:var(--muted);font-weight:600">No tasks assigned to you</td></tr>`;
    return;
  }
  tbody.innerHTML = filtered.map(t => `
    <tr>
      <td style="font-weight:700">${t.title}</td>
      <td style="color:var(--muted);font-weight:600">${t.projectName}</td>
      <td><span class="status-badge ${statusClass(t.status)}">${t.status}</span></td>
      <td><span class="priority-badge ${priorityClass(t.priority)}">${t.priority}</span></td>
      <td>${t.dueDate ? `<span class="${isOverdue(t) ? 'overdue-tag' : ''}" style="font-weight:600">${formatDate(t.dueDate)}${isOverdue(t) ? ' !' : ''}</span>` : '<span style="color:#bbb">—</span>'}</td>
    </tr>
  `).join('');
}

// Populate assignees when opening create-task modal
const _openModal = openModal;
window.openModal = function(id) {
  if (id === 'create-task' && currentProject) {
    const sel = document.getElementById('ct-assignee');
    sel.innerHTML = '<option value="">Unassigned</option>' +
      currentProject.members.map(m => `<option value="${m.userId}">${m.name}</option>`).join('');
  }
  _openModal(id);
};

// Close modal on overlay click
document.querySelectorAll('.modal-overlay').forEach(el => {
  el.addEventListener('click', e => { if (e.target === el) el.classList.remove('open'); });
});

// Enter key on auth
document.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    if (document.getElementById('login-form').style.display !== 'none') login();
    else if (document.getElementById('signup-form').style.display !== 'none') signup();
  }
});

startApp();