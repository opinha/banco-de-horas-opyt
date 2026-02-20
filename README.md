# OPTY - Horas Extras (Frontend + Backend + API + Banco)

Aplicacao fullstack para controle de banco de horas com login real, multiusuario e persistencia em banco local (arquivo JSON).

## Stack

- Frontend: HTML + Tailwind (servido pelo backend)
- Backend: Node.js + Express
- Banco: arquivo JSON persistente em `server/data/app.json`
- Auth: JWT + senha com `bcrypt`

## Requisitos

- Node.js 20+ (testado com Node 24)

## Setup

1. Instale dependencias:

```bash
npm install
```

2. Crie variaveis de ambiente:

```bash
copy .env.example .env
```

3. Rode o seed inicial (usuarios, tecnicos e config):

```bash
npm run seed
```

4. Inicie o servidor:

```bash
npm run dev
```

5. Acesse:

`http://localhost:3000`

## Credenciais iniciais

- Admin: `admin` / `admin123`
- Funcionarios: usuario gerado automaticamente a partir do nome (senha padrao `1234`)

## Regras aplicadas

- Admin pode:
  - editar configuracao global (`multiplicador padrao`)
  - lancar e excluir horas para qualquer tecnico
  - limpar lancamentos de um mes inteiro
- Funcionario pode:
  - lançar/excluir apenas os proprios registros
- Relatorio mensal:
  - total de horas
  - total a pagar
  - resumo por tecnico

## Estrutura

- `public/index.html`: frontend
- `server/src/server.js`: inicializacao do servidor
- `server/src/routes.js`: rotas da API
- `server/src/db.js`: camada de persistencia local
- `server/src/auth.js`: JWT e middlewares
- `server/src/seed.js`: carga inicial (tecnicos e usuarios)
