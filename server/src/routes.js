const express = require("express");
const bcrypt = require("bcryptjs");
const {
  getData,
  getConfig,
  setConfig,
  insertOvertimeEntry,
  commit
} = require("./db");
const { signAuthToken, requireAuth, requireAdmin } = require("./auth");

const router = express.Router();

function parseMoney(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function parsePositive(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function findTechnicianName(technicianId) {
  const data = getData();
  return data.technicians.find((t) => t.id === technicianId)?.name || null;
}

function findUserById(id) {
  return getData().users.find((u) => u.id === id) || null;
}

function monthlyFilter(date, month) {
  return String(date || "").slice(0, 7) === month;
}

router.post("/auth/login", (req, res) => {
  const username = String(req.body?.username || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  if (!username || !password) return res.status(400).json({ error: "Informe usuario e senha." });

  const data = getData();
  const user = data.users.find((u) => u.username === username);
  if (!user || !user.active || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: "Usuario ou senha invalidos." });
  }

  const token = signAuthToken(user);
  return res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      role: user.role,
      technicianId: user.technician_id,
      technicianName: findTechnicianName(user.technician_id)
    }
  });
});

router.get("/me", requireAuth, (req, res) => {
  const user = findUserById(req.auth.sub);
  if (!user) return res.status(404).json({ error: "Usuario nao encontrado." });
  return res.json({
    id: user.id,
    username: user.username,
    role: user.role,
    technicianId: user.technician_id,
    technicianName: findTechnicianName(user.technician_id)
  });
});

router.get("/technicians", requireAuth, (_req, res) => {
  const rows = getData().technicians
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  return res.json(rows);
});

router.get("/config", requireAuth, (_req, res) => {
  const defaultMultiplier = parsePositive(getConfig("default_multiplier", "1"), 1);
  return res.json({ defaultMultiplier });
});

router.put("/config", requireAuth, requireAdmin, (req, res) => {
  const defaultMultiplier = parsePositive(req.body?.defaultMultiplier, null);
  if (defaultMultiplier === null) {
    return res.status(400).json({ error: "Dados invalidos para configuracao." });
  }
  setConfig("default_multiplier", defaultMultiplier);
  return res.json({ defaultMultiplier });
});

router.get("/entries", requireAuth, (req, res) => {
  const month = String(req.query.month || "").trim();
  if (!/^\d{4}-\d{2}$/.test(month)) return res.status(400).json({ error: "Informe mes no formato YYYY-MM." });

  const data = getData();
  let rows = data.overtime_entries.filter((e) => monthlyFilter(e.date, month));
  if (req.auth.role === "employee") {
    rows = rows.filter((e) => e.technician_id === req.auth.technicianId);
  }

  const normalized = rows
    .map((e) => ({
      id: e.id,
      date: e.date,
      hours: e.hours,
      multiplier: e.multiplier,
      reason: e.reason,
      created_at: e.created_at,
      technician_id: e.technician_id,
      technician_name: findTechnicianName(e.technician_id),
      created_by_username: findUserById(e.created_by_user_id)?.username || "-"
    }))
    .sort((a, b) => (a.date === b.date ? a.technician_name.localeCompare(b.technician_name, "pt-BR") : a.date.localeCompare(b.date)));

  return res.json(normalized);
});

router.post("/entries", requireAuth, (req, res) => {
  const date = String(req.body?.date || "");
  const technicianId = Number(req.body?.technicianId);
  const hours = parsePositive(req.body?.hours, null);
  const multiplier = parsePositive(req.body?.multiplier, 1);
  const reason = String(req.body?.reason || "").trim();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isInteger(technicianId) || hours === null) {
    return res.status(400).json({ error: "Dados invalidos para lancamento." });
  }

  const tech = getData().technicians.find((t) => t.id === technicianId && t.active);
  if (!tech) return res.status(404).json({ error: "Tecnico nao encontrado." });

  if (req.auth.role === "employee" && req.auth.technicianId !== technicianId) {
    return res.status(403).json({ error: "Funcionario so pode lancar para si mesmo." });
  }

  const created = insertOvertimeEntry({
    date,
    technicianId,
    hours,
    multiplier,
    reason,
    createdByUserId: req.auth.sub
  });

  return res.status(201).json({
    id: created.id,
    date: created.date,
    hours: created.hours,
    multiplier: created.multiplier,
    reason: created.reason,
    created_at: created.created_at,
    technician_id: created.technician_id,
    technician_name: findTechnicianName(created.technician_id)
  });
});

router.delete("/entries/:id", requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "ID invalido." });

  const data = getData();
  const idx = data.overtime_entries.findIndex((e) => e.id === id);
  if (idx === -1) return res.status(404).json({ error: "Lancamento nao encontrado." });

  const row = data.overtime_entries[idx];
  if (req.auth.role === "employee" && req.auth.technicianId !== row.technician_id) {
    return res.status(403).json({ error: "Sem permissao para excluir este lancamento." });
  }

  data.overtime_entries.splice(idx, 1);
  commit();
  return res.status(204).send();
});

router.delete("/entries", requireAuth, requireAdmin, (req, res) => {
  const month = String(req.query.month || "").trim();
  if (!/^\d{4}-\d{2}$/.test(month)) return res.status(400).json({ error: "Informe mes no formato YYYY-MM." });
  const data = getData();
  const before = data.overtime_entries.length;
  data.overtime_entries = data.overtime_entries.filter((e) => !monthlyFilter(e.date, month));
  const deleted = before - data.overtime_entries.length;
  commit();
  return res.json({ deleted });
});

router.get("/reports/monthly", requireAuth, (req, res) => {
  const month = String(req.query.month || "").trim();
  if (!/^\d{4}-\d{2}$/.test(month)) return res.status(400).json({ error: "Informe mes no formato YYYY-MM." });

  const data = getData();
  let entries = data.overtime_entries.filter((e) => monthlyFilter(e.date, month));
  if (req.auth.role === "employee") {
    entries = entries.filter((e) => e.technician_id === req.auth.technicianId);
  }

  const byTechMap = new Map();
  entries.forEach((e) => {
    const key = e.technician_id;
    if (!byTechMap.has(key)) {
      byTechMap.set(key, {
        technicianId: key,
        technicianName: findTechnicianName(key),
        hours: 0
      });
    }
    const item = byTechMap.get(key);
    item.hours += Number(e.hours);
  });

  const byTechnician = Array.from(byTechMap.values()).sort((a, b) => b.hours - a.hours);
  const totalHours = byTechnician.reduce((acc, i) => acc + i.hours, 0);

  return res.json({
    month,
    totalHours,
    techniciansWithEntries: byTechnician.length,
    byTechnician
  });
});

module.exports = { router };
