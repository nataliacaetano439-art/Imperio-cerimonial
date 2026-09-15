const app = document.getElementById('app');

const API = window.API_BASE_URL;

let state = {
  role: localStorage.getItem('cerimonial_role') || null,
  token: localStorage.getItem('cerimonial_token') || null,
  user: JSON.parse(localStorage.getItem('cerimonial_user') || 'null'),
  view: 'dashboard',
  authMode: 'login',
  services: [],
  cache: {}
};

function toast(msg, isError) {
  const el = document.createElement('div');
  el.className = 'toast';
  if (isError) el.style.background = '#a92828';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

function statusBadge(s) {
  const map = {
    solicitado: ['blue', 'Solicitado'],
    em_analise: ['yellow', 'Em análise'],
    orcamento_enviado: ['yellow', 'Orçamento enviado'],
    aguardando_cliente: ['yellow', 'Aguardando cliente'],
    aprovado: ['green', 'Aprovado'],
    equipe_sendo_montada: ['blue', 'Equipe sendo montada'],
    equipe_confirmada: ['green', 'Equipe confirmada'],
    em_andamento: ['blue', 'Em andamento'],
    finalizado: ['green', 'Finalizado'],
    cancelado: ['red', 'Cancelado'],
    pending: ['yellow', 'Pendente'],
    active: ['green', 'Ativo'],
    blocked: ['red', 'Bloqueado'],
    confirmado: ['green', 'Confirmado'],
    convidado: ['yellow', 'Convidado'],
    recusado: ['red', 'Recusado'],
    enviado: ['yellow', 'Enviado'],
    aceito: ['green', 'Aceito']
  };

  const [cls, label] = map[s] || ['', s];
  return `<span class="badge ${cls}">${label}</span>`;
}

function fmtDate(d) {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('pt-BR', {
    timeZone: 'UTC'
  });
}

function fmtMoney(v) {
  return Number(v || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });
}

