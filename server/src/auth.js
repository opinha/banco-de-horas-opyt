const jwt = require("jsonwebtoken");
const { jwtSecret } = require("./config");

function signAuthToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      username: user.username,
      role: user.role,
      technicianId: user.technician_id || null
    },
    jwtSecret,
    { expiresIn: "12h" }
  );
}

function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const [, token] = authHeader.split(" ");
  if (!token) return res.status(401).json({ error: "Token ausente." });
  try {
    req.auth = jwt.verify(token, jwtSecret);
    return next();
  } catch (_) {
    return res.status(401).json({ error: "Token invalido ou expirado." });
  }
}

function requireAdmin(req, res, next) {
  if (!req.auth || req.auth.role !== "admin") {
    return res.status(403).json({ error: "Acesso restrito para admin." });
  }
  return next();
}

module.exports = { signAuthToken, requireAuth, requireAdmin };
