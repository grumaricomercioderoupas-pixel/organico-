const byId = id => document.getElementById(id);
const platform = byId('module-title').textContent;
const address = byId('address');
const platformUrl = new URL(address.textContent.trim());
const accountInput = byId('account-handle');
const targetInput = byId('target-handle');
const comment = byId('comment-text');
const choiceInputs = [...document.querySelectorAll('.choice input')];
const connect = byId('connect');
const start = byId('start');
const pause = byId('pause');
const history = byId('run-history');
const interactedAccounts = new Set();
const liveToken = location.hostname === '127.0.0.1' && location.hash.slice(1);
const liveMode = /^[a-f0-9]{64}$/.test(liveToken || '');
const embedded = liveMode && window.socialDesktop;
const api = '/api/' + platform.toLowerCase() + '/';
const headers = { 'X-Social-Agent-Token': liveToken, 'Content-Type': 'application/json' };
const verify = byId('verify');
const preview = byId('live-preview');
let liveState = {};
let pending = false;
let previewUrl;
let lastHistory = '';
let openingBrowser = false;
let arrangeBrowserControls;

let connected = false;
let running = false;
let status = '';
let nextStep;

function readHandle(input) {
  const handle = input.value.trim().replace(/^@+\s*/, '');
  return /^(?=.*[a-z0-9_])[a-z0-9_.]+$/i.test(handle) ? handle : '';
}

function form() {
  return {
    account: readHandle(accountInput),
    target: readHandle(targetInput),
    actions: choiceInputs.filter(input => input.checked).map(input => input.value),
  };
}

function promptFor({ account, target, actions }) {
  if (!account) return 'Preencha o seu @ para começar.';
  if (!connected) return liveMode ? 'Clique em Conectar conta.' : 'Clique em Conectar conta para iniciar a simulação.';
  if (liveMode && !liveState.ready) return embedded ? 'Entre no quadro e clique em Verificar login.' : 'Faça login na janela aberta e clique em Verificar login.';
  if (!target) return 'Preencha o @ da conta-alvo.';
  if (target.toLowerCase() === account.toLowerCase()) return 'Escolha uma conta-alvo diferente da sua.';
  if (!actions.length) return liveMode ? 'Escolha as ações que deseja executar.' : 'Escolha as ações que deseja simular.';
  if (actions.includes('Comentar') && !comment.value.trim()) return 'Escreva o comentário.';
  return '';
}

function render() {
  const details = form();
  const { account, target, actions } = details;
  const prompt = promptFor(details);
  byId('connection').textContent = connected
    ? (liveMode ? (liveState.ready ? 'Conta reconhecida' : 'Aguardando login') : 'Sessão simulada')
    : 'Conta desconectada';
  byId('connection').classList.toggle('ready', connected);
  byId('viewport-title').textContent = connected ? 'Sua conta: @' + account : 'Conecte sua conta';
  byId('viewport-copy').textContent = connected
    ? (target ? 'Conta-alvo: @' + target : 'Preencha o @ da conta-alvo.')
    : 'Preencha o @ da conta que vai interagir.';
  address.textContent = connected && target
    ? platformUrl.origin + (platform === 'TikTok' ? '/@' : '/') + target
    : platformUrl.href;
  byId('account-count').textContent = liveMode
    ? 'Contas com interação confirmada: ' + (liveState.count || 0)
    : 'Contas interagidas na simulação: ' + interactedAccounts.size;
  connect.textContent = connected ? 'Desconectar' : 'Conectar conta';
  connect.disabled = pending || (liveMode && (running || liveState.blocked)) || (!connected && !account);
  verify.hidden = !liveMode || !connected || liveState.ready;
  verify.disabled = pending;
  preview.hidden = !liveMode || Boolean(embedded) || !liveState.ready || !previewUrl;
  accountInput.disabled = connected;
  targetInput.disabled = running;
  choiceInputs.forEach(input => { input.disabled = running; });
  byId('comment-field').hidden = !actions.includes('Comentar');
  comment.disabled = running;
  start.disabled = running || pending || Boolean(prompt);
  pause.disabled = !running || pending;
  arrangeBrowserControls?.();
  byId('progress').textContent = status || (liveMode && liveState.status) || prompt ||
    (liveMode ? 'Pronto para iniciar.' : 'Pronto para iniciar a simulação.');
}

function logAction(message) {
  const item = document.createElement('li');
  item.textContent = message;
  history.append(item);
  history.scrollTop = history.scrollHeight;
}

function stop(message) {
  clearTimeout(nextStep);
  running = false;
  status = message;
  render();
}

function simulate(target, actions, commentText) {
  const action = actions.shift();
  if (!action) {
    stop('Simulação concluída.');
    return;
  }

  status = 'Simulando ' + action.toLowerCase() + ' em @' + target + '…';
  render();
  nextStep = setTimeout(() => {
    const detail = action === 'Comentar' ? ' · “' + commentText + '”' : '';
    logAction(action + ' · @' + target + detail + ' · Simulado');
    interactedAccounts.add(target.toLowerCase());
    simulate(target, actions, commentText);
  }, 550);
}

function refresh() {
  status = '';
  render();
}

