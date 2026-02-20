const bcrypt = require("bcryptjs");
const {
  migrate,
  setConfig,
  resetAll,
  insertTechnician,
  insertOrUpdateUser
} = require("./db");

const technicians = [
  "Adriano Fonseca batista",
  "Daniel Rosa dos Santos",
  "DANIEL SOARES SARDEIRO",
  "ERICO SANTOS SOUZA",
  "Henrique Barbosa Pereira Martins",
  "JOSE MARIA ALVES DOS SANTOS",
  "Elcione Batista de Araújo",
  "Victor Cawã Ferreira Arouche",
  "Ulisses Nogueira Sousa",
  "MATHEUS RIBEIRO DE PAULA",
  "Rosenberg Lemes Moreira",
  "Samuel Victor Martins ramalho"
];

function upsertTechnician(name) {
  return insertTechnician(name, 1).id;
}

function upsertUser({ username, password, role, technicianId }) {
  const hash = bcrypt.hashSync(password, 10);
  insertOrUpdateUser({
    username,
    passwordHash: hash,
    role,
    technicianId: technicianId || null,
    active: 1
  });
}

function main() {
  migrate();
  resetAll();
  migrate();

  setConfig("default_multiplier", 1);

  upsertUser({
    username: "admin",
    password: "admin123",
    role: "admin",
    technicianId: null
  });

  technicians.forEach((name) => {
    const technicianId = upsertTechnician(name);
    const username = name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ".")
      .replace(/^\.+|\.+$/g, "");

    upsertUser({
      username,
      password: "1234",
      role: "employee",
      technicianId
    });
  });

  console.log("Seed concluido.");
  console.log("Admin: admin / admin123");
  console.log("Funcionarios: senha padrao 1234");
}

main();