async function api(path, { method = 'GET', body } = {}) {
  const headers = {
    'Content-Type': 'application/json'
  };

  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  let res;

  try {
    res = await fetch(`${API}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined
    });
  } catch (err) {
    throw new Error(
      'Não foi possível conectar à API. Verifique se o backend está rodando em ' + API
    );
  }

  let data = {};

  try {
    data = await res.json();
  } catch (_) {}

  if (res.status === 401) {
    logout();
    throw new Error('Sessão expirada. Faça login novamente.');
  }

  if (!res.ok) {
    throw new Error(data.error || 'Erro inesperado.');
  }

  return data;
}

function logout() {
  localStorage.removeItem('cerimonial_role');
  localStorage.removeItem('cerimonial_token');
  localStorage.removeItem('cerimonial_user');

  state = {
    role: null,
    token: null,
    user: null,
    view: 'dashboard',
    authMode: 'login',
    services: [],
    cache: {}
  };

  render();
}

function setSession(token, user) {
  state.token = token;
  state.role = user.role;
  state.user = user;

  localStorage.setItem('cerimonial_token', token);
  localStorage.setItem('cerimonial_role', user.role);
  localStorage.setItem('cerimonial_user', JSON.stringify(user));
}

async function ensureServices() {
  if (state.services.length) return state.services;

  try {
    state.services = [
      { id: 1, name: 'Cerimonial' },
      { id: 2, name: 'Recepcionista' },
      { id: 3, name: 'Garçom' },
      { id: 4, name: 'Segurança' },
      { id: 5, name: 'Fotografia' },
      { id: 6, name: 'Filmagem' },
      { id: 7, name: 'Decoração' },
      { id: 8, name: 'Som' },
      { id: 9, name: 'Iluminação' }
    ];
  } catch (_) {}

  return state.services;
}

function loginPage() {
  app.innerHTML = `
    <div class="login">
      <div class="login-card">
        <div class="brand">✦ Imperial Cerimonial</div>
        <h1>${state.authMode === 'login' ? 'Bem-vindo' : 'Criar conta'}</h1>
        <p class="muted">
          ${state.authMode === 'login'
            ? 'Entre com seu e-mail e senha.'
            : 'Preencha seus dados para se cadastrar.'}
        </p>

        <div class="role-grid" style="grid-template-columns:1fr 1fr 1fr">
          <button class="role ${state.authMode === 'login' ? 'selected' : ''}" data-mode="login">
            🔑<br><strong>Entrar</strong>
          </button>

          <button class="role ${state.authMode === 'register-client' ? 'selected' : ''}" data-mode="register-client">
            👤<br><strong>Sou cliente</strong>
          </button>

          <button class="role ${state.authMode === 'register-professional' ? 'selected' : ''}" data-mode="register-professional">
            🧑‍💼<br><strong>Sou profissional</strong>
          </button>
        </div>

        <div id="authArea"></div>
        <p id="authMsg" class="muted" style="font-size:13px;margin-top:14px"></p>
      </div>
    </div>
  `;

  document.querySelectorAll('[data-mode]').forEach(b => {
    b.onclick = () => {
      state.authMode = b.dataset.mode;
      loginPage();
    };
  });

  const authArea = document.getElementById('authArea');
  const msg = document.getElementById('authMsg');

  if (state.authMode === 'login') {
    authArea.innerHTML = `
      <form id="loginForm" class="form">
        <div class="field">
          <label>E-mail</label>
          <input id="email" type="email" required placeholder="seu@email.com">
        </div>

        <div class="field">
          <label>Senha</label>
          <input id="password" type="password" required placeholder="••••••••">
        </div>

        <button class="btn primary" type="submit">Entrar</button>
      </form>
    `;

    document.getElementById('loginForm').onsubmit = async e => {
      e.preventDefault();

      msg.textContent = 'Entrando...';

      try {
        const data = await api('/auth/login', {
          method: 'POST',
          body: {
            email: email.value,
            password: password.value
          }
        });

        setSession(data.token, data.user);
        state.view = 'dashboard';

        toast(`Bem-vindo, ${data.user.name}!`);
        render();
      } catch (err) {
        msg.textContent = err.message;
      }
    };
  }

  if (state.authMode === 'register-client') {
    authArea.innerHTML = `
      <form id="regForm" class="form">
        <div class="form-grid">
          <div class="field">
            <label>Nome completo</label>
            <input id="name" required>
          </div>

          <div class="field">
            <label>E-mail</label>
            <input id="email" type="email" required>
          </div>

          <div class="field">
            <label>Telefone</label>
            <input id="phone">
          </div>

          <div class="field">
            <label>Senha</label>
            <input id="password" type="password" required>
          </div>

          <div class="field">
            <label>Cidade</label>
            <input id="city" required>
          </div>

          <div class="field">
            <label>Estado (UF)</label>
            <input id="state" maxlength="2" required>
          </div>
        </div>

        <button class="btn primary" type="submit">
          Criar conta de cliente
        </button>
      </form>
    `;

    document.getElementById('regForm').onsubmit = async e => {
      e.preventDefault();

      msg.textContent = 'Enviando...';

      const form = e.currentTarget;

      try {
        const data = await api('/auth/register/client', {
          method: 'POST',
          body: {
            name: form.querySelector('#name').value.trim(),
            email: form.querySelector('#email').value.trim(),
            phone: form.querySelector('#phone').value.trim(),
            password: form.querySelector('#password').value,
            city: form.querySelector('#city').value.trim(),
            state: form.querySelector('#state').value.trim()
          }
        });

        setSession(data.token, data.user);
        toast('Conta criada com sucesso!');
        render();
      } catch (err) {
        msg.textContent = err.message;
      }
    };

    var state_ = document.getElementById('state');
  }

  if (state.authMode === 'register-professional') {
    ensureServices().then(services => {
      authArea.innerHTML = `
        <form id="regForm" class="form">
          <div class="form-grid">
            <div class="field">
              <label>Nome completo</label>
              <input id="name" required>
            </div>

            <div class="field">
              <label>E-mail</label>
              <input id="email" type="email" required>
            </div>

            <div class="field">
              <label>Telefone</label>
              <input id="phone">
            </div>

            <div class="field">
              <label>Senha</label>
              <input id="password" type="password" required>
            </div>

            <div class="field">
              <label>Cidade</label>
              <input id="city" required>
            </div>

            <div class="field">
              <label>Estado (UF)</label>
              <input id="pstate" maxlength="2" required>
            </div>
          </div>

          <div class="field">
            <label>Sobre você</label>
            <textarea id="bio" placeholder="Sua experiência, especialidades..."></textarea>
          </div>

          <div class="field">
            <label>Serviços que você presta</label>

            <div class="check-grid">
              ${services.map(s => `
                <label class="check">
                  <input type="checkbox" value="${s.id}" class="svc">
                  ${s.name}
                </label>
              `).join('')}
            </div>
          </div>

          <button class="btn primary" type="submit">
            Enviar cadastro
          </button>
        </form>
      `;

      document.getElementById('regForm').onsubmit = async e => {
        e.preventDefault();

        msg.textContent = 'Enviando...';

        const form = e.currentTarget;

        const serviceIds = Array.from(
          document.querySelectorAll('.svc:checked')
        ).map(c => Number(c.value));

        try {
          const data = await api('/auth/register/professional', {
            method: 'POST',
            body: {
              name: form.querySelector('#name').value.trim(),
              email: form.querySelector('#email').value.trim(),
              phone: form.querySelector('#phone').value.trim(),
              password: form.querySelector('#password').value,
              city: form.querySelector('#city').value.trim(),
              state: form.querySelector('#pstate').value.trim(),
              bio: form.querySelector('#bio').value.trim(),
              serviceIds
            }
          });

          toast(data.message);
          state.authMode = 'login';
          loginPage();
        } catch (err) {
          msg.textContent = err.message;
        }
      };
    });
  }
}

function nav() {
  const items =
    state.role === 'admin'
      ? [
          ['dashboard', 'Dashboard'],
          ['events', 'Eventos'],
          ['professionals', 'Profissionais'],
          ['quotes', 'Orçamentos'],
          ['scale', 'Escalas']
        ]
      : state.role === 'client'
        ? [
            ['dashboard', 'Meu painel'],
            ['new-event', 'Solicitar evento'],
            ['events', 'Meus eventos']
          ]
        : [
            ['dashboard', 'Meu painel'],
            ['availability', 'Disponibilidade'],
            ['jobs', 'Meus trabalhos']
          ];

  return `
    <aside class="sidebar">
      ${items.map(x => `
        <button
          class="nav-btn ${state.view === x[0] ? 'active' : ''}"
          data-view="${x[0]}"
        >
          ${x[1]}
        </button>
      `).join('')}
    </aside>
  `;
}

function shell(content) {
  const roleLabel =
    state.role === 'admin'
      ? 'Administrador'
      : state.role === 'client'
        ? 'Cliente'
        : 'Profissional';

  app.innerHTML = `
    <div class="app">
      <header class="topbar">
        <div class="brand">✦ Imperial Cerimonial</div>

        <div class="top-actions">
          <span class="muted">
            ${state.user?.name || ''} · ${roleLabel}
          </span>

          <div class="avatar">
            ${(state.user?.name || '?')[0].toUpperCase()}
          </div>

          <button class="btn ghost" id="logout">
            Sair
          </button>
        </div>
      </header>

      <div class="layout">
        ${nav()}
        <main class="main">
          ${content}
        </main>
      </div>
    </div>
  `;

  document.querySelectorAll('[data-view]').forEach(b => {
    b.onclick = () => {
      state.view = b.dataset.view;
      render();
    };
  });

  document.getElementById('logout').onclick = logout;
}

function loadingShell() {
  shell(`
    <div class="empty">
      Carregando...
    </div>
  `);
}

async function adminDashboard() {
  loadingShell();

  try {
    const stats = await api('/admin/dashboard');
    const pending = await api('/admin/professionals/pending');
    const events = await api('/events');

    const content = `
      <div class="hero">
        <div>
          <h1>Visão geral</h1>
          <div class="muted">
            Controle sua operação de eventos em um só lugar.
          </div>
        </div>

        <button
          class="btn primary"
          onclick="state.view='new-event-admin';render()"
        >
          + Ver solicitações
        </button>
      </div>

      <div class="cards">
        <div class="card">
          <div class="muted">Eventos hoje</div>
          <div class="metric">${stats.eventsToday}</div>
        </div>

        <div class="card">
          <div class="muted">Próximos eventos</div>
          <div class="metric">${stats.upcomingEvents}</div>
        </div>

        <div class="card">
          <div class="muted">Profissionais ativos</div>
          <div class="metric">${stats.professionalsActive}</div>
        </div>

        <div class="card">
          <div class="muted">Solicitações novas</div>
          <div class="metric">${stats.pendingRequests}</div>
        </div>
      </div>

      <div class="grid">
        <section class="card">
          <h2 class="section-title">Próximos eventos</h2>

          <div class="table-wrap">
            <table class="table">
              <tr>
                <th>Evento</th>
                <th>Cliente</th>
                <th>Data</th>
                <th>Status</th>
              </tr>

              ${
                events.slice(0, 8).map(e => `
                  <tr>
                    <td><strong>${e.event_type}</strong></td>
                    <td>${e.client_name}</td>
                    <td>${fmtDate(e.event_date)}</td>
                    <td>${statusBadge(e.status)}</td>
                  </tr>
                `).join('')
                ||
                '<tr><td colspan="4" class="empty">Nenhum evento ainda.</td></tr>'
              }
            </table>
          </div>
        </section>

        <section class="card">
          <h2 class="section-title">Profissionais pendentes</h2>

          <div class="list">
            ${
              pending.map(p => `
                <div class="list-item">
                  <span>${p.name} · ${p.city}</span>
                  <b>🔔</b>
                </div>
              `).join('')
              ||
              '<div class="empty">Nenhuma pendência.</div>'
            }
          </div>
        </section>
      </div>
    `;

    shell(content);
  } catch (err) {
    shell(`<div class="empty">${err.message}</div>`);
  }
}

async function eventsPageAdmin() {
  loadingShell();

  try {
    const events = await api('/events');

    const statusOptions = [
      'solicitado',
      'em_analise',
      'orcamento_enviado',
      'aguardando_cliente',
      'aprovado',
      'equipe_sendo_montada',
      'equipe_confirmada',
      'em_andamento',
      'finalizado',
      'cancelado'
    ];

    const content = `
      <div class="hero">
        <div>
          <h1>Eventos</h1>
          <div class="muted">
            Gerencie todas as solicitações e eventos.
          </div>
        </div>
      </div>

      <section class="card">
        <div class="table-wrap">
          <table class="table">
            <tr>
              <th>#</th>
              <th>Evento</th>
              <th>Cliente</th>
              <th>Data</th>
              <th>Convidados</th>
              <th>Status</th>
              <th>Ações</th>
            </tr>

            ${
              events.map(e => `
                <tr>
                  <td>#${e.id}</td>
                  <td>${e.event_type}</td>
                  <td>${e.client_name}</td>
                  <td>${fmtDate(e.event_date)}</td>
                  <td>${e.guest_count ?? '-'}</td>
                  <td>${statusBadge(e.status)}</td>

                  <td style="display:flex;gap:6px">
                    <select class="statusSel" data-id="${e.id}">
                      ${statusOptions.map(s => `
                        <option
                          value="${s}"
                          ${s === e.status ? 'selected' : ''}
                        >
                          ${s}
                        </option>
                      `).join('')}
                    </select>

                    <button
                      class="btn secondary quoteBtn"
                      data-id="${e.id}"
                    >
                      Orçar
                    </button>
                  </td>
                </tr>
              `).join('')
              ||
              '<tr><td colspan="7" class="empty">Nenhum evento ainda.</td></tr>'
            }
          </table>
        </div>
      </section>

      <section
        class="card"
        id="quoteFormArea"
        style="margin-top:18px;display:none"
      ></section>
    `;

    shell(content);

    document.querySelectorAll('.statusSel').forEach(sel => {
      sel.onchange = async () => {
        try {
          await api(`/events/${sel.dataset.id}/status`, {
            method: 'PATCH',
            body: {
              status: sel.value
            }
          });

          toast('Status atualizado.');
        } catch (err) {
          toast(err.message, true);
        }
      };
    });

    document.querySelectorAll('.quoteBtn').forEach(btn => {
      btn.onclick = () => openQuoteForm(btn.dataset.id);
    });
  } catch (err) {
    shell(`<div class="empty">${err.message}</div>`);
  }
}

function openQuoteForm(eventId) {
  const area = document.getElementById('quoteFormArea');

  area.style.display = 'block';

  area.innerHTML = `
    <h2 class="section-title">
      Montar orçamento — Evento #${eventId}
    </h2>

    <div id="quoteItems" class="list"></div>

    <button type="button" class="btn ghost" id="addItem" style="margin:10px 0">
      + Adicionar item
    </button>

    <div class="field">
      <label>Desconto (R$)</label>
      <input id="discount" type="number" value="0">
    </div>

    <button class="btn primary" id="sendQuote">
      Enviar orçamento ao cliente
    </button>
  `;

  const itemsEl = document.getElementById('quoteItems');

  function addItemRow() {
    const row = document.createElement('div');

    row.className = 'form-grid item-row';

    row.innerHTML = `
      <div class="field">
        <label>Descrição</label>
        <input class="itDesc" placeholder="Cerimonial">
      </div>

      <div class="field">
        <label>Qtd</label>
        <input class="itQty" type="number" value="1" min="1">
      </div>

      <div class="field">
        <label>Valor unitário (R$)</label>
        <input class="itPrice" type="number" value="0">
      </div>
    `;

    itemsEl.appendChild(row);
  }

  addItemRow();

  document.getElementById('addItem').onclick = addItemRow;

  document.getElementById('sendQuote').onclick = async () => {
    const items = Array.from(
      itemsEl.querySelectorAll('.item-row')
    )
      .map(row => ({
        description: row.querySelector('.itDesc').value,
        quantity: Number(row.querySelector('.itQty').value),
        unitPrice: Number(row.querySelector('.itPrice').value)
      }))
      .filter(i => i.description);

    if (!items.length) {
      return toast('Adicione ao menos um item.', true);
    }

    try {
      await api('/quotes', {
        method: 'POST',
        body: {
          eventId: Number(eventId),
          discount: Number(
            document.getElementById('discount').value || 0
          ),
          items
        }
      });

      toast('Orçamento enviado ao cliente!');
      eventsPageAdmin();
    } catch (err) {
      toast(err.message, true);
    }
  };
}

async function professionalsPageAdmin() {
  loadingShell();

  try {
    const [all, pending] = await Promise.all([
      api('/professionals'),
      api('/admin/professionals/pending')
    ]);

    const content = `
      <div class="hero">
        <div>
          <h1>Profissionais</h1>
          <div class="muted">
            Sua rede de profissionais parceiros.
          </div>
        </div>
      </div>

      ${
        pending.length
          ? `
            <section class="card">
              <h2 class="section-title">Aguardando aprovação</h2>

              <div class="list">
                ${pending.map(p => `
                  <div class="list-item">
                    <span>
                      <strong>${p.name}</strong>
                      · ${p.city}, ${p.state}
                      · ${p.email}
                    </span>

                    <span style="display:flex;gap:8px">
                      <button
                        class="btn primary approveBtn"
                        data-id="${p.id}"
                        data-ok="1"
                      >
                        Aprovar
                      </button>

                      <button
                        class="btn ghost approveBtn"
                        data-id="${p.id}"
                        data-ok="0"
                      >
                        Recusar
                      </button>
                    </span>
                  </div>
                `).join('')}
              </div>
            </section>
          `
          : ''
      }

      <section class="card" style="margin-top:18px">
        <div class="table-wrap">
          <table class="table">
            <tr>
              <th>Profissional</th>
              <th>Cidade</th>
              <th>Avaliação</th>
              <th>Trabalhos</th>
              <th>Status</th>
            </tr>

            ${
              all.map(p => `
                <tr>
                  <td><strong>${p.name}</strong></td>
                  <td>${p.city}</td>
                  <td>⭐ ${Number(p.rating).toFixed(1)}</td>
                  <td>${p.total_jobs}</td>
                  <td>${statusBadge(p.status)}</td>
                </tr>
              `).join('')
              ||
              '<tr><td colspan="5" class="empty">Nenhum profissional ainda.</td></tr>'
            }
          </table>
        </div>
      </section>
    `;

    shell(content);

    document.querySelectorAll('.approveBtn').forEach(btn => {
      btn.onclick = async () => {
        try {
          await api(`/professionals/${btn.dataset.id}/approve`, {
            method: 'PATCH',
            body: {
              approve: btn.dataset.ok === '1'
            }
          });

          toast('Atualizado.');
          professionalsPageAdmin();
        } catch (err) {
          toast(err.message, true);
        }
      };
    });
  } catch (err) {
    shell(`<div class="empty">${err.message}</div>`);
  }
}

async function quotesPageAdmin() {
  loadingShell();

  try {
    const quotes = await api('/quotes');

    const content = `
      <div class="hero">
        <div>
          <h1>Orçamentos</h1>
          <div class="muted">
            Acompanhe as propostas enviadas.
          </div>
        </div>
      </div>

      <section class="card">
        <div class="list">
          ${
            quotes.map(q => `
              <div class="list-item">
                <span>
                  #${q.event_id}
                  · ${q.event_type}
                  · ${q.client_name}
                  · ${fmtMoney(q.total)}
                </span>

                ${statusBadge(q.status)}
              </div>
            `).join('')
            ||
            '<div class="empty">Nenhum orçamento ainda.</div>'
          }
        </div>
      </section>
    `;

    shell(content);
  } catch (err) {
    shell(`<div class="empty">${err.message}</div>`);
  }
}

async function scalePageAdmin() {
  loadingShell();

  try {
    const events = await api('/events?status=aprovado');
    const eventsAll = events.length ? events : await api('/events');

    let selected = eventsAll[0];

    async function draw(ev) {
      if (!ev) {
        shell(`
          <div class="empty">
            Nenhum evento disponível para montar escala.
          </div>
        `);

        return;
      }

      const detail = await api(`/events/${ev.id}`);
      const professionals = await api('/professionals?status=active');

      const content = `
        <div class="hero">
          <div>
            <h1>Escalas</h1>
            <div class="muted">
              Monte a equipe de cada evento.
            </div>
          </div>

          <select id="evSel">
            ${eventsAll.map(e => `
              <option
                value="${e.id}"
                ${e.id === ev.id ? 'selected' : ''}
              >
                #${e.id} · ${e.event_type} · ${e.client_name}
              </option>
            `).join('')}
          </select>
        </div>

        <section class="card">
          <h2 class="section-title">
            #${detail.id} · ${detail.event_type} · ${fmtDate(detail.event_date)}
          </h2>

          <div class="table-wrap">
            <table class="table">
              <tr>
                <th>Função</th>
                <th>Profissional</th>
                <th>Valor</th>
                <th>Status</th>
              </tr>

              ${
                detail.staff.map(s => `
                  <tr>
                    <td>${s.service_name}</td>
                    <td>${s.professional_name}</td>
                    <td>${fmtMoney(s.agreed_price)}</td>
                    <td>${statusBadge(s.status)}</td>
                  </tr>
                `).join('')
                ||
                '<tr><td colspan="4" class="empty">Ninguém escalado ainda.</td></tr>'
              }
            </table>
          </div>

          <div class="form-grid" style="margin-top:16px">
            <div class="field">
              <label>Profissional</label>

              <select id="profSel">
                ${professionals.map(p => `
                  <option value="${p.id}">
                    ${p.name} (${p.city})
                  </option>
                `).join('')}
              </select>
            </div>

            <div class="field">
              <label>Serviço</label>

              <select id="svcSel">
                ${state.services.map(s => `
                  <option value="${s.id}">
                    ${s.name}
                  </option>
                `).join('')}
              </select>
            </div>

            <div class="field">
              <label>Valor combinado (R$)</label>
              <input id="agreedPrice" type="number" value="0">
            </div>
          </div>

          <button
            class="btn primary"
            id="inviteBtn"
            style="margin-top:10px"
          >
            + Convidar profissional
          </button>
        </section>
      `;

      shell(content);

      document.getElementById('evSel').onchange = e => {
        draw(
          eventsAll.find(
            x => String(x.id) === e.target.value
          )
        );
      };

      document.getElementById('inviteBtn').onclick = async () => {
        try {
          await api('/professionals/invite', {
            method: 'POST',
            body: {
              eventId: detail.id,
              professionalId: Number(profSel.value),
              serviceId: Number(svcSel.value),
              role: svcSel.options[svcSel.selectedIndex].text,
              agreedPrice: Number(agreedPrice.value)
            }
          });

          toast('Convite enviado!');
          draw(detail);
        } catch (err) {
          toast(err.message, true);
        }
      };
    }

    await ensureServices();
    draw(selected);
  } catch (err) {
    shell(`<div class="empty">${err.message}</div>`);
  }
}

async function clientDashboard() {
  loadingShell();

  try {
    const events = await api('/events/mine');
    const next = events[0];

    const content = `
      <div class="hero">
        <div>
          <h1>Olá, ${state.user.name.split(' ')[0]} 👋</h1>
          <div class="muted">
            Acompanhe seus eventos.
          </div>
        </div>

        <button
          class="btn primary"
          onclick="state.view='new-event';render()"
        >
          + Solicitar evento
        </button>
      </div>

      ${
        next
          ? `
            <section class="card">
              <div class="event-card">
                <div>
                  <div class="muted">Próximo evento</div>

                  <div class="event-title">
                    ${next.event_type} · ${fmtDate(next.event_date)}
                  </div>

                  <div class="muted">
                    ${next.city || ''}
                    ${next.guest_count ? '· ' + next.guest_count + ' convidados' : ''}
                  </div>
                </div>

                ${statusBadge(next.status)}
              </div>
            </section>
          `
          : `
            <section class="card empty">
              Você ainda não tem eventos.
              Que tal solicitar o primeiro?
            </section>
          `
      }
    `;

    shell(content);
  } catch (err) {
    shell(`<div class="empty">${err.message}</div>`);
  }
}

async function newEventPage() {
  await ensureServices();

  const content = `
    <div class="hero">
      <div>
        <h1>Solicitar evento</h1>
        <div class="muted">
          Preencha os dados para receber sua proposta.
        </div>
      </div>
    </div>

    <section class="card">
      <form id="eventForm" class="form">
        <div class="form-grid">
          <div class="field">
            <label>Tipo de evento</label>

            <select id="type">
              <option>Casamento</option>
              <option>15 anos</option>
              <option>Aniversário</option>
              <option>Formatura</option>
              <option>Corporativo</option>
              <option>Outro</option>
            </select>
          </div>

          <div class="field">
            <label>Data</label>
            <input id="date" type="date" required>
          </div>

          <div class="field">
            <label>Horário de início</label>
            <input id="startTime" type="time">
          </div>

          <div class="field">
            <label>Número de convidados</label>
            <input
              id="guests"
              type="number"
              min="1"
              placeholder="150"
              required
            >
          </div>

          <div class="field">
            <label>Cidade</label>
            <input id="city" placeholder="São Paulo" required>
          </div>

          <div class="field">
            <label>Endereço / Local</label>
            <input id="address" placeholder="Nome do espaço">
          </div>
        </div>

        <div class="field">
          <label>Serviços necessários</label>

          <div class="check-grid">
            ${state.services.map(s => `
              <label class="check">
                <input
                  type="checkbox"
                  value="${s.id}"
                  class="svc"
                >
                ${s.name}
              </label>
            `).join('')}
          </div>
        </div>

        <div class="field">
          <label>Observações</label>

          <textarea
            id="notes"
            placeholder="Conte mais sobre o evento..."
          ></textarea>
        </div>

        <div class="page-actions">
          <button type="submit" class="btn primary">
            Enviar solicitação
          </button>

          <button
            type="button"
            class="btn ghost"
            onclick="state.view='dashboard';render()"
          >
            Cancelar
          </button>
        </div>
      </form>
    </section>
  `;

  shell(content);

  document.getElementById('eventForm').onsubmit = async e => {
    e.preventDefault();

    const serviceIds = Array.from(
      document.querySelectorAll('.svc:checked')
    ).map(c => Number(c.value));

    try {
      await api('/events', {
        method: 'POST',
        body: {
          eventType: type.value,
          eventDate: date.value,
          startTime: startTime.value || null,
          guestCount: Number(guests.value),
          city: city.value,
          address: address.value,
          notes: notes.value,
          serviceIds
        }
      });

      toast('Evento solicitado com sucesso!');

      state.view = 'events';
      render();
    } catch (err) {
      toast(err.message, true);
    }
  };
}

async function clientEventsPage() {
  loadingShell();

  try {
    const events = await api('/events/mine');
    let openId = null;

    async function draw() {
      const rows = await Promise.all(
        events.map(async e => {
          let quoteHtml = '';

          if (openId === e.id) {
            const quotes = await api(`/quotes/event/${e.id}`);

            quoteHtml =
              quotes.map(q => `
                <div
                  class="list-item"
                  style="flex-direction:column;align-items:flex-start;gap:8px"
                >
                  <div>
                    <strong>Orçamento</strong>
                    — ${fmtMoney(q.total)}
                    ${statusBadge(q.status)}
                  </div>

                  <div class="muted">
                    ${q.items.map(i =>
                      `${i.description} (x${i.quantity}) — ${fmtMoney(i.total)}`
                    ).join(' · ')}
                  </div>

                  ${
                    q.status === 'enviado'
                      ? `
                        <div class="page-actions">
                          <button
                            class="btn primary decideBtn"
                            data-id="${q.id}"
                            data-d="aceito"
                          >
                            Aceitar
                          </button>

                          <button
                            class="btn secondary decideBtn"
                            data-id="${q.id}"
                            data-d="alteracao_solicitada"
                          >
                            Pedir alteração
                          </button>

                          <button
                            class="btn ghost decideBtn"
                            data-id="${q.id}"
                            data-d="recusado"
                          >
                            Recusar
                          </button>
                        </div>
                      `
                      : ''
                  }
                </div>
              `).join('')
              ||
              '<div class="muted">Nenhum orçamento enviado ainda.</div>';
          }

          return `
            <div
              class="list-item"
              style="flex-direction:column;align-items:stretch;gap:8px"
            >
              <div style="display:flex;justify-content:space-between">
                <span>
                  <strong>${e.event_type}</strong>
                  · ${fmtDate(e.event_date)}
                  · ${e.city || ''}
                </span>

                <span
                  style="display:flex;gap:10px;align-items:center"
                >
                  ${statusBadge(e.status)}

                  <button
                    class="btn ghost toggleBtn"
                    data-id="${e.id}"
                  >
                    ${openId === e.id ? 'Fechar' : 'Ver orçamento'}
                  </button>
                </span>
              </div>

              ${quoteHtml}
            </div>
          `;
        })
      );

      shell(`
        <div class="hero">
          <div>
            <h1>Meus eventos</h1>
          </div>
        </div>

        <section class="card">
          ${
            rows.join('')
            ||
            '<div class="empty">Nenhum evento ainda.</div>'
          }
        </section>
      `);

      document.querySelectorAll('.toggleBtn').forEach(b => {
        b.onclick = () => {
          openId =
            openId === Number(b.dataset.id)
              ? null
              : Number(b.dataset.id);

          draw();
        };
      });

      document.querySelectorAll('.decideBtn').forEach(b => {
        b.onclick = async () => {
          try {
            await api(`/quotes/${b.dataset.id}/decision`, {
              method: 'PATCH',
              body: {
                decision: b.dataset.d
              }
            });

            toast('Resposta registrada!');
            draw();
          } catch (err) {
            toast(err.message, true);
          }
        };
      });
    }

    draw();
  } catch (err) {
    shell(`<div class="empty">${err.message}</div>`);
  }
}

async function professionalDashboard() {
  loadingShell();

  try {
    const jobs = await api('/professionals/me/jobs');
    const pending = jobs.filter(
      j => j.status === 'convidado'
    );

    const content = `
      <div class="hero">
        <div>
          <h1>Olá, ${state.user.name.split(' ')[0]} 👋</h1>
          <div class="muted">
            Veja seus próximos trabalhos.
          </div>
        </div>
      </div>

      <div class="cards">
        <div class="card">
          <div class="muted">Trabalhos</div>
          <div class="metric">${jobs.length}</div>
        </div>

        <div class="card">
          <div class="muted">Confirmados</div>
          <div class="metric">
            ${jobs.filter(j => j.status === 'confirmado').length}
          </div>
        </div>

        <div class="card">
          <div class="muted">Convites pendentes</div>
          <div class="metric">${pending.length}</div>
        </div>
      </div>

      <section class="card" style="margin-top:18px">
        <h2 class="section-title">
          Convites pendentes
        </h2>

        ${
          pending.map(j => `
            <div class="event-card">
              <div>
                <strong>
                  ${j.event_type} · ${fmtDate(j.event_date)}
                </strong>

                <div class="muted">
                  ${j.service_name}
                  · ${j.city || ''}
                  — ${fmtMoney(j.agreed_price)}
                </div>
              </div>

              <div class="page-actions">
                <button
                  class="btn primary jobBtn"
                  data-id="${j.id}"
                  data-d="confirmado"
                >
                  Aceitar
                </button>

                <button
                  class="btn ghost jobBtn"
                  data-id="${j.id}"
                  data-d="recusado"
                >
                  Recusar
                </button>
              </div>
            </div>
          `).join('')
          ||
          '<div class="empty">Nenhum convite pendente.</div>'
        }
      </section>
    `;

    shell(content);

    document.querySelectorAll('.jobBtn').forEach(b => {
      b.onclick = async () => {
        try {
          await api(
            `/professionals/me/jobs/${b.dataset.id}`,
            {
              method: 'PATCH',
              body: {
                decision: b.dataset.d
              }
            }
          );

          toast(
            b.dataset.d === 'confirmado'
              ? 'Trabalho aceito!'
              : 'Convite recusado.'
          );

          professionalDashboard();
        } catch (err) {
          toast(err.message, true);
        }
      };
    });
  } catch (err) {
    shell(`<div class="empty">${err.message}</div>`);
  }
}

async function jobsPage() {
  loadingShell();

  try {
    const jobs = await api('/professionals/me/jobs');

    const content = `
      <div class="hero">
        <div>
          <h1>Meus trabalhos</h1>
          <div class="muted">
            Histórico e próximos eventos.
          </div>
        </div>
      </div>

      <section class="card">
        <table class="table">
          <tr>
            <th>Evento</th>
            <th>Data</th>
            <th>Função</th>
            <th>Valor</th>
            <th>Status</th>
          </tr>

          ${
            jobs.map(j => `
              <tr>
                <td>${j.event_type}</td>
                <td>${fmtDate(j.event_date)}</td>
                <td>${j.service_name}</td>
                <td>${fmtMoney(j.agreed_price)}</td>
                <td>${statusBadge(j.status)}</td>
              </tr>
            `).join('')
            ||
            '<tr><td colspan="5" class="empty">Nenhum trabalho ainda.</td></tr>'
          }
        </table>
      </section>
    `;

    shell(content);
  } catch (err) {
    shell(`<div class="empty">${err.message}</div>`);
  }
}

function availabilityPage() {
  const today = new Date();

  const days = Array.from(
    { length: 10 },
    (_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      return d.toISOString().slice(0, 10);
    }
  );

  const content = `
    <div class="hero">
      <div>
        <h1>Disponibilidade</h1>
        <div class="muted">
          Informe quando você pode trabalhar.
        </div>
      </div>
    </div>

    <section class="card">
      <div class="form-grid">
        ${days.map(d => `
          <div class="list-item">
            <strong>${fmtDate(d)}</strong>

            <label>
              <input
                type="checkbox"
                class="avDay"
                data-date="${d}"
                checked
              >
              Disponível
            </label>
          </div>
        `).join('')}
      </div>

      <button
        class="btn primary"
        id="saveAv"
        style="margin-top:18px"
      >
        Salvar
      </button>
    </section>
  `;

  shell(content);

  document.getElementById('saveAv').onclick = async () => {
    const checks = document.querySelectorAll('.avDay');

    try {
      await Promise.all(
        Array.from(checks).map(c =>
          api('/professionals/me/availability', {
            method: 'POST',
            body: {
              date: c.dataset.date,
              status: c.checked
                ? 'disponivel'
                : 'indisponivel'
            }
          })
        )
      );

      toast('Disponibilidade salva!');
    } catch (err) {
      toast(err.message, true);
    }
  };
}

async function render() {
  if (!state.role || !state.token) {
    loginPage();
    return;
  }

  await ensureServices();

  if (state.role === 'admin') {
    const map = {
      dashboard: adminDashboard,
      events: eventsPageAdmin,
      'new-event-admin': eventsPageAdmin,
      professionals: professionalsPageAdmin,
      quotes: quotesPageAdmin,
      scale: scalePageAdmin
    };

    (map[state.view] || adminDashboard)();
  } else if (state.role === 'client') {
    const map = {
      dashboard: clientDashboard,
      'new-event': newEventPage,
      events: clientEventsPage
    };

    (map[state.view] || clientDashboard)();
  } else {
    const map = {
      dashboard: professionalDashboard,
      availability: availabilityPage,
      jobs: jobsPage
    };

    (map[state.view] || professionalDashboard)();
  }
}

render();