for (const field of [accountInput, targetInput]) {
  field.addEventListener('focus', () => {
    if (!field.value) field.value = '@';
  });
  field.addEventListener('input', () => {
    const value = field.value;
    const next = '@' + value.trimStart().replace(/^@+\s*/, '');
    if (next !== value) {
      const cursor = (field.selectionStart ?? value.length) + next.length - value.length;
      field.value = next;
      field.setSelectionRange(Math.max(1, cursor), Math.max(1, cursor));
    }
    refresh();
  });
  field.addEventListener('blur', () => {
    if (field.value === '@') field.value = '';
  });
}
comment.addEventListener('input', refresh);
choiceInputs.forEach(input => input.addEventListener('change', () => {
  if (input.checked && ['Seguir', 'Deixar de seguir'].includes(input.value)) {
    const opposite = input.value === 'Seguir' ? 'Deixar de seguir' : 'Seguir';
    choiceInputs.find(choice => choice.value === opposite).checked = false;
  }
  refresh();
}));

connect.addEventListener('click', () => {
  if (liveMode) {
    send(connected ? 'disconnect' : 'connect', { account: readHandle(accountInput) });
    return;
  }
  if (connected) {
    connected = false;
    interactedAccounts.clear();
    history.replaceChildren();
    stop('');
  } else if (readHandle(accountInput)) {
    connected = true;
    refresh();
  }
});

start.addEventListener('click', () => {
  const details = form();
  if (running || promptFor(details)) return;
  if (liveMode) {
    send('start', { ...details, comment: comment.value.trim() });
    return;
  }
  running = true;
  simulate(details.target, details.actions, comment.value.trim());
});
pause.addEventListener('click', () => {
  if (liveMode) send('pause');
  else stop('Simulação pausada.');
});

function showLiveState(state) {
  liveState = state;
  connected = Boolean(state.account);
  running = Boolean(state.running);
  if (connected) accountInput.value = '@' + state.account;
  const encodedHistory = JSON.stringify(state.history || []);
  if (encodedHistory !== lastHistory) {
    history.replaceChildren();
    for (const entry of state.history || []) {
      logAction(entry.action + ' · @' + entry.target + ' · ' + entry.result);
    }
    lastHistory = encodedHistory;
  }
  render();
}

async function send(command, values = {}) {
  if (pending) return;
  pending = true;
  openingBrowser = command === 'connect';
  status = '';
  render();
  try {
    const response = await fetch(api + 'command', {
      method: 'POST', headers, body: JSON.stringify({ command, ...values }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'O comando não pôde ser concluído.');
    showLiveState(data);
  } catch (error) {
    status = error.message;
  } finally {
    pending = false;
    openingBrowser = false;
    render();
  }
}

async function refreshLive() {
  try {
    if (!pending) {
      const response = await fetch(api + 'status', { headers });
      if (!response.ok) throw new Error('O painel local perdeu a conexão.');
      const state = await response.json();
      if (!pending) showLiveState(state);

      if (state.ready && !embedded) {
        const snapshot = await fetch(api + 'preview', { headers });
        if (snapshot.ok && liveState.ready) {
          const source = URL.createObjectURL(await snapshot.blob());
          const previous = previewUrl;
          preview.src = source;
          previewUrl = source;
          if (previous) URL.revokeObjectURL(previous);
          render();
        }
      } else if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = undefined;
        preview.removeAttribute('src');
        render();
      }
    }
  } catch (error) {
    status = error.message;
    render();
  } finally {
    setTimeout(refreshLive, 900);
  }
}

verify.addEventListener('click', () => send('verify'));
if (embedded) {
  const viewport = document.querySelector('.viewport');
  const controls = document.querySelector('.viewport-actions');
  const openNetwork = controls.querySelector('a');
  const toolbar = document.createElement('div');
  toolbar.className = controls.className;
  toolbar.style.justifyContent = 'flex-start';
  let controlsDocked = false;
  arrangeBrowserControls = () => {
    const dock = openingBrowser || connected;
    if (dock === controlsDocked) return;
    controlsDocked = dock;
    if (dock) {
      toolbar.append(connect, verify);
      document.querySelector('.browser-status').prepend(toolbar);
      controls.hidden = true;
      document.querySelector('.layout').scrollIntoView({ block: 'start' });
    } else {
      controls.prepend(connect, verify);
      controls.hidden = false;
      toolbar.remove();
    }
  };
  openNetwork.addEventListener('click', event => {
    event.preventDefault();
    if (!readHandle(accountInput)) accountInput.focus();
    else if (!connected) connect.click();
  });
  const syncBrowserBounds = () => {
    const frame = viewport.getBoundingClientRect();
    if (platform !== 'Instagram') {
      embedded.resizeBrowser({ x: frame.x, y: frame.y, width: frame.width, height: frame.height });
      return;
    }
    const y = Math.max(0, frame.top);
    const height = Math.max(0, Math.min(window.innerHeight, frame.bottom) - y);
    const width = Math.min(frame.width, 418, Math.floor(height * 0.72));
    const x = frame.left + (frame.width - width) / 2;
    embedded.resizeBrowser({ x, y, width, height });
  };
  new ResizeObserver(syncBrowserBounds).observe(document.querySelector('.browser'));
  new ResizeObserver(syncBrowserBounds).observe(viewport);
  window.addEventListener('resize', syncBrowserBounds);
  window.addEventListener('scroll', syncBrowserBounds);
  requestAnimationFrame(syncBrowserBounds);
}
if (liveMode) {
  byId('mode-note').textContent = 'Modo local experimental. Curtidas e comentários usam a primeira publicação visível do perfil-alvo. O contador registra apenas mudanças confirmadas.';
  refreshLive();
}
render();
