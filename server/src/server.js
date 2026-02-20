const express = require("express");
const path = require("path");
const cors = require("cors");
const { migrate } = require("./db");
const { router } = require("./routes");
const { port, frontendPath } = require("./config");

migrate();

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api", router);
app.use(express.static(frontendPath));

app.get("*", (_req, res) => {
  res.sendFile(path.join(frontendPath, "index.html"));
});

app.listen(port, () => {
  console.log(`Servidor iniciado em http://localhost:${port}`);
});
