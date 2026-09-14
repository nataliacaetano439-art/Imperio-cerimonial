# Central de Cerimonial — PWA + API + MySQL

Sistema completo: PWA (front-end), API em Node/Express e banco MySQL.
Fluxo: cliente solicita evento → admin monta orçamento → cliente aprova → admin monta a equipe (escala) → profissionais aceitam.

## Estrutura

```
cerimonial-app/
├── database/schema.sql      → schema completo do MySQL (rode uma vez)
├── backend/                 → API Node/Express em um único arquivo
│   ├── server.js             → toda a API: auth, eventos, orçamentos, profissionais, admin
│   ├── package.json
│   └── .env.example
└── frontend/                → PWA (HTML/CSS/JS puro)
    ├── index.html, styles.css, manifest.webmanifest
    ├── config.js             → URL da API
    └── app.js                → toda a lógica, já conectada à API
```

## 1. Banco de dados (MySQL)

Crie o banco e as tabelas:

```bash
mysql -u seu_usuario -p < database/schema.sql
```

Isso cria o banco `cerimonial_db` com todas as tabelas e um catálogo inicial de serviços.

## 2. Backend (API)

```bash
cd backend
cp .env.example .env
# edite o .env com os dados do seu MySQL (host, usuário, senha)
npm install
npm start
```

A API sobe em `http://localhost:3001` (ou na porta que você definir em `PORT`).

Teste rápido:
```bash
curl http://localhost:3001/
# {"status":"ok","service":"Central de Cerimonial API"}
```

### Criar o primeiro administrador

Não existe cadastro público de admin (por segurança). Crie direto no banco:

```sql
INSERT INTO users (name, email, phone, password_hash, role, status)
VALUES ('Seu Nome', 'admin@seudominio.com', '11999999999', '<hash_bcrypt>', 'admin', 'active');
```

Para gerar o hash da senha, rode dentro da pasta `backend`:
```bash
node -e "require('bcryptjs').hash('SUA_SENHA', 10).then(console.log)"
```
Copie o resultado no lugar de `<hash_bcrypt>`.

## 3. Frontend (PWA)

Abra `frontend/config.js` e aponte para a URL da sua API:
```js
window.API_BASE_URL = 'http://localhost:3001'; // ou a URL de produção
```

Depois é só servir os arquivos estáticos. Em desenvolvimento, o jeito mais simples:
```bash
cd frontend
npx serve .
```
(ou qualquer servidor estático — Nginx, Vercel, Netlify, etc. Como é um PWA, em produção precisa rodar em HTTPS para o "instalar app" funcionar direito.)

## Fluxo de teste completo

1. Abra o app → "Sou cliente" → cadastre-se → faça login.
2. Clique em "Solicitar evento" e envie uma solicitação.
3. Faça login como admin (crie um pelo passo acima).
4. Em "Profissionais", aprove um profissional que se cadastrou.
5. Em "Eventos", clique em "Orçar" no evento do cliente e envie uma proposta.
6. Volte como cliente, em "Meus eventos" → "Ver orçamento" → Aceitar.
7. Volte como admin, em "Escalas", convide o profissional aprovado para o evento.
8. Faça login como profissional → "Meu painel" → aceite o convite.

## O que falta pra virar produto 100% pronto (fase 2)

- Pagamentos (ex: Stripe, Mercado Pago)
- Notificações push reais (o manifest já está pronto para isso)
- Upload de documentos/fotos dos profissionais
- Avaliações pós-evento
- Recuperação de senha por e-mail
- Deploy: backend em VPS/Railway/Render + MySQL gerenciado (ex: PlanetScale, Railway, RDS)

## Testado

Esse projeto foi validado de ponta a ponta (cadastro, login, aprovação de profissional,
criação de evento, orçamento, aceite do cliente, convite de escala e aceite do profissional)
rodando contra um MySQL real antes da entrega.
