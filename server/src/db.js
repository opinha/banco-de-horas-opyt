const fs = require("fs");
const path = require("path");
const { dbPath } = require("./config");

const dataDir = path.dirname(dbPath);
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

function nowIso() {
  return new Date().toISOString();
}

function emptyData() {
  return {
    counters: { technicians: 0, users: 0, overtime_entries: 0 },
    technicians: [],
    users: [],
    overtime_entries: [],
    app_config: {}
  };
}

function load() {
  if (!fs.existsSync(dbPath)) return emptyData();
  try {
    const raw = fs.readFileSync(dbPath, "utf8");
    const parsed = JSON.parse(raw);
    return { ...emptyData(), ...parsed };
  } catch (_) {
    return emptyData();
  }
}

let data = load();

function save() {
  fs.writeFileSync(dbPath, JSON.stringify(data, null, 2), "utf8");
}

function migrate() {
  data = load();
  save();
}

function getConfig(key, fallbackValue) {
  const value = data.app_config[key];
  return value === undefined ? fallbackValue : value;
}

function setConfig(key, value) {
  data.app_config[key] = String(value);
  save();
}

function nextId(tableName) {
  data.counters[tableName] = Number(data.counters[tableName] || 0) + 1;
  return data.counters[tableName];
}

function getData() {
  return data;
}

function commit() {
  save();
}

function resetAll() {
  data = emptyData();
  save();
}

function insertTechnician(name, active = 1) {
  const existing = data.technicians.find((t) => t.name === name);
  if (existing) {
    existing.active = active;
    commit();
    return existing;
  }
  const technician = {
    id: nextId("technicians"),
    name,
    active,
    created_at: nowIso()
  };
  data.technicians.push(technician);
  commit();
  return technician;
}

function insertOrUpdateUser({ username, passwordHash, role, technicianId, active = 1 }) {
  const existing = data.users.find((u) => u.username === username);
  if (existing) {
    existing.password_hash = passwordHash;
    existing.role = role;
    existing.technician_id = technicianId || null;
    existing.active = active;
    commit();
    return existing;
  }
  const user = {
    id: nextId("users"),
    username,
    password_hash: passwordHash,
    role,
    technician_id: technicianId || null,
    active,
    created_at: nowIso()
  };
  data.users.push(user);
  commit();
  return user;
}

function insertOvertimeEntry({ date, technicianId, hours, multiplier, reason, createdByUserId }) {
  const row = {
    id: nextId("overtime_entries"),
    date,
    technician_id: technicianId,
    hours,
    multiplier,
    reason: reason || null,
    created_by_user_id: createdByUserId,
    created_at: nowIso()
  };
  data.overtime_entries.push(row);
  commit();
  return row;
}

module.exports = {
  migrate,
  getConfig,
  setConfig,
  getData,
  commit,
  resetAll,
  insertTechnician,
  insertOrUpdateUser,
  insertOvertimeEntry
};
