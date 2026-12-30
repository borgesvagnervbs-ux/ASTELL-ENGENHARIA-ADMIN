// ASTELL HOME — Painel administrativo (página separada: admin.html).
// Usa o mesmo banco Supabase do app do cliente: o que é cadastrado aqui aparece lá, conforme o CPF vinculado.

// Cartão de confirmação (substitui o confirm() do navegador): devolve true se o usuário confirmar
let lastClick = null; document.addEventListener('click', e => { lastClick = e.target; }, true);
function ask(msg, ok = 'Excluir') {
  if (!document.getElementById('ask-css')) { const st = document.createElement('style'); st.id = 'ask-css'; st.textContent = `.askov{position:fixed!important;inset:0!important;z-index:2147483000!important;background:rgba(4,9,15,.6)!important}
.askdlg{position:fixed!important;inset:0!important;z-index:2147483001!important;display:flex!important;align-items:center!important;justify-content:center!important;padding:20px!important;pointer-events:none!important;box-sizing:border-box}
.askdlg .askbox{pointer-events:auto;box-sizing:border-box;width:min(420px,100%);max-height:92vh;overflow:auto;padding:22px;border-radius:18px;background:#101b28;border:1px solid #1f2f3f;box-shadow:0 20px 60px rgba(0,0,0,.8);text-align:center;color:#e8eef2}
.askdlg .askbox h3{margin:0 0 10px;font-size:1.2rem;line-height:1.3;color:#fff;text-align:center;font-weight:700}
.askdlg .asksub{margin:0 0 14px;color:#8a9aa6;font-size:.88rem;text-align:center}
.askdlg .askbtns{display:flex;gap:10px;justify-content:center;margin-top:16px}
.askdlg .askbtns button{margin:0!important;width:auto!important;min-height:44px;padding:0 20px!important;border-radius:12px;font-weight:600;font-size:1rem;cursor:pointer}
.askdlg .askbtns .askno{background:#3dc08c!important;color:#04231a!important;border:0!important}
.askdlg .askbtns .askyes{background:#e5534b!important;color:#fff!important;border:0!important}
.askhl{position:relative!important;z-index:2147482999!important;border:2px solid #3dc08c!important;box-shadow:0 0 0 4px rgba(61,192,140,.25),0 0 24px rgba(61,192,140,.35)!important}
`; document.head.appendChild(st); }   // estilo próprio: não depende do style.css
  return new Promise(res => {
    const del = ok === 'Excluir', btn = lastClick && lastClick.closest && lastClick.closest('[data-del],[data-deldoc],[data-deldc],[data-delplan],[data-emdd],[data-gdel]'),
      card = del && btn ? btn.closest('.card,.gtile,.pfile,.item,.bthumb,.stagerow') : null, sub = del && !/^Excluir [^?]{0,40}\?$/.test(msg);
    const back = document.createElement('div'); back.className = 'askov';
    const dlg = document.createElement('div'); dlg.className = 'askdlg'; dlg.setAttribute('role', 'alertdialog'); dlg.setAttribute('aria-modal', 'true');
    dlg.innerHTML = `<div class="askbox"><h3></h3><p class="asksub" hidden></p><div class="askbtns"><button type="button" class="askno">Cancelar</button><button type="button" class="askyes">${ok}</button></div></div>`;
    dlg.querySelector('h3').textContent = del ? 'Tem certeza que deseja fazer essa exclusão?' : msg;
    if (sub) { const p = dlg.querySelector('.asksub'); p.textContent = msg; p.hidden = false; }
    if (card) card.classList.add('askhl');   // o elemento continua no lugar, destacado com borda verde
    const end = v => { document.removeEventListener('keydown', key, true); if (card) card.classList.remove('askhl'); back.remove(); dlg.remove(); res(v); }, key = e => { if (e.key === 'Escape') { e.stopPropagation(); end(false); } };
    back.addEventListener('click', e => { e.stopPropagation(); end(false); });
    dlg.addEventListener('click', e => { e.stopPropagation(); if (e.target.closest('.askno')) end(false); else if (e.target.closest('.askyes')) end(true); });
    document.addEventListener('keydown', key, true); document.body.append(back, dlg); dlg.querySelector('.askno').focus();
  });
}

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = d => d ? new Date(String(d).slice(0, 10) + 'T00:00').toLocaleDateString('pt-BR') : '—';
const clean = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === '' ? null : v]));
let toastTimer;
function toast(m, err) {   // aviso no topo da tela: verde (salvo/sucesso) ou vermelho (erro), com ícone
  const t = $('#toast'); t.setAttribute('role', err ? 'alert' : 'status'); t.textContent = '';
  const ic = document.createElement('i'); ic.className = 'tic'; ic.textContent = err ? '!' : '✓';
  const tx = document.createElement('span'); tx.textContent = m; t.append(ic, tx);
  t.className = 'show' + (err ? ' err' : ' ok'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.className = '', err ? 5000 : 3500);
}

let sb; try { sb = supabase.createClient(new URL(SUPABASE_URL.trim()).origin, SUPABASE_KEY.trim()); } catch (e) { sb = null; }
const view = $('#view');
const fail = m => { view.innerHTML = '<div class="card" style="margin:16px"><b>Não foi possível iniciar o painel</b><p class="mute">' + m + '</p></div>'; };
if (!sb || /COLE_AQUI/.test(SUPABASE_URL + SUPABASE_KEY)) { fail('Abra o arquivo config.js e preencha SUPABASE_URL e SUPABASE_KEY.'); throw new Error('Supabase não configurado'); }
addEventListener('error', e => { if (!view.innerHTML.trim()) fail('Erro: ' + e.message); });

const S = { stf: new Set(), urf: new Set(), logo: null, rep: null, repf: null, profile: null, res: [], cur: null, rows: {}, hf: {}, place: false, mTab: 'all', sel: { on: false, ids: new Set() }, q: '', arg: null, ownersByRes: {}, pp: 10, pages: {}, noun: null, stack: [], items: null, empties: {}, lastMenu: null, owners: [], links: [], curPlan: null };
// Aceita CLOUDINARY_UPLOAD_PRESET ou CLOUDINARY_PRESET no config.js
const CLD_NAME = typeof CLOUDINARY_CLOUD_NAME !== 'undefined' ? String(CLOUDINARY_CLOUD_NAME).trim() : '';
const CLD_PRESET = typeof CLOUDINARY_UPLOAD_PRESET !== 'undefined' ? String(CLOUDINARY_UPLOAD_PRESET).trim() : (typeof CLOUDINARY_PRESET !== 'undefined' ? String(CLOUDINARY_PRESET).trim() : '');
const CLOUD_OK = !!(CLD_NAME && CLD_PRESET) && !/COLE_AQUI/.test(CLD_NAME + CLD_PRESET);
const isVid = x => x.media_type === 'video';
const vsrc = u => String(u).replace('/upload/', '/upload/f_mp4,vc_h264,q_auto/').replace(/\.\w+$/, '.mp4');
const vposter = u => String(u).replace('/upload/', '/upload/w_480,c_limit,so_0/').replace(/\.\w+$/, '.jpg');
const vposterBig = u => String(u).replace('/upload/', '/upload/w_1600,c_limit,so_0/').replace(/\.\w+$/, '.jpg');   // capa grande para o visualizador
const cld = (u, w) => String(u).replace('/upload/', `/upload/w_${w},c_limit,q_auto,f_auto/`);
const thumbsOf = a => a && a.length ? `<div class="thumbs">${a.slice(0, 6).map(x => `<img src="${esc(cld(x.url, 240))}" alt="" loading="lazy">`).join('')}</div>` : '';

// ---------- ícones
const ico = d => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d.split('|').map(p => `<path d="${p}"/>`).join('')}</svg>`;
const IC = { cubo: 'M12 2l9 5v10l-9 5-9-5V7z|M12 22V12|M21 7l-9 5-9-5', calc: 'M5 2h14a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z|M8 6h8|M8 11h.01|M12 11h.01|M16 11h.01|M8 15h.01|M12 15h.01|M16 15h.01|M8 19h8', drop: 'M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z', image: 'M3 3h18v18H3z|M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z|M21 15l-5-5L5 21', casa: 'M4 21V8l8-5 8 5v13|M9 21v-6h6v6', user: 'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2|M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', doc: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z|M14 2v6h6|M8 13h8|M8 17h8', layers: 'M12 2L2 7l10 5 10-5-10-5z|M2 17l10 5 10-5|M2 12l10 5 10-5', shield: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z|M9 12l2 2 4-4', wrench: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z', phones: 'M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3', clock: 'M12 6v6l4 2|M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0', home: 'M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z|M9 22V12h6v10', book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20|M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z', grid: 'M3 3h7v7H3z|M14 3h7v7h-7z|M14 14h7v7h-7z|M3 14h7v7H3z', map: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z|M9 3v15|M15 6v15', prefeitura: 'M3 21h18|M5 10v11|M9 10v11|M15 10v11|M19 10v11|M2 10l10-7 10 7z', banco: 'M2 6h20v12H2z|M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z|M6 12h.01|M18 12h.01', capacete: 'M10 10V5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5|M14 6a6 6 0 0 1 6 6v3|M4 15v-3a6 6 0 0 1 6-6|M3 15h18v4H3z', regua: 'M3 17L17 3l4 4L7 21z|M14 6l2 2|M11 9l2 2|M8 12l2 2|M5 15l2 2', estrada: 'M4 21L8 3|M20 21L16 3|M12 4v3|M12 11v3|M12 18v3', compasso: 'M12 2.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z|M11 5.5L5 21|M13 5.5L19 21|M8 15h8', chart: 'M3 3v18h18|M8 17v-6|M13 17V7|M18 17v-4', star: 'M12 2l3 7 7 .6-5.3 4.6 1.7 7.3L12 17.8 5.6 21.5l1.7-7.3L2 9.6 9 9z', dbase: 'M12 8c4.4 0 8-1.1 8-2.5S16.4 3 12 3 4 4.1 4 5.5 7.6 8 12 8z|M4 5.5v6C4 12.9 7.6 14 12 14s8-1.1 8-2.5v-6|M4 11.5v6C4 18.9 7.6 20 12 20s8-1.1 8-2.5v-6' };
const GOOGLE_SVG = '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';

// ---------- menus (o primeiro é a tela inicial)
const MENU = [['res', 'Residências', 'casa'], ['own', 'Proprietários', 'user'], ['docs', 'Documentos', 'doc'], ['eq', 'Equipamentos', 'layers'], ['gar', 'Garantias', 'shield'], ['man', 'Inspeções Preventivas', 'wrench'], ['ast', 'Assistência', 'phones'], ['bld', 'Construção', 'home'], ['pl', 'Planta técnica', 'map'], ['orc', 'Gerador de Orçamentos', 'calc'], ['dos', 'Dossiê da obra', 'doc'], ['via', 'Estudo de Viabilidade', 'chart'], ['rep', 'Relatórios', 'chart'], ['logo', 'Logo', 'star'], ['bk', 'Backup', 'dbase']];

// ---------- dados e campos
const addMonths = (d, m) => { const x = new Date(d + 'T00:00'); x.setMonth(x.getMonth() + m); return x; };
function wState(w) { const start = new Date(w.start_date + 'T00:00'), end = w._end || addMonths(w.start_date, w.months), left = end - new Date(), total = end - start;   // vigente; próxima do vencimento = resta 1/4 do prazo ou menos; expirada
  return left <= 0 ? ['Expirada', 'bad', end] : left <= total / 4 ? ['Próxima do vencimento', 'warn', end] : ['Vigente', 'ok', end]; }
// Inspeções preventivas: mesma linha do tempo das garantias (início = última execução, fim = próxima execução)
const perTxt = r => r.interval_months ? `${r.interval_months} ${+r.interval_months === 1 ? 'mês' : 'meses'}` : (r.frequency || '');
function mInfo(r) {
  if (!r.next_due || r.status === 'Cancelada') return null;   // concluídas também mostram a barra
  const n = +r.interval_months || 0, endD = new Date(r.next_due + 'T00:00'), iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const startIso = r.last_done || (n ? iso(addMonths(r.next_due, -n)) : null); if (!startIso || isNaN(endD)) return null;
  const tot = n || Math.max(1, Math.round((endD - new Date(startIso + 'T00:00')) / 2629800000));
  return wInfo({ start_date: startIso, months: tot, _end: endD });
}
const effSt = r => { const st = r.status || 'Pendente'; if (st !== 'Concluída') return st; const w = mInfo(r); return w && w.kind !== 'ok' ? 'Pendente' : st; };   // concluída que chegou perto do vencimento volta a ser Pendente
function mBox(r) {
  const w = mInfo(r); if (!w) return '';
  return `<div class="wbox w-${w.kind}">${w.kind === 'warn' ? `<p class="wwarn">Inspeção próxima do vencimento - faltam ${w.txt}</p>` : w.kind === 'bad' ? `<p class="wexp">Inspeção vencida em ${w.end.toLocaleDateString('pt-BR')}</p>` : ''}<div class="wfig"><div><span class="wnum wtot">${w.total}</span><span class="wlbl">Periodicidade</span></div><div><span class="wnum wrem">${w.kind === 'bad' ? 'Vencida' : w.big}</span><span class="wlbl">${w.kind === 'bad' ? 'Prazo esgotado' : 'Restantes'}</span></div></div><div class="wbar" role="img" aria-label="Tempo restante até a próxima execução"><i style="width:${w.pct.toFixed(1)}%"></i></div><span class="wpill">${w.s}</span></div>`;
}
function wInfo(w) {   // tudo que o cartão da garantia mostra: tempo restante (meses e dias), % da barra e frase de alerta
  const [s, c, end] = wState(w), start = new Date(w.start_date + 'T00:00'), now = new Date(), total = end - start, left = Math.max(0, end - now), from = now < start ? start : now;
  let m = 0, d = 0; if (left > 0) { m = (end.getFullYear() - from.getFullYear()) * 12 + end.getMonth() - from.getMonth(); let t = new Date(from); t.setMonth(t.getMonth() + m); if (t > end) { m--; t = new Date(from); t.setMonth(t.getMonth() + m); } d = Math.floor((end - t) / 864e5); }
  const mm = n => n + (n === 1 ? ' mês' : ' meses'), dd = n => n + (n === 1 ? ' dia' : ' dias');
  const txt = [m ? mm(m) : '', d || !m ? dd(d) : ''].filter(Boolean).join(' e ');
  return { s, c, end, m, d, txt, big: m ? mm(m) : dd(d), total: mm(+w.months || 0), pct: c === 'bad' ? 100 : total > 0 ? Math.max(2, Math.min(100, left / total * 100)) : 0, kind: c === 'bad' ? 'bad' : c === 'warn' ? 'warn' : 'ok' };
}
const DOC_CATS = ['Projeto arquitetônico', 'Projeto estrutural', 'Projeto elétrico', 'Projeto hidráulico', 'Projeto sanitário', 'Climatização', 'Cobertura', 'Memorial descritivo', 'Manuais', 'Notas e comprovantes', 'Termo de entrega', 'Garantia', 'Outros'];
const STATUS = ['Recebida', 'Em análise', 'Aguardando informações', 'Agendada', 'Em atendimento', 'Concluída', 'Encerrada'];
// situações das inspeções preventivas: valor gravado no banco → [classe de cor, rótulo do botão de filtro]
const ST = { 'Pendente': ['pend', 'Pendentes'], 'Em andamento': ['and', 'Em Andamento'], 'Concluída': ['conc', 'Concluídas'], 'Cancelada': ['canc', 'Canceladas'] };
const pickOf = (tbl, col, id, cur, map, cls, rot) => `<span class="stpick" data-stwrap><span class="badge st ${cls(cur)}">${esc(cur)}</span><button type="button" class="stbtn" data-stopen aria-label="Alterar ${rot}" aria-haspopup="true" aria-expanded="false">▾</button><ul class="stmenu" hidden>${Object.keys(map).filter(x => x !== cur && !(tbl === 'service_requests' && x === 'Atrasada')).map(x => `<li><button type="button" class="stopt ${cls(x)}" data-stset="${tbl}|${col}|${id}|${x}">${x}</button></li>`).join('')}</ul></span>`;   // selo colorido + setinha que abre as outras opções
const stPick = r => { const st = ST[r.status] ? r.status : 'Pendente'; return pickOf('maintenance_tasks', 'status', r.id, st, ST, x => 'st-' + ST[x][0], 'a situação'); };
const ST_A = { 'Recebida': ['pend', 'Recebidas'], 'Em análise': ['ana', 'Em análise'], 'Agendada': ['agd', 'Agendadas'], 'Em atendimento': ['and', 'Em atendimento'], 'Atrasada': ['late', 'Atrasadas'], 'Concluída': ['conc', 'Concluídas'] };   // assistência técnica
const UR = { 'Crítica': 'crit', 'Alta': 'alta', 'Média': 'med', 'Baixa': 'baixa' };
const astStPick = r => pickOf('service_requests', 'status', r.id, r.status, ST_A, x => 'st-' + (ST_A[x] ? ST_A[x][0] : 'pend'), 'a situação');
const astUrPick = r => pickOf('service_requests', 'urgency', r.id, UR[r.urgency] ? r.urgency : 'Média', UR, x => 'ur-' + UR[x], 'o grau de urgência');
const urBarInner = () => Object.entries(UR).map(([k, c]) => `<button type="button" class="stf uf uf-${c}" data-urf="${k}" aria-pressed="${S.urf.has(k)}">${k}</button>`).join('');
const WST = { 'Vigente': ['conc', 'Vigentes'], 'Próxima do vencimento': ['lar', 'Próximas do vencimento'], 'Expirada': ['canc', 'Expiradas'] };   // garantias: situação vem do prazo; só uma por vez
const stMap = () => S.stMode || ST;
const vgBarInner = () => Object.entries(WST).map(([k, [c, l]]) => `<button type="button" class="stf stf-${c}" data-vgf="${k}" aria-pressed="${S.vgf === k}">${l}</button>`).join('');   // vigência das inspeções: mesmos 3 botões e cores das garantias
const stBarInner = () => `<button type="button" class="stf stf-all" data-stf="all" aria-pressed="${!S.stf.size}">Todas</button>` + Object.entries(stMap()).map(([k, [c, l]]) => `<button type="button" class="stf stf-${c}" data-stf="${k}" aria-pressed="${S.stf.has(k)}">${l}</button>`).join('');
const PT_CATS = ['Elétrica', 'Hidráulica', 'Gás', 'Climatização', 'Estrutura', 'Paredes', 'Equipamentos'];

const DEFREQ = ['system', 'name', 'description', 'months', 'interval_months', 'start_date', 'event_date', 'title'];
const fld = ([k, l, t = 'text', req], v = {}) => {
  const val = v[k] ?? (k === 'months' || k === 'interval_months' ? 1 : ''), r = (req ?? DEFREQ.includes(k)) ? 'required' : '';
  if (t === 'date') return dateField(k, l, val, r === 'required');
  if (t === 'tel') return `<label>${l}<input name="${k}" class="tel" type="tel" inputmode="numeric" maxlength="15" placeholder="(00) 00000-0000" autocomplete="off" value="${esc(telDigits(val).length >= 10 ? telMask(val) : val)}"></label>`;
  if (Array.isArray(t)) return `<label>${l}<select name="${k}">${t.map(o => `<option ${o === val ? 'selected' : ''}>${o}</option>`).join('')}</select></label>`;
  return `<label>${l}${t === 'textarea' ? `<textarea name="${k}" rows="3" ${r}>${esc(val)}</textarea>` : `<input name="${k}" type="${t}" value="${esc(val)}" ${r}${t === 'number' && /months/.test(k) ? ` min="${k === 'months' || k === 'interval_months' ? 1 : 0}" step="1" inputmode="numeric" data-nonneg` : ''}>`}</label>`;
};
const RES_F = [['code', 'Código (ex.: AST-2026-002)', 'text', true], ['name', 'Nome da residência', 'text', true], ['address', 'Endereço'], ['area_m2', 'Área construída (m²)', 'number'], ['floors', 'Pavimentos', 'number'], ['build_system', 'Sistema construtivo'], ['project_no', 'Nº do projeto'], ['start_date', 'Início da obra', 'date', false], ['delivery_date', 'Entrega', 'date', false], ['tech_lead', 'Responsável técnico'], ['notes', 'Observações', 'textarea']];
const DOC_F = [['title', 'Título'], ['category', 'Categoria', DOC_CATS], ['version', 'Versão'], ['description', 'Descrição', 'text', false]];
const T = {
  warranties: { label: 'Garantias', order: 'start_date', f: [['system', 'Sistema ou componente'], ['coverage', 'Descrição da cobertura'], ['start_date', 'Data inicial', 'date'], ['months', 'Prazo (meses)', 'number'], ['supplier', 'Fornecedor'], ['supplier_phone', 'Telefone do fornecedor', 'tel'], ['notes', 'Condições e exclusões', 'textarea']],
    row: r => { const w = wInfo(r); return `<b>${esc(r.system)}</b><div class="wbox w-${w.kind}">${w.kind === 'warn' ? `<p class="wwarn">Garantia próxima do vencimento - faltam ${w.txt}</p>` : w.kind === 'bad' ? `<p class="wexp">Garantia expirada em ${w.end.toLocaleDateString('pt-BR')}</p>` : ''}<div class="wfig"><div><span class="wnum wtot">${w.total}</span><span class="wlbl">Prazo total</span></div><div><span class="wnum wrem">${w.kind === 'bad' ? 'Expirada' : w.big}</span><span class="wlbl">${w.kind === 'bad' ? 'Vencida' : 'Restantes'}</span></div></div><div class="wbar" role="img" aria-label="Tempo restante da garantia"><i style="width:${w.pct.toFixed(1)}%"></i></div><span class="wpill">${w.s}</span></div><p>${esc(r.coverage)}</p>${r.supplier ? `<p class="mute">Fornecedor: ${esc(r.supplier)}</p>` : ''}${r.supplier_phone ? `<p class="mute">WhatsApp: <a class="golda" href="https://wa.me/55${telDigits(r.supplier_phone)}" target="_blank" rel="noopener">${esc(telDigits(r.supplier_phone).length >= 10 ? telMask(r.supplier_phone) : r.supplier_phone)}</a></p>` : ''}<span class="mute">${fmt(r.start_date)} até ${w.end.toLocaleDateString('pt-BR')}</span><p class="mute">${esc(r.notes)}</p>`; },
    note: 'Os prazos valem conforme contrato, fabricante e lei. As condições contratuais e legais prevalecem sobre os indicadores do aplicativo.' },
  maintenance_tasks: { label: 'Inspeções Preventivas', order: 'next_due', f: [['name', 'Tarefa'], ['system', 'Sistema'], ['interval_months', 'Periodicidade (meses)', 'number'], ['last_done', 'Última execução', 'date'], ['next_due', 'Próxima execução', 'date'], ['status', 'Situação', ['Pendente', 'Em andamento', 'Concluída', 'Cancelada']], ['instructions', 'Instruções', 'textarea']],
    row: r => { const st = r.status || 'Pendente', late = r.next_due && new Date(r.next_due + 'T00:00') < new Date() && !['Concluída', 'Cancelada'].includes(st); return `<b>${esc(r.name)}</b> ${stPick(r)}${late ? ' <span class="badge bad">Atrasada</span>' : ''}<p class="mute">${esc(r.system)} · ${esc(perTxt(r))}</p>${mBox(r)}Última: ${fmt(r.last_done)} · Próxima execução: ${fmt(r.next_due)}<p class="mute">${esc(r.instructions)}</p>`; } },
  equipment: { label: 'Equipamentos', f: [['name', 'Nome'], ['category', 'Categoria'], ['maker', 'Fabricante'], ['model', 'Modelo'], ['serial', 'Nº de série'], ['location', 'Localização'], ['description', 'Descrição do equipamento', 'textarea', false], ['warranty_months', 'Tempo de garantia (meses)', 'number', false], ['supplier', 'Fornecedor ou loja de compra', 'text', false]],
    row: r => `<b>${esc(r.name)}</b><span class="mute">${esc(r.category)} · ${esc(r.location)}</span><p>${esc(r.maker)} ${esc(r.model)} ${r.serial ? '· Série ' + esc(r.serial) : ''}</p>${r.description ? `<p class="mute">${esc(r.description)}</p>` : ''}${r.warranty_months ? `<span class="mute meta">Garantia: ${esc(r.warranty_months)} ${+r.warranty_months === 1 ? 'mês' : 'meses'}</span>` : ''}${r.supplier ? `<span class="mute meta">Fornecedor / loja: ${esc(r.supplier)}</span>` : ''}` },
  building_items: { label: 'Construção', f: [['category', 'Seção do app', ['Estrutura', 'Sistemas', 'Materiais', 'Infraestrutura']], ['title', 'Título'], ['description', 'Descrição', 'textarea', false], ['highlights', 'Destaques (um por linha)', 'textarea']],
    row: r => `<b>${esc(r.title)}</b> <span class="badge">${esc(r.category)}</span><p class="mute">${esc(r.description)}</p><p>${esc((r.highlights || '').split('\n').filter(Boolean).join(' · '))}</p>` },
};
const fieldsFor = k => k === 'res' ? RES_F : k === 'documents' ? DOC_F : T[k].f;

// CPF
function cpfDigits(v) { return String(v || '').replace(/\D/g, '').slice(0, 11); }
const cpfShow = m => String(m || '').replace(/-\d{2}$/, '-**');   // máscara exibida: ***.507.350-** (cadastros antigos: ***.***.***-**)
function cpfMask(v) { return cpfDigits(v).replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1-$2'); }
function cpfOk(d) { if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false; for (let t = 9; t < 11; t++) { let s = 0; for (let i = 0; i < t; i++) s += d[i] * (t + 1 - i); if ((s * 10) % 11 % 10 != d[t]) return false; } return true; }

// telefone (celular/WhatsApp): máscara (00) 00000-0000
function telDigits(v) { return String(v || '').replace(/\D/g, '').slice(0, 11); }
function telMask(v) { const d = telDigits(v); if (!d) return ''; if (d.length <= 2) return '(' + d; if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`; if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`; return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`; }
const PP = [10, 25, 50];
try { const v = +localStorage.getItem('astell_pp'); if (PP.includes(v)) S.pp = v; } catch (e) { /* sem armazenamento: usa 10 */ }
const telOk = v => !v || [10, 11].includes(telDigits(v).length);


// ---------- janela de formulário (com pilha: o botão "Cadastrar" abre outra janela por cima e, ao terminar, volta ao formulário de origem com tudo preenchido)
function modal(title, body, attrs, btn = 'Salvar') {
  $('#modal').innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sheethead"><b>${esc(title)}</b><button type="button" class="x" data-close aria-label="Fechar">×</button></div><form ${attrs}>${body}<button>${btn}</button><button type="button" class="ghost2" data-close>Cancelar</button></form></div>`;
  $('#modal').hidden = false; document.querySelectorAll('#modal .ownpick').forEach(refreshOwnPick); document.querySelectorAll('#modal .resmulti').forEach(refreshResMulti); initCombos();
}
const hardClose = () => { S.stack = []; $('#modal').hidden = true; $('#modal').innerHTML = ''; };
function pushModal(after) { const sheet = $('#modal').firstElementChild; if (sheet) $('#modal').removeChild(sheet); S.stack.push({ sheet, after }); }
function popModal(result) { const f = S.stack.pop(); $('#modal').innerHTML = ''; if (f && f.sheet) $('#modal').appendChild(f.sheet); $('#modal').hidden = false; if (f && f.after && result) f.after(result); }
const closeModal = () => S.stack.length ? popModal(null) : hardClose();

// escolha obrigatória de residência (com botão Cadastrar ao lado)
const byName = (a, b) => String(a.name).localeCompare(String(b.name), 'pt-BR');
const presetRes = rid => { const r = S.res.find(x => x.id === rid) || {}; return `<div class="field"><span class="lbl">Residência</span><div class="presetres"><b>${esc(r.name || '—')}</b> <span class="mute">${esc(r.code || '')}</span></div><input type="hidden" name="residence_id" value="${esc(rid)}"></div>`; };
const resField = () => S.scope ? presetRes(S.scope) : resSelect();
const resSelect = () => `<div class="field combo" data-combo="res"><span class="lbl">Residência *</span><div class="selrow"><div class="comboin"><input class="comboq" type="search" placeholder="Pesquisar residência por nome ou código…" autocomplete="off" required role="combobox" aria-expanded="false" aria-label="Pesquisar residência"><input type="hidden" name="residence_id"><ul class="combolist" role="listbox" hidden></ul></div><button type="button" data-newres>Cadastrar</button></div><p class="mute combohint">Digite parte do nome e escolha a residência na lista.</p>${S.res.length ? '' : '<p class="mute">Nenhuma residência cadastrada ainda. Use “Cadastrar” para criar a primeira.</p>'}</div>`;
const ownPickHtml = ids => `<div class="ownpick field combo" data-combo="own"><span class="lbl">Proprietários vinculados (opcional)</span><div class="selrow"><div class="comboin"><input class="comboq" type="search" placeholder="Pesquisar proprietário pelo nome…" autocomplete="off" role="combobox" aria-expanded="false" aria-label="Pesquisar proprietário"><ul class="combolist" role="listbox" hidden></ul></div><button type="button" data-newown>Cadastrar</button></div><div class="reslinked" data-ownlist></div><input type="hidden" name="owner_ids" value="${ids.join(',')}"></div>`;
function refreshOwnPick(box) {   // lista numerada dos proprietários escolhidos (a gravação acontece ao salvar a residência)
  const ids = box.querySelector('[name=owner_ids]').value.split(',').filter(Boolean), os = ids.map(id => S.owners.find(x => x.id === id)).filter(Boolean);
  box.querySelector('[data-ownlist]').innerHTML = os.length ? `<h4 class="reshead">Proprietários vinculados (${os.length})</h4><ol class="reslist">${os.map(o => `<li><div class="rname"><b>${esc(o.name)}</b><span class="mute">${esc(cpfShow(o.cpf_mask))}</span></div>${acts(`<button type="button" class="link" data-ownedit="${o.id}">Editar</button>`, `<button type="button" class="link danger" data-ownunlink="${o.id}">Desvincular</button>`)}</li>`).join('')}</ol>` : '<p class="mute reshead">Nenhum proprietário vinculado.</p>';
}
// lista de resultados da pesquisa: só o NOME da residência (ou do proprietário) é considerado
function comboList(box) {
  const type = box.dataset.combo, inp = box.querySelector('.comboq'), ul = box.querySelector('.combolist'); let q = norm(inp.value).trim(), items;
  if (!q) return comboClose(box);   // sem caracteres digitados: nenhuma sugestão
  if (type === 'res') {
    const cur = S.res.find(r => r.id === box.querySelector('[name=residence_id]').value); if (cur && cur.name === inp.value) return comboClose(box);   // já escolhida: nada a sugerir
    items = S.res.filter(r => !q || hit(norm(r.name + ' ' + r.code), q)).sort(byName).map(r => ({ id: r.id, label: r.name, sub: r.code }));
  } else if (type === 'resmulti') {   // residências do proprietário: não repete as que já estão na lista
    const ids = box.querySelector('[name=res_ids]').value.split(',').filter(Boolean);
    items = S.res.filter(r => !ids.includes(r.id) && (!q || hit(norm(r.name + ' ' + r.code), q))).sort(byName).map(r => ({ id: r.id, label: r.name, sub: r.code }));
  } else {
    const ids = box.querySelector('[name=owner_ids]').value.split(',').filter(Boolean);
    items = S.owners.filter(o => !ids.includes(o.id) && (!q || norm(o.name).includes(q))).sort(byName).map(o => ({ id: o.id, label: o.name, sub: cpfShow(o.cpf_mask) }));
  }
  if (!items.length) return comboClose(box);   // nenhuma opção contém o que foi digitado: a caixa não aparece
  ul.innerHTML = items.map((it, i) => `<li role="option" data-opt="${it.id}" class="${i ? '' : 'on'}">${type === 'resmulti' || type === 'own' ? `<span class="lname"><b>${esc(it.label)}</b><span class="mute">${esc(it.sub)}</span></span><button type="button" data-addopt="${it.id}">Adicionar</button>` : `<b>${esc(it.label)}</b><span class="mute">${esc(it.sub)}</span>`}</li>`).join('');
  ul.hidden = false; inp.setAttribute('aria-expanded', 'true');
}
function comboClose(box) { const ul = box.querySelector('.combolist'); ul.hidden = true; ul.innerHTML = ''; box.querySelector('.comboq').setAttribute('aria-expanded', 'false'); }
function comboPick(box, id) {
  const inp = box.querySelector('.comboq');
  if (box.dataset.combo === 'resmulti') { const h = box.querySelector('[name=res_ids]'); h.value = [...h.value.split(',').filter(Boolean), id].join(','); inp.value = ''; refreshResMulti(box); comboClose(box); return; }
  if (box.dataset.combo === 'res') { const r = S.res.find(x => x.id === id); if (!r) return; box.querySelector('[name=residence_id]').value = id; inp.value = r.name; inp.setCustomValidity(''); }
  else { const h = box.querySelector('[name=owner_ids]'); h.value = [...h.value.split(',').filter(Boolean), id].join(','); inp.value = ''; refreshOwnPick(box); }
  comboClose(box);
}
// lista numerada das residências vinculadas ao proprietário (a gravação acontece ao clicar em Salvar)
const resMultiHtml = ids => `<div class="resmulti field combo" data-combo="resmulti"><span class="lbl">Residências vinculadas (opcional)</span><div class="selrow"><div class="comboin"><input class="comboq" type="search" placeholder="Pesquisar residência por nome ou código…" autocomplete="off" role="combobox" aria-expanded="false" aria-label="Pesquisar residência"><ul class="combolist" role="listbox" hidden></ul></div><button type="button" data-newres>Cadastrar</button></div><input type="hidden" name="res_ids" value="${ids.join(',')}"><div class="reslinked" data-reslist></div></div>`;
function refreshResMulti(box) {
  const ids = box.querySelector('[name=res_ids]').value.split(',').filter(Boolean), rs = ids.map(id => S.res.find(r => r.id === id)).filter(Boolean);
  box.querySelector('[data-reslist]').innerHTML = rs.length ? `<h4 class="reshead">Residências vinculadas (${rs.length})</h4><ol class="reslist">${rs.map(r => `<li><div class="rname"><b>${esc(r.name)}</b><span class="mute">${esc(r.code)}${r.address ? ' · ' + esc(r.address) : ''}</span></div>${acts(`<button type="button" class="link" data-reedit="${r.id}">Editar</button>`, `<button type="button" class="link danger" data-reunlink="${r.id}">Desvincular</button>`)}</li>`).join('')}</ol>` : '<p class="mute reshead">Nenhuma residência vinculada.</p>';
}
const initCombos = () => document.querySelectorAll('#modal .combo[data-combo=res] .comboq').forEach(q => q.setCustomValidity('Escolha uma residência da lista.'));

// calendário amarelo (o do navegador não aceita cor): digitar dd/mm/aaaa ou abrir o calendário
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const isoOf = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const brOf = iso => iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '';
function parseBr(t) { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t || ''); if (!m) return null; const d = new Date(+m[3], +m[2] - 1, +m[1]); return d.getFullYear() === +m[3] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[1] ? `${m[3]}-${m[2]}-${m[1]}` : null; }
const CAL_SVG = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>';
const dateField = (name, label, iso = '', req = false) => `<div class="field"><span class="lbl">${label}${req ? ' *' : ''}</span><div class="dateinp" data-date><input class="datetxt" type="text" inputmode="numeric" placeholder="dd/mm/aaaa" maxlength="10" autocomplete="off" value="${esc(brOf(iso))}" aria-label="${esc(label)}" ${req ? 'required' : ''}><button type="button" class="calbtn" data-cal aria-label="Abrir calendário — ${esc(label)}">${CAL_SVG}</button><input type="hidden" name="${name}" value="${esc(iso || '')}"><div class="calpop" hidden></div></div></div>`;
function calSet(box, iso) { box.querySelector('[type=hidden]').value = iso || ''; const t = box.querySelector('.datetxt'); t.value = brOf(iso); t.setCustomValidity(''); if (box.querySelector('[type=hidden]').name === 'last_done') maintAuto(box.closest('form')); }
// inspeções: a próxima execução é preenchida sozinha (última execução + periodicidade em meses)
function maintAuto(f) {
  if (!f) return; const li = f.querySelector('[name=interval_months]'), ld = f.querySelector('[name=last_done]'), nd = f.querySelector('[name=next_due]'); if (!li || !ld || !nd) return;
  const n = parseInt(li.value, 10); if (!ld.value || !(n >= 1)) return; const d = addMonths(ld.value, n); if (isNaN(d)) return;
  const iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); calSet(nd.closest('[data-date]'), iso);
}
document.addEventListener('input', e => { if (e.target.name === 'interval_months') maintAuto(e.target.closest('form')); });
function calRender(box, y, m) {
  const pop = box.querySelector('.calpop'), sel = box.querySelector('[type=hidden]').value, n = new Date(), hoje = isoOf(n.getFullYear(), n.getMonth(), n.getDate());
  const ini = new Date(y, m, 1).getDay(), dias = new Date(y, m + 1, 0).getDate(); let cells = '<span></span>'.repeat(ini);
  for (let d = 1; d <= dias; d++) { const iso = isoOf(y, m, d); cells += `<button type="button" class="day${iso === sel ? ' sel' : ''}${iso === hoje ? ' today' : ''}" data-day="${iso}" aria-label="${d} de ${MESES[m]} de ${y}">${d}</button>`; }
  pop.dataset.y = y; pop.dataset.m = m;
  pop.innerHTML = `<div class="calhead"><button type="button" data-calnav="-12" aria-label="Ano anterior">«</button><button type="button" data-calnav="-1" aria-label="Mês anterior">‹</button><b>${MESES[m]} ${y}</b><button type="button" data-calnav="1" aria-label="Próximo mês">›</button><button type="button" data-calnav="12" aria-label="Próximo ano">»</button></div><div class="calgrid">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(x => `<i>${x}</i>`).join('')}${cells}</div><div class="calfoot"><button type="button" data-caltoday>Hoje</button><button type="button" data-calclear>Limpar</button></div>`;
}
function calOpen(box) { closeFloating(box); const v = box.querySelector('[type=hidden]').value, d = v ? new Date(v + 'T00:00') : new Date(); calRender(box, d.getFullYear(), d.getMonth()); const pp = box.querySelector('.calpop'); pp.hidden = false; calReveal(pp); }
function calReveal(pop) {   // sem espaço embaixo: abre para cima; se também não couber, rola a tela
  pop.classList.remove('up'); const br = pop.parentElement.getBoundingClientRect(), h = pop.offsetHeight;
  if (br.bottom + 6 + h > innerHeight - 20 && br.top - 6 - h > 60) pop.classList.add('up'); else requestAnimationFrame(() => pop.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }));
}   // mantém o calendário inteiro visível
// fecha calendários e listas de pesquisa abertos (menos o que contém `except`); devolve se fechou algo
function closeFloating(except) {
  let any = false;
  document.querySelectorAll('.calpop:not([hidden])').forEach(p => { if (!except || !p.closest('[data-date]').contains(except)) { p.hidden = true; any = true; } });
  document.querySelectorAll('.combolist:not([hidden])').forEach(u => { const b = u.closest('.combo'); if (!except || !b.contains(except)) { comboClose(b); any = true; } });
  document.querySelectorAll('.stmenu:not([hidden])').forEach(m => { if (!except || !m.closest('[data-stwrap]').contains(except)) { m.hidden = true; const b = m.parentElement.querySelector('[data-stopen]'); if (b) b.setAttribute('aria-expanded', 'false'); any = true; } });
  return any;
}
const resFormBody = (row = {}, ownerIds = [], noOwners = false) => RES_F.map(f => fld(f, row)).join('') + (noOwners ? '' : ownPickHtml(ownerIds));

const ADD = {
  res: noOwners => modal('Nova residência', resFormBody({}, [], noOwners) + (noOwners ? '<p class="mute">Ao salvar o proprietário, ele será vinculado a esta residência.</p>' : ''), 'data-form="add:res"', 'Criar residência'),
  own: () => openOwnerAdd(false),
  docs: () => modal('Enviar documento', resField() + '<label>Arquivo<input name="file" type="file" required></label>' + DOC_F.map(f => fld(f)).join(''), 'data-form="add:docs"', 'Enviar'),
  pl: () => modal('Cadastrar planta técnica', resField() + plFormBody(), 'data-form="add:pl"', 'Salvar'),
};
const telField = (name, label, v = '') => `<label>${label}<input name="${name}" class="tel" type="tel" inputmode="tel" placeholder="(00) 00000-0000" maxlength="15" value="${esc(v)}"></label>`;
function openOwnerAdd(nested) {   // nested = aberto de dentro do cadastro de residência (o vínculo é feito quando a residência for salva)
  modal('Novo proprietário', `<label>Nome<input name="name" required></label><label>CPF<input name="cpf" class="cpf" inputmode="numeric" maxlength="14" placeholder="000.000.000-00" required></label><label>E-mail do proprietário (opcional, recomendado)<input name="email" type="email"></label>${telField('phone', 'Celular')}${telField('whatsapp', 'WhatsApp')}${nested ? '' : resMultiHtml([])}`, `data-form="add:own"${nested ? ' data-nested="1"' : ''}`, 'Salvar');
}
function openOwnerEdit(id, opts = {}) {
  const c = (S.owners || []).find(x => x.id === id); if (!c) return;
  const ids = (S.links || []).filter(l => l.cpf_id === id).map(l => S.res.find(r => r.id === l.residence_id)).filter(Boolean).sort(byName).map(r => r.id);
  modal('Editar proprietário', `<label>Nome<input name="name" value="${esc(c.name)}" required></label><label>CPF atual<span class="pwbox"><input id="cpfv" value="${esc(cpfShow(c.cpf_mask))}" readonly><button type="button" class="pweye" data-cpfeye="${id}" aria-label="Mostrar CPF" aria-pressed="false">${EYE}</button></span></label><label>Novo CPF (deixe em branco para manter)<input name="cpf" class="cpf" inputmode="numeric" maxlength="14" placeholder="000.000.000-00"></label><label>E-mail do proprietário<input name="email" type="email" value="${esc(c.expected_email || '')}"></label>${telField('phone', 'Celular', c.phone || '')}${telField('whatsapp', 'WhatsApp', c.whatsapp || '')}${opts.fromRes ? '' : resMultiHtml(ids)}`, `data-form="edit:own" data-id="${id}"`, 'Salvar');
}
function presetCat(cat) { return `<div class="field"><span class="lbl">Tipo de construção</span><div class="presetres"><b>${cat[0]}</b></div><input type="hidden" name="category" value="${cat[2]}"></div>`; }
// imagens e vídeos nos cadastros da Construção (Cloudinary; os endereços ficam na coluna "media" de building_items)
const MEDIA_T = { building_items: { vid: true, pdf: true, d3: 'Estrutura', pasta: 'construcao' }, equipment: { vid: false, pasta: 'equipamentos' }, maintenance_tasks: { vid: true, pdf: true, pasta: 'inspecoes' } };   // tabelas com imagens (e vídeos) no cadastro
const mediaKinds = (k, cat) => { const T0 = MEDIA_T[k], d3 = T0.d3 && cat === T0.d3; return d3 ? 'imagens, vídeos, PDFs e arquivos 3D' : T0.pdf ? 'imagens, vídeos e PDFs' : T0.vid ? 'imagens e vídeos' : 'imagens'; };
const accept3d = () => ',' + PL_3D.map(e => '.' + e).join(',');
const mediaHint = (k, cat) => { const T0 = MEDIA_T[k]; return `Imagens até 10 MB${T0.vid ? ', vídeos até 100 MB' : ''}${T0.pdf ? ' e PDFs até 25 MB' : ''}.` + (T0.d3 && cat === T0.d3 ? ` Arquivos 3D até 200 MB (${PL_3D.map(e => e.toUpperCase()).join(', ')}); só GLB e GLTF abrem para visualização, os demais ficam guardados para baixar.` : ''); };
const mediaItemLabel = x => (x.type === 'video' ? 'Vídeo' : x.type === 'pdf' ? 'PDF' : x.type === '3d' ? '3D' : 'Imagem') + ' · ' + (x.name || 'arquivo');
const bldMediaInput = (row, k = 'building_items', cat) => { const T0 = MEDIA_T[k], cap = mediaKinds(k, cat), base = T0.pdf ? 'image/*,video/*,application/pdf' : T0.vid ? 'image/*,video/*' : 'image/*'; return !CLOUD_OK ? cloudMissing() : (row ? `<div class="field"><span class="lbl">Arquivos atuais (${cap})</span><ul class="curfiles">${(row.media || []).map((x, i) => `<li><span class="fname">${esc(mediaItemLabel(x))}</span><label class="chk"><input type="checkbox" name="rm_media" value="${i}"> remover</label></li>`).join('') || '<li class="mute">Nenhum arquivo.</li>'}</ul></div>` : '') + `<label>${row ? 'Adicionar mais' : 'Anexar'} ${cap} (opcional; pode escolher vários)<input name="media" type="file" data-base="${base}" ${T0.d3 ? `data-d3="${T0.d3}"` : ''} accept="${base}${T0.d3 && cat === T0.d3 ? accept3d() : ''}" multiple></label><p class="mute" data-mhint="${k}">${mediaHint(k, cat)}</p>`; };
const bldThumbs = (r, k = 'building_items', soVis) => { const m = r.media || []; if (!m.length) return '';
  const vis = m.map((x, i) => [x, i]).filter(([x]) => x.type === 'image' || x.type === 'video'), pdf = soVis ? [] : m.filter(x => x.type === 'pdf'), d3 = soVis ? [] : m.filter(x => x.type === '3d');
  return (vis.length ? `<div class="bthumbs">${vis.map(([x, i]) => `<button type="button" class="bthumb" data-bm="${k}|${r.id}|${i}" aria-label="Ampliar ${x.type === 'video' ? 'vídeo' : 'imagem'}"><img src="${esc(x.type === 'video' ? vposter(x.url) : cld(x.url, 200))}" alt="" loading="lazy" draggable="false">${x.type === 'video' ? '<span class="playbadge">▶</span>' : ''}</button>`).join('')}</div>` : '') +
    (pdf.length ? `<div class="dfiles">${pdf.map(x => `<button type="button" class="link filelink" data-open="${esc(x.path)}" title="Abrir">PDF · ${esc(x.name)}</button>`).join('')}</div>` : '') +
    (d3.length ? `<div class="dfiles">${d3.map(x => `<button type="button" class="link filelink" data-v3d="${esc(x.path)}|${esc(x.name)}|${x.size || 0}" title="Ver em 3D">3D · ${esc(x.name)}</button>`).join('')}</div>` : ''); };
async function saveBld(f, o, op, k = 'building_items') {
  const picked = f.media ? [...f.media.files] : [], T0 = MEDIA_T[k], catv = (o.category || '').trim(), kind = x => /^image\//.test(x.type) ? 'image' : /^video\//.test(x.type) && T0.vid ? 'video' : x.type === 'application/pdf' && T0.pdf ? 'pdf' : T0.d3 && catv === T0.d3 && PL_3D.includes(plExt(x.name)) ? '3d' : null;
  for (const x of picked) {
    const t = kind(x); if (!t) return { error: { message: `"${x.name}" não é um tipo aceito (${mediaKinds(k, catv)}).${PL_3D.includes(plExt(x.name)) ? ' Arquivos 3D só podem ser enviados em Construção › Estrutura.' : ''}` } };
    const max = t === 'video' ? 100 : t === '3d' ? 200 : t === 'pdf' ? 25 : 10; if (x.size > max * 1048576) return { error: { message: `"${x.name}" é maior que ${max} MB.` } };
  }
  const { media, rm_media, ...fields } = o, row = op === 'edit' ? (S.rows[k] || []).find(x => x.id === f.dataset.id) : null;
  const rid = op === 'add' ? fields.residence_id : row && row.residence_id, res = S.res.find(x => x.id === rid), up = [], store = sb.storage.from('documents');
  const folder = 'astell-home/' + String(res ? res.code : 'sem-codigo').replace(/[^\w-]/g, '_') + '/' + T0.pasta, pdfPaths = () => up.filter(x => x.path).map(x => x.path);
  try {
    for (let i = 0; i < picked.length; i++) {
      toast(`Enviando ${i + 1} de ${picked.length}…`); const t = kind(picked[i]);
      if (t === 'pdf' || t === '3d') { const path = `${rid}/${T0.pasta}/${Date.now()}_${i}_${picked[i].name.replace(/[^\w.-]/g, '_')}`, r = await store.upload(path, picked[i], { contentType: t === 'pdf' ? 'application/pdf' : plExt(picked[i].name) === 'glb' ? 'model/gltf-binary' : 'application/octet-stream' }); if (r.error) throw r.error; up.push({ path, type: t, name: picked[i].name, size: picked[i].size }); }
      else { const j = await cldPost(picked[i], folder); up.push({ url: j.secure_url, type: t, name: picked[i].name, public_id: j.public_id }); }
    }
  } catch (e) { if (pdfPaths().length) await store.remove(pdfPaths()); return { error: { message: 'falha no envio de arquivo (' + e.message + ')' } }; }
  if (op === 'add') { const r = await sb.from(k).insert({ ...fields, media: up }); if (r.error && pdfPaths().length) await store.remove(pdfPaths()); return r; }
  const rm = [...f.querySelectorAll('[name=rm_media]:checked')].map(i => +i.value), old = (row && row.media) || [];
  const r = await sb.from(k).update({ ...fields, media: [...old.filter((x, i) => !rm.includes(i)), ...up] }).eq('id', f.dataset.id);
  if (r.error) { if (pdfPaths().length) await store.remove(pdfPaths()); } else { const gone = old.filter((x, i) => rm.includes(i) && x.path).map(x => x.path); if (gone.length) await store.remove(gone); }
  return r;
}
function openAdd(k) {
  if (k.startsWith('dc:')) return openDc(k.slice(3));
  if (ADD[k]) return ADD[k]();
  const cat = k === 'building_items' && S.cat ? BCATS[S.cat] : null;   // dentro de Estruturas/Materiais/Sistemas o tipo já vem definido
  modal('Adicionar — ' + (cat ? cat[0] : T[k].label), resField() + (cat ? presetCat(cat) : '') + T[k].f.filter(f => !(cat && f[0] === 'category')).map(f => fld(f)).join('') + (MEDIA_T[k] ? bldMediaInput(null, k, cat ? cat[2] : undefined) : ''), `data-form="add:${k}"`);
}
// ---------- copiar: abre o cadastro já preenchido; ao salvar vira um NOVO registro (os arquivos anexos não são copiados)
const copyNote = t => `<p class="notice">Cópia de “${esc(t || 'registro')}”. Ajuste o que precisar e salve para criar um novo cadastro. Os arquivos anexos não são copiados; anexe novamente se precisar.</p>`;
function pickCopyRes(rid) { if (S.scope) return; const box = document.querySelector('#modal [data-combo=res]'); if (box) comboPick(box, rid); }   // nos menus gerais a residência vem escolhida, mas pode ser trocada
function openCopy(k, id) {
  if (k === 'dc') { const dr = (S.rows.doc_records || []).find(r => r.id === id); return dr && openDc(Object.keys(DCATS).find(x => DCATS[x].kind === dr.kind), null, dr); }
  if (k === 'pl') { const p = S.curPlan || {}; if (p.id !== id) return; return modal('Copiar planta técnica', copyNote(p.title) + resField() + plFormBody(null, p), 'data-form="add:pl" data-iscopy="1"', 'Salvar cópia'), pickCopyRes(p.residence_id); }
  const row = (S.rows[k] || []).find(r => r.id === id); if (!row) return;
  if (k === 'documents') { modal('Copiar documento', copyNote(row.title) + resField() + '<label>Arquivo<input name="file" type="file" required></label>' + DOC_F.map(f => fld(f, row)).join(''), 'data-form="add:docs"', 'Salvar cópia'); return pickCopyRes(row.residence_id); }
  const cat = k === 'building_items' && S.cat ? BCATS[S.cat] : null;
  modal('Copiar — ' + (cat ? cat[0] : T[k].label), copyNote(TITLE[k] ? TITLE[k](row) : '') + resField() + (cat ? presetCat(cat) : '') + T[k].f.filter(f => !(cat && f[0] === 'category')).map(f => fld(f, row)).join('') + (MEDIA_T[k] ? bldMediaInput(null, k, cat ? cat[2] : row.category) : ''), `data-form="add:${k}"`, 'Salvar cópia');
  pickCopyRes(row.residence_id);
}
function openEdit(k, id, opts = {}) {
  if (k === 'res') { const r = S.res.find(x => x.id === id); if (!r) return; return modal('Editar cadastro', resFormBody(r, (S.ownersByRes[id] || []).map(o => o.id), !!opts.fromOwner), `data-form="edit:res" data-id="${id}"`, 'Salvar alterações'); }
  if (k === 'dc') { const dr = (S.rows.doc_records || []).find(r => r.id === id); return dr && openDc(Object.keys(DCATS).find(x => DCATS[x].kind === dr.kind), dr); }
  const row = (S.rows[k] || []).find(r => r.id === id); if (!row) return;
  modal('Editar', `<p class="mute">Residência: <b>${esc(resName(row.residence_id))}</b></p>` + fieldsFor(k).map(f => fld(f, row)).join('') + (MEDIA_T[k] ? bldMediaInput(row, k, row.category) : ''), `data-form="edit:${k}" data-id="${id}"`, 'Salvar alterações');
}


// ---------- galeria de imagens das manutenções (Cloudinary; só imagens)
async function gallery() {
  const g = S.gal;
  const { data, error } = await sb.from('images').select('*').eq('residence_id', g.resId).eq('kind', g.kind).order('created_at');
  S.imgs = (data || []).filter(x => x.ref_id === g.refId); S.galErr = error; galleryRender();
}
function galleryRender() {
  const g = S.gal, list = S.imgs || [];
  const tile = x => `<div class="gtile"><a href="${esc(x.url)}" target="_blank" rel="noopener"><img src="${esc(cld(x.url, 400))}" alt="" loading="lazy"></a>${x.visible === false ? ' <span class="badge">Oculto do cliente</span>' : ''}${acts(`<button class="link" data-gvis="${x.id}">${x.visible === false ? 'Mostrar ao cliente' : 'Ocultar do cliente'}</button>`, `<button class="link danger" data-gdel="${x.id}">Excluir</button>`)}</div>`;
  $('#modal').innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="Imagens"><div class="sheethead"><b>Imagens — ${esc(g.title)}</b><button type="button" class="x" data-close aria-label="Fechar">×</button></div>` +
    (CLOUD_OK ? '<form data-form="gal"><label>Adicionar imagens (selecione quantas quiser)<input name="imgs" type="file" accept="image/*" multiple required></label><button>Salvar</button></form><p class="mute" id="galmsg"></p>' : cloudMissing()) +
    (S.galErr ? '<p class="empty">Rode o schema_v6.sql no Supabase para habilitar as imagens.</p>' : `<h3>${list.length} imagem(ns)</h3><div class="gallery">${list.map(tile).join('') || '<p class="empty">Nenhuma imagem enviada ainda.</p>'}</div>`) + '</div>';
  $('#modal').hidden = false;
}
const cloudMissing = () => `<p class="notice">Cloudinary não configurado. Faltando no config.js: ${[!CLD_NAME && 'CLOUDINARY_CLOUD_NAME', !CLD_PRESET && 'CLOUDINARY_UPLOAD_PRESET'].filter(Boolean).join(' e ')}.</p>`;

// envia vários arquivos ao Cloudinary e grava os links no Supabase; devolve quantos deram certo e quais falharam
async function uploadFiles(files, g, msg) {
  const res = S.res.find(r => r.id === g.resId), failed = []; let ok = 0;
  const folder = 'astell-home/' + String(res ? res.code : g.resId).replace(/[^\w-]/g, '_') + '/' + g.kind;
  for (let i = 0; i < files.length; i++) {
    const file = files[i]; if (msg) msg.textContent = `Enviando ${i + 1} de ${files.length}...`;
    try {
      const vid = /^video\//.test(file.type || ''), img = /^image\//.test(file.type || '');
      if (!img && !(vid && g.kind === 'residence')) throw new Error(g.kind === 'residence' ? 'envie apenas imagens ou vídeos' : 'envie apenas imagens');
      const max = vid ? 100 : 10; if (file.size > max * 1024 * 1024) throw new Error('maior que ' + max + ' MB');
      const fd = new FormData(); fd.append('file', file); fd.append('upload_preset', CLD_PRESET); fd.append('folder', folder);
      const resp = await fetch(`https://api.cloudinary.com/v1_1/${CLD_NAME}/auto/upload`, { method: 'POST', body: fd });
      const j = await resp.json(); if (!resp.ok) throw new Error((j.error && j.error.message) || 'erro no envio');
      const { error } = await sb.from('images').insert({ residence_id: g.resId, kind: g.kind, ref_id: g.refId || null, url: j.secure_url, public_id: j.public_id, ...(vid ? { media_type: 'video' } : {}) });
      if (error) throw error; ok++;
    } catch (e) { toast(`Falha em "${file.name}": ${e.message}`, 1); failed.push(file); }
  }
  if (msg) msg.textContent = '';
  return { ok, failed };
}
const savedMsg = n => n + (n === 1 ? ' arquivo salvo.' : ' arquivos salvos.');
async function uploadImages(form) {   // galeria das manutenções
  const r = await uploadFiles([...form.imgs.files], S.gal, $('#galmsg'));
  if (r.ok) toast(savedMsg(r.ok));
  await gallery(); render();
}

// ---------- tela de upload (Residências): arrastar e soltar ou escolher no computador
function openUpload(resId) {
  const r = S.res.find(x => x.id === resId); if (!r) return;
  S.up = { resId, files: [] };
  $('#modal').innerHTML = `<div class="sheet big" role="dialog" aria-modal="true" aria-label="Upload de imagens e vídeos"><div class="sheethead"><b>Upload de imagens e vídeos — ${esc(r.name)}</b><button type="button" class="x" data-close aria-label="Fechar">×</button></div>` +
    (CLOUD_OK ? '<div id="drop" class="dropzone"><p><b>Arraste imagens ou vídeos para cá</b></p><p class="mute">ou</p><button type="button" data-pickfiles>Selecionar arquivos do computador</button><input id="fileIn" type="file" accept="image/*,video/*" multiple hidden></div><div id="stage"></div><button type="button" data-savefiles disabled>Salvar</button><p class="mute" id="galmsg"></p><p class="notice">Imagens até 10 MB e vídeos até 100 MB. Você pode adicionar quantos arquivos quiser.</p>' : cloudMissing()) + '</div>';
  $('#modal').hidden = false;
}
function renderStage() {
  const f = S.up.files, st = $('#stage'); if (!st) return;
  st.innerHTML = f.length ? `<h3>${f.length} ${f.length === 1 ? 'arquivo' : 'arquivos'} para salvar</h3>` + f.map((x, i) => `<div class="stagerow">${/^image\//.test(x.type) ? `<img src="${URL.createObjectURL(x)}" alt="">` : '<span class="vthumb">▶</span>'}<span class="sname">${esc(x.name)} <small class="mute">· ${(x.size / 1048576).toFixed(1)} MB</small></span><button type="button" class="x" data-unstage="${i}" aria-label="Remover da lista">×</button></div>`).join('') : '';
  const b = $('[data-savefiles]'); if (b) b.disabled = !f.length;
}
function stageFiles(list) {
  if (!S.up) return;
  list.forEach(f => {
    const vid = /^video\//.test(f.type), img = /^image\//.test(f.type);
    if (!img && !vid) return toast(`"${f.name}" não é imagem nem vídeo.`, 1);
    const max = vid ? 100 : 10; if (f.size > max * 1024 * 1024) return toast(`"${f.name}" é maior que ${max} MB.`, 1);
    S.up.files.push(f);
  });
  renderStage();
}
async function saveStaged() {
  const u = S.up; if (!u || !u.files.length) return;
  const b = $('[data-savefiles]'); b.disabled = true;
  const r = await uploadFiles(u.files, { kind: 'residence', refId: null, resId: u.resId }, $('#galmsg'));
  if (r.ok) toast(savedMsg(r.ok));
  u.files = r.failed;
  if (!r.failed.length) { if (!S.cur || S.cur.id !== u.resId) { S.cur = S.res.find(x => x.id === u.resId); } S.mTab = 'all'; closeModal(); await render(); } else renderStage();
}

// ---------- imagens e vídeos da residência selecionada (tela Residências): abas, seleção e exclusão em lote
async function loadMedia() {
  if (!S.cur) { S.mediaRows = []; return; }
  const { data, error } = await sb.from('images').select('*').eq('residence_id', S.cur.id).eq('kind', 'residence').order('created_at', { ascending: false });
  S.mediaRows = data || []; S.mediaErr = error;
}
const resetSel = () => { S.sel = { on: false, ids: new Set() }; };
const renderMedia = () => { const b = $('#mediabox'); if (b) b.innerHTML = mediaPanel(); };
const mediaShown = () => { const list = S.mediaRows || [], tab = S.mTab || 'all'; return { all: list, img: list.filter(x => !isVid(x)), vid: list.filter(isVid) }[tab] || list; };
function mediaPanel() {
  const list = S.mediaRows || [], vids = list.filter(isVid), pics = list.filter(x => !isVid(x)), tab = S.mTab || 'all', shown = mediaShown(), sel = S.sel, n = sel.ids.size;
  const tile = x => { const ck = sel.ids.has(x.id), vid = isVid(x);
    return `<div class="gtile mtile${ck ? ' picked' : ''}"><div class="mwrap"><img src="${esc(vid ? vposter(x.url) : cld(x.url, 300))}" alt="" loading="lazy" draggable="false" data-mi="${x.id}">${vid ? '<span class="playbadge">▶</span><span class="badge vb">Vídeo</span>' : ''}${sel.on ? `<div class="cover" data-selid="${x.id}"></div><input type="checkbox" class="selbox" data-selid="${x.id}" ${ck ? 'checked' : ''} aria-label="Selecionar ${vid ? 'vídeo' : 'imagem'}">` : ''}</div><div class="mfoot">${x.visible === false ? '<span class="badge">Oculto</span>' : '<span></span>'}<button type="button" class="link" data-mvis="${x.id}" title="${x.visible === false ? 'Mostrar ao cliente' : 'Ocultar do cliente'}">${x.visible === false ? 'Mostrar' : 'Ocultar'}</button></div></div>`; };
  const tabs = `<div class="tabs three" role="tablist">${[['all', 'Todos', list.length], ['img', 'Imagens', pics.length], ['vid', 'Vídeos', vids.length]].map(([k, l, c]) => `<button type="button" role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}" data-mtab="${k}">${l} (${c})</button>`).join('')}</div>`;
  const tools = `<div class="mtools"><span class="mute">${shown.length} ${shown.length === 1 ? 'item' : 'itens'}</span><span class="mbtns">${sel.on ? `<button type="button" class="btn-danger" data-seldel ${n ? '' : 'disabled'}>Excluir${n ? ` (${n})` : ''}</button><button type="button" class="ghost2" data-selmode>Cancelar</button>` : `<button type="button" class="ghost2" data-selmode ${shown.length ? '' : 'disabled'}>Selecionar</button>`}</span></div>`;
  const empty = tab === 'img' ? 'Nenhuma imagem enviada ainda.' : tab === 'vid' ? 'Nenhum vídeo enviado ainda.' : 'Nada enviado ainda. Use "Upload de imagens e vídeos".';
  return `<div class="mcenter"><button type="button" class="up" data-upl="res:${S.cur.id}">Upload de imagens e vídeos</button>` +
    (S.mediaErr ? '<p class="empty">Rode o schema_v6.sql (e o v7) no Supabase para habilitar as imagens e vídeos.</p>' : tabs + tools + '<p class="mute mhint">Dê dois cliques em uma imagem, ou um clique em um vídeo, para ampliar.</p>' + `<div class="mgrid">${shown.map(tile).join('') || `<p class="empty">${empty}</p>`}</div>`) + '</div>';
}
// visualizador: abre por cima da tela, na ordem da aba escolhida, com setas em carrossel
function lbShow() {
  const L = S.lb, x = L.list[L.i], lb = $('#lb'); lb.hidden = false;
  const media = isVid(x) ? `<video controls playsinline preload="metadata" src="${esc(vsrc(x.url))}" poster="${esc(vposterBig(x.url))}"></video>` : `<img src="${esc(cld(x.url, 1800))}" alt="">`;
  lb.innerHTML = `<button type="button" class="lbx" data-lbx aria-label="Fechar">×</button>${L.list.length > 1 ? '<button type="button" class="lbn l" data-lbn="-1" aria-label="Mídia anterior">‹</button><button type="button" class="lbn r" data-lbn="1" aria-label="Próxima mídia">›</button>' : ''}<div class="lbbox">${media}</div><div class="lbcap">${L.i + 1} / ${L.list.length} · ${isVid(x) ? 'Vídeo' : 'Imagem'}</div>`;
}
const lbClose = () => { const lb = $('#lb'); lb.hidden = true; lb.innerHTML = ''; };
function lbOpen(id) { const list = mediaShown(), i = list.findIndex(x => x.id === id); if (i >= 0) lbOpenList(list, i); }
function lbOpenList(list, i) {
  const lb = $('#lb'), novo = lb.hidden; S.lb = { list, i }; lbShow();
  if (novo) { lb.classList.add('fresh'); setTimeout(() => lb.classList.remove('fresh'), 600); }   // por 0,6 s ignora cliques (evita fechar ou dar play sem querer num duplo clique)
}
function lbMove(n) { const L = S.lb; L.i = (L.i + n + L.list.length) % L.list.length; lbShow(); }


// ---------- dados auxiliares: residências e proprietários
const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const cmp = s => s.replace(/[^a-z0-9]/g, '');   // ignora hífen, espaço e pontuação (ex.: "ast2026002" acha "AST-2026-002")
const hit = (hay, q) => hay.includes(q) || (cmp(q) && cmp(hay).includes(cmp(q)));
async function reloadRes() { const { data } = await sb.from('residences').select('*').order('created_at', { ascending: false }); S.res = data || []; }
async function loadOwners() {
  const [{ data: cl }, { data: lk }] = await Promise.all([sb.from('client_cpfs').select('*').order('created_at', { ascending: false }), sb.from('cpf_residences').select('cpf_id,residence_id')]);
  S.owners = cl || []; S.links = lk || []; S.ownersByRes = {};
  S.links.forEach(l => { const c = S.owners.find(x => x.id === l.cpf_id); if (c) (S.ownersByRes[l.residence_id] = S.ownersByRes[l.residence_id] || []).push(c); });
}
const resName = id => { const r = S.res.find(x => x.id === id); return r ? r.name : '—'; };
const ownNames = rid => (S.ownersByRes[rid] || []).map(o => esc(o.name)).join(', ') || '—';
// linhas que todo card de elemento mostra abaixo do título: a residência e, abaixo dela, o(s) proprietário(s)
const metaHtml = rid => `<span class="mute meta">Residência: ${esc(resName(rid))}</span><span class="mute meta">Proprietários: ${ownNames(rid)}</span>`;
const hayOf = (rid, ...extra) => { const r = S.res.find(x => x.id === rid) || {}; return norm([...extra, r.name, r.code, ...(S.ownersByRes[rid] || []).map(o => o.name)].join(' ')); };

// ---------- pesquisa dos módulos: cada tela registra seus itens e a barra de pesquisa filtra por residência, proprietário e título
const SHELL = '<p class="mute" id="mcount"></p><div id="mlist"></div><div id="pg-mlist"></div>';
function pagerHtml(id, total, pg, pages) {
  const set = [...new Set([1, pages, pg - 2, pg - 1, pg, pg + 1, pg + 2].filter(n => n >= 1 && n <= pages))].sort((x, y) => x - y); let prev = 0; const nums = [];
  set.forEach(n => { if (n - prev > 1) nums.push('<span class="dots">…</span>'); nums.push(`<button type="button" class="pgbtn${n === pg ? ' cur' : ''}" data-pg="${id}:${n}" ${n === pg ? 'aria-current="page"' : ''} aria-label="Página ${n}">${n}</button>`); prev = n; });
  return `<div class="pager" role="navigation" aria-label="Paginação"><span class="mute pginfo">${(pg - 1) * S.pp + 1}–${Math.min(total, pg * S.pp)} de ${total}</span><div class="pgnums"><button type="button" class="pgbtn" data-pg="${id}:${pg - 1}" ${pg === 1 ? 'disabled' : ''} aria-label="Página anterior">‹</button>${nums.join('')}<button type="button" class="pgbtn" data-pg="${id}:${pg + 1}" ${pg === pages ? 'disabled' : ''} aria-label="Próxima página">›</button></div><label class="pp">Por página <select data-pp aria-label="Itens por página">${PP.map(n => `<option ${n === S.pp ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>`;
}
function paintItems() {
  const q = norm(S.q).trim(), raw = S.q.trim(), noun = S.noun || ['item', 'itens'];
  Object.entries(S.items || {}).forEach(([id, items], n) => {
    const el = $('#' + id); if (!el) return;
    const list = items.filter(i => (!q || hit(i.hay, q)) && (!S.stf.size || i.st === undefined || S.stf.has(i.st)) && (!S.urf.size || i.ur === undefined || S.urf.has(i.ur)) && (!S.vgf || i.vg === undefined || i.vg === S.vgf)), filtrado = !!q || ((S.stf.size > 0 || S.urf.size > 0 || !!S.vgf) && items.some(i => i.st !== undefined || i.ur !== undefined)), pages = Math.max(1, Math.ceil(list.length / S.pp)), pg = Math.min(Math.max(1, S.pages[id] || 1), pages);
    S.pages[id] = pg;
    el.innerHTML = list.length ? list.slice((pg - 1) * S.pp, pg * S.pp).map(i => i.html).join('') : `<p class="empty">${items.length ? (raw ? `Nada encontrado para “${esc(raw)}”${S.stf.size || S.urf.size || S.vgf ? ' com o filtro escolhido' : ''}.` : 'Nenhum item com o filtro escolhido.') : ((S.empties || {})[id] || 'Nada cadastrado ainda. Toque em + para adicionar.')}</p>`;
    const bar = $('#pg-' + id); if (bar) bar.innerHTML = list.length ? pagerHtml(id, list.length, pg, pages) : '';
    const c = n === 0 && $('#mcount'); if (c) c.textContent = filtrado ? `${list.length} de ${items.length} ${items.length === 1 ? noun[0] : noun[1]}` : `${items.length} ${items.length === 1 ? noun[0] : noun[1]}`;
  });
}
const setItems = (map, empties = {}) => { S.items = map; S.empties = empties; };

// ---------- Residências: lista de cards com pesquisa e tela de cadastro de cada residência
async function resList() {
  await loadOwners();
  setItems({ mlist: S.res.map(r => ({ hay: norm([r.name, r.code, ...(S.ownersByRes[r.id] || []).map(o => o.name)].join(' ')), html: `<a class="card rescard" href="#res/${r.id}"><b>${esc(r.name)}</b><span class="mute">${esc(r.code)} · ${esc(r.address || 'sem endereço')}</span><span class="mute">Proprietários: ${ownNames(r.id)}</span><span class="mute">Obra: ${fmt(r.start_date)} → ${fmt(r.delivery_date)}</span></a>` })) }, { mlist: 'Nenhuma residência cadastrada. Toque em + para adicionar a primeira.' });
  S.noun = ['residência', 'residências'];
  view.innerHTML = head('Residências', 'res') + SHELL.replace('id="mlist"', 'id="mlist" class="rescards"'); paintItems();
}
const contactLine = c => `${c.phone ? `<span class="mute meta">Celular: ${esc(c.phone)}</span>` : ''}${c.whatsapp ? `<span class="mute meta">WhatsApp: <a class="golda" href="https://wa.me/55${telDigits(c.whatsapp)}" target="_blank" rel="noopener">${esc(c.whatsapp)}</a></span>` : ''}`;
const SECTIONS = { docs: ['Documentos', 'doc'], media: ['Mídias', 'image'], eq: ['Equipamentos', 'layers'], gar: ['Garantias', 'shield'], man: ['Inspeções Preventivas', 'wrench'], ast: ['Assistências', 'phones'], bld: ['Construção', 'home'], pl: ['Plantas Técnicas', 'map'], h3: ['Casa 3D', 'cubo'], dos: ['Dossiê da obra', 'doc'] };
const BCATS = { est: ['Estruturas', 'home', 'Estrutura'], mat: ['Materiais', 'layers', 'Materiais'], sis: ['Sistemas', 'drop', 'Sistemas'], inf: ['Infraestrutura', 'estrada', 'Infraestrutura'] };   // [rótulo do card, ícone, valor gravado no banco]
const bldTrail = () => S.scope ? [['Painel', '#res'], ['Residências', '#res'], [resName(S.scope), '#res/' + S.scope], ['Construção', '#res/' + S.scope + '/bld'], [BCATS[S.cat][0]]] : [['Painel', '#res'], ['Construção', '#bld'], [BCATS[S.cat][0]]];
function bldHub() {   // quatro cards: Estruturas, Materiais, Sistemas e Infraestrutura (no menu geral e dentro da residência)
  const base = S.scope ? `#res/${S.scope}/bld` : '#bld';
  view.innerHTML = head('Construção', 'building_items') + `<div class="modgrid">${Object.entries(BCATS).map(([k, [l, i]]) => `<a class="card rescard modcard" href="${base}/${k}">${ico(IC[i])}<b>${l}</b></a>`).join('')}</div>`;
}
async function resDetail(id) {
  const r = S.res.find(x => x.id === id);
  if (!r) { view.innerHTML = crumbs([['Painel', '#res'], ['Residências', '#res'], ['Não encontrada']]) + '<p class="empty">Residência não encontrada.</p>'; return; }
  S.cur = r; await loadOwners();
  const ow = S.ownersByRes[r.id] || [], v = x => esc(x == null || x === '' ? '—' : x);
  const info = [['Código', r.code], ['Nome da residência', r.name], ['Endereço', r.address], ['Área construída', r.area_m2 != null && r.area_m2 !== '' ? r.area_m2 + ' m²' : ''], ['Pavimentos', r.floors], ['Sistema construtivo', r.build_system], ['Nº do projeto', r.project_no], ['Início da obra', r.start_date ? fmt(r.start_date) : ''], ['Entrega', r.delivery_date ? fmt(r.delivery_date) : ''], ['Responsável técnico', r.tech_lead], ['Observações', r.notes]];
  view.innerHTML = crumbs([['Painel', '#res'], ['Residências', '#res'], [r.name]]) + `<div class="pagehead"><div><h2>${esc(r.name)}</h2><p class="mute">${esc(r.code)}</p></div><button type="button" class="up" data-edit="res:${r.id}">Editar cadastro</button></div>` +
    `<div class="detailgrid"><section class="card"><h3 style="margin-top:0">Cadastro</h3><div class="info">${info.map(([l, x]) => `<div><span class="mute">${l}</span><b>${v(x)}</b></div>`).join('')}</div></section>` +
    `<section class="card"><h3 style="margin-top:0">Proprietários (${ow.length})</h3>${ow.length ? `<ol class="numlist">${ow.map(o => `<li><b>${esc(o.name)}</b><span class="mute">${esc(cpfShow(o.cpf_mask))} · ${o.claimed_by ? 'Acesso ativo' : 'Aguardando primeiro acesso'}</span>${contactLine(o)}</li>`).join('')}</ol>` : '<p class="empty">Nenhum proprietário vinculado.</p>'}</section></div>` +
    `<div class="modgrid">${Object.entries(SECTIONS).map(([k, [l, i]]) => `<a class="card rescard modcard" href="#res/${r.id}/${k}">${ico(IC[i])}<b>${l}</b></a>`).join('')}</div>`;
}
// telas de cada módulo dentro da residência: só o que é dela, com o + já com a residência definida
async function resSection(id, sub) {
  const r = S.res.find(x => x.id === id); if (!r) return resDetail(id);
  S.cur = r; S.scope = id;
  if (sub === 'media') { resetSel(); await Promise.all([loadMedia(), loadOwners()]); view.innerHTML = head('Mídias', null) + `<div id="mediabox">${mediaPanel()}</div>`; return; }
  return ({ docs: () => PAGES.docs(), eq: () => listPage('equipment'), gar: () => listPage('warranties'), man: () => listPage('maintenance_tasks'), bld: () => S.cat ? listPage('building_items') : bldHub(), ast: () => PAGES.ast(), pl: () => S.plan ? plantaDetail(S.plan) : plantasList(), h3: () => casa3dAdmin(), dos: () => dossieAdmin(id) })[sub]();
}

// ---------- páginas dos módulos (independentes: mostram tudo, por ordem de cadastro, de todas as residências)
const crumbs = items => `<div class="crumbs" role="navigation" aria-label="Caminho de navegação"><ol>${items.map(([l, h], i) => i === items.length - 1 ? `<li aria-current="page">${esc(l)}</li>` : `<li><a href="${h}">${esc(l)}</a></li>`).join('')}</ol></div>`;
const scoped = q => S.scope ? q.eq('residence_id', S.scope) : q;   // dentro de uma residência: só o que é dela
const head = (t, add, trail) => { if (S.scope && S.sub && !S.cat && !S.dcat) t = SECTIONS[S.sub][0]; return crumbs(trail || (S.scope ? [['Painel', '#res'], ['Residências', '#res'], [resName(S.scope), '#res/' + S.scope], [t]] : [['Painel', '#res'], [t]])) + `<div class="pagehead"><div><h2>${t}</h2></div>${add ? `<button class="add" data-add="${add}" aria-label="Adicionar" title="Adicionar">+</button>` : ''}</div>`; };
const acts = (...b) => `<div class="acts">${b.filter(Boolean).join('')}</div>`;
const visBtn = (k, r) => `<button class="link" data-vis="${k}:${r.id}">${r.visible ? 'Ocultar do cliente' : 'Mostrar ao cliente'}</button>`;
const hid = r => r.visible === false ? '<p><span class="badge">Oculto do cliente</span></p>' : '';
const TITLE = { warranties: r => r.system, maintenance_tasks: r => r.name, equipment: r => r.name, building_items: r => r.title };


// ---------- Documentos e Mídias de cada elemento (PDFs/3D de um lado; imagens e vídeos do outro, com a mesma organização das mídias da residência)
const EM = {
  building_items: { arr: 'media', doc: true, vid: true, pasta: 'construcao', cloud: true },
  equipment: { arr: 'media', doc: false, vid: false, pasta: 'equipamentos', cloud: true },
  maintenance_tasks: { arr: 'media', doc: true, vid: true, pasta: 'inspecoes', cloud: true },
  floorplans: { arr: 'files', doc: true, vid: true, pasta: 'plantas', cloud: true },
  doc_records: { arr: 'files', doc: true, vid: false, pasta: null, cloud: false },
  service_requests: { arr: 'media', doc: false, vid: false, pasta: 'assistencia', cloud: true },
};
const emTy = x => ['image', 'video', 'pdf', '3d'].includes(x.type) ? x.type : /^image\//.test(x.type || '') ? 'image' : x.type === 'application/pdf' ? 'pdf' : 'file';
function emSplit(k, row, imgs) {
  const m = [], d = [];
  ((row && row[EM[k].arr]) || []).forEach((x, idx) => { const t = emTy(x), o = { src: 'a', idx, key: 'a' + idx, type: t, name: x.name, url: x.url, path: x.path, size: x.size, visible: x.visible !== false }; (t === 'image' || t === 'video' ? m : d).push(o); });
  (imgs || []).forEach(x => m.push({ src: 'i', id: x.id, key: 'i' + x.id, type: 'image', url: x.url, visible: x.visible !== false, name: 'Imagem' }));
  return { m, d };
}
const emRow = (k, id) => k === 'floorplans' ? (S.curPlan && S.curPlan.id === id ? S.curPlan : null) : (S.rows[k] || []).find(r => r.id === id);
const emBtns = (k, r, nImg = 0) => { const { m, d } = emSplit(k, r, []); return acts(EM[k].doc ? `<button type="button" class="link" data-em="${k}:${r.id}:d">Documentos (${d.length})</button>` : '', `<button type="button" class="link" data-em="${k}:${r.id}:m">Mídias (${m.length + nImg})</button>`); };
async function emLoad() {
  const E = S.em, row = emRow(E.k, E.id); if (!row) return;
  if (E.k === 'maintenance_tasks') { const { data } = await sb.from('images').select('*').eq('kind', 'maintenance').eq('ref_id', E.id).order('created_at'); E.imgs = data || []; }
  const { m } = emSplit(E.k, row, E.imgs);
  await Promise.all(m.filter(x => x.path && !E.urls[x.path]).map(async x => { const { data } = await sb.storage.from('documents').createSignedUrl(x.path, 3600); if (data) E.urls[x.path] = data.signedUrl; }));
}
async function emOpen(k, id, view) { if (!emRow(k, id)) return; S.em = { k, id, view, tab: 'all', sel: { on: false, ids: new Set() }, imgs: [], urls: {} }; await emLoad(); emRender(); }
const emThumb = x => x.path ? x.url : x.type === 'video' ? vposter(x.url) : cld(x.url, 300);
function emRender() {
  const E = S.em, row = emRow(E.k, E.id), C = EM[E.k]; if (!row) return;
  const { m, d } = emSplit(E.k, row, E.imgs); m.forEach(x => { if (x.path) x.url = E.urls[x.path]; });
  const title = (row.title || row.name || 'Elemento'), vids = m.filter(x => x.type === 'video'), pics = m.filter(x => x.type === 'image'), sel = E.sel, n = sel.ids.size;
  let body;
  if (E.view === 'd') {
    const d3ok = E.k === 'building_items' && row.category === 'Estrutura';
    body = `<div class="mcenter"><button type="button" class="up" data-emup="d">Upload de documentos${d3ok ? ' e arquivos 3D' : ' (PDF)'}</button>` + (d.length ? d.map(x => `<div class="card pfile"><div class="pfhead"><b>${x.type === 'pdf' ? 'PDF' : x.type === '3d' ? '3D' : 'Arquivo'} · ${esc(x.name || 'arquivo')}</b><span class="mute">${plSize(x.size || 0)}</span></div>${acts(x.type === 'pdf' ? `<button type="button" class="link" data-open="${esc(x.path)}">Abrir</button>` : x.type === '3d' ? `<button type="button" class="link" data-v3d="${esc(x.path)}|${esc(x.name)}|${x.size || 0}">Ver em 3D</button>` : '', `<button type="button" class="link" data-dl="${esc(x.path)}|${esc(x.name)}">Baixar</button>`, `<button type="button" class="link danger" data-emdd="${x.idx}">Excluir</button>`)}</div>`).join('') : '<p class="empty">Nenhum documento enviado ainda.</p>') + '</div>';
  } else {
    const shown = { all: m, img: pics, vid: vids }[E.tab] || m;
    const tile = x => { const ck = sel.ids.has(x.key), vid = x.type === 'video';
      return `<div class="gtile mtile${ck ? ' picked' : ''}"><div class="mwrap"><img src="${esc(emThumb(x))}" alt="" loading="lazy" draggable="false" data-emi="${x.key}">${vid ? '<span class="playbadge">▶</span><span class="badge vb">Vídeo</span>' : ''}${sel.on ? `<div class="cover" data-emsid="${x.key}"></div><input type="checkbox" class="selbox" data-emsid="${x.key}" ${ck ? 'checked' : ''} aria-label="Selecionar ${vid ? 'vídeo' : 'imagem'}">` : ''}</div><div class="mfoot">${x.visible === false ? '<span class="badge">Oculto</span>' : '<span></span>'}<button type="button" class="link" data-emvis="${x.key}" title="${x.visible === false ? 'Mostrar ao cliente' : 'Ocultar do cliente'}">${x.visible === false ? 'Mostrar' : 'Ocultar'}</button></div></div>`; };
    const tabs = `<div class="tabs three" role="tablist">${[['all', 'Todos', m.length], ['img', 'Imagens', pics.length], ['vid', 'Vídeos', vids.length]].filter(t => C.vid || t[0] !== 'vid').map(([k, l, c]) => `<button type="button" role="tab" aria-selected="${E.tab === k}" class="${E.tab === k ? 'on' : ''}" data-emtab="${k}">${l} (${c})</button>`).join('')}</div>`;
    const tools = `<div class="mtools"><span class="mute">${shown.length} ${shown.length === 1 ? 'item' : 'itens'}</span><span class="mbtns">${sel.on ? `<button type="button" class="btn-danger" data-emdel ${n ? '' : 'disabled'}>Excluir${n ? ` (${n})` : ''}</button><button type="button" class="ghost2" data-emselmode>Cancelar</button>` : `<button type="button" class="ghost2" data-emselmode ${shown.length ? '' : 'disabled'}>Selecionar</button>`}</span></div>`;
    const empty = E.tab === 'img' ? 'Nenhuma imagem enviada ainda.' : E.tab === 'vid' ? 'Nenhum vídeo enviado ainda.' : 'Nada enviado ainda.';
    body = `<div class="mcenter"><button type="button" class="up" data-emup="m">Upload de imagens${C.vid ? ' e vídeos' : ''}</button>` + tabs + tools + '<p class="mute mhint">Dê dois cliques em uma imagem, ou um clique em um vídeo, para ampliar.</p>' + `<div class="mgrid">${shown.map(tile).join('') || `<p class="empty">${empty}</p>`}</div></div>`;
  }
  $('#modal').innerHTML = `<div class="sheet big emsheet" role="dialog" aria-modal="true" aria-label="${E.view === 'd' ? 'Documentos' : 'Mídias'}"><div class="sheethead"><b>${E.view === 'd' ? 'Documentos' : 'Mídias'} — ${esc(title)}</b><button type="button" class="x" data-close aria-label="Fechar">×</button></div>${body}<input type="file" id="emFile" hidden multiple></div>`;
  $('#modal').hidden = false;
}
async function emSave(patch) {   // grava o novo conteúdo da coluna de arquivos do elemento aberto
  const E = S.em, row = emRow(E.k, E.id), C = EM[E.k], r = await sb.from(E.k).update({ [C.arr]: patch }).eq('id', E.id);
  if (!r.error) row[C.arr] = patch; return r;
}
async function emUpload(files, kind) {
  const E = S.em, row = emRow(E.k, E.id), C = EM[E.k]; if (!row || !files.length) return;
  const d3ok = E.k === 'building_items' && row.category === 'Estrutura', res = S.res.find(x => x.id === row.residence_id), rid = row.residence_id, store = sb.storage.from('documents');
  const typeOf = x => kind === 'm' ? (/^image\//.test(x.type) ? 'image' : /^video\//.test(x.type) && C.vid ? 'video' : null) : (x.type === 'application/pdf' || plExt(x.name) === 'pdf' ? 'pdf' : d3ok && PL_3D.includes(plExt(x.name)) ? '3d' : null);
  for (const x of files) { const t = typeOf(x); if (!t) return toast(`"${x.name}" não é um tipo aceito aqui.`, 1); const mx = t === 'video' ? 100 : t === '3d' ? 200 : t === 'pdf' ? 25 : 10; if (x.size > mx * 1048576) return toast(`"${x.name}" é maior que ${mx} MB.`, 1); if (kind === 'm' && !C.cloud && !store) return; }
  const folder = 'astell-home/' + String(res ? res.code : 'sem-codigo').replace(/[^\w-]/g, '_') + '/' + (C.pasta || 'documentos'), up = [], sent = [];
  try {
    for (let i = 0; i < files.length; i++) {
      const x = files[i], t = typeOf(x); toast(`Enviando ${i + 1} de ${files.length}…`);
      if (t === 'image' || t === 'video') {
        if (C.cloud) { if (!CLOUD_OK) throw new Error('Cloudinary não configurado'); const j = await cldPost(x, folder); up.push({ url: j.secure_url, type: t, name: x.name, public_id: j.public_id }); }
        else { const path = `${rid}/${row.kind || 'documentos'}/${Date.now()}_${i}_${x.name.replace(/[^\w.-]/g, '_')}`, r = await store.upload(path, x, { contentType: x.type }); if (r.error) throw r.error; sent.push(path); up.push({ path, name: x.name, type: x.type, size: x.size }); }
      } else {
        const path = `${rid}/${C.pasta || row.kind || 'documentos'}/${Date.now()}_${i}_${x.name.replace(/[^\w.-]/g, '_')}`, r = await store.upload(path, x, { contentType: t === 'pdf' ? 'application/pdf' : plExt(x.name) === 'glb' ? 'model/gltf-binary' : 'application/octet-stream' }); if (r.error) throw r.error; sent.push(path);
        up.push(C.arr === 'files' && E.k === 'doc_records' ? { path, name: x.name, type: 'application/pdf', size: x.size } : { path, type: t, name: x.name, size: x.size });
      }
    }
  } catch (e) { if (sent.length) await store.remove(sent); return toast('Falha no envio: ' + e.message, 1); }
  const r = await emSave([...(row[C.arr] || []), ...up]); if (r.error) { if (sent.length) await store.remove(sent); return toast('Não foi possível salvar: ' + r.error.message, 1); }
  toast(up.length === 1 ? 'Arquivo enviado.' : up.length + ' arquivos enviados.'); await emLoad(); emRender();
}
async function emRemove(keys) {   // keys: 'a<posição>' (colunas do elemento) ou 'i<id>' (imagens antigas das inspeções)
  const E = S.em, row = emRow(E.k, E.id), C = EM[E.k], idx = keys.filter(k => k[0] === 'a').map(k => +k.slice(1)), ids = keys.filter(k => k[0] === 'i').map(k => k.slice(1));
  if (idx.length) { const old = row[C.arr] || [], gone = old.filter((x, i) => idx.includes(i) && x.path).map(x => x.path), r = await emSave(old.filter((x, i) => !idx.includes(i))); if (r.error) return toast('Não foi possível excluir.', 1); if (gone.length) await sb.storage.from('documents').remove(gone); }
  for (const id of ids) { const r = await sb.from('images').delete().eq('id', id); if (r.error) return toast('Não foi possível excluir.', 1); }
  toast(keys.length === 1 ? 'Item excluído.' : keys.length + ' itens excluídos.'); E.sel = { on: false, ids: new Set() }; await emLoad(); emRender();
}
const astMsgDt = d => { const x = new Date(d); return x.toLocaleDateString('pt-BR') + ' ' + x.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
async function astLoadMsgs(ids) {   // conversa de cada solicitação (cliente × equipe)
  S.smsgs = {}; if (!ids.length) return;
  for (let i = 0; i < ids.length; i += 150) { const { data } = await sb.from('service_messages').select('*').in('request_id', ids.slice(i, i + 150)).order('created_at'); (data || []).forEach(m => (S.smsgs[m.request_id] = S.smsgs[m.request_id] || []).push(m)); }
}
const astThread = id => { const L = (S.smsgs && S.smsgs[id]) || []; return L.length ? L.map(m => `<div class="astm ${m.author_role === 'staff' ? 'st' : 'cl'}"><span class="astw">${m.author_role === 'staff' ? 'Astell' + (m.author_name ? ' · ' + esc(m.author_name) : '') : 'Cliente' + (m.author_name ? ' · ' + esc(m.author_name) : '')} · ${astMsgDt(m.created_at)}</span><p>${esc(m.body)}</p></div>`).join('') : '<p class="mute">Ainda não há mensagens nesta solicitação.</p>'; };
const astPreview = id => { const L = (S.smsgs && S.smsgs[id]) || [], m = L[L.length - 1]; return m ? `<div class="reqdesc"><span class="lbl">Conversa (${L.length}) · última mensagem ${m.author_role === 'staff' ? 'da Astell' : 'do cliente'}, ${astMsgDt(m.created_at)}</span><p>${esc(m.body.length > 180 ? m.body.slice(0, 180) + '…' : m.body)}</p></div>` : ''; };
async function astSend(id) {
  const ta = $('#astmsg'), body = (ta.value || '').trim(); if (!body) return toast('Escreva a mensagem antes de enviar.', 1);
  const b = document.querySelector('[data-astsend]'); b.disabled = true;
  const { error } = await sb.from('service_messages').insert({ request_id: id, body });
  if (error) { b.disabled = false; return toast('Não foi possível enviar a mensagem: ' + error.message, 1); }
  const r = (S.rows.service_requests || []).find(x => x.id === id), w = $('#astwait');
  if (r && w && w.checked && !['Concluída', 'Encerrada', 'Aguardando informações'].includes(r.status)) { const u = await sb.from('service_requests').update({ status: 'Aguardando informações' }).eq('id', id); if (!u.error) { r.status = 'Aguardando informações'; const pk = $('#modal .pickrow .badge.st'); if (pk) pk.textContent = 'Aguardando informações'; } }
  const { data } = await sb.from('service_messages').select('*').eq('request_id', id).order('created_at'); S.smsgs = S.smsgs || {}; S.smsgs[id] = data || [];
  $('#astthread').innerHTML = astThread(id); ta.value = ''; b.disabled = false; toast('Mensagem enviada ao cliente.'); const th = $('#astthread'); th.scrollTop = th.scrollHeight;
}
function astView(id, note, dt) {   // janela editável da solicitação: situação e urgência trocam pela setinha; o texto da assistência grava no Salvar
  const r = (S.rows.service_requests || []).find(x => x.id === id); if (!r) return;
  if (r.staff_unread) { r.staff_unread = false; sb.from('service_requests').update({ staff_unread: false }).eq('id', id).then(() => {}); }
  modal('Assistência — ' + r.protocol, `<p class="mute">${esc(r.category || '')} · Residência: <b>${esc(resName(r.residence_id))}</b></p><div class="pickrow"><span class="pk"><span class="mute">Situação</span>${astStPick(r)}</span><span class="pk"><span class="mute">Urgência</span>${astUrPick(r)}</span></div><p class="mute meta">Local: ${esc(r.place || '—')}</p><div class="reqdesc"><span class="lbl">O que o cliente descreveu</span><p>${esc(r.description || '—')}</p></div><p class="mute">Contato: ${esc(r.contact_time || '—')} · aberta em ${fmt(r.created_at)}</p><label>Assistência que será feita (o cliente vê esta informação)<textarea name="staff_note" rows="6" placeholder="Descreva a assistência que será realizada, prazos e orientações.">${esc(note != null ? note : (r.staff_note || ''))}</textarea></label>${dateField('scheduled_for', 'Data prevista do atendimento (aparece no cronograma do cliente)', dt != null ? dt : (r.scheduled_for || ''), false)}<div class="astchat"><span class="lbl">Conversa com o cliente</span><div id="astthread">${astThread(r.id)}</div><label>Nova mensagem para o cliente<textarea name="msg_body" id="astmsg" rows="3" maxlength="2000" placeholder="Escreva uma pergunta ou orientação. O cliente recebe um aviso no sininho e pode responder no próprio card."></textarea></label><label class="astwait"><input type="checkbox" id="astwait" checked> Marcar como “Aguardando informações”</label><button type="button" class="btn2" data-astsend="${r.id}">Enviar mensagem</button><p class="mute">A mensagem é enviada na hora, sem precisar tocar em Salvar.</p></div>`, `data-form="ast" data-id="${r.id}" data-rid="${r.residence_id}"`, 'Salvar');
}
async function listPage(k) {
  const c = T[k], cat = k === 'building_items' && S.cat ? BCATS[S.cat] : null;
  await loadOwners();
  let qy = scoped(sb.from(k).select('*')); if (cat) qy = qy.eq('category', cat[2]);
  const { data, error } = await qy.order('created_at', { ascending: false });
  if (error) throw error; S.rows[k] = data; S.stMode = k === 'warranties' ? WST : null;
  const im = {};
  if (k === 'maintenance_tasks') {   // inspeção concluída que ficou próxima do vencimento (ou vencida) volta sozinha para Pendente
    const volta = data.filter(r => r.status === 'Concluída' && effSt(r) === 'Pendente'); volta.forEach(r => { r.status = 'Pendente'; });
    if (volta.length) await Promise.all(volta.map(r => sb.from('maintenance_tasks').update({ status: 'Pendente' }).eq('id', r.id)));
  }
  if (k === 'maintenance_tasks') { const { data: ii } = await scoped(sb.from('images').select('url,ref_id').eq('kind', 'maintenance')).order('created_at'); (ii || []).forEach(x => (im[x.ref_id] = im[x.ref_id] || []).push(x)); }
  setItems({ mlist: data.map(r => {
    const raw = c.row(r), i = raw.indexOf('</b>') + 4;
    return { st: k === 'maintenance_tasks' ? (ST[r.status] ? r.status : 'Pendente') : k === 'warranties' ? wState(r)[0] : undefined, vg: k === 'maintenance_tasks' ? (mInfo(r) || { s: '' }).s || '' : undefined, hay: hayOf(r.residence_id, TITLE[k](r)), html: `<div class="card">${raw.slice(0, i)}${metaHtml(r.residence_id)}${raw.slice(i)}${hid(r)}${acts(`<button class="link" data-edit="${k}:${r.id}">Editar</button>`, `<button class="link" data-copy="${k}:${r.id}">Copiar</button>`, 'visible' in r && visBtn(k, r), `<button class="link danger" data-del="${k}:${r.id}">Excluir</button>`)}${EM[k] ? emBtns(k, r, (im[r.id] || []).length) : ''}</div>` };
  }) });
  view.innerHTML = head(cat ? cat[0] : c.label, k, cat ? bldTrail() : undefined) + (k === 'maintenance_tasks' || k === 'warranties' ? `<div class="stbar" id="stbar" role="group" aria-label="Filtrar por situação">${stBarInner()}</div>` : '') + (k === 'maintenance_tasks' ? `<div class="stbar" id="vgbar" role="group" aria-label="Filtrar por vigência">${vgBarInner()}</div>` : '') + SHELL + (c.note ? `<p class="notice">${c.note}</p>` : '');
  paintItems();
}

// ---------- Planta técnica: imagem da planta (com pontos), PDFs e arquivos 3D
const PL_3D = ['glb', 'gltf', 'obj', 'stl', 'fbx', '3ds', 'dae', 'skp', 'ifc', 'rvt', 'step', 'stp', '3dm', 'blend'];
const PL_VIEW = ['glb', 'gltf'];   // formatos que o navegador mostra (visualizador 3D); os demais podem ser baixados
const plExt = n => (String(n).split('.').pop() || '').toLowerCase();
const plKind = x => x.type === 'application/pdf' || plExt(x.name) === 'pdf' ? 'pdf' : null;   // 3D novo só em Construção › Estrutura (3D antigos continuam visíveis)
const plKind2 = x => /^image\//.test(x.type) ? 'image' : /^video\//.test(x.type) ? 'video' : plKind(x);
const plSize = n => n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const plFormBody = (row, pre) => { const v = row || pre || {}; return `<label>Título<input name="title" value="${esc(v.title || '')}" required></label>` +
  `<label>Descrição (opcional)<textarea name="description" rows="3">${esc(v.description || '')}</textarea></label>` +
  (row ? `<div class="field"><span class="lbl">Arquivos atuais</span><ul class="curfiles">${(row.files || []).map((x, i) => `<li><span class="fname">${esc(mediaItemLabel(x))}</span><label class="chk"><input type="checkbox" name="rm_files" value="${i}"> remover</label></li>`).join('') || '<li class="mute">Nenhum arquivo.</li>'}</ul></div>` : '') +
  `<label>${row ? 'Adicionar mais arquivos' : 'Arquivos'} (PDFs, imagens e vídeos; pode escolher vários)<input name="files" type="file" accept="application/pdf,.pdf,image/*,video/*" multiple></label>` +
  `<p class="mute">PDF até 25 MB, imagens até 10 MB e vídeos até 100 MB.</p>`; };
function openPlEdit(row) { modal('Editar planta técnica', `<p class="mute">Residência: <b>${esc(resName(row.residence_id))}</b></p>` + plFormBody(row), `data-form="edit:pl" data-id="${row.id}" data-rid="${row.residence_id}"`, 'Salvar alterações'); }
async function savePl(f, o, op) {
  const picked = [...f.elements.files.files], store = sb.storage.from('documents'), row = op === 'edit' ? S.curPlan : null;
  for (const x of picked) { const t = plKind2(x); if (!t) return { error: { message: `"${x.name}" não é PDF, imagem nem vídeo.` } }; const mx = t === 'video' ? 100 : t === 'pdf' ? 25 : 10; if (x.size > mx * 1048576) return { error: { message: `"${x.name}" é maior que ${mx} MB.` } }; if ((t === 'image' || t === 'video') && !CLOUD_OK) return { error: { message: 'Imagens e vídeos precisam do Cloudinary configurado.' } }; }
  const rid = op === 'add' ? o.residence_id : row.residence_id, rm = [...f.querySelectorAll('[name=rm_files]:checked')].map(i => +i.value), old = (row && row.files) || [];
  const keep = old.filter((x, i) => !rm.includes(i)); if (!f.dataset.iscopy && !picked.length && !(row && row.path) && !keep.length) return { error: { message: 'Envie ao menos um arquivo (PDF, imagem ou vídeo).' } };
  const up = [], safe = n => n.replace(/[^\w.-]/g, '_'), sent = [], res = S.res.find(x => x.id === rid), folder = 'astell-home/' + String(res ? res.code : 'sem-codigo').replace(/[^\w-]/g, '_') + '/plantas';
  const undo = () => sent.length ? store.remove(sent) : null;
  try {
    for (let i = 0; i < picked.length; i++) {
      const x = picked[i], t = plKind2(x); toast(`Enviando arquivo ${i + 1} de ${picked.length}…`);
      if (t === 'pdf' || t === '3d') { const path = `${rid}/plantas/${Date.now()}_${i}_${safe(x.name)}`, r = await store.upload(path, x, { contentType: t === 'pdf' ? 'application/pdf' : plExt(x.name) === 'glb' ? 'model/gltf-binary' : 'application/octet-stream' }); if (r.error) throw r.error; sent.push(path); up.push({ path, type: t, name: x.name, size: x.size }); }
      else { const j = await cldPost(x, folder); up.push({ url: j.secure_url, type: t, name: x.name, size: x.size, public_id: j.public_id }); }
    }
  } catch (e) { await undo(); return { error: e }; }
  const desc = (o.description || '').trim() || null;
  if (op === 'add') { const r = await sb.from('floorplans').insert({ residence_id: rid, title: o.title, description: desc, path: null, files: up }); if (r.error) await undo(); return r; }
  const r = await sb.from('floorplans').update({ title: o.title, description: desc, files: [...keep, ...up] }).eq('id', row.id);
  if (r.error) await undo(); else { const gone = old.filter((x, i) => rm.includes(i)).map(x => x.path).filter(Boolean); if (gone.length) await store.remove(gone); }
  return r;
}
const MV_SRC = 'https://cdn.jsdelivr.net/npm/@google/model-viewer@3.5.0/dist/model-viewer.min.js';
function loadMV() { if (window.__mvLoading) return; window.__mvLoading = true; const sc = document.createElement('script'); sc.type = 'module'; sc.src = MV_SRC; sc.onerror = () => document.querySelectorAll('.mvfail').forEach(e => { e.hidden = false; }); document.head.appendChild(sc); }
const plFileBlock = (x, url) => {
  const view3d = x.type === '3d' && PL_VIEW.includes(plExt(x.name));
  const head = `<div class="pfhead"><b>${x.type === 'pdf' ? 'PDF' : '3D'} · ${esc(x.name)}</b><span class="mute">${plSize(x.size || 0)}</span></div>`;
  const btns = acts(x.type === 'pdf' ? `<button type="button" class="link" data-open="${esc(x.path)}">Abrir em outra aba</button>` : '', `<button type="button" class="link" data-dl="${esc(x.path)}|${esc(x.name)}">Baixar</button>`);
  const body = x.type === 'pdf' ? (url ? `<details class="pdfview"><summary>Visualizar aqui</summary><iframe title="${esc(x.name)}" src="${esc(url)}" loading="lazy"></iframe></details>` : '')
    : view3d ? (url ? `<div class="mvbox"><model-viewer src="${esc(url)}" alt="${esc(x.name)}" camera-controls touch-action="pan-y" shadow-intensity="1" auto-rotate></model-viewer><p class="notice mvfail" hidden>Não foi possível abrir o visualizador 3D. Use “Baixar”.</p></div>` : '')
    : `<p class="mute">Este formato (${esc(plExt(x.name).toUpperCase())}) não abre no navegador. Use “Baixar” e abra no programa próprio.</p>`;
  return `<div class="card pfile">${head}${body}${btns}</div>`;
};
async function limparImagensPlantas() {   // remove de vez as imagens principais antigas (e os pontos marcados nelas)
  if (S.plClean) return; S.plClean = true;
  const { data } = await sb.from('floorplans').select('id,path').not('path', 'is', null); if (!data || !data.length) return;
  const paths = [];
  for (const p of data) { await sb.from('plan_points').delete().eq('floorplan_id', p.id); const r = await sb.from('floorplans').update({ path: null }).eq('id', p.id); if (!r.error) paths.push(p.path); }
  if (paths.length) await sb.storage.from('documents').remove(paths);
}
async function plantaDetail(id) {
  await loadOwners(); await limparImagensPlantas();
  const { data: fp } = await sb.from('floorplans').select('*').eq('id', id), cur = (fp || [])[0];
  const ptr = S.scope ? [['Painel', '#res'], ['Residências', '#res'], [resName(S.scope), '#res/' + S.scope], ['Plantas Técnicas', '#res/' + S.scope + '/pl']] : [['Painel', '#res'], ['Planta técnica', '#pl']];   // dentro da residência a trilha e o "voltar" continuam nela
  if (!cur) { view.innerHTML = crumbs([...ptr, ['Não encontrada']]) + '<p class="empty">Planta não encontrada.</p>'; return; }
  S.curPlan = cur;
  const files = cur.files || [], [{ data: u }, { data: pts }, ...urls] = await Promise.all([cur.path ? sb.storage.from('documents').createSignedUrl(cur.path, 3600) : Promise.resolve({ data: null }), cur.path ? sb.from('plan_points').select('*').eq('floorplan_id', id).order('created_at') : Promise.resolve({ data: [] }), ...files.map(x => x.path ? sb.storage.from('documents').createSignedUrl(x.path, 3600) : Promise.resolve({ data: null }))]);
  view.innerHTML = crumbs([...ptr, [cur.title]]) + `<div class="pagehead"><div><h2>${esc(cur.title)}</h2>${metaHtml(cur.residence_id)}${cur.description ? `<p class="mute">${esc(cur.description)}</p>` : ''}</div></div>` +
    acts(`<button class="link" data-pledit="${cur.id}">Editar</button>`, `<button class="link" data-copy="pl:${cur.id}">Copiar</button>`, `<button class="link danger" data-delplan="${cur.id}">Excluir esta planta</button>`) + emBtns('floorplans', cur) +
    (files.some(x => x.type === 'image' || x.type === 'video') ? `<h3>Imagens e vídeos</h3>${bldThumbs({ id: cur.id, media: files }, 'pm', true).replace(/data-bm="pm\|[^|]*\|/g, 'data-pm="')}` : '') +
    (files.some(x => x.type === 'pdf' || x.type === '3d') ? `<h3>Arquivos (PDF${files.some(x => x.type === '3d') ? ' e 3D' : ''})</h3>${files.map((x, i) => x.type === 'pdf' || x.type === '3d' ? plFileBlock(x, urls[i] && urls[i].data ? urls[i].data.signedUrl : '') : '').join('')}` : '') +
    '';
  if (files.some(x => x.type === '3d' && PL_VIEW.includes(plExt(x.name)))) { loadMV(); view.querySelectorAll('model-viewer').forEach(m => m.addEventListener('error', () => { const p = m.parentElement.querySelector('.mvfail'); if (p) p.hidden = false; })); }
}

// ---------- Documentos: seis pastas (cards). "Documentos gerais" é o que já existia; as outras cinco aceitam vários PDFs e imagens, com data
const DOC_FILE_MAX = 25;   // MB por arquivo
const DCATS = {
  geral: { l: 'Documentos gerais', i: 'doc' },
  pref: { l: 'Prefeitura', i: 'prefeitura', kind: 'prefeitura', f: [
    ['tipo', 'Tipo de documento', ['Alvará de construção', 'Habite-se', 'Alvará de reforma', 'Certidão de regularização', 'Averbação', 'Taxas e tributos', 'Licença ambiental', 'Outros']],
    ['processo', 'Nº do protocolo / processo'], ['orgao', 'Órgão ou setor emissor'], ['validade', 'Validade', 'date'],
    ['situacao', 'Situação', ['Em análise', 'Aprovado', 'Pendente de exigências', 'Indeferido', 'Arquivado']]] },
  banc: { l: 'Bancos', i: 'banco', kind: 'bancos', f: [
    ['instituicao', 'Banco / instituição financeira'],
    ['tipo', 'Tipo de documento', ['Contrato de financiamento', 'Avaliação do imóvel', 'Liberação / medição de parcela', 'Seguro', 'Certidão', 'Comprovante', 'Outros']],
    ['contrato', 'Nº do contrato'], ['valor', 'Valor (R$)'], ['vencimento', 'Vencimento / validade', 'date']] },
  cons: { l: 'Construtoras', i: 'capacete', kind: 'construtoras', f: [
    ['empresa', 'Construtora / empresa'], ['cnpj', 'CNPJ'],
    ['tipo', 'Tipo de documento', ['Contrato', 'ART / RRT', 'Orçamento', 'Medição', 'Cronograma', 'Diário de obra', 'Nota fiscal', 'Laudo', 'Outros']],
    ['responsavel', 'Responsável técnico'], ['numero', 'Nº do contrato / ART'], ['valor', 'Valor (R$)']] },
  plan: { l: 'Plantas Técnicas', i: 'regua', kind: 'plantas', f: [
    ['disciplina', 'Disciplina', ['Arquitetônica', 'Estrutural', 'Elétrica', 'Hidráulica', 'Sanitária', 'Gás', 'Climatização', 'Fundação', 'Cobertura', 'Outras']],
    ['prancha', 'Nº da prancha'], ['revisao', 'Revisão'], ['escala', 'Escala (ex.: 1:50)'], ['projetista', 'Projetista / responsável']] },
  arq: { l: 'Arquitetura', i: 'compasso', kind: 'arquitetura', f: [
    ['tipo', 'Tipo de documento', ['Projeto arquitetônico', 'Projeto legal', 'Projeto executivo', 'Memorial descritivo', 'Estudo preliminar', 'Detalhamento', 'Imagens 3D / maquete', 'Outros']],
    ['etapa', 'Etapa', ['Estudo preliminar', 'Anteprojeto', 'Projeto legal', 'Projeto executivo', 'Obra', 'Como construído']],
    ['escritorio', 'Escritório / arquiteto responsável'], ['registro', 'Nº do CAU / RRT'], ['versao', 'Versão / revisão']] },
};
const dcLabel = kind => (Object.values(DCATS).find(c => c.kind === kind) || { l: kind }).l;
const dcTrail = c => S.scope ? [['Painel', '#res'], ['Residências', '#res'], [resName(S.scope), '#res/' + S.scope], ['Documentos', '#res/' + S.scope + '/docs'], [c.l]] : [['Painel', '#res'], ['Documentos', '#docs'], [c.l]];
function docsHub() {   // seis cards (no menu geral e dentro da residência)
  const base = S.scope ? `#res/${S.scope}/docs` : '#docs';
  view.innerHTML = head('Documentos', null) + `<div class="modgrid">${Object.entries(DCATS).map(([k, c]) => `<a class="card rescard modcard" href="${base}/${k}">${ico(IC[c.i])}<b>${c.l}</b></a>`).join('')}</div>`;
}
function openDc(kind, row, cp) {   // cadastro (e edição, ou cópia) de um registro das cinco pastas
  const c = DCATS[kind], src = row || cp, ex = (src && src.extra) || {};
  const v = src ? { title: src.title, doc_date: src.doc_date, notes: src.notes, ...Object.fromEntries(Object.entries(ex).map(([k, x]) => ['x_' + k, x])) } : {};
  const fields = [['title', 'Título'], ['doc_date', 'Data', 'date', true], ...c.f.map(([k, l, t]) => ['x_' + k, l, t || 'text', false]), ['notes', 'Observações', 'textarea', false]];
  const atuais = row ? `<div class="field"><span class="lbl">Arquivos atuais</span><ul class="curfiles">${(row.files || []).map(x => `<li><span class="fname">${esc(x.name)}</span><label class="chk"><input type="checkbox" name="rm_files" value="${esc(x.path)}"> remover</label></li>`).join('') || '<li class="mute">Nenhum arquivo.</li>'}</ul></div>` : '';
  const arq = `<label>${row ? 'Adicionar mais arquivos' : 'Arquivos'} (PDF ou imagens${row ? '' : '; pode escolher vários'})<input name="files" type="file" accept="application/pdf,image/*" multiple ${row || cp ? '' : 'required'}></label><p class="mute">PDF e imagens, até ${DOC_FILE_MAX} MB cada.</p>`;
  modal((row ? 'Editar — ' : cp ? 'Copiar — ' : 'Adicionar — ') + c.l, (cp ? copyNote(cp.title) : '') + (row ? `<p class="mute">Residência: <b>${esc(resName(row.residence_id))}</b></p>` : resField()) + fields.map(f => fld(f, v)).join('') + atuais + arq,
    `data-form="${row ? 'edit' : 'add'}:dc" data-kind="${kind}"${row ? ` data-id="${row.id}" data-rid="${row.residence_id}"` : ''}`, row ? 'Salvar alterações' : cp ? 'Salvar cópia' : 'Salvar');
  if (cp) pickCopyRes(cp.residence_id);
}
async function dcList(key) {
  const c = DCATS[key]; await loadOwners();
  const { data, error } = await scoped(sb.from('doc_records').select('*').eq('kind', c.kind)).order('doc_date', { ascending: false });
  if (error) { view.innerHTML = head(c.l, null, dcTrail(c)) + '<p class="empty">Rode o schema_v9.sql no Supabase para habilitar esta pasta.</p>'; return; }
  S.rows.doc_records = data;
  setItems({ mlist: data.map(d => {
    const e = d.extra || {}, lines = c.f.filter(([k]) => e[k]).map(([k, l, t]) => `<span class="mute meta">${l}: ${esc(t === 'date' ? fmt(e[k]) : e[k])}</span>`).join('');
    const files = (d.files || []).map(x => `<button type="button" class="link filelink" data-open="${esc(x.path)}" title="Abrir">${x.type === 'application/pdf' ? 'PDF' : 'Imagem'} · ${esc(x.name)}</button>`).join('');
    return { hay: hayOf(d.residence_id, d.title, ...Object.values(e)), html: `<div class="card"><b>${esc(d.title)}</b>${metaHtml(d.residence_id)}<span class="mute meta">Data: ${fmt(d.doc_date)}</span>${lines}${d.notes ? `<p class="mute">${esc(d.notes)}</p>` : ''}${acts(`<button class="link" data-edit="dc:${d.id}">Editar</button>`, `<button class="link" data-copy="dc:${d.id}">Copiar</button>`, `<button class="link danger" data-deldc="${d.id}">Excluir</button>`)}${emBtns('doc_records', d)}</div>` };
  }) }, { mlist: `Nada cadastrado em ${c.l}. Toque em + para adicionar.` });
  view.innerHTML = head(c.l, 'dc:' + key, dcTrail(c)) + SHELL; paintItems();
}
async function saveDc(f, o, op) {   // envia os arquivos ao Storage e grava o registro; devolve { error } se algo falhar
  const kind = f.dataset.kind, c = DCATS[kind], picked = [...f.files.files], store = sb.storage.from('documents');
  for (const x of picked) {
    if (!(x.type === 'application/pdf' || /^image\//.test(x.type))) return { error: { message: `"${x.name}" não é PDF nem imagem.` } };
    if (x.size > DOC_FILE_MAX * 1048576) return { error: { message: `"${x.name}" é maior que ${DOC_FILE_MAX} MB.` } };
  }
  const rid = op === 'add' ? o.residence_id : f.dataset.rid, extra = {};
  c.f.forEach(([k]) => { if (o['x_' + k]) extra[k] = o['x_' + k]; });
  const base = { title: o.title, doc_date: o.doc_date, notes: o.notes || null, extra };
  const up = [], undo = () => up.length ? store.remove(up.map(x => x.path)) : null;
  try {
    for (let i = 0; i < picked.length; i++) {
      const x = picked[i], path = `${rid}/${c.kind}/${Date.now()}_${i}_${x.name.replace(/[^\w.-]/g, '_')}`;
      const r = await store.upload(path, x, { contentType: x.type }); if (r.error) throw r.error;
      up.push({ path, name: x.name, type: x.type, size: x.size });
    }
  } catch (e) { await undo(); return { error: e }; }
  if (op === 'add') { const r = await sb.from('doc_records').insert({ residence_id: rid, kind: c.kind, ...base, files: up }); if (r.error) await undo(); return r; }
  const row = (S.rows.doc_records || []).find(x => x.id === f.dataset.id) || { files: [] };
  const rm = [...f.querySelectorAll('[name=rm_files]:checked')].map(i => i.value), keep = (row.files || []).filter(x => !rm.includes(x.path));
  if (!keep.length && !up.length) return { error: { message: 'O registro precisa ter ao menos um arquivo.' } };
  const r = await sb.from('doc_records').update({ ...base, files: [...keep, ...up] }).eq('id', f.dataset.id);
  if (r.error) await undo(); else if (rm.length) await store.remove(rm);
  return r;
}
async function docsGeral() {   // a lista que já existia
  await loadOwners();
  const { data } = await scoped(sb.from('documents').select('*')).order('created_at', { ascending: false }); S.rows.documents = data || [];
  setItems({ mlist: (data || []).map(d => ({ hay: hayOf(d.residence_id, d.title), html: `<div class="card"><b>${esc(d.title)}</b>${metaHtml(d.residence_id)}<span class="mute">${esc(d.category)} · v${esc(d.version || '1')} · ${fmt(d.created_at)}</span><p>${esc(d.description)}</p>${hid(d)}${acts(`<button class="link" data-open="${esc(d.path)}">Abrir</button>`, `<button class="link" data-edit="documents:${d.id}">Editar</button>`, `<button class="link" data-copy="documents:${d.id}">Copiar</button>`, visBtn('documents', d), `<button class="link danger" data-deldoc="${d.id}|${esc(d.path)}">Excluir</button>`)}</div>` })) });
  view.innerHTML = head(DCATS.geral.l, 'docs', dcTrail(DCATS.geral)) + SHELL; paintItems();
}

// ---------- Logo (guardada no Cloudinary; o endereço fica em app_settings)
async function loadLogo() {
  try { const { data } = await sb.from('app_settings').select('value').eq('key', 'logo_url').maybeSingle(); S.logo = data && data.value ? data.value : null; } catch (e) { S.logo = null; }
  applyLogo();
}
function applyLogo() {   // troca o texto ASTELL pela logo, mantendo a legenda embaixo
  document.querySelectorAll('.logo').forEach(el => {
    if (el.dataset.orig === undefined) el.dataset.orig = el.innerHTML;
    const sp = (/<span[\s\S]*<\/span>/.exec(el.dataset.orig) || [''])[0];
    el.innerHTML = S.logo ? `<img class="logoimg" src="${esc(cld(S.logo, 360))}" alt="Astell">${sp}` : el.dataset.orig;
  });
}
async function cldPost(file, folder) {
  const fd = new FormData(); fd.append('file', file); fd.append('upload_preset', CLD_PRESET); fd.append('folder', folder);
  const resp = await fetch(`https://api.cloudinary.com/v1_1/${CLD_NAME}/auto/upload`, { method: 'POST', body: fd });
  const j = await resp.json(); if (!resp.ok) throw new Error((j.error && j.error.message) || 'erro no envio'); return j;
}
async function logoPage() {
  view.innerHTML = head('Logo', null) + `<div class="card logocard"><span class="lbl">Logo atual</span><div class="logoprev">${S.logo ? `<img src="${esc(cld(S.logo, 700))}" alt="Logo atual">` : '<span class="mute">Nenhuma logo cadastrada. O sistema mostra o texto ASTELL.</span>'}</div>` +
    (CLOUD_OK ? '<form data-form="logo"><label>Enviar nova logo (PNG, JPG, SVG ou WEBP, até 5 MB)<input name="file" type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" required></label><button>Salvar logo</button></form>' : cloudMissing()) +
    (S.logo ? acts('<button type="button" class="link danger" data-logodel>Remover logo</button>') : '') +
    '<p class="notice">A logo aparece no topo e no menu do painel, no topo do aplicativo do cliente e nos relatórios impressos. Prefira uma imagem com fundo transparente e letras claras, porque o fundo do sistema é escuro. O arquivo antigo continua guardado no Cloudinary.</p></div>';
}

// ---------- Backup (dados em JSON e, opcionalmente, os documentos do Storage dentro de um ZIP)
const BK_TABLES = ['residences', 'client_cpfs', 'cpf_residences', 'documents', 'doc_records', 'warranties', 'maintenance_tasks', 'equipment', 'building_items', 'floorplans', 'plan_points', 'images', 'service_requests', 'history_events', 'contacts', 'qr_codes', 'app_settings'];
const BK_NOORDER = ['cpf_residences', 'app_settings'];
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = u8 => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zipBlob(entries) {   // ZIP simples (sem compressão), nomes em UTF-8; entries = [{ name, data: Uint8Array }]
  const enc = new TextEncoder(), parts = [], cd = [], n = new Date();
  const dt = (((n.getFullYear() - 1980) << 9) | ((n.getMonth() + 1) << 5) | n.getDate()) & 0xFFFF, tm = ((n.getHours() << 11) | (n.getMinutes() << 5) | (n.getSeconds() >> 1)) & 0xFFFF;
  let off = 0, cdLen = 0;
  for (const e of entries) {
    const nm = enc.encode(e.name), crc = crc32(e.data), sz = e.data.length;
    const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(10, tm, true); h.setUint16(12, dt, true); h.setUint32(14, crc, true); h.setUint32(18, sz, true); h.setUint32(22, sz, true); h.setUint16(26, nm.length, true);
    parts.push(h.buffer, nm, e.data);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(12, tm, true); c.setUint16(14, dt, true); c.setUint32(16, crc, true); c.setUint32(20, sz, true); c.setUint32(24, sz, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
    cd.push(c.buffer, nm); off += 30 + nm.length + sz; cdLen += 46 + nm.length;
  }
  const end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true); end.setUint32(12, cdLen, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...cd, end.buffer], { type: 'application/zip' });
}
function saveBlob(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
const todayStr = () => { const n = new Date(); return isoOf(n.getFullYear(), n.getMonth(), n.getDate()); };
async function bkData(withHash, say) {
  const out = {}, missing = [];
  for (const t of BK_TABLES) {
    say(`Lendo os dados: ${t}…`); const rows = [];
    for (let a = 0; ; a += 1000) {
      let q = sb.from(t).select('*'); if (!BK_NOORDER.includes(t)) q = q.order('id');
      const { data, error } = await q.range(a, a + 999);
      if (error) { missing.push(t); break; } rows.push(...data); if (data.length < 1000) break;
    }
    out[t] = rows;
  }
  if (!withHash) (out.client_cpfs || []).forEach(r => { delete r.cpf_hash; });
  return { meta: { sistema: 'Astell Home', gerado_em: new Date().toISOString(), formato: 1, cpf_hash_incluido: !!withHash, tabelas_nao_encontradas: missing }, ...out };
}
const bkPaths = d => [...new Set([...(d.documents || []).map(x => x.path), ...(d.floorplans || []).map(x => x.path), ...(d.floorplans || []).flatMap(x => (x.files || []).map(f => f.path)), ...(d.doc_records || []).flatMap(x => (x.files || []).map(f => f.path)), ...['maintenance_tasks', 'building_items', 'equipment'].flatMap(t => (d[t] || []).flatMap(r => (r.media || []).map(m => m.path)))].filter(Boolean))];
async function runBackup(full, withHash) {
  const msg = $('#bkmsg'), say = t => { msg.textContent = t; }, btns = document.querySelectorAll('[data-bk]'); btns.forEach(b => b.disabled = true);
  try {
    const data = await bkData(withHash, say), json = JSON.stringify(data, null, 1), stamp = todayStr();
    if (!full) saveBlob(new Blob([json], { type: 'application/json' }), `astell-backup-dados-${stamp}.json`);
    else {
      const paths = bkPaths(data), entries = [], falhas = [], enc = new TextEncoder();
      for (let i = 0; i < paths.length; i++) {
        say(`Baixando documentos: ${i + 1} de ${paths.length}…`);
        const { data: blob, error } = await sb.storage.from('documents').download(paths[i]);
        if (error || !blob) { falhas.push(paths[i]); continue; }
        entries.push({ name: 'arquivos/' + paths[i], data: new Uint8Array(await blob.arrayBuffer()) });
      }
      const leia = `ASTELL HOME — BACKUP DE ${stamp}\n\ndados.json: todas as tabelas do sistema.\narquivos/: os documentos guardados no Supabase Storage (PDFs e imagens), com o mesmo caminho gravado nos dados.\nAs imagens e vídeos das residências ficam no Cloudinary: os endereços estão na tabela "images" do dados.json.\n${withHash ? '\nATENÇÃO: este backup contém o identificador protegido dos CPFs. Guarde em local seguro.\n' : '\nOs identificadores protegidos dos CPFs não foram incluídos.\n'}${falhas.length ? '\nArquivos que não puderam ser baixados:\n' + falhas.join('\n') + '\n' : ''}`;
      say('Montando o arquivo ZIP…');
      saveBlob(zipBlob([{ name: 'LEIAME.txt', data: enc.encode(leia) }, { name: 'dados.json', data: enc.encode(json) }, ...entries]), `astell-backup-completo-${stamp}.zip`);
      if (falhas.length) toast(`${falhas.length} arquivo(s) não puderam ser baixados. Veja o LEIAME.txt.`, 1);
    }
    try { localStorage.setItem('astell_last_backup', new Date().toISOString()); } catch (e) { /* ok */ }
    say('Backup gerado. Confira o arquivo baixado.'); toast('Backup gerado.');
    const last = $('#bklast'); if (last) last.textContent = 'Último backup neste navegador: ' + new Date().toLocaleString('pt-BR');
  } catch (e) { say(''); toast('Não foi possível gerar o backup: ' + (e.message || e), 1); }
  btns.forEach(b => b.disabled = false);
}
function backupPage() {
  let last = ''; try { const v = localStorage.getItem('astell_last_backup'); if (v) last = 'Último backup neste navegador: ' + new Date(v).toLocaleString('pt-BR'); } catch (e) { /* ok */ }
  view.innerHTML = head('Backup', null) + `<div class="card"><b>Cópia de segurança</b><p class="mute">Baixa uma cópia de tudo o que está cadastrado: residências, proprietários, documentos, equipamentos, garantias, manutenções, construção, plantas, assistências e configurações.</p>
    <label class="chk"><input type="checkbox" id="bkhash"> Incluir o identificador protegido dos CPFs</label><p class="mute">Necessário para restaurar o acesso dos proprietários. Com ele marcado, o arquivo passa a conter dados sensíveis.</p>
    <div class="acts bkbtns"><button type="button" class="up" data-bk="full">Backup completo (dados + documentos)</button><button type="button" class="ghost2" data-bk="json">Só os dados (JSON)</button></div>
    <p class="mute" id="bkmsg" role="status"></p><p class="mute" id="bklast">${esc(last)}</p></div>
    <p class="notice">O backup completo é um arquivo ZIP com o dados.json e os PDFs e imagens guardados no Supabase. As imagens e os vídeos das residências ficam no Cloudinary, e os endereços deles vão no dados.json. Quanto mais documentos, mais tempo e memória o navegador usa; se ficar pesado, baixe só os dados. Guarde o arquivo em local seguro e faça isso com frequência.</p>`;
}

// ---------- Relatórios (na tela, imprimir/PDF e CSV)
const REPS = {
  res: { l: 'Resumo por residência', date: null },
  gar: { l: 'Garantias', date: 'a data de início da garantia' },
  man: { l: 'Inspeções Preventivas', date: 'a próxima data da inspeção' },
  eq: { l: 'Equipamentos', date: null },
  doc: { l: 'Documentos (todas as pastas)', date: 'a data do documento' },
  ast: { l: 'Assistência técnica', date: 'a data de abertura' },
};
const resFilter = () => '<div class="field combo" data-combo="res"><span class="lbl">Residência (opcional)</span><div class="comboin"><input class="comboq" type="search" placeholder="Todas. Digite para escolher uma" autocomplete="off" role="combobox" aria-expanded="false" aria-label="Pesquisar residência"><input type="hidden" name="residence_id"><ul class="combolist" role="listbox" hidden></ul></div></div>';
const repNote = t => REPS[t].date ? `O período filtra por ${REPS[t].date}. Deixe em branco para incluir tudo.` : 'Este relatório não usa período.';
function reportsPage() {
  const f = S.repf || {};
  view.innerHTML = head('Relatórios', null) + `<form class="card repform" data-form="rep"><label>Tipo de relatório<select name="type">${Object.entries(REPS).map(([k, r]) => `<option value="${k}" ${f.type === k ? 'selected' : ''}>${r.l}</option>`).join('')}</select></label>${resFilter()}<div class="twocol">${dateField('from', 'De', f.from || '')}${dateField('to', 'Até', f.to || '')}</div><p class="mute" id="repnote">${repNote(f.type || 'res')}</p><button>Gerar relatório</button></form><div id="repout"></div>`;
  if (S.rep) repShow();
}
async function repFetch(table, rids, dateCol, from, to) {
  const out = [];
  for (let a = 0; ; a += 1000) {
    let q = sb.from(table).select('*'); if (rids.length) q = q.in('residence_id', rids);
    if (dateCol && from) q = q.gte(dateCol, from); if (dateCol && to) q = q.lte(dateCol, to + (dateCol === 'created_at' ? 'T23:59:59' : ''));
    const { data, error } = await q.order('created_at', { ascending: false }).range(a, a + 999);
    if (error) throw error; out.push(...data); if (data.length < 1000) break;
  }
  return out;
}
async function repBuild(type, rids, from, to) {
  const rn = id => resName(id), own = id => (S.ownersByRes[id] || []).map(o => o.name).join(', ') || '—', br = d => d ? fmt(d) : '—', v = x => x == null || x === '' ? '—' : x;
  const byRes = (a, b) => rn(a.residence_id).localeCompare(rn(b.residence_id), 'pt-BR'), hoje = new Date(), aberta = m => !['Concluída', 'Cancelada'].includes(m.status || 'Pendente');
  if (type === 'res') {
    const rs = S.res.filter(r => !rids.length || rids.includes(r.id)).sort(byName);
    const [dg, dr, eq, ga, ma, as] = await Promise.all(['documents', 'doc_records', 'equipment', 'warranties', 'maintenance_tasks', 'service_requests'].map(t => repFetch(t, rids).catch(() => [])));
    const n = (arr, id, fn = () => true) => arr.filter(x => x.residence_id === id && fn(x)).length;
    return { cols: ['Residência', 'Código', 'Proprietários', 'Documentos', 'Equipamentos', 'Garantias em vigor', 'Inspeções pendentes', 'Inspeções atrasadas', 'Assistências abertas'],
      rows: rs.map(r => [r.name, r.code, own(r.id), n(dg, r.id) + n(dr, r.id), n(eq, r.id), n(ga, r.id, w => wState(w)[0] !== 'Expirada'), n(ma, r.id, aberta), n(ma, r.id, m => aberta(m) && m.next_due && new Date(m.next_due + 'T00:00') < hoje), n(as, r.id, s => !['Concluída', 'Encerrada'].includes(s.status))]) };
  }
  if (type === 'gar') return { group: 5, cols: ['Residência', 'Sistema', 'Cobertura', 'Início', 'Término', 'Situação'], rows: (await repFetch('warranties', rids, 'start_date', from, to)).sort(byRes).map(w => { const [s, , end] = wState(w); return [rn(w.residence_id), v(w.system), v(w.coverage), br(w.start_date), isNaN(end) ? '—' : end.toLocaleDateString('pt-BR'), s]; }) };
  if (type === 'man') return { group: 5, cols: ['Residência', 'Tarefa', 'Sistema', 'Última execução', 'Próxima execução', 'Situação'], rows: (await repFetch('maintenance_tasks', rids, 'next_due', from, to)).sort(byRes).map(m => [rn(m.residence_id), v(m.name), v(m.system), br(m.last_done), br(m.next_due), aberta(m) && m.next_due && new Date(m.next_due + 'T00:00') < hoje ? 'Atrasada' : (m.status || 'Pendente')]) };
  if (type === 'eq') return { group: 2, cols: ['Residência', 'Equipamento', 'Categoria', 'Fabricante', 'Modelo', 'Nº de série', 'Localização', 'Garantia (meses)', 'Fornecedor / loja'], rows: (await repFetch('equipment', rids)).sort(byRes).map(e => [rn(e.residence_id), v(e.name), v(e.category), v(e.maker), v(e.model), v(e.serial), v(e.location), v(e.warranty_months), v(e.supplier)]) };
  if (type === 'ast') return { group: 3, cols: ['Residência', 'Protocolo', 'Categoria', 'Situação', 'Urgência', 'Abertura'], rows: (await repFetch('service_requests', rids, 'created_at', from, to)).sort(byRes).map(a => [rn(a.residence_id), v(a.protocol), v(a.category), v(a.status), v(a.urgency), br(a.created_at)]) };
  const [dg, dr] = await Promise.all([repFetch('documents', rids, 'created_at', from, to), repFetch('doc_records', rids, 'doc_date', from, to).catch(() => [])]);
  return { group: 1, cols: ['Residência', 'Pasta', 'Título', 'Data', 'Arquivos'], rows: [...dg.map(d => ({ r: d.residence_id, row: [rn(d.residence_id), DCATS.geral.l, v(d.title), br(d.created_at), 1] })), ...dr.map(d => ({ r: d.residence_id, row: [rn(d.residence_id), dcLabel(d.kind), v(d.title), br(d.doc_date), (d.files || []).length] }))].sort((a, b) => rn(a.r).localeCompare(rn(b.r), 'pt-BR')).map(x => x.row) };
}
function repSummary(R) {
  if (R.group == null || !R.rows.length) return '';
  const c = {}; R.rows.forEach(r => { c[r[R.group]] = (c[r[R.group]] || 0) + 1; });
  return Object.entries(c).map(([k, n]) => `${k}: ${n}`).join(' · ');
}
const repTable = R => `<div class="tblwrap"><table class="rep"><thead><tr>${R.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${R.rows.map(r => `<tr>${r.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
function repShow() {
  const R = S.rep, out = $('#repout'); if (!out || !R) return;
  const sm = repSummary(R);
  out.innerHTML = `<div class="card repres"><b>${esc(R.title)}</b><span class="mute">${esc(R.scope)} · ${esc(R.period)} · gerado em ${esc(R.when)}</span><span class="mute">${R.rows.length} ${R.rows.length === 1 ? 'linha' : 'linhas'}${sm ? ' · ' + esc(sm) : ''}</span>` +
    (R.rows.length ? acts('<button type="button" class="link" data-reprint>Imprimir / salvar em PDF</button>', '<button type="button" class="link" data-repcsv>Baixar planilha (CSV)</button>') + repTable(R) : '<p class="empty">Nenhum registro encontrado com esses filtros.</p>') + '</div>';
}
async function runReport(f) {
  const o = clean(Object.fromEntries(new FormData(f))), box = f.querySelector('.combo'), txt = box.querySelector('.comboq').value.trim();
  S.repf = { type: o.type, from: o.from || '', to: o.to || '' };
  if (txt && !o.residence_id) return toast('Escolha a residência na lista ou apague o texto do campo.', 1);
  if (o.from && o.to && o.from > o.to) return toast('A data inicial é maior que a final.', 1);
  const out = $('#repout'); out.innerHTML = '<p class="mute">Gerando…</p>';
  try {
    await loadOwners();
    const R = await repBuild(o.type, o.residence_id ? [o.residence_id] : [], o.from, o.to);
    R.title = REPS[o.type].l; R.scope = o.residence_id ? resName(o.residence_id) : 'Todas as residências';
    R.period = REPS[o.type].date ? (o.from || o.to ? `${o.from ? 'de ' + brOf(o.from) : ''} ${o.to ? 'até ' + brOf(o.to) : ''}`.trim() : 'todo o período') : 'sem período'; R.when = new Date().toLocaleString('pt-BR');
    S.rep = R; repShow();
  } catch (e) { S.rep = null; out.innerHTML = '<p class="empty">Não foi possível gerar: ' + esc(e.message || '') + '</p>'; }
}
function repCsv() {
  const R = S.rep; if (!R) return;
  const cell = x => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"';
  const txt = '﻿' + [R.cols, ...R.rows].map(r => r.map(cell).join(';')).join('\r\n');
  saveBlob(new Blob([txt], { type: 'text/csv;charset=utf-8' }), `relatorio-${R.title.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${todayStr()}.csv`);
}
function repPrint() {   // abre uma página própria (clara, para papel) e chama a impressão
  const R = S.rep; if (!R) return;
  const w = window.open('', '_blank'); if (!w) return toast('O navegador bloqueou a janela. Permita pop-ups para este site e tente de novo.', 1);
  const sm = repSummary(R);
  w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(R.title)} — Astell</title><style>body{font:13px/1.4 "Segoe UI",Arial,sans-serif;color:#111;margin:24px}h1{font-size:20px;margin:6px 0 2px}p{margin:2px 0;color:#444}img{max-height:56px;max-width:240px;display:block;margin-bottom:6px}table{border-collapse:collapse;width:100%;margin-top:14px}th,td{border:1px solid #999;padding:5px 7px;text-align:left;vertical-align:top}th{background:#eee}tr{break-inside:avoid}thead{display:table-header-group}@page{margin:14mm}</style></head><body>${S.logo ? `<img src="${esc(cld(S.logo, 400))}" alt="Astell">` : '<b style="letter-spacing:.14em">ASTELL</b>'}<h1>${esc(R.title)}</h1><p>${esc(R.scope)} · ${esc(R.period)} · gerado em ${esc(R.when)}</p><p>${R.rows.length} ${R.rows.length === 1 ? 'linha' : 'linhas'}${sm ? ' · ' + esc(sm) : ''}</p>${repTable(R)}</body></html>`);
  w.document.close(); w.focus(); setTimeout(() => { try { w.print(); } catch (e) { /* o usuário imprime manualmente */ } }, 500);
}

// ---------- Gerador de Orçamentos: orçamento interno (custos, preço, margem) + proposta comercial em PDF
const OB_ST = ['Em elaboração', 'Aguardando aprovação interna', 'Aprovado internamente', 'Enviado ao cliente', 'Em negociação', 'Aprovado pelo cliente', 'Recusado', 'Expirado', 'Cancelado'];
const OB_ST_C = { 'Em elaboração': 'ob-gray', 'Aguardando aprovação interna': 'ob-warn', 'Aprovado internamente': 'ob-blue', 'Enviado ao cliente': 'ob-blue', 'Em negociação': 'ob-warn', 'Aprovado pelo cliente': 'ob-ok', 'Recusado': 'ob-bad', 'Expirado': 'ob-bad', 'Cancelado': 'ob-gray' };
const OB_MOD = ['Estimativa preliminar', 'Pré-orçamento revisado', 'Orçamento definitivo'];
const OB_TIPO = ['Residencial', 'Comercial', 'Industrial', 'Reforma', 'Serviço isolado'];
const OB_PROJ = ['Projeto preliminar', 'Projeto arquitetônico aprovado', 'Projetos executivos disponíveis', 'Projeto ainda em desenvolvimento'];
const OB_PADRAO = ['Simples', 'Médio', 'Alto', 'Premium'];
const OB_UN = ['m²', 'm³', 'm', 'un', 'vb', 'kg', 'h', 'dia', 'mês', 'conjunto'];
const OB_STAGES = ['Preliminares', 'Fundação e Infraestrutura', 'Estrutura', 'Fechamentos', 'Cobertura', 'Forros', 'Instalações', 'Aberturas', 'Impermeabilização', 'Revestimentos', 'Pintura', 'Entrega'];
const OB_STEPS = ['Identificação', 'Projeto', 'Serviços e custos', 'Preço', 'Prazo e pagamento', 'Escopo e textos', 'Revisão e PDF'];
const OB_COMP_T = ['Material', 'Mão de obra', 'Equipamento', 'Outros'];
const OB_CFG0 = {
  company: { name: 'Astell Engenharia', cnpj: '', phone: '', email: '', site: '', city: '', crea: '' },
  pricing: { indirect: 10, contingency: 5, admin: 3, tax: 0, commission: 0, margin: 15 },
  valid_days: 15,
  lists: {
    foundation: ['Sapatas', 'Radier', 'Sapata Rasa Pilar e Viga', 'Blocos de Fundação', 'Vigas de Fundação/Grelha', 'Estacas', 'Estaca Hélice Contínua', 'Estacas Metálicas', 'Estacas de Concreto Pré-Moldadas', 'Estacas de Madeira', 'Tubulões', 'Caixões', 'Fundações Mistas'],
    fechExt: ['Blocos Cerâmicos', 'Bloco de Concreto', 'Tijolo Ecológico', 'Drywall (Gesso Acartonado)', 'Placa Cimentícia', 'Painéis isotérmicos/Termoacústicos (Painel Sanduíche)', 'Compensado Naval', 'EPS de Alta Densidade', 'Placa Cimentícia (10mm)', 'Sistema EIFS'],
    fechInt: ['Blocos Cerâmicos', 'Bloco de Concreto', 'Tijolo Ecológico', 'Drywall (Gesso Acartonado)', 'Compensado Naval (10mm)', 'Isolamento Acústico (Lã Mineral/Vidro)', 'Isolamento Acústico (Lã Mineral/Pet)'],
    cobertura: ['Cerâmica', 'Metálica', 'Termoacústica/Sanduíche'],
    forro: ['Drywall', 'PVC', 'Amadeirado'],
    estrutura: ['Steel Frame', 'Concreto Armado', 'Wood Frame', 'Estrutura Pré-Moldada', 'Aço Laminado'],
    spec: ['Material e Mão de Obra', 'Material', 'Mão de Obra', 'Fornecida pelo Cliente'],
    entrega: ['Limpeza da Casa', 'Limpeza do Terreno', 'Caçambas de Tele-Entulho', 'Vistoria Final com Engenheiro Responsável'],
    linhaTinta: ['Sol e Chuva', 'Acrílica de Fachada', 'Master', 'Decora'],
    massa: ['Massa Corrida', 'Acrílica', 'Niveladora'],
    tpPint: ['Coral Decora', 'Coral Super Lavável', 'Coral Master', 'Coral Rende Muito', 'Coralar'],
    imper: ['Sacada', 'Infraestrutura', 'Banheiros', 'Manta Líquida Acrílica', 'Manta Líquida Emborrachada'],
    revest: ['Azulejos', 'Porcelanato'],
    textura: ['Lisa', 'Projetada', 'Grafiato', 'Rolada', 'Ranhura', 'Efeito Cimento Queimado'],
    instal: ['Elétrica', 'Hidráulica', 'Hidrossanitária', 'Climatização', 'Internet', 'Automação', 'Gás', 'PPCI', 'Luminotécnico'],
    abMatExt: ['Alumínio', 'PVC', 'Madeira', 'Aço/Ferro', 'Fornecido pelo Cliente'],
    abLinha: ['Linha 25/Modular (Econômica)', 'Linha 32/Modular', 'Linha Suprema', 'Linha Gold', 'Linha de Alto Padrão/Minimalistas'],
    abMatInt: ['Linha Pet', 'PVC', 'WPC', 'Madeira', 'MDF', 'MDP', 'Fornecida pelo Cliente'],
    prelim: ['Limpeza do Terreno', 'Roçada e Capinada', 'Demolições', 'Movimentação de Terra', 'Locação da Obra', 'Instalação de Canteiro', 'Tapumes e Fechamento', 'Ligações Provisórias', 'Placa de Identificação', 'Transporte e Mobilização']
  },
  about: 'A Astell Engenharia atua desde o desenvolvimento do projeto até a execução, com foco em engenharia, gestão de processos, qualidade, sustentabilidade e industrialização da construção. Busca entregar obras com maior previsibilidade, menor desperdício e soluções adequadas a cada projeto.',
  intro: 'Esta proposta apresenta o escopo, o investimento e as condições para a execução da sua obra, conforme as informações disponíveis nesta etapa do projeto.',
  guidelines: 'Atendimento técnico e personalizado.\nExecução orientada por planejamento e controle de etapas.\nAplicação do sistema construtivo conforme as especificações técnicas do projeto.\nAcompanhamento e execução sob responsabilidade do engenheiro responsável técnico.',
  compliance: 'Os projetos da Astell são acompanhados por engenheiros com registro no CREA. O sistema Steel Frame segue a ABNT NBR 16970:2022.',
  systems: {
    'Steel Frame': 'O Steel Frame é um sistema construtivo industrializado, formado por perfis de aço galvanizado que compõem a estrutura das paredes, pisos e cobertura. A industrialização reduz desperdícios e prazos, garante precisão dimensional e uma obra mais limpa, com qualidade controlada em cada etapa.',
    'Alvenaria convencional': 'Sistema construtivo tradicional em alvenaria e concreto armado, executado com mão de obra qualificada, controle de materiais e acompanhamento técnico em todas as etapas da obra.',
    'Madeira': 'Sistema construtivo em madeira engenheirada, com estrutura leve, execução rápida e bom desempenho térmico, conforme projeto e especificações técnicas.',
    'Outro': ''
  },
  method: 'Planejamento e projeto|Definição de escopo, quantitativos e especificações antes do início da obra.\nExecução industrializada|Etapas organizadas, com controle de qualidade e redução de desperdícios.\nAcompanhamento técnico|Engenheiro responsável acompanhando a obra do início à entrega.',
  ours: 'Mão de obra e materiais descritos no escopo técnico.\nAcompanhamento e execução pelo engenheiro responsável técnico.\nAplicativo Astell Home para gestão e monitoramento da residência.',
  client: 'Material de pintura (massa corrida, tinta, entre outros).\nPiso, porcelanato e tabuão.\nRevestimentos de parede (azulejos e porcelanatos).\nTomadas e suportes de lâmpadas.\nLouças e metais.\nChuveiros e torneiras elétricas.\nSistema de alarme e internet.\nPaisagismo.',
  excl: 'Desenvolvimento dos projetos e aprovação junto à Prefeitura.\nAprovação do agente financiador, quando aplicável.\nServiços, materiais e instalações não listados no escopo técnico.\nPortas fora do padrão do projeto (ACM, madeira, entre outros).',
  warranty: 'A Astell Engenharia responde pela execução dos serviços contratados nos prazos previstos na legislação e nas normas técnicas aplicáveis. Os termos de garantia de cada sistema e instalação serão entregues ao final da obra, junto ao Manual do Proprietário.',
  adjust: 'Valores válidos pela data-base e prazo de validade desta proposta. Eventuais reajustes seguirão o índice acordado em contrato.',
  closing: 'A Astell Engenharia agradece a oportunidade de apresentar esta proposta. Nosso objetivo é unir engenharia, organização de obra e industrialização para entregar uma execução clara e tecnicamente orientada.'
};
const obNumV = r => (r.number || '') + (r.version > 1 ? ' · v' + r.version : '');
const obFixSt = (d, edit) => {
  d.stages = (d.stages || []).filter(st => !['Acabamentos', 'Gestão e engenharia'].includes(st.name) || (st.items || []).some(it => !obIsBlank(it)));   // etapas descontinuadas: só ficam se tiverem algo preenchido
  (d.stages || []).forEach(st => { if (st.name === 'Fundação') st.name = 'Fundação e Infraestrutura'; if (st.name === 'Esquadrias') st.name = 'Aberturas'; (st.items || []).forEach(it => {
    if (obSubs(st) && !obSubs(st).includes(it.sub)) it.sub = obSubs(st)[0];
    if (it.tp && !it.mat) { it.mat = it.tp; delete it.tp; }
    if (!(it.comp && it.comp.length) && pn(it.cost) > 0) { it.comp = [{ t: 'Outros', d: 'Custo unitário informado', q: '1', p: String(it.cost) }]; it.cost = ''; }
    if (edit) {   // a tela não tem mais Qtd., Unid. nem Qtd. por unid.: embute esses multiplicadores no preço do insumo (o total não muda)
      const qty = pn(it.qty); (it.comp || []).forEach(l => { const m = pn(l.q) * (qty > 0 ? qty : 1); if (m !== 1) l.p = String(r2(m * pn(l.p))).replace('.', ','); l.q = '1'; }); if (qty > 0) it.qty = '1'; } }); });
  d.stages = (d.stages || []).map((st, k) => ({ st, o: OB_STAGES.indexOf(st.name) >= 0 ? OB_STAGES.indexOf(st.name) : 1000 + k })).sort((x, y) => x.o - y.o).map(x => x.st); return d; };
const obClone = o => JSON.parse(JSON.stringify(o));
const obMerge = (a, b) => { const o = obClone(a); Object.entries(b || {}).forEach(([k, v]) => { o[k] = v && typeof v === 'object' && !Array.isArray(v) && typeof a[k] === 'object' ? obMerge(a[k], v) : v; }); return o; };
const pn = v => { if (typeof v === 'number') return isFinite(v) ? v : 0; const s = String(v == null ? '' : v).trim().replace(/[^\d,.-]/g, ''); if (!s) return 0; const t = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : (/^-?\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s); const n = parseFloat(t); return isFinite(n) ? n : 0; };
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const obBrl = n => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const obPct = n => (Math.round(n * 100) / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%';
const obNum = n => Number(n || 0).toLocaleString('pt-BR', { maximumFractionDigits: 3 });
const todayIso = () => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
const addDaysIso = (iso, n) => { const d = new Date(iso + 'T00:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const obLines = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean);
const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const setPath = (o, p, v) => { const ks = p.split('.'); const last = ks.pop(); const t = ks.reduce((a, k) => a[k], o); t[last] = v; };

// ----- cálculo (todas as fórmulas ficam aqui, num só lugar)
const obCompLine = l => r2(pn(l.q) * pn(l.p));
const obUnitCost = it => (it.comp && it.comp.length) ? r2(it.comp.reduce((a, l) => a + obCompLine(l), 0)) : pn(it.cost);
const obItemTotal = it => r2(pn(it.qty) * obUnitCost(it));
const obFc = (s, it) => !!(s.fc && (s.fc.all || (it.sub && s.fc[it.sub])));
const obFcSub = (s, sub) => { const n = norm(s.name); return n === 'aberturas' || n === 'pintura'; };
const obFcTxt = (s, k) => { const n = norm(s.name); return n === 'aberturas' ? `Aberturas ${k === 'Externa' ? 'externas' : 'internas'} — fornecidas pelo cliente` : n === 'pintura' ? `Pintura ${k === 'Externa' ? 'externa' : 'interna'} — fornecida pelo cliente` : `${s.name} — fornecido pelo cliente`; };
const obStageDirect = st => r2((st.items || []).filter(it => !obFc(st, it)).reduce((a, it) => a + obItemTotal(it), 0));
const obStItems = s => (s.items || []).filter(it => !obFc(s, it)).concat(Object.keys(s.fc || {}).filter(k => s.fc[k] && (k === 'all' || (obSubs(s) || []).includes(k))).map(k => ({ desc: obFcTxt(s, k), qty: '1', comp: [] })));
function obCalc(d) {
  const P = d.pricing || {}, direct = r2((d.stages || []).reduce((a, s) => a + obStageDirect(s), 0));
  const fin = pn(P.final) > 0, k = fin ? 0 : 1;   // com "Custo final" informado, ele é o preço da proposta (sem percentuais)
  const indirect = r2(direct * pn(P.indirect) * k / 100), s1 = r2(direct + indirect), cont = r2(s1 * pn(P.contingency) * k / 100), s2 = r2(s1 + cont), adm = r2(s2 * pn(P.admin) * k / 100), cost = r2(s2 + adm);
  const rate = (pn(P.tax) + pn(P.commission) + pn(P.margin)) * k / 100, ok = fin || (rate < 1 && direct > 0), price = fin ? r2(pn(P.final)) : (ok ? r2(cost / (1 - rate)) : 0);
  const tax = r2(price * pn(P.tax) * k / 100), comm = r2(price * pn(P.commission) * k / 100), margin = r2(price - cost - tax - comm);
  const area = pn(d.obra && d.obra.area_built), per_m2 = area > 0 && price ? r2(price / area) : 0, markup = cost > 0 ? (price / cost - 1) * 100 : 0;
  // valor de cada etapa para o cliente: preço proporcional ao custo direto da etapa; a última absorve os centavos
  const act = (d.stages || []).map((s, i) => ({ s, i, dir: obStageDirect(s) })).filter(x => x.dir > 0), sp = {};
  let acc = 0; act.forEach((x, k) => { const v = k === act.length - 1 ? r2(price - acc) : r2(price * x.dir / (direct || 1)); sp[x.i] = v; acc = r2(acc + v); });
  return { direct, indirect, cont, adm, cost, tax, comm, margin, price, per_m2, markup, ok, rate, stagePrice: sp };
}
const obEff = r => (r.status !== 'Aprovado pelo cliente' && r.status !== 'Recusado' && r.status !== 'Cancelado' && r.valid_until && r.valid_until < todayIso() && ['Aprovado internamente', 'Enviado ao cliente', 'Em negociação', 'Aguardando aprovação interna'].includes(r.status)) ? 'Expirado' : r.status;
function obBlank(cfg) {
  const t = todayIso(), P = cfg.pricing, id = crypto.randomUUID();
  return { row: { id, root_id: id, version: 1, number: '', status: 'Em elaboração', modality: OB_MOD[0], isNew: true }, step: 0, dirty: false,
    d: { client: { name: '', doc: '', phone: '', email: '' }, residence_id: '', obra: { title: '', local: '', tipo: OB_TIPO[0], area_built: '', area_useful: '', system: 'Steel Frame', system_text: cfg.systems['Steel Frame'], floors: '1', padrao: OB_PADRAO[1], foundation: '', project_status: OB_PROJ[0], notes: '' },
      issued_on: t, valid_until: addDaysIso(t, cfg.valid_days || 15), responsible: (S.profile && S.profile.name) || '', duration_days: '', model: 'premium', intro: cfg.intro, cover_url: '', refused_reason: '',
      stages: OB_STAGES.map(n => ({ name: n, items: [], ini: '', dur: '' })), pricing: { indirect: P.indirect, contingency: P.contingency, admin: P.admin, tax: P.tax, commission: P.commission, margin: P.margin },
      payment: { entry_pct: '30', schedule: [{ d: 'Entrada na assinatura do contrato', pct: '30' }, { d: 'Medições mensais conforme avanço da obra', pct: '60' }, { d: 'Na entrega da obra', pct: '10' }], adjust: cfg.adjust, notes: '' },
      scope: { ours: cfg.ours, client: cfg.client, excl: cfg.excl }, warranty: cfg.warranty } };
}

// ----- acesso aos dados
async function obCfg() {
  if (S.obCfg) return S.obCfg;
  const { data, error } = await sb.from('budget_settings').select('value').eq('key', 'cfg').maybeSingle();
  if (error) throw new Error('Rode o schema_v38.sql no Supabase para habilitar o Gerador de Orçamentos.');
  S.obCfg = obMerge(OB_CFG0, (data && data.value) || {});
  Object.entries(OB_CFG0.lists).forEach(([k, def]) => { const l = S.obCfg.lists[k] = S.obCfg.lists[k] || []; def.forEach(x => { if (!l.some(y => norm(y) === norm(x))) l.push(x); }); });   // opções novas do sistema entram mesmo que a lista já tenha sido salva
  return S.obCfg;
}
const OB_LIST_COLS = 'id,root_id,version,number,status,modality,client_name,title,total,valid_until,sent_at,approved_at,created_at,updated_at';
function obPayload() {
  const { row, d } = S.ob, c = obCalc(d); const st = row.status;
  const p = { root_id: row.root_id, version: row.version, status: st, modality: row.modality, client_name: d.client.name || null, title: d.obra.title || null, valid_until: d.valid_until || null, residence_id: d.residence_id || null, total: c.price,
    data: JSON.parse(JSON.stringify(d, (k, v) => k.startsWith('_') ? undefined : v)) };
  (p.data.stages || []).forEach(s => { s.items = (s.items || []).filter(it => !obIsBlank(it)); });
  if (st === 'Enviado ao cliente' && !row.sent_at) p.sent_at = new Date().toISOString();
  if (st === 'Aprovado pelo cliente' && !row.approved_at) p.approved_at = new Date().toISOString();
  return p;
}
let obTimer = null;
function obDirty() { if (!S.ob) return; S.ob.dirty = true; const el = $('#obsaved'); if (el) el.textContent = 'Alterações ainda não salvas…'; clearTimeout(obTimer); obTimer = setTimeout(() => obSave(true), 2500); }
async function obSave(silent) {
  clearTimeout(obTimer); const o = S.ob; if (!o || o.saving) return true; o.saving = true;
  try {
    const p = obPayload(); let r;
    if (o.row.isNew) { r = await sb.from('budgets').insert({ id: o.row.id, ...p }).select('number').single(); if (!r.error) { o.row.isNew = false; o.row.number = r.data.number; } }
    else r = await sb.from('budgets').update(p).eq('id', o.row.id);
    if (r.error) { toast('Não foi possível salvar o orçamento: ' + r.error.message, 1); return false; }
    if (p.sent_at) o.row.sent_at = p.sent_at; if (p.approved_at) o.row.approved_at = p.approved_at;
    o.dirty = false; const el = $('#obsaved'); if (el) el.textContent = 'Salvo às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const nb = $('#obnum'); if (nb) nb.textContent = obNumV(o.row);
    obLearn().catch(() => {}); if (!silent) toast('Orçamento salvo.'); return true;
  } finally { o.saving = false; }
}
window.addEventListener('beforeunload', e => { if (S.ob && S.ob.dirty) { e.preventDefault(); e.returnValue = ''; } });

// ----- lista / indicadores
async function obList() {
  const cfg = await obCfg(); void cfg;
  const { data, error } = await sb.from('budgets').select(OB_LIST_COLS).order('created_at', { ascending: false });
  if (error) { view.innerHTML = head('Gerador de Orçamentos', null) + '<p class="empty">Rode o schema_v38.sql no Supabase para habilitar o Gerador de Orçamentos.</p>'; return; }
  const latest = {}; (data || []).forEach(r => { if (!latest[r.root_id] || r.version > latest[r.root_id].version) latest[r.root_id] = r; });
  S.obRows = Object.values(latest).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))); S.obAll = data || [];
  view.innerHTML = obTabs('list') + `<div class="pagehead"><div><h2>Gerador de Orçamentos</h2><p class="mute">Formação de preço e propostas comerciais</p></div></div><a class="newreq" href="#orc/new">+ Novo orçamento</a><div id="obdash"></div><div class="obfilter"><input id="obq" type="search" placeholder="Pesquisar por número, cliente ou obra" autocomplete="off" aria-label="Pesquisar orçamentos"><select id="obst" aria-label="Filtrar por situação"><option value="">Todas as situações</option>${OB_ST.map(s => `<option>${s}</option>`).join('')}</select></div><div id="oblist"></div>`;
  obPaintList();
}
const obTabs = on => `<div class="obtabs" role="tablist">${[['list', 'Orçamentos', '#orc'], ['cat', 'Banco de serviços', '#orc/cat'], ['cfg', 'Configurações', '#orc/cfg']].map(([k, l, h]) => `<a href="${h}" role="tab" aria-selected="${on === k}" class="${on === k ? 'on' : ''}">${l}</a>`).join('')}</div>`;
function obPaintList() {
  const per = S.obPer || 'all', now = new Date(), from = per === 'all' ? '' : new Date(now.getTime() - (per === '30' ? 30 : per === '90' ? 90 : 365) * 864e5).toISOString();
  const inP = S.obRows.filter(r => !from || String(r.created_at) >= from), eff = r => obEff(r);
  const emit = inP.filter(r => r.sent_at || ['Enviado ao cliente', 'Em negociação', 'Aprovado pelo cliente', 'Recusado', 'Expirado'].includes(eff(r))), neg = inP.filter(r => ['Enviado ao cliente', 'Em negociação'].includes(eff(r))), apr = inP.filter(r => eff(r) === 'Aprovado pelo cliente');
  const conv = emit.length ? apr.length / emit.length * 100 : 0, sum = a => a.reduce((s, r) => s + Number(r.total || 0), 0);
  $('#obdash').innerHTML = `<div class="obper"><label>Período <select id="obper"><option value="all">Todo o histórico</option><option value="30">Últimos 30 dias</option><option value="90">Últimos 90 dias</option><option value="365">Últimos 12 meses</option></select></label></div><div class="obkpis"><div class="obkpi"><small>Orçamentos emitidos</small><b>${emit.length}</b><span class="mute">${obBrl(sum(emit))}</span></div><div class="obkpi"><small>Em negociação</small><b>${neg.length}</b><span class="mute">${obBrl(sum(neg))}</span></div><div class="obkpi"><small>Aprovados</small><b>${apr.length}</b><span class="mute">${obBrl(sum(apr))}</span></div><div class="obkpi"><small>Taxa de conversão</small><b>${obPct(conv)}</b><span class="mute">aprovados ÷ emitidos</span></div></div>`;
  $('#obper').value = per;
  const q = norm($('#obq').value || ''), st = $('#obst').value;
  const rows = S.obRows.filter(r => (!st || eff(r) === st) && (!q || norm([r.number, r.client_name, r.title].join(' ')).includes(q)));
  $('#oblist').innerHTML = rows.map(r => { const e = eff(r), vs = S.obAll.filter(x => x.root_id === r.root_id).length;
    return `<div class="card obcard"><div class="obtop"><b>${esc(r.number)}${r.version > 1 ? ` · v${r.version}` : ''}</b><span class="obbadge ${OB_ST_C[e]}">${esc(e)}</span></div><div class="obname">${esc(r.client_name || 'Cliente não informado')}</div><span class="mute meta">${esc(r.title || 'Sem título')} · ${esc(r.modality)}</span><div class="obval">${obBrl(r.total)}</div><span class="mute meta">Validade: ${fmt(r.valid_until)}${vs > 1 ? ` · ${vs} versões` : ''}</span>${acts(`<a class="link" href="#orc/${r.id}">Abrir</a>`, `<button type="button" class="link" data-obpdf="${r.id}|premium">PDF completo</button>`, `<button type="button" class="link" data-obpdf="${r.id}|resumido">PDF resumido</button>`, `<button type="button" class="link" data-obdup="${r.id}">Duplicar</button>`, `<button type="button" class="link danger" data-obdel="${r.root_id}">Excluir</button>`)}</div>`; }).join('') || '<p class="empty">Nenhum orçamento encontrado. Toque em “+ Novo orçamento”.</p>';
}
document.addEventListener('input', e => { if (e.target.id === 'obq' && S.obRows) obPaintList(); });
document.addEventListener('change', e => { if (e.target.id === 'obst' && S.obRows) obPaintList(); if (e.target.id === 'obper' && S.obRows) { S.obPer = e.target.value; obPaintList(); } });

// ----- editor (assistente em 7 etapas)
async function obOpen(id) {
  const cfg = await obCfg(); let o;
  if (id === 'new') o = obBlank(cfg);
  else {
    const { data, error } = await sb.from('budgets').select('*').eq('id', id).single(); if (error || !data) { view.innerHTML = head('Gerador de Orçamentos', null) + '<p class="empty">Orçamento não encontrado.</p>'; return; }
    const d = obMerge(obBlank(cfg).d, data.data || {}); d.stages = (data.data && data.data.stages) || d.stages; obFixSt(d, true); { d.pricing = d.pricing || {}; const c0 = obCalc(d); if (!pn(d.pricing.final) && c0.price > 0) d.pricing.final = c0.price.toFixed(2).replace('.', ','); }
    o = { row: { id: data.id, root_id: data.root_id, version: data.version, number: data.number, status: data.status, modality: data.modality, sent_at: data.sent_at, approved_at: data.approved_at, isNew: false }, d, step: 0, dirty: false };
  }
  await loadOwners().catch(() => {});
  if (S.ob && S.ob.row.id === o.row.id && S.ob.dirty) o = S.ob; S.ob = o; obPaint();
}
const obLocked = () => S.ob.row.status === 'Aprovado pelo cliente';
function obPaint() {
  const o = S.ob, r = o.row, keepY = o._ps === o.step ? window.scrollY : 0; view.classList.add('wide');
  view.innerHTML = crumbs([['Painel', '#res'], ['Gerador de Orçamentos', '#orc'], [r.isNew ? 'Novo orçamento' : obNumV(r)]]) + `<div class="pagehead"><div><h2 id="obnum">${r.isNew ? 'Novo orçamento' : esc(obNumV(r))}</h2><p class="mute" id="obsaved">${r.isNew ? 'Ainda não salvo' : 'Salvo'}</p></div></div>
  <nav class="obsteps" aria-label="Etapas do orçamento">${OB_STEPS.map((s, i) => `<button type="button" class="${i === o.step ? 'on' : ''}${i < o.step ? ' done' : ''}" data-obstep="${i}"><i>${i + 1}</i><span>${s}</span></button>`).join('')}</nav>
  ${obLocked() ? '<p class="notice">Este orçamento foi aprovado pelo cliente e está bloqueado para edição. Para alterar valores ou escopo, crie uma nova versão na última etapa.</p>' : ''}
  <div id="obbody" class="${obLocked() ? 'oblock' : ''}">${obStepHtml()}</div>
  <div class="obnav"><button type="button" class="ghost2" data-obprev ${o.step === 0 ? 'hidden' : ''}>Voltar</button><button type="button" class="obsave" data-obsave>Salvar</button><button type="button" data-obnext ${o.step === OB_STEPS.length - 1 ? 'hidden' : ''}>Avançar</button></div>`;
  const hd = document.querySelector('header'); view.style.setProperty('--obtop', ((hd && hd.offsetHeight) || 56) + 'px');
  const on = view.querySelector('.obsteps .on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
  if (o.step === 3) obBreak(); if (o.step === 4) obGantt(); o._ps = o.step; window.scrollTo(0, keepY);
}
const iv = (p, v, ex = '') => `<input data-ob="${p}" value="${esc(v ?? '')}" ${ex}>`;
const obSelOpts = (list, cur) => list.map(x => `<option${x === cur ? ' selected' : ''}>${esc(x)}</option>`).join('');
function obStepHtml() {
  const o = S.ob, d = o.d, r = o.row, cfg = S.obCfg;
  if (o.step === 0) {
    const owners = (S.owners || []).map(x => x.name).filter(Boolean);
    return `<div class="card obsec"><h3>Cliente e obra</h3>
    <div class="obgrid"><label>Número do orçamento<input value="${esc(r.number || 'Gerado automaticamente ao salvar')}" disabled></label>
    <label>Tipo de orçamento<select data-ob="obra.tipo">${obSelOpts(OB_TIPO, d.obra.tipo)}</select></label>
    <label class="s2">Cliente (nome ou razão social) *<input data-ob="client.name" list="obowners" value="${esc(d.client.name)}" placeholder="Digite ou escolha um proprietário cadastrado" autocomplete="off"><datalist id="obowners">${owners.map(n => `<option value="${esc(n)}">`).join('')}</datalist></label>
    <label>CPF / CNPJ<input data-ob="client.doc" value="${esc(d.client.doc)}"></label><label>Telefone<input data-ob="client.phone" value="${esc(d.client.phone)}" inputmode="tel"></label>
    <label class="s2">E-mail<input data-ob="client.email" type="email" value="${esc(d.client.email)}"></label>
    <label class="s2">Vincular a uma residência cadastrada (opcional)<select data-obres><option value="">Nenhuma</option>${(S.res || []).map(x => `<option value="${x.id}"${x.id === d.residence_id ? ' selected' : ''}>${esc(x.name)} — ${esc(x.code || '')}</option>`).join('')}</select></label>
    <label class="s2">Título da obra *<input data-ob="obra.title" value="${esc(d.obra.title)}" placeholder="Ex.: Ampliação industrial"></label>
    <label class="s2">Local da obra<input data-ob="obra.local" value="${esc(d.obra.local)}" placeholder="Cidade / UF"></label></div></div>
    <div class="card obsec"><h3>Controle do orçamento</h3><div class="obgrid">
    <label>Modalidade<select data-obrow="modality">${obSelOpts(OB_MOD, r.modality)}</select></label>
    <label>Situação<select data-obrow="status">${obSelOpts(OB_ST, r.status)}</select></label>
    <label>Responsável pela elaboração<input data-ob="responsible" value="${esc(d.responsible)}"></label>
    <label>Data de emissão<input type="date" data-ob="issued_on" value="${esc(d.issued_on)}"></label>
    <label>Validade da proposta *<input type="date" data-ob="valid_until" value="${esc(d.valid_until)}"></label></div>
    <p class="mute">Estimativa preliminar: projetos ainda incompletos. Pré-orçamento revisado: projetos mais avançados. Orçamento definitivo: escopo e quantitativos conferidos.</p></div>`;
  }
  if (o.step === 1) return `<div class="card obsec"><h3>Características do projeto</h3><div class="obgrid">
    <label>Área construída (m²)<input data-ob="obra.area_built" inputmode="decimal" value="${esc(d.obra.area_built)}"></label><label>Área útil (m²)<input data-ob="obra.area_useful" inputmode="decimal" value="${esc(d.obra.area_useful)}"></label>
    <label>Sistema construtivo<select data-ob="obra.system" data-obsys>${obSelOpts(Object.keys(cfg.systems), d.obra.system)}</select></label><label>Nº de pavimentos<input data-ob="obra.floors" inputmode="numeric" value="${esc(d.obra.floors)}"></label>
    <label>Padrão de acabamento<select data-ob="obra.padrao">${obSelOpts(OB_PADRAO, d.obra.padrao)}</select></label><label>Tipo de fundação${obCb('foundation', 'obra.foundation', d.obra.foundation, 'Digite ou escolha o tipo')}</label>
    <label class="s2">Situação dos projetos<select data-ob="obra.project_status">${obSelOpts(OB_PROJ, d.obra.project_status)}</select></label>
    <label class="s2">Observações técnicas<textarea data-ob="obra.notes" rows="3">${esc(d.obra.notes)}</textarea></label>
    <label class="s2">Texto do sistema construtivo (aparece na proposta)<textarea data-ob="obra.system_text" rows="5">${esc(d.obra.system_text)}</textarea></label></div></div>`;
  if (o.step === 2) return obServices();
  if (o.step === 3) { const P = d.pricing; return `<div class="card obsec obint"><span class="obtag">USO INTERNO — nunca aparece para o cliente</span><h3>Preço</h3>
    <div class="obgrid"><label>Custo final<input data-ob="pricing.final" data-brl inputmode="numeric" value="${pn(P.final) > 0 ? esc(obBrl(pn(P.final))) : ''}" placeholder="R$ 0,00"></label></div>
    <p class="mute">Digite o valor final da obra. Ele é o <b>Investimento total</b> da proposta e é distribuído entre as etapas proporcionalmente aos custos de cada uma.</p></div><div id="obbreak"></div>`; }
  if (o.step === 4) return `<div class="card obsec"><h3>Prazo de execução</h3><div class="obgrid"><label>Prazo total (dias) *<input data-ob="duration_days" inputmode="numeric" value="${esc(d.duration_days)}" placeholder="Ex.: 210"></label></div>
    <p class="mute">O prazo fica num único campo e é repetido em toda a proposta. Não inclui o desenvolvimento do projeto nem aprovações, salvo se informado nas exclusões.</p>
    <h3>Cronograma físico-financeiro</h3><p class="mute">Informe o início (dia da obra) e a duração de cada etapa. Se o início ficar em branco, a etapa começa quando a anterior termina.</p>
    <div id="obstages">${d.stages.map((s, i) => obStageDirect(s) > 0 ? `<div class="obit obsched"><b>${esc(s.name)}</b><label>Início (dia)<input data-ob="stages.${i}.ini" inputmode="numeric" value="${esc(s.ini)}"></label><label>Duração (dias)<input data-ob="stages.${i}.dur" inputmode="numeric" value="${esc(s.dur)}"></label></div>` : '').join('') || '<p class="empty">Informe serviços na etapa 3 para montar o cronograma.</p>'}</div><div id="obgantt"></div></div>
    <div class="card obsec"><h3>Condições de pagamento</h3><div class="obgrid"><label>Entrada (%)<input data-ob="payment.entry_pct" inputmode="decimal" value="${esc(d.payment.entry_pct)}"></label></div>
    <p class="mute">Cronograma de pagamento (a soma deve fechar 100%). O prazo de pagamento é diferente do prazo de execução, mas deve acompanhá-lo.</p>
    <div id="obpay">${obPayRows()}</div><button type="button" class="ghost2" data-obpayadd>+ Adicionar parcela / medição</button>
    <div class="obgrid"><label class="s2">Reajuste e observações de pagamento<textarea data-ob="payment.adjust" rows="3">${esc(d.payment.adjust)}</textarea></label></div></div>`;
  if (o.step === 5) { obSyncClient(d); return `<div class="card obsec"><h3>Textos da proposta</h3><div class="obgrid">
    <label class="s2">Mensagem de apresentação<textarea data-ob="intro" rows="4">${esc(d.intro)}</textarea></label>
    <label class="s2">Fornecido e executado pela Astell (um item por linha)<textarea data-ob="scope.ours" rows="6">${esc(d.scope.ours)}</textarea></label>
    <label class="s2">Fornecido pelo cliente (um item por linha — o que for marcado como fornecido pelo cliente nos serviços entra aqui automaticamente)<textarea data-ob="scope.client" rows="7">${esc(d.scope.client)}</textarea></label>
    <label class="s2">Não contemplado na proposta (um item por linha)<textarea data-ob="scope.excl" rows="5">${esc(d.scope.excl)}</textarea></label>
    <label class="s2">Garantias e responsabilidades<textarea data-ob="warranty" rows="4">${esc(d.warranty)}</textarea></label></div></div>`; }
  return obReview();
}
const obCb = (list, path, val, ph) => `<div class="obcb"><input data-ob="${path}" data-obcbl="${list}" value="${esc(val ?? '')}" placeholder="${esc(ph || '')}" autocomplete="off"><ul class="obcbl" hidden></ul></div>`;
const obIsPre = s => norm(s.name) === 'preliminares';
const obSubs = s => ({ fechamentos: ['Externo', 'Interno'], aberturas: ['Externa', 'Interna'], pintura: ['Externa', 'Interna'] })[norm(s.name)] || null;
const obStList = (s, it) => norm(s.name) === 'fechamentos' ? (it && it.sub === 'Interno' ? 'fechInt' : 'fechExt') : ({ preliminares: 'prelim', 'fundacao e infraestrutura': 'foundation', fundacao: 'foundation', estrutura: 'estrutura', cobertura: 'cobertura', forros: 'forro', 'instalacoes': 'instal', entrega: 'entrega' })[norm(s.name)];
function obCbShow(inp, all) {
  const ul = inp.nextElementSibling, list = ((S.obCfg && S.obCfg.lists) || {})[inp.dataset.obcbl] || [], q = all ? '' : norm(inp.value.trim()), f = list.filter(x => norm(x).includes(q));
  if (!f.length && inp.dataset.obcbl === 'spec') { ul.hidden = true; return; }
  ul.innerHTML = f.map(x => `<li data-v="${esc(x)}">${esc(x)}</li>`).join('') || `<li class="none">Nenhum tipo cadastrado com isso. “${esc(inp.value.trim())}” será adicionado à lista ao salvar.</li>`; ul.hidden = false;
}
async function obLearn() {   // tipos digitados que ainda não existem entram na lista ao salvar
  const o = S.ob, cfg = S.obCfg; if (!o || !cfg) return; cfg.lists = cfg.lists || {}; let ch = false;
  const add = (k, v) => { v = String(v || '').trim(); if (!v) return; const l = (cfg.lists[k] = cfg.lists[k] || []); if (!l.some(x => norm(x) === norm(v))) { l.push(v); ch = true; } };
  add('foundation', o.d.obra.foundation); o.d.stages.forEach(s => s.items.forEach(it => { const k = obStList(s, it); if (k) add(k, it.desc); const pr = obPrim(s, it); if (pr) add(pr.list, it.mat); if (norm(s.name) === 'pintura') { if (it.sub === 'Externa') add('linhaTinta', it.lt); else add('tpPint', it.tpp); } if (norm(s.name) === 'aberturas') { const ab = obAb(it); add(it.sub === 'Interna' ? 'abMatInt' : 'abMatExt', it.mat); if (ab.linha) { add('abLinha', it.lin); } } }));
  if (ch) await sb.from('budget_settings').upsert({ key: 'cfg', value: cfg, updated_at: new Date().toISOString() });
}
const obStageOk = s => { const its = (s.items || []).filter(it => !obFc(s, it)), fc = Object.values(s.fc || {}).some(Boolean); return (fc || its.some(it => String(it.desc || '').trim())) && its.every(it => String(it.desc || '').trim() || obIsBlank(it)); };
const obAb = it => { const m = norm(it.mat), ext = it.sub !== 'Interna'; return { ext, linha: ext && (m === 'aluminio' || m === 'pvc'), cor: ext && m !== 'fornecido pelo cliente', corInt: !ext && !!m ? (m === 'linha pet' ? 'COR BRANCA' : 'COR INDICADA PELO CLIENTE') : '' }; };
const obPrim = (s, it) => { const n = norm(s.name); return n === 'impermeabilizacao' ? { label: 'Tipo', list: 'imper' } : n === 'revestimentos' ? { label: 'Material', list: 'revest' } : n === 'pintura' ? (it && it.sub === 'Interna' ? { label: 'Massa Corrida', list: 'massa' } : { label: 'Textura', list: 'textura' }) : null; };
const obClientList = d => {   // tudo que foi marcado como "fornecido pelo cliente" durante o preenchimento
  const out = [], add = t => { if (t && !out.some(x => norm(x) === norm(t))) out.push(t); };
  (d.stages || []).forEach(s => {
    const n = norm(s.name), grp = k => n === 'aberturas' ? `Aberturas ${k === 'Externa' ? 'externas' : 'internas'}` : n === 'pintura' ? `Pintura ${k === 'Externa' ? 'externa' : 'interna'}` : s.name;
    Object.keys(s.fc || {}).filter(k => s.fc[k]).forEach(k => add(k === 'all' ? s.name : grp(k)));
    (s.items || []).filter(it => !obFc(s, it)).forEach(it => {
      if (n === 'aberturas' && /^fornecid/.test(norm(it.mat))) add(`${grp(it.sub)} (material fornecido pelo cliente)`);
      else if (norm(it.spec) === 'fornecida pelo cliente' && String(it.desc || '').trim()) add(`${obItemName(it, s)} (fornecido pelo cliente)`);
    });
  });
  return out;
};
const obSyncClient = d => {   // mantém no texto as linhas automáticas atualizadas e preserva o que o usuário digitou
  d.scope = d.scope || {}; const prev = d.scope.client_auto || [], cur = obClientList(d), man = obLines(d.scope.client).filter(l => !prev.some(x => norm(x) === norm(l)) && !cur.some(x => norm(x) === norm(l))), txt = [...cur, ...man].join('\n');
  if (txt !== (d.scope.client || '') || JSON.stringify(prev) !== JSON.stringify(cur)) { d.scope.client = txt; d.scope.client_auto = cur; if (S.ob && S.ob.d === d) S.ob.dirty = true; }
};
const obBlankItem = (s, sub) => ({ desc: '', unit: '', qty: '1', cost: '', spec: '', comp: [], ...(sub ? { sub } : {}) });
const OB_COB = { metalica: ['Material da telha', ['Aço', 'Alumínio', 'Galvalume']], 'termoacustica/sanduiche': ['Núcleo', ['EPS', 'PUR', 'PIR']] };
const obItemName = (it, st) => { const pr = st && obPrim(st, it); let n = pr && it.mat ? `${pr.label}: ${it.mat}` : String(it.desc || '').trim(); if (!n) return n; if (it.sub) n += ` (${it.sub})`; if (pr && norm(st.name) === 'pintura') { const dm = v => String(v ?? '') !== '' ? `${v} demão${+v === 1 ? '' : 's'}` : '', x = it.sub === 'Interna' ? [dm(it.dem) ? `massa: ${dm(it.dem)}` : '', it.tpp ? `Tipo de pintura: ${it.tpp}` : '', dm(it.dem2) ? `pintura: ${dm(it.dem2)}` : ''] : [it.lt ? `Linha de tinta: ${it.lt}` : '', dm(it.dem) ? `fundo preparador + ${dm(it.dem)}` : '']; const y = x.filter(Boolean); if (y.length) n += ' — ' + y.join(', '); } const k = norm(it.desc), o = OB_COB[k] ? [it.o1, k === 'termoacustica/sanduiche' ? it.o2 : ''].filter(Boolean).join(', ') : ''; if (o) n += ' — ' + o; if (st && norm(st.name) === 'aberturas' && (it.sub === 'Externa' || it.sub === 'Interna')) { const ab = obAb(it), x = [ab.linha ? it.lin : '', ab.linha && it.vid ? 'vidro ' + it.vid : '', ab.cor && it.cor ? 'cor ' + it.cor.toLowerCase() : '', ab.corInt ? ab.corInt.toLowerCase() : ''].filter(Boolean); if (x.length) n += ' — ' + x.join(', '); }
  const iso = [it.iso1 ? 'Isolamento Acústico (Lã Mineral/Vidro)' : '', it.iso2 ? 'Isolamento Acústico (Lã Mineral/Pet)' : ''].filter(Boolean); return iso.length ? n + ' + ' + iso.join(' + ') : n; };
const obIsBlank = it => !String(it.desc || '').trim() && !pn(it.cost) && !(it.comp && it.comp.length) && !String(it.spec || '').trim();
const obPayRows = () => S.ob.d.payment.schedule.map((s, i) => `<div class="obit obpayrow"><label class="s2">Descrição<input data-ob="payment.schedule.${i}.d" value="${esc(s.d)}"></label><label>%<input data-ob="payment.schedule.${i}.pct" inputmode="decimal" value="${esc(s.pct)}"></label><button type="button" class="obx" data-obpaydel="${i}" aria-label="Remover">×</button></div>`).join('');
function obServices() {
  const d = S.ob.d, cat = S.obCat || [];
  return `<div class="card obsec obint"><span class="obtag">USO INTERNO — custos não aparecem na proposta</span><h3>Serviços e custos por etapa</h3><p class="mute">Escolha ou digite os serviços de cada etapa. O custo de cada serviço é informado na composição detalhada (materiais, mão de obra e equipamentos).</p></div>` +
    d.stages.map((s, i) => { const opts = cat.filter(c => norm(c.stage) === norm(s.name)), dir = obStageDirect(s);
      const subs = obSubs(s), fcAll = !!(s.fc && s.fc.all); if (!subs && !fcAll && s._open && !s.items.length && !obLocked()) s.items.push(obBlankItem(s));
      return `<details class="card obstage" ${(s._open !== undefined ? s._open : s.items.length > 0) ? 'open' : ''} data-stage="${i}"><summary><span class="obsn">${String(i + 1).padStart(2, '0')}</span><b>${esc(s.name)}</b><span class="obsub obok" data-sum="st${i}">${obStageOk(s) ? '✓' : ''}</span></summary>
      ${norm(s.name) === 'revestimentos' ? `<label class="obchk obfc"><input type="checkbox" data-obsfc="${i}|all"${fcAll ? ' checked' : ''}> FORNECIDO PELO CLIENTE</label>` : ''}
      ${subs ? subs.map(sb2 => { const fc = !!(s.fc && s.fc[sb2]), so = s._sub && s._sub[sb2] !== undefined ? s._sub[sb2] : (fc || s.items.some(it => it.sub === sb2)); if (so && !fc && !s.items.some(it => it.sub === sb2) && !obLocked()) s.items.push(obBlankItem(s, sb2)); return `<details class="obsubd" ${so ? 'open' : ''} data-stage="${i}" data-sub="${sb2}"><summary><b>${sb2}</b></summary>${obFcSub(s, sb2) ? `<label class="obchk obfc"><input type="checkbox" data-obsfc="${i}|${sb2}"${fc ? ' checked' : ''}> FORNECIDO PELO CLIENTE</label>` : ''}${fc ? '' : s.items.map((it, j) => it.sub === sb2 ? obItemHtml(i, j, it) : '').join('')}${fc ? '' : `<div class="obadds"><button type="button" class="obplus" data-obitemadd="${i}" data-sub="${sb2}" aria-label="Adicionar mais um serviço" title="Adicionar mais um serviço">+</button></div>`}</details>`; }).join('') : (fcAll ? '' : s.items.map((it, j) => obItemHtml(i, j, it)).join(''))}
      ${subs || fcAll ? '' : `<div class="obadds">${opts.length && obStList(s) !== 'foundation' && !obPrim(s, {}) ? `<select data-obcatadd="${i}"><option value="">+ Serviço do banco…</option>${opts.map(c => `<option value="${c.id}">${esc(c.name)} (${esc(c.unit)})</option>`).join('')}</select>` : ''}<button type="button" class="obplus" data-obitemadd="${i}" aria-label="Adicionar mais um serviço" title="Adicionar mais um serviço">+</button>${i >= OB_STAGES.length ? `<button type="button" class="link danger" data-obstagedel="${i}">Remover etapa</button>` : ''}</div>`}</details>`; }).join('') +
    `<div class="card obsec"><div class="obgrid"><label class="s2">Nova etapa personalizada<input id="obnewstage" placeholder="Nome da etapa"></label></div><button type="button" class="ghost2" data-obstageadd>+ Adicionar etapa</button></div><datalist id="obun">${OB_UN.map(u => `<option value="${u}">`).join('')}</datalist>`;
}
function obXHtml(p, it, st) {
  if (norm(st.name) !== 'pintura') return '';
  const dem = (k, v) => `<label>Qtd. de demão<input data-ob="${p}.${k}" inputmode="numeric" pattern="[0-9]*" min="0" step="1" value="${esc(v ?? '')}" placeholder="0"></label>`;
  return it.sub === 'Interna'
    ? `<div class="obab">${dem('dem', it.dem)}<span></span><label>Tipo de pintura${obCb('tpPint', p + '.tpp', it.tpp, 'Digite ou escolha')}</label>${dem('dem2', it.dem2)}</div>`
    : `<div class="obab"><label>Linha de tinta${obCb('linhaTinta', p + '.lt', it.lt, 'Digite ou escolha')}</label><div class="obprep"><b>FUNDO PREPARADOR</b>${dem('dem', it.dem)}</div></div>`;
}
function obAbHtml(p, it) {
  const ab = obAb(it), sel = (path, lab, list, cur) => `<label>${lab}<select data-ob="${path}"><option value="">Escolha…</option>${list.map(x => `<option${x === cur ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
  return `<div class="obab">
    ${ab.linha ? `<label>Linha${obCb('abLinha', p + '.lin', it.lin, 'Digite ou escolha a linha')}</label>${sel(p + '.vid', 'Espessura do vidro', ['4mm', '6mm', '8mm', '10mm'], it.vid)}` : ''}
    ${ab.cor ? sel(p + '.cor', 'Cor', ['Preto', 'Branco', 'A Definir pelo Cliente'], it.cor) : ''}
    ${ab.corInt ? `<label>Cor<input value="${ab.corInt}" disabled></label>` : ''}</div>`;
}
function obItemHtml(i, j, it) {
  const p = `stages.${i}.items.${j}`, hasC = it.comp && it.comp.length, st = S.ob.d.stages[i], lk = obStList(st, it), k = norm(it.desc), cob = lk === 'cobertura' ? OB_COB[k] : null;
  const sel = (path, lab, list, cur) => `<label>${lab}<select data-ob="${path}"><option value="">Escolha…</option>${list.map(x => `<option${x === cur ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
  const ab = norm(st.name) === 'aberturas', pr = obPrim(st, it);
  return `<div class="obitem"><div class="obit obit1">${ab ? `<label class="obsv">Material *${obCb(it.sub === 'Interna' ? 'abMatInt' : 'abMatExt', p + '.mat', it.mat, 'Digite ou escolha o material')}</label>` : pr ? `<label class="obsv">${pr.label} *${obCb(pr.list, p + '.mat', it.mat, 'Digite ou escolha')}</label>` : `<label class="obsv">Serviço${lk ? obCb(lk, p + '.desc', it.desc, 'Digite ou escolha o serviço') : `<input data-ob="${p}.desc" value="${esc(it.desc)}" placeholder="Descrição do serviço">`}</label>`}
    <button type="button" class="obx" data-obitemdel="${i}.${j}" aria-label="Remover serviço">×</button></div>
    ${cob ? `<div class="obit obit2">${sel(p + '.o1', cob[0], cob[1], it.o1)}${k === 'termoacustica/sanduiche' ? sel(p + '.o2', 'Espessura', ['20mm', '30mm', '50mm'], it.o2) : ''}</div>` : ''}
    ${norm(st.name) === 'aberturas' ? obAbHtml(p, it) : obXHtml(p, it, st)}
    ${lk === 'forro' ? `<div class="obisos"><label class="obchk"><input type="checkbox" data-obchk="${p}.iso1"${it.iso1 ? ' checked' : ''}> Isolamento Acústico (Lã Mineral/Vidro)</label><label class="obchk"><input type="checkbox" data-obchk="${p}.iso2"${it.iso2 ? ' checked' : ''}> Isolamento Acústico (Lã Mineral/Pet)</label></div>` : ''}
    <details class="obcomp" data-comp="${i}.${j}" ${(it._o !== undefined ? it._o : true) ? 'open' : ''}><summary>Composição detalhada${hasC ? ` (${it.comp.length} insumos)` : ''}</summary>${(it.comp || []).map((l, k) => { const q = `${p}.comp.${k}`; return `<div class="obit obcl"><label>Tipo<select data-ob="${q}.t">${obSelOpts(OB_COMP_T, l.t)}</select></label><label>Insumo<input data-ob="${q}.d" value="${esc(l.d)}"></label><label>Preço (R$)<input data-ob="${q}.p" inputmode="decimal" value="${esc(l.p)}"></label><button type="button" class="obx" data-obcompdel="${i}.${j}.${k}" aria-label="Remover insumo">×</button></div>`; }).join('')}<button type="button" class="ghost2" data-obcompadd="${i}.${j}">+ Adicionar insumo</button></details>
    <label class="obspec">Especificação para a proposta (opcional)${obCb('spec', p + '.spec', it.spec, 'Escolha ou digite')}</label></div>`;
}
function obRefreshSums() {
  const d = S.ob.d; document.querySelectorAll('[data-sum]').forEach(el => {
    const k = el.dataset.sum, set = t => { if (el.tagName === 'INPUT') el.value = t; else el.textContent = t; }, f = n => n.toLocaleString('pt-BR', { minimumFractionDigits: 2 });
    let m; if (k === 'direct') set(obBrl(obCalc(d).direct)); else if ((m = /^st(\d+)$/.exec(k))) set(obStageOk(d.stages[m[1]]) ? '✓' : '');
    else if ((m = /^it(\d+)\.(\d+)$/.exec(k))) { const it = d.stages[m[1]].items[m[2]]; if (it) set(f(obItemTotal(it))); } else if ((m = /^uc(\d+)\.(\d+)$/.exec(k))) { const it = d.stages[m[1]].items[m[2]]; if (it) set(f(obUnitCost(it))); }
  });
}
function obBreak() {
  const el = $('#obbreak'); if (!el) return; const d = S.ob.d, c = obCalc(d);
  el.innerHTML = `<div class="card obsec obint"><table class="obtbl"><tbody><tr><td>Soma dos custos diretos (etapa 3)</td><td class="r">${obBrl(c.direct)}</td></tr><tr><td>Custo final informado</td><td class="r"><b>${obBrl(c.price)}</b></td></tr>${c.price > 0 && c.direct > 0 ? `<tr><td>Diferença sobre os custos diretos</td><td class="r">${obBrl(c.price - c.direct)} (${obPct((c.price / c.direct - 1) * 100)})</td></tr>` : ''}${c.per_m2 ? `<tr><td>Valor por m²</td><td class="r">${obBrl(c.per_m2)}</td></tr>` : ''}</tbody></table>${c.ok ? '' : `<p class="notice">Informe o custo final.</p>`}</div>
  <div class="card obsec"><h3>Valor por etapa na proposta</h3><p class="mute">É o que o cliente enxerga: o preço de venda distribuído proporcionalmente ao custo de cada etapa.</p><table class="obtbl"><tbody>${d.stages.map((s, i) => c.stagePrice[i] != null ? `<tr><td>${esc(s.name)}</td><td class="r">${obBrl(c.stagePrice[i])}</td><td class="r mute">${obPct(c.price ? c.stagePrice[i] / c.price * 100 : 0)}</td></tr>` : '').join('') || '<tr><td class="mute">Sem etapas com valor.</td></tr>'}</tbody></table></div>`;
}
function obPlan(d) {   // início/duração de cada etapa (dias) e prazo total para a barra do cronograma
  let cur = 0; const rows = [];
  d.stages.forEach((s, i) => { if (obStageDirect(s) <= 0) return; const dur = Math.max(0, Math.round(pn(s.dur))), ini = s.ini !== '' && s.ini != null ? Math.max(0, Math.round(pn(s.ini))) : cur; rows.push({ i, name: s.name, ini, dur }); cur = ini + dur; });
  const end = Math.max(0, ...rows.map(r => r.ini + r.dur)); return { rows, total: Math.max(Math.round(pn(d.duration_days)) || 0, end) };
}
function obGantt() {
  const el = $('#obgantt'); if (!el) return; const d = S.ob.d, p = obPlan(d); if (!p.rows.length || !p.total) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="obgantt">${p.rows.map(r => `<div class="ogr"><span>${esc(r.name)}</span><div class="ogt"><i style="left:${r.ini / p.total * 100}%;width:${Math.max(r.dur, 0) / p.total * 100}%"></i></div></div>`).join('')}<small class="mute">Escala: ${p.total} dias</small></div>`;
}

// ----- revisão, versões e ações
function obIssues() {
  const d = S.ob.d, c = obCalc(d), pay = d.payment.schedule.reduce((a, x) => a + pn(x.pct), 0), L = [];
  L.push([!!d.client.name.trim(), 'Cliente informado']); L.push([!!d.obra.title.trim(), 'Título da obra informado']); L.push([!!d.valid_until, 'Validade da proposta definida']);
  L.push([c.direct > 0, 'Ao menos um serviço com custo']); L.push([c.ok && c.price > 0, 'Custo final informado']); L.push([pn(d.duration_days) > 0, 'Prazo de execução informado']); L.push([Math.abs(pay - 100) < 0.01, `Pagamento fecha 100% (hoje: ${obPct(pay)})`]);
  return L;
}
function obReview() {
  const o = S.ob, d = o.d, r = o.row, c = obCalc(d), L = obIssues();
  return `<div class="card obsec"><h3>Conferência</h3><ul class="obcheck">${L.map(([ok, t]) => `<li class="${ok ? 'ok' : 'no'}">${ok ? '✓' : '○'} ${t}</li>`).join('')}</ul></div>
  <div class="card obsec"><h3>Resumo</h3><table class="obtbl"><tbody><tr><td>Cliente</td><td class="r">${esc(d.client.name || '—')}</td></tr><tr><td>Obra</td><td class="r">${esc(d.obra.title || '—')}</td></tr><tr><td>Investimento total</td><td class="r"><b>${obBrl(c.price)}</b></td></tr><tr><td>Prazo</td><td class="r">${esc(d.duration_days || '—')} dias</td></tr><tr><td>Validade</td><td class="r">${fmt(d.valid_until)}</td></tr><tr><td>Modalidade</td><td class="r">${esc(r.modality)}</td></tr></tbody></table>
  <div class="obgrid"><label>Situação<select data-obrow="status">${obSelOpts(OB_ST, r.status)}</select></label>${r.status === 'Recusado' ? `<label class="s2">Motivo da recusa<input data-ob="refused_reason" value="${esc(d.refused_reason)}"></label>` : ''}</div></div>
  <div class="card obsec"><h3>Gerar a proposta em PDF</h3><p class="mute">Abre a proposta pronta para impressão. Na janela que aparece, escolha <b>“Salvar como PDF”</b> como destino.</p>
  <div class="obpdfbtns"><button type="button" data-obpdfcur="premium">PDF completo (proposta premium)</button><button type="button" class="ghost2" data-obpdfcur="resumido">PDF resumido</button></div></div>
  <div class="card obsec"><h3>Versões</h3><div id="obvers"><p class="mute">Carregando…</p></div><div class="acts"><button type="button" class="link" data-obnewver>Criar nova versão</button><button type="button" class="link" data-obdup="${r.id}">Duplicar como novo orçamento</button></div></div>`;
}
async function obVersions() {
  const el = $('#obvers'); if (!el) return; const o = S.ob; if (o.row.isNew) { el.innerHTML = '<p class="mute">Salve o orçamento para registrar versões.</p>'; return; }
  const { data } = await sb.from('budgets').select('id,version,status,total,created_at,data').eq('root_id', o.row.root_id).order('version'); const vs = data || [];
  const sum = v => { const d = v.data || {}; const m = {}; (d.stages || []).forEach(s => { const t = obStageDirect(s); if (t > 0) m[s.name] = { t, items: (s.items || []).map(i => String(i.desc || '').trim()).filter(Boolean) }; }); return m; };
  el.innerHTML = '<ul class="obvers">' + vs.map((v, i) => { const prev = vs[i - 1]; let diff = '';
    if (prev) { const a = sum(prev), b = sum(v), ch = []; Object.keys({ ...a, ...b }).forEach(k => { const x = a[k], y = b[k]; if (!x) ch.push(`+ etapa “${esc(k)}”`); else if (!y) ch.push(`− etapa “${esc(k)}”`); else { if (Math.abs(x.t - y.t) > 0.004) ch.push(`${esc(k)}: custo ${obBrl(x.t)} → ${obBrl(y.t)}`); const add = y.items.filter(t => !x.items.includes(t)), rm = x.items.filter(t => !y.items.includes(t)); if (add.length) ch.push(`${esc(k)}: + ${add.map(esc).join(', ')}`); if (rm.length) ch.push(`${esc(k)}: − ${rm.map(esc).join(', ')}`); } });
      diff = `<small class="mute">Desde a v${prev.version}: preço ${obBrl(prev.total)} → ${obBrl(v.total)} (${v.total - prev.total >= 0 ? '+' : ''}${obBrl(v.total - prev.total)})</small>${ch.length ? `<ul class="obdiff">${ch.map(x => `<li>${x}</li>`).join('')}</ul>` : '<small class="mute"> · sem mudança de serviços</small>'}`; }
    return `<li class="${v.id === o.row.id ? 'cur' : ''}"><b>v${v.version}</b> <span class="obbadge ${OB_ST_C[v.status]}">${esc(v.status)}</span> <span class="mute">${obBrl(v.total)} · ${fmt(v.created_at)}</span>${v.id === o.row.id ? ' <em>(aberta)</em>' : ` <a class="link" href="#orc/${v.id}">Abrir</a>`}${diff}</li>`; }).join('') + '</ul>';
}
async function obNewVersion() {
  if (!await obSaveOk()) return; const o = S.ob;
  const { data: mx } = await sb.from('budgets').select('version').eq('root_id', o.row.root_id).order('version', { ascending: false }).limit(1); const v = ((mx && mx[0] && mx[0].version) || o.row.version) + 1, id = crypto.randomUUID();
  const d = obClone(o.d); d.issued_on = todayIso(); d.refused_reason = '';
  const { error } = await sb.from('budgets').insert({ id, root_id: o.row.root_id, version: v, number: o.row.number, status: 'Em elaboração', modality: o.row.modality, client_name: d.client.name || null, title: d.obra.title || null, valid_until: d.valid_until || null, residence_id: d.residence_id || null, total: obCalc(d).price, data: JSON.parse(JSON.stringify(d, (k, x) => k.startsWith('_') ? undefined : x)) });
  if (error) return toast('Não foi possível criar a nova versão: ' + error.message, 1); S.ob = null; toast(`Versão ${v} criada. A anterior foi mantida.`); location.hash = '#orc/' + id;
}
async function obDuplicate(id) {
  const { data, error } = await sb.from('budgets').select('*').eq('id', id).single(); if (error || !data) return toast('Não foi possível duplicar.', 1);
  const nid = crypto.randomUUID(), d = data.data || {}; d.obra = { ...(d.obra || {}), title: ((d.obra && d.obra.title) || data.title || '') + ' (cópia)' }; d.issued_on = todayIso(); d.refused_reason = '';
  const r = await sb.from('budgets').insert({ id: nid, root_id: nid, version: 1, number: '', status: 'Em elaboração', modality: data.modality, client_name: data.client_name, title: d.obra.title, valid_until: data.valid_until, residence_id: data.residence_id, total: data.total, data: d });
  if (r.error) return toast('Não foi possível duplicar: ' + r.error.message, 1); toast('Orçamento duplicado.'); S.ob = null; location.hash = '#orc/' + nid;
}
async function obSaveOk() { if (!S.ob) return true; return await obSave(true); }
function obGuard() { if (obLocked()) { toast('Orçamento aprovado pelo cliente: crie uma nova versão para editar.', 1); return true; } return false; }
async function obPdfOpen(model, w, row, d) {
  const cfg = await obCfg(), tmp = S.ob; S.ob = { row, d, step: 0 }; const L = obIssues(); S.ob = tmp;
  const bad = L.slice(0, 5).filter(([ok]) => !ok);   // fecha 100% e prazo não bloqueiam; o restante sim
  if (bad.length) { w.close(); return toast('Antes de gerar o PDF: ' + bad.map(x => x[1].toLowerCase()).join('; ') + '.', 1); }
  w.document.open(); w.document.write(obPdfHtml(row, d, model, cfg, S.logo)); w.document.close(); w.focus(); setTimeout(() => { try { w.print(); } catch (e) { /* imprime manualmente */ } }, 900);
}
function obWin() { const w = window.open('', '_blank'); if (!w) { toast('O navegador bloqueou a janela. Permita pop-ups para este site e tente de novo.', 1); return null; } w.document.write('<p style="font:14px sans-serif;padding:20px">Gerando a proposta…</p>'); return w; }

// ----- banco de serviços
async function obCatalog() {
  const { data, error } = await sb.from('budget_catalog').select('*').order('stage').order('name');
  if (error) { view.innerHTML = head('Banco de serviços', null) + '<p class="empty">Rode o schema_v38.sql no Supabase.</p>'; return; }
  S.obCat = data || []; const ed = S.obCatEdit && S.obCat.find(x => x.id === S.obCatEdit) || {};
  view.innerHTML = obTabs('cat') + `<div class="pagehead"><div><h2>Banco de serviços</h2><p class="mute">Serviços e custos unitários reaproveitados nos orçamentos. Cada orçamento guarda a sua própria cópia dos valores.</p></div></div>
  <div class="card obsec"><h3>${ed.id ? 'Editar serviço' : 'Novo serviço'}</h3><div class="obgrid" id="obcatf"><label>Etapa<select id="ocs">${obSelOpts(OB_STAGES, ed.stage || OB_STAGES[0])}</select></label><label>Unidade<input id="ocu" list="obun" value="${esc(ed.unit || 'm²')}"></label><label class="s2">Serviço<input id="ocn" value="${esc(ed.name || '')}" placeholder="Ex.: Montagem de estrutura em Steel Frame"></label><label>Custo unitário (R$)<input id="occ" inputmode="decimal" value="${ed.id ? esc(Number(ed.unit_cost).toLocaleString('pt-BR', { minimumFractionDigits: 2 })) : ''}"></label><label class="s2">Descrição técnica (aparece na proposta)<input id="ocd" value="${esc(ed.description || '')}"></label></div><datalist id="obun">${OB_UN.map(u => `<option value="${u}">`).join('')}</datalist>
  <div class="obpdfbtns"><button type="button" data-occsave="${esc(ed.id || '')}">${ed.id ? 'Salvar alterações' : 'Adicionar ao banco'}</button>${ed.id ? '<button type="button" class="ghost2" data-occcancel>Cancelar</button>' : ''}</div></div>` +
    OB_STAGES.concat([...new Set(S.obCat.map(x => x.stage))].filter(s => !OB_STAGES.includes(s))).map(st => { const l = S.obCat.filter(x => x.stage === st); return l.length ? `<div class="card"><b>${esc(st)}</b>${l.map(x => `<div class="obcatrow"><span><b>${esc(x.name)}</b><small class="mute">${esc(x.unit)} · ${obBrl(x.unit_cost)}${x.description ? ' · ' + esc(x.description) : ''}</small></span><span class="acts"><button type="button" class="link" data-occedit="${x.id}">Editar</button><button type="button" class="link danger" data-occdel="${x.id}">Excluir</button></span></div>`).join('')}</div>` : ''; }).join('') || '<p class="empty">O banco está vazio. Adicione o primeiro serviço acima.</p>';
}

// ----- configurações
async function obSettings() {
  const cfg = await obCfg(), C = cfg.company, P = cfg.pricing, f = (p, l, v, ex = '') => `<label${ex}>${l}<input data-cfg="${p}" value="${esc(v)}"></label>`, t = (p, l, v, n = 3) => `<label class="s2">${l}<textarea data-cfg="${p}" rows="${n}">${esc(v)}</textarea></label>`;
  view.innerHTML = obTabs('cfg') + `<div class="pagehead"><div><h2>Configurações do orçamento</h2><p class="mute">Valores iniciais de cada novo orçamento. Revise com o responsável financeiro e técnico.</p></div></div>
  <div class="card obsec"><h3>Dados da empresa (rodapé e aceite)</h3><div class="obgrid">${f('company.name', 'Nome', C.name)}${f('company.cnpj', 'CNPJ', C.cnpj)}${f('company.phone', 'Telefone', C.phone)}${f('company.email', 'E-mail', C.email)}${f('company.site', 'Site', C.site)}${f('company.city', 'Cidade / UF', C.city)}${f('company.crea', 'Responsável técnico / CREA', C.crea)}</div></div>
  <div class="card obsec obint"><span class="obtag">USO INTERNO</span><h3>Formação de preço — percentuais iniciais</h3><div class="obgrid obg3">${f('pricing.indirect', 'Custos indiretos (%)', P.indirect)}${f('pricing.contingency', 'Contingência (%)', P.contingency)}${f('pricing.admin', 'Despesas comerciais e adm. (%)', P.admin)}${f('pricing.tax', 'Tributos sobre o preço (%)', P.tax)}${f('pricing.commission', 'Comissão (%)', P.commission)}${f('pricing.margin', 'Margem sobre o preço (%)', P.margin)}${f('valid_days', 'Validade padrão (dias)', cfg.valid_days)}</div></div>
  <div class="card obsec"><h3>Textos padrão da proposta</h3><div class="obgrid">${t('intro', 'Mensagem de apresentação', cfg.intro)}${t('about', 'Sobre a Astell', cfg.about)}${t('guidelines', 'Diretrizes (um item por linha)', cfg.guidelines, 4)}${t('compliance', 'Engenharia e conformidade', cfg.compliance)}${t('method', 'Metodologia (“Título|Texto” por linha)', cfg.method, 4)}${t('ours', 'Fornecido pela Astell (um por linha)', cfg.ours, 4)}${t('client', 'Fornecido pelo cliente (um por linha)', cfg.client, 6)}${t('excl', 'Não contemplado (um por linha)', cfg.excl, 4)}${t('warranty', 'Garantias e responsabilidades', cfg.warranty)}${t('adjust', 'Reajuste', cfg.adjust)}${t('closing', 'Encerramento', cfg.closing)}${Object.keys(cfg.systems).map(k => t('systems.' + k, 'Sistema construtivo — ' + k, cfg.systems[k], 4)).join('')}</div></div>
  <div class="obnav"><button type="button" class="obsave" data-obcfgsave>Salvar configurações</button></div>`;
}

// ----- proposta comercial (HTML pronto para imprimir/salvar como PDF)
const obLong = iso => iso ? new Date(iso + 'T00:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
const OB_MOD_NOTE = { 'Estimativa preliminar': 'Esta proposta é uma <b>estimativa preliminar</b>, elaborada com os projetos e quantitativos disponíveis nesta etapa. Valores, quantidades e prazos poderão ser revisados após a definição dos projetos executivos.', 'Pré-orçamento revisado': 'Este é um <b>pré-orçamento revisado</b>: os quantitativos e as composições foram atualizados com base em projetos mais avançados. Ajustes finais poderão ocorrer na definição das especificações.', 'Orçamento definitivo': 'Este é um <b>orçamento definitivo</b>: escopo, quantitativos e condições comerciais definidos para a contratação.' };
const OB_VAL_NOTE = { 'Estimativa preliminar': 'O valor é apresentado como estimativa e poderá sofrer alteração conforme a definição final do projeto. Serviços adicionais ou mudanças de escopo serão formalizados e aprovados antes da execução.', 'Pré-orçamento revisado': 'O valor considera os quantitativos revisados. Mudanças de escopo e serviços adicionais serão formalizados e aprovados antes da execução.', 'Orçamento definitivo': 'O valor corresponde ao escopo contratado. Mudanças de escopo e serviços adicionais serão formalizados e aprovados antes da execução.' };
// identidade visual da capa (azul-marinho + verde, tipografia Montserrat) em folha A5 — usada pela proposta e pelo dossiê
const A5_FONT = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800&display=swap" rel="stylesheet">';
const OB_CSS = `@page{size:148mm 210mm;margin:0}*{box-sizing:border-box}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
:root{--bg:#0a1b2e;--bg2:#10283f;--bg3:#173550;--ln:#24445f;--tx:#e9eff4;--mu:#9db0c0;--gr:#27e07f;--gd:#17a864}
body{margin:0;font:8.4pt/1.5 Montserrat,"Segoe UI",Helvetica,Arial,sans-serif;color:var(--tx);background:#050d17}
.pg{width:148mm;min-height:210mm;padding:12mm 11mm 17mm;position:relative;background:linear-gradient(160deg,#0d2238 0%,#0a1b2e 55%,#081523 100%);page-break-after:always;break-after:page;margin:0 auto;overflow:hidden}.pg:last-child{page-break-after:auto;break-after:auto}
.pg:before{content:"";position:absolute;right:-26mm;top:-20mm;width:70mm;height:70mm;background:linear-gradient(135deg,#ffffff0d,#ffffff00);transform:rotate(45deg);pointer-events:none}
.pg:after{content:"";position:absolute;right:-9mm;bottom:-3mm;width:58mm;height:7mm;background:linear-gradient(90deg,#17a86400,var(--gr));transform:skewX(-42deg);pointer-events:none}
@media screen{.pg{margin:12px auto;box-shadow:0 2px 16px #000b}}
.ph{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--ln);padding-bottom:3mm;margin-bottom:6mm;font-size:6.2pt;color:var(--mu);letter-spacing:.14em;position:relative;z-index:1}.ph b{color:#fff;letter-spacing:.2em;font-size:8pt}.ph img{max-height:18px;max-width:90px}
.pf{position:absolute;left:11mm;right:40mm;bottom:7mm;display:flex;justify-content:space-between;gap:4mm;font-size:6pt;color:var(--mu);letter-spacing:.1em;z-index:1}.pf .pn{color:var(--gr);font-weight:700}
h2{font-size:14.5pt;margin:0 0 4mm;color:#fff;font-weight:700;line-height:1.2;position:relative;z-index:1}h2:before{content:"";display:block;width:13mm;height:.7mm;background:linear-gradient(90deg,var(--gr),transparent);margin-bottom:2.6mm}h2 i{font-style:normal;color:var(--gr)}
h3{font-size:8.6pt;margin:4.5mm 0 1.6mm;color:var(--gr);font-weight:600;letter-spacing:.03em}p{margin:0 0 2.6mm;color:#d4dee6}
.lead{font-size:9pt;color:#e1e9ef}.kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:2.5mm;margin:4mm 0}.kpi{background:var(--bg2);border-left:2px solid var(--gr);border-radius:3px;padding:2.6mm}.kpi b{display:block;font-size:10.5pt;color:#fff;line-height:1.2}.kpi span{font-size:6pt;color:var(--mu);text-transform:uppercase;letter-spacing:.1em}
ul.bl{margin:0 0 3mm;padding:0;list-style:none}ul.bl li{position:relative;padding:1.2mm 0 1.2mm 4.5mm;border-bottom:1px solid var(--ln);color:#d4dee6}ul.bl li:before{content:"";position:absolute;left:0;top:2.6mm;width:1.8mm;height:1.8mm;border-radius:50%;background:var(--gr)}
table{width:100%;border-collapse:collapse}tr{break-inside:avoid}td,th{padding:1.7mm 2mm;vertical-align:top;text-align:left}th{background:var(--bg3);color:var(--gr);font-size:6.4pt;letter-spacing:.12em;text-transform:uppercase}
.kv td:first-child{width:31mm;color:var(--mu);font-size:6.6pt;text-transform:uppercase;letter-spacing:.08em}.kv tr:nth-child(odd){background:var(--bg2)}.r{text-align:right;white-space:nowrap}
.note{background:var(--bg2);border-left:2px solid var(--gr);padding:3mm 3.5mm;border-radius:3px;font-size:8pt;margin:4mm 0;color:#d4dee6}.note b{color:#fff}
.cards3{display:grid;grid-template-columns:repeat(2,1fr);gap:2.5mm;margin:3mm 0}.card3{border:1px solid var(--ln);border-top:2px solid var(--gr);border-radius:3px;padding:2.8mm;background:var(--bg2)}.card3 b{display:block;margin-bottom:1mm;color:#fff;font-size:8pt}.card3 span{font-size:7.4pt;color:var(--mu)}
.stg{margin:0 0 4mm}.stg h3{margin:0;background:var(--bg3);color:#fff;padding:1.8mm 2.4mm;font-size:8pt;border-radius:3px 3px 0 0}.stg h3 i{font-style:normal;color:var(--gr);margin-right:2mm}.stg td{border-bottom:1px solid var(--ln);font-size:8pt}.stg td.n{width:10mm;color:var(--gr);font-weight:700}.stg td.q{width:22mm;text-align:right;color:var(--mu);white-space:nowrap}.stg small{display:block;color:var(--mu)}
.price{background:var(--bg2);border:1px solid var(--ln);border-left:3px solid var(--gr);border-radius:4px;padding:4.5mm 5mm;margin:1mm 0 5mm}.price small{color:var(--gr);letter-spacing:.16em;font-size:6.2pt;font-weight:600}.price b{display:block;font-size:20pt;color:var(--gr);line-height:1.1;margin-top:1mm}.price span{color:var(--mu);font-size:7.2pt}
.inv td{border-bottom:1px solid var(--ln);font-size:8pt}.inv tr.tot td{background:var(--bg3);font-weight:700;border-top:1px solid var(--gr);color:#fff}.mut{color:var(--mu)}
.gt{margin:2mm 0}.gr{display:grid;grid-template-columns:36mm 1fr 25mm;gap:2.5mm;align-items:center;padding:1.3mm 0;border-bottom:1px solid var(--ln);font-size:7.4pt}.gb{height:3.6mm;background:var(--bg3);border-radius:2px;position:relative}.gb i{position:absolute;top:0;bottom:0;background:var(--gr);border-radius:2px}.gax{display:grid;grid-template-columns:36mm 1fr 25mm;gap:2.5mm;font-size:6.2pt;color:var(--mu)}.gax div{display:flex;justify-content:space-between}
.three{display:grid;grid-template-columns:1fr;gap:3mm}.box{border:1px solid var(--ln);border-radius:4px;padding:3mm 3.4mm;font-size:7.8pt;background:var(--bg2)}.box h3{margin:0 0 1.6mm;font-size:8.2pt;color:#fff}.box.g{border-left:3px solid var(--gr)}.box.a{border-left:3px solid #e0a43a}.box.x{border-left:3px solid #7d93a5}.box ul{margin:0;padding-left:4mm}.box li{margin-bottom:1mm;color:#d4dee6}
.sig{display:grid;grid-template-columns:1fr 1fr;gap:9mm;margin-top:16mm}.sig div{border-top:1px solid #6a8196;padding-top:1.6mm;font-size:7.6pt}.sig b{display:block;color:#fff}.sig span{color:var(--mu)}
.cover{padding:0;height:210mm;background:var(--bg)}.cover:before,.cover:after{display:none}.cover img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}.cvfb{position:absolute;left:12mm;top:14mm;right:12mm}.cvfb b{font-size:22pt;letter-spacing:.1em;color:#fff}.cvfb span{display:block;color:var(--gr);letter-spacing:.4em;font-size:8pt}.cvfb h1{margin:26mm 0 0;font-size:24pt;color:#fff;line-height:1.1}
.fr{display:flex;flex-direction:column}.fr .mk{max-height:13mm;max-width:60mm;margin-bottom:12mm;position:relative;z-index:1}.fr .wm{font-size:17pt;font-weight:800;letter-spacing:.1em;margin-bottom:12mm;display:block;color:#fff}.fr .wm small{display:block;font-size:6.5pt;letter-spacing:.4em;color:var(--gr);font-weight:600}
.tag{display:inline-block;background:var(--gr);color:#04231a;font-weight:700;font-size:6.4pt;letter-spacing:.2em;padding:1.4mm 3mm;border-radius:2px;position:relative;z-index:1}.fr .tag{align-self:flex-start}.fr h1{font-size:19pt;line-height:1.15;margin:4mm 0 2mm;color:#fff;position:relative;z-index:1}.fr .cv-sub{font-size:9pt;color:var(--mu);position:relative;z-index:1}.frimg{height:46mm;border-radius:4px;overflow:hidden;margin:7mm 0 5mm;position:relative;z-index:1}.frimg img{width:100%;height:100%;object-fit:cover;display:block}
.cv-meta{display:grid;grid-template-columns:repeat(2,1fr);gap:4mm;border-top:1px solid var(--ln);padding-top:4mm;margin-top:6mm;position:relative;z-index:1}.cv-meta small{display:block;color:var(--gr);font-size:6pt;letter-spacing:.16em;text-transform:uppercase}.cv-meta b{font-size:9pt;color:#fff}
.toc{list-style:none;margin:0;padding:0}.toc li{display:flex;gap:2mm;align-items:baseline;padding:2.2mm 0;border-bottom:1px solid var(--ln);font-size:9pt;position:relative;z-index:1}.toc i{font-style:normal;color:var(--gr);font-weight:700;width:8mm}.toc span{flex:1;color:#fff}.toc em{font-style:normal;color:var(--mu)}
.bar{height:2.4mm;background:var(--bg3);border-radius:2px;position:relative;margin-top:1mm}.bar i{position:absolute;left:0;top:0;bottom:0;background:var(--gr);border-radius:2px}.bar.over i{background:#ff6b6b}
.ph2{display:grid;grid-template-columns:1fr 1fr;gap:2.5mm}.ph2 figure{margin:0;break-inside:avoid}.ph2 img{width:100%;height:36mm;object-fit:cover;border-radius:3px;display:block;background:var(--bg2)}.ph2 figcaption{font-size:6.6pt;color:var(--mu);margin-top:.8mm;min-height:6mm}
.full{margin:2mm 0 3mm;text-align:center;position:relative;z-index:1}.full img{max-width:100%;max-height:130mm;border-radius:3px;border:1px solid var(--ln);background:#fff}
.bi{border-bottom:1px solid var(--ln);padding:2.4mm 0;break-inside:avoid}.bi b{color:#fff;font-size:8.6pt}.bi p{margin:.6mm 0;font-size:7.8pt}.bi img{height:26mm;width:auto;max-width:48%;border-radius:3px;margin:1.4mm 1.4mm 0 0;object-fit:cover}`;


// dossiê em A4: mesma identidade, folha 210x297 mm; o conteúdo é ampliado (zoom) para ocupar a folha maior
const DOS_CSS = OB_CSS + `@page{size:210mm 297mm;margin:0}.pg{width:210mm;min-height:297mm;padding:15mm 15mm 22mm}.pg:not(.cover)>*:not(.pf){zoom:1.3}.pf{left:15mm;right:50mm;bottom:9mm;font-size:7.4pt}.pg:before{width:95mm;height:95mm;right:-36mm;top:-28mm}.pg:after{width:80mm;height:9mm}.cover{padding:0;height:297mm}.cvfb{left:17mm;top:20mm;right:17mm}.cvfb b{font-size:30pt}.cvfb span{font-size:11pt}.cvfb h1{margin-top:36mm;font-size:33pt}`;

// orçamento: páginas alternadas escura (capa) / clara / escura / clara… — marca d'água "A", pílula no topo e rodapé azul-marinho nas claras
const svgA = c => "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 130'%3E%3Cpath d='M12 108 L52 18 L104 126' fill='none' stroke='%23" + c + "' stroke-width='13' stroke-linejoin='round'/%3E%3Crect x='46' y='100' width='80' height='13' fill='%23" + c + "'/%3E%3C/svg%3E\")";
const OB_ALT = `body.alt .pg:before{content:"";position:absolute;right:-26mm;top:30mm;width:104mm;height:112mm;transform:none;background:${svgA('0f2943')} no-repeat center/contain;pointer-events:none;z-index:0}body.alt .cover:before{display:none}body.alt .pg:not(.cover)>*:not(.pf){position:relative;z-index:1}
.fg{display:none}.fg img{max-height:7mm;max-width:34mm;display:block}.fg b{color:#fff;letter-spacing:.2em;font-size:8pt}
body.alt .pg.lt{--bg2:#ffffff;--bg3:#e1e9f1;--ln:#d3deea;--tx:#0d2238;--mu:#5b6f82;--gr:#0c9c53;background:#f2f5f9;color:#0d2238}
body.alt .pg.lt:before{background-image:${svgA('e4eaf1')}}body.alt .pg.lt:after{display:none}
body.alt .pg.lt h2,body.alt .pg.lt h1,body.alt .pg.lt .kpi b,body.alt .pg.lt .card3 b,body.alt .pg.lt .box h3,body.alt .pg.lt .bi b,body.alt .pg.lt .note b,body.alt .pg.lt .sig b,body.alt .pg.lt .cv-meta b,body.alt .pg.lt .toc span,body.alt .pg.lt .inv tr.tot td,body.alt .pg.lt .stg h3{color:#0d2238}
body.alt .pg.lt h2 i,body.alt .pg.lt .stg h3 i{color:#0c9c53}
body.alt .pg.lt p,body.alt .pg.lt .lead,body.alt .pg.lt .note,body.alt .pg.lt .box li,body.alt .pg.lt .box,body.alt .pg.lt td{color:#27394b}
body.alt .pg.lt .mut,body.alt .pg.lt .stg small,body.alt .pg.lt .kv td:first-child{color:#5b6f82}
body.alt .pg.lt td[style*="27e07f"]{color:#0c9c53!important}
body.alt .pg.lt .kpi,body.alt .pg.lt .card3,body.alt .pg.lt .box,body.alt .pg.lt .price,body.alt .pg.lt .note{box-shadow:0 .4mm 1.6mm #0d223812}
body.alt .pg.lt .kv tr:nth-child(odd){background:#fff}body.alt .pg.lt .inv tr.tot td{background:#dbe6f0}body.alt .pg.lt .price b{color:#0c9c53}
body.alt .pg.lt .ph{border-bottom:0;padding-bottom:0;margin-bottom:9mm;justify-content:flex-start}body.alt .pg.lt .ph img,body.alt .pg.lt .ph b{display:none}body.alt .pg.lt .ph span{display:inline-block;background:#27e07f;color:#04231a;font-weight:800;letter-spacing:.2em;font-size:6.4pt;padding:1.6mm 3.6mm;border-radius:6mm}
body.alt .pg.lt.fr .mk,body.alt .pg.lt.fr .wm{background:#0d2a40;padding:3.4mm 4.4mm;border-radius:3mm;box-sizing:content-box}
body.alt .pg.lt .pf{left:0;right:0;bottom:0;height:13mm;padding:0 11mm;align-items:center;background:#0d2a40;color:#9db0c0}body.alt .pg.lt .pf .ft{display:none}body.alt .pg.lt .pf .fg{display:block}body.alt .pg.lt .pf .pn{color:#27e07f;font-size:9pt}
body.alt .pg.lt .tag{background:#27e07f;color:#04231a}`;
const a5Cover = (titulo, img = 'capa-orcamento.jpg') => `<section class="pg cover"><div class="cvfb"><b>ASTELL®</b><span>ENGENHARIA</span><h1>${titulo}</h1></div><img src="${new URL('img/' + img, location.href).href}" alt="Capa" onerror="this.remove()"></section>`;
const alt = h => { let k = 0; return h.replace(/<section class="pg(?=[ "])/g, m => ++k % 2 === 0 ? m + ' lt' : m); };   // páginas pares = tema claro
function obPdfHtml(row, d, model, cfg, logo) {
  obSyncClient(d);
  const C = cfg.company, c = obCalc(d), full = model === 'premium', plan = obPlan(d), num = row.number ? obNumV(row) : 'Rascunho', obra = d.obra, local = obra.local || '';
  const stg = d.stages.map((s, i) => ({ s, i })).filter(x => obStageDirect(x.s) > 0), days = Math.round(pn(d.duration_days)) || plan.total;
  const mark = logo ? `<img class="mk" src="${esc(cld(logo, 500))}" alt="Astell">` : `<span class="wm">ASTELL®<small>ENGENHARIA</small></span>`, small = logo ? `<img src="${esc(cld(logo, 300))}" alt="">` : '<b>ASTELL</b>';
  let pageNo = 2, secN = 0; const pages = [], foot = () => `<div class="pf"><span class="ft">${esc(C.name || 'Astell Engenharia')} · ${esc(num)}</span><span class="fg">${small}</span><span class="pn">${String(pageNo).padStart(2, '0')}</span></div>`;
  const page = (title, inner, k) => { pageNo++; const kk = k ? String(++secN).padStart(2, '0') : ''; return `<section class="pg"><div class="ph">${small}<span>PROPOSTA COMERCIAL · ${esc(num)}</span></div><h2>${kk ? `<i>${kk}</i> | ` : ''}${title}</h2>${inner}${foot()}</section>`; };
  const kv = rows => `<table class="kv"><tbody>${rows.filter(r => r[1] !== '' && r[1] != null).map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table>`;
  const area = pn(obra.area_built), au = pn(obra.area_useful), m2 = n => obNum(n) + ' m²', li = t => obLines(t).map(x => `<li>${esc(x)}</li>`).join('');
  const dados = kv([['Cliente', esc(d.client.name)], ['Obra', esc(obra.title)], ['Tipo de obra', esc(obra.tipo)], ['Local', esc(local)], ['Área construída', area ? m2(area) : ''], ['Área útil', au ? m2(au) : ''], ['Sistema construtivo', esc(obra.system)], ['Pavimentos', esc(obra.floors)], ['Padrão de acabamento', esc(obra.padrao)], ['Tipo de fundação', esc(obra.foundation)], ['Situação dos projetos', esc(obra.project_status)], ['Modalidade', esc(row.modality)]]);
  const kp = `<div class="kpis"><div class="kpi"><b>${area ? m2(area) : '—'}</b><span>Área construída</span></div><div class="kpi"><b>${days ? days + ' dias' : '—'}</b><span>Prazo estimado</span></div><div class="kpi"><b>${esc(obra.system)}</b><span>Sistema construtivo</span></div></div>`;
  // ----- capa
  const cover = a5Cover('Orçamento<br>Proposta Comercial') + `<section class="pg fr">${mark}<span class="tag">PROPOSTA COMERCIAL</span><h1>${esc(obra.title || 'Proposta')}</h1><div class="cv-sub">${esc(d.client.name)}${local ? ' • ' + esc(local) : ''}</div>${d.cover_url ? `<div class="frimg"><img src="${esc(cld(d.cover_url, 1000))}" alt=""></div>` : ''}<div class="cv-meta"><div><small>Proposta</small><b>${esc(num)}</b></div><div><small>Data</small><b>${fmt(d.issued_on)}</b></div><div><small>Validade</small><b>${fmt(d.valid_until)}</b></div><div><small>${area ? 'Área construída' : 'Obra'}</small><b>${area ? m2(area) : esc(obra.tipo)}</b></div></div>${foot()}</section>`;
  // ----- investimento
  const invRows = stg.map(x => `<tr><td>${String(x.i + 1).padStart(2, '0')}</td><td>${esc(x.s.name)}</td><td class="r">${obBrl(c.stagePrice[x.i])}</td><td class="r mut">${obPct(c.price ? c.stagePrice[x.i] / c.price * 100 : 0)}</td></tr>`);
  const priceBlk = `<div class="price"><small>INVESTIMENTO TOTAL${row.modality === 'Estimativa preliminar' ? ' ESTIMADO' : ''}</small><b>${obBrl(c.price)}</b><span>${c.per_m2 ? obBrl(c.per_m2) + ' por m² construído · ' : ''}${days ? 'prazo de ' + days + ' dias · ' : ''}data-base ${fmt(d.issued_on)}</span></div>`;
  const packBy = (arr, wf, first, rest) => { const o = []; let cur = [], w = 0; arr.forEach(x => { const wx = wf(x); if (cur.length && w + wx > (o.length ? rest : first)) { o.push(cur); cur = []; w = 0; } cur.push(x); w += wx; }); if (cur.length) o.push(cur); return o; };
  const invChunks = packBy(invRows, () => 7.2, 150, 150), invTbl = (ch, last) => `<table class="inv"><thead><tr><th style="width:12mm">Etapa</th><th>Descrição</th><th class="r">Valor</th><th class="r">%</th></tr></thead><tbody>${ch.join('')}${last ? `<tr class="tot"><td></td><td>Total</td><td class="r">${obBrl(c.price)}</td><td class="r">100%</td></tr>` : ''}</tbody></table>`;
  const invest = priceBlk + `<h3>Condição do valor</h3><p>${OB_VAL_NOTE[row.modality]}</p>`, invPages = () => invChunks.map((ch, n) => page(`Valor por etapa${invChunks.length > 1 ? ` (${n + 1}/${invChunks.length})` : ''}`, invTbl(ch, n === invChunks.length - 1), 0));
  // ----- pagamento
  const entryV = r2(c.price * pn(d.payment.entry_pct) / 100); let acc = 0; const sch = d.payment.schedule.filter(x => pn(x.pct) > 0), pay = sch.map((x, k) => { const v = k === sch.length - 1 ? r2(c.price - acc) : r2(c.price * pn(x.pct) / 100); acc = r2(acc + v); return `<tr><td>${esc(x.d)}</td><td class="r">${obPct(pn(x.pct))}</td><td class="r">${obBrl(v)}</td></tr>`; }).join('');
  const payT = `<table class="inv"><thead><tr><th>Etapa de pagamento</th><th class="r">%</th><th class="r">Valor</th></tr></thead><tbody>${pay}<tr class="tot"><td>Total</td><td class="r">100%</td><td class="r">${obBrl(c.price)}</td></tr></tbody></table>`;
  const cond = `${pn(d.payment.entry_pct) > 0 ? `<div class="note">Entrada de <b>${obPct(pn(d.payment.entry_pct))}</b> (${obBrl(entryV)}) na assinatura do contrato.</div>` : ''}${payT}<h3>Reajuste e observações</h3><p>${esc(d.payment.adjust)}</p><h3>Validade da proposta</h3><p>Esta proposta é válida até <b>${fmt(d.valid_until)}</b>. Após essa data, valores e prazos deverão ser reconfirmados.</p>`;
  // ----- escopo (paginado)
  const stTable = x => `<div class="stg"><h3><i>${String(x.i + 1).padStart(2, '0')}</i>${esc(x.s.name)}</h3><table><tbody>${obStItems(x.s).filter(it => String(it.desc || '').trim()).map((it, j) => `<tr><td class="n">${String(x.i + 1).padStart(2, '0')}.${j + 1}</td><td>${esc(obItemName(it, x.s))}${it.spec ? `<small>${esc(it.spec)}</small>` : ''}</td><td class="q">${pn(it.qty) && pn(it.qty) !== 1 ? obNum(pn(it.qty)) + ' ' + esc(it.unit || '') : ''}</td></tr>`).join('')}</tbody></table></div>`;
  const weight = x => 11 + x.s.items.reduce((a, it) => a + 8.2 + 4.2 * Math.max(0, Math.ceil(String(it.desc || '').length / 56) - 1) + (it.spec ? 3.6 : 0), 0); const chunks = []; let cur = [], w = 0;   // altura aproximada em mm; cabem ~150 mm por folha A5
  stg.forEach(x => { const wx = weight(x); if (cur.length && w + wx > (chunks.length ? 146 : 132)) { chunks.push(cur); cur = []; w = 0; } cur.push(x); w += wx; }); if (cur.length) chunks.push(cur);
  const scope = () => chunks.map((ch, n) => page(`Escopo técnico${chunks.length > 1 ? ` (${n + 1}/${chunks.length})` : ''}`, (n === 0 ? '<p class="lead">Os itens abaixo estão contemplados no investimento apresentado. O detalhamento deixa claro o que será efetivamente executado.</p>' : '') + ch.map(stTable).join(''), n === 0 ? 1 : 0)).join('');
  // ----- cronograma
  const gant = `<div class="gt"><div class="gax"><span></span><div><span>Dia 0</span><span>${Math.round(plan.total / 2)}</span><span>${plan.total}</span></div><span></span></div>${plan.rows.map(r => `<div class="gr"><span>${esc(r.name)}</span><div class="gb"><i style="left:${plan.total ? r.ini / plan.total * 100 : 0}%;width:${plan.total ? Math.max(r.dur, 0.8) / plan.total * 100 : 0}%"></i></div><span class="r">${obBrl(c.stagePrice[r.i])}</span></div>`).join('')}</div><p class="mut" style="font-size:8.5pt">O prazo de execução e o cronograma de pagamento estão relacionados, mas não são necessariamente iguais: os pagamentos seguem as condições comerciais.</p>`;
  const sysTxt = `<p>${esc(obra.system_text).replace(/\n/g, '<br>')}</p><h3>Metodologia</h3><div class="cards3">${obLines(cfg.method).map(l => { const [t, ...r] = l.split('|'); return `<div class="card3"><b>${esc(t)}</b><span>${esc(r.join('|'))}</span></div>`; }).join('')}</div><div class="note">${esc(cfg.compliance)}</div>`;
  const bxG = `<div class="box g"><h3>Fornecido e executado pela ${esc(C.name || 'Astell')}</h3><ul>${li(d.scope.ours)}</ul></div>`, bxA = `<div class="box a"><h3>Fornecido pelo cliente</h3><ul>${li(d.scope.client)}</ul></div>`, bxX = `<div class="box x"><h3>Não contemplado na proposta</h3><ul>${li(d.scope.excl)}</ul></div>`, three = `<div class="three">${bxG}${bxA}${bxX}</div>`;
  const sign = `<div class="sig"><div><b>${esc((C.name || 'ASTELL ENGENHARIA').toUpperCase())}</b><span>${esc(d.responsible || 'Responsável pela proposta')}${C.crea ? ' · ' + esc(C.crea) : ''}</span></div><div><b>${esc((d.client.name || 'CLIENTE').toUpperCase())}</b><span>De acordo${d.client.doc ? ' · ' + esc(d.client.doc) : ''}</span></div></div>`;
  const contacts = [C.phone, C.email, C.site].filter(Boolean).map(esc).join(' · '), where = [C.city, obLong(d.issued_on)].filter(Boolean).join(' • ');
  const closing = `<p class="lead">${esc(cfg.closing)}</p><p>Proposta referente a <b>${esc(obra.title)}</b>${local ? ', em ' + esc(local) : ''}, para <b>${esc(d.client.name)}</b>, com validade até <b>${fmt(d.valid_until)}</b>.</p>${sign}<p class="mut" style="margin-top:10mm;font-size:9pt">${esc(where)}${contacts ? '<br>' + contacts : ''}</p>`;
  const stageSumRows = stg.map(x => { const t = obStItems(x.s).map(i => obItemName(i, x.s)).filter(Boolean).join(' · '); return [`<tr><td style="width:9mm;color:#27e07f;font-weight:700">${String(x.i + 1).padStart(2, '0')}</td><td><b>${esc(x.s.name)}</b><br><span class="mut" style="font-size:7.4pt">${esc(t)}</span></td></tr>`, 9 + 4 * Math.ceil(t.length / 62)]; });
  const scopeSum = (() => { const o = []; let cur = [], w = 0; stageSumRows.forEach(([h, wx]) => { if (cur.length && w + wx > 150) { o.push(cur); cur = []; w = 0; } cur.push(h); w += wx; }); if (cur.length) o.push(cur); return o.length ? o : [[]]; })();
  let out;
  if (full) out = [cover,
    page('Apresentação', `<p class="lead">${esc(d.intro)}</p>${kp}<h3>Sobre a ${esc(C.name || 'Astell Engenharia')}</h3><p>${esc(cfg.about)}</p><h3>Diretrizes da proposta</h3><ul class="bl">${li(cfg.guidelines)}</ul>`, 1),
    page('Dados do projeto', dados + `<div class="note">${OB_MOD_NOTE[row.modality]}</div>${obra.notes ? `<h3>Observações técnicas</h3><p>${esc(obra.notes)}</p>` : ''}`, 1),
    page('Sistema construtivo', sysTxt, 1), scope(),
    page('Investimento', invest, 1), ...invPages(), page('Cronograma físico-financeiro', `<p class="lead">Etapas da obra, períodos previstos e valores correspondentes.</p>${gant}`, 1),
    page('Condições comerciais', cond, 1), page('Inclusões e responsabilidades', `<div class="three">${bxG}${bxA}</div>`, 1), page('Exclusões e garantias', `<div class="three">${bxX}</div><h3>Garantias e responsabilidades</h3><p>${esc(d.warranty)}</p>`, 1),
    page('Encerramento e aceite', closing, 1)].join('');
  else out = [cover,
    page('Resumo e investimento', `<p class="lead">${esc(d.intro)}</p>${kp}${invest}`, 1), ...invPages(),
    ...scopeSum.map((ch, n) => page(`Escopo resumido${scopeSum.length > 1 ? ` (${n + 1}/${scopeSum.length})` : ''}`, `<table class="inv"><tbody>${ch.join('')}</tbody></table>`, n === 0 ? 1 : 0)), page('Responsabilidades', three, 1),
    page('Condições comerciais', cond + `<h3>Garantias</h3><p>${esc(d.warranty)}</p>`, 1),
    page('Aceite', sign + `<p class="mut" style="margin-top:10mm;font-size:7.6pt">${esc(where)}${contacts ? '<br>' + contacts : ''}</p>`, 1)].join('');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(num)} — ${esc(d.client.name)} — ${esc(C.name || 'Astell')}</title>${A5_FONT}<style>${OB_CSS}${OB_ALT}</style></head><body class="alt">${alt(out)}</body></html>`;
}


// ---------- DOSSIÊ DA OBRA (A4): capa, folha de rosto, sumário, apresentação, orçamento, despesas, pagamentos, construção, fotos e páginas extras
const DOS_TXT = [['apresentacao', 'Apresentação', 'Ex.: Este dossiê reúne as informações da obra…'], ['orcamento', 'Introdução do orçamento', 'Ex.: O orçamento está organizado por categoria…'], ['construcao', 'Introdução da construção', 'Ex.: A obra utiliza o sistema Steel Frame…'], ['encerramento', 'Encerramento', 'Ex.: A Astell agradece a confiança…']];
const DOS_SECS = [['apr', 'Apresentação'], ['orc', 'Orçamento por categoria'], ['desp', 'Maiores despesas'], ['pag', 'Pagamentos (pagas, a pagar, vencidas)'], ['con', 'Construção (estruturas, materiais, sistemas, infraestrutura)'], ['fot', 'Fotos da obra'], ['ext', 'Páginas extras (plantas, cortes, renders)']];
function dossieList() {
  view.innerHTML = crumbs([['Painel', '#res'], ['Dossiê da obra']]) + `<div class="pagehead"><div><h2>Dossiê da obra</h2><p class="mute">Livro em A4 com a identidade da Astell, montado com os dados da residência. Escolha a obra:</p></div></div><div class="rescards">${S.res.map(r => `<a class="card rescard" href="#res/${r.id}/dos"><b>${esc(r.name)}</b><span class="mute">${esc(r.code)} · ${esc(r.address || 'sem endereço')}</span></a>`).join('') || '<p class="empty">Nenhuma residência cadastrada.</p>'}</div>`;
}
async function dosLoad(rid) {
  const q = t => sb.from(t).select('*').eq('residence_id', rid);
  const [ex, ins, cb, bi, im, di, cs] = await Promise.all([q('expenses'), q('expense_installments'), q('category_budgets'), q('building_items'), q('images'), q('dossier_items'), sb.from('expense_categories').select('name')]);
  if (di.error) throw new Error('Rode o schema_v42.sql no Supabase para habilitar o Dossiê da obra.');
  const D = { ex: ex.data || [], ins: ins.data || [], cb: cb.data || [], bi: (bi.data || []).filter(x => x.visible !== false), im: (im.data || []).filter(x => x.kind === 'residence' && x.visible !== false), di: di.data || [], cats: cs.data || [] };
  D.apr = D.di.find(x => x.kind === 'apresentacao') || null; D.t = {}; ['apresentacao', 'orcamento', 'construcao', 'encerramento'].forEach(k => { D.t[k] = (D.di.find(x => x.kind === k) || {}).body || ''; }); D.ext = D.di.filter(x => x.kind === 'extra').sort((a, b) => a.position - b.position || String(a.created_at).localeCompare(b.created_at)); return D;
}
async function dossieAdmin(id) {
  const r = S.res.find(x => x.id === id); if (!r) return resDetail(id);
  S.cur = r; S.scope = id; view.innerHTML = head('Dossiê da obra', null) + '<p class="mute">Carregando…</p>';
  let D; try { D = await dosLoad(id); } catch (e) { view.innerHTML = head('Dossiê da obra', null) + `<p class="empty">${esc(e.message)}</p>`; return; }
  const sel = S.dosSel || (S.dosSel = new Set(DOS_SECS.map(x => x[0])));
  view.innerHTML = head('Dossiê da obra', null) +
    `<div class="card obsec"><h3>O que entra no dossiê</h3><p class="mute">Capa, folha de rosto, sumário e encerramento entram sempre. Marque as seções que quiser.</p><div class="dossecs">${DOS_SECS.map(([k, l]) => `<label class="chk"><input type="checkbox" data-dossel="${k}" ${sel.has(k) ? 'checked' : ''}> ${l}</label>`).join('')}</div>
    <div class="obpdfbtns"><button type="button" data-dosact="pdf">Gerar dossiê (PDF A4)</button></div><p class="mute">Abre o livro pronto para impressão. Na janela que aparecer, escolha <b>“Salvar como PDF”</b> como destino e tamanho A4.</p></div>` +
    `<div class="card obsec"><h3>Textos do dossiê</h3><p class="mute">Escreva à mão ou peça uma sugestão à IA. O texto só entra no PDF depois que você salvar.</p>${DOS_TXT.map(([k, l, ph]) => `<label class="s2 dostxt">${l}<textarea id="dostx-${k}" rows="4" placeholder="${esc(ph)}">${esc(D.t[k])}</textarea></label><div class="acts"><button type="button" class="link" data-dosact="ai" data-kind="${k}">Sugerir texto com IA</button><button type="button" class="link" data-dosact="savetxt" data-kind="${k}">Salvar texto</button></div>`).join('')}</div>` +
    `<div class="card obsec"><h3>Imagem da apresentação</h3><p class="mute">Foto ou render exibido no alto da página de apresentação. Sem imagem, o sistema usa a primeira foto da obra.</p>${D.apr && D.apr.image_url ? `<img class="obcover" src="${esc(cld(D.apr.image_url, 700))}" alt=""><div class="acts"><button type="button" class="link danger" data-dosact="apimgdel">Remover imagem</button></div>` : ''}${CLOUD_OK ? `<label>Enviar imagem<input id="dosapf" type="file" accept="image/*"></label><div class="acts"><button type="button" class="link" data-dosact="apimg">Enviar imagem</button></div>` : cloudMissing()}</div>` +
    `<div class="card obsec"><h3>Páginas extras</h3><p class="mute">Plantas, cortes, elevações e renders que o sistema não gera. Envie a imagem (ou o PDF — a 1ª página é usada) e uma legenda.</p>
    ${D.ext.map((x, i) => `<div class="dosx"><img src="${esc(dosImg(x.image_url, 200))}" alt=""><div><b>${esc(x.title || 'Sem título')}</b><span class="mute meta">${esc(x.body || '')}</span></div><div class="acts"><button type="button" class="link" data-dosact="mv" data-id="${x.id}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir">▲</button><button type="button" class="link" data-dosact="mv" data-id="${x.id}" data-dir="1" ${i === D.ext.length - 1 ? 'disabled' : ''} aria-label="Descer">▼</button><button type="button" class="link danger" data-dosact="del" data-id="${x.id}">Excluir</button></div></div>`).join('') || '<p class="empty">Nenhuma página extra.</p>'}
    ${CLOUD_OK ? `<div class="obgrid"><label>Título<input id="dosxt" placeholder="Ex.: Planta baixa"></label><label>Arquivo (imagem ou PDF)<input id="dosxf" type="file" accept="image/*,application/pdf"></label><label class="s2">Legenda (opcional)<input id="dosxc" placeholder="Ex.: Escala 1:50"></label></div><div class="acts"><button type="button" class="link" data-dosact="add">Adicionar página</button></div>` : cloudMissing()}</div>`;
}
const dosImg = (u, w) => /\.pdf(\?|$)/i.test(u || '') ? String(u).replace('/upload/', `/upload/pg_1,w_${w},c_limit/`).replace(/\.pdf(\?.*)?$/i, '.jpg') : cld(u || '', w);
const dosPackBi = arr => { const o = []; let cur = [], w = 0; arr.forEach(x => { const imgs = (x.media || []).filter(m => m.type === 'image').length, hl = x.highlights ? obLines(x.highlights).length : 0, wt = 16 + 5.4 * Math.ceil(String(x.description || '').length / 75) + 5.2 * hl + (imgs ? 40 : 0); if (cur.length && w + wt > 205) { o.push(cur); cur = []; w = 0; } cur.push(x); w += wt; }); if (cur.length) o.push(cur); return o; };   // empacota por altura aproximada (mm) em folha A4
const dosPaginate = (arr, n) => { const o = []; for (let i = 0; i < arr.length; i += n) o.push(arr.slice(i, i + n)); return o; };
function dosCats(r, D) {   // mesma regra do app: sem orçamento geral não há orçamento por categoria; categorias sem valor próprio dividem igualmente o que sobra
  const B = Number(r.budget || 0), nz = x => String(x || '').trim().toLowerCase(), eff = b => b.pct != null ? B * Number(b.pct) / 100 : Number(b.amount || 0);
  const names = ['Construção', 'Acabamentos', 'Mobiliário', 'Eletrodomésticos', 'Eletrônicos', 'Área externa', 'Serviços'];   // mesmas categorias do app: padrão + criadas + usadas nas despesas
  [...D.cats.map(c => c.name), ...D.ex.map(e => e.category), ...D.cb.map(b => b.category)].filter(Boolean).forEach(n => { if (!names.some(x => nz(x) === nz(n))) names.push(n); });
  const own = D.cb, rest = names.filter(n => !own.some(b => nz(b.category) === nz(n))), used = own.reduce((a, b) => a + eff(b), 0), share = rest.length ? Math.max(0, B - used) / rest.length : 0;
  const rows = [...own.map(b => ({ name: b.category, plan: eff(b), auto: false })), ...rest.map(n => ({ name: n, plan: share, auto: true }))].map(x => ({ ...x, spent: D.ex.filter(e => nz(e.category) === nz(x.name)).reduce((a, e) => a + Number(e.amount), 0) }));
  return { B, rows: B > 0 ? rows : rows.map(x => ({ ...x, plan: 0 })).filter(x => x.spent > 0) };
}
async function dosErr(error) {   // diz POR QUE a função falhou (não publicada, sem login, chave do Gemini, limite…)
  let st = 0, body = null; try { const c = error.context; st = c.status || 0; const t = await c.text(); try { body = JSON.parse(t); } catch { body = { raw: t }; } } catch { /* sem resposta */ }
  const m = body && (body.error || body.message || body.msg || body.raw) ? String(body.error || body.message || body.msg || body.raw).slice(0, 200) : '';
  if (!st) return 'Não consegui falar com a função dossier-write. Ela foi publicada no Supabase com esse nome exato? (' + (error.message || 'sem resposta') + ')';
  if (st === 404) return 'A função dossier-write não foi encontrada no Supabase. Publique-a em Edge Functions com esse nome exato.';
  if (st === 401) return m && /equipe/i.test(m) ? m : 'O Supabase recusou o acesso (401). Saia do painel, entre de novo e tente outra vez.';
  return (m || 'Erro desconhecido') + ' [código ' + st + ']';
}
async function dosFacts(kind) {   // só fatos da obra (sem dados pessoais além do nome) — a IA redige em cima disto
  const r = S.cur, D = await dosLoad(r.id), owners = (S.ownersByRes && S.ownersByRes[r.id]) || [], f = { obra: r.name, endereco: r.address || undefined, area_construida_m2: r.area_m2 || undefined, pavimentos: r.floors || undefined, sistema_construtivo: r.build_system || undefined, inicio_da_obra: r.start_date || undefined, entrega_prevista: r.delivery_date || undefined };
  if (kind === 'apresentacao') return { ...f, proprietarios: owners.map(o => o.name) };
  if (kind === 'encerramento') return { obra: r.name, proprietarios: owners.map(o => o.name) };
  if (kind === 'orcamento') { const cs = dosCats(r, D); return { orcamento_geral: cs.B, despesas_registradas: D.ex.reduce((a, e) => a + Number(e.amount), 0), categorias: cs.rows.map(x => ({ nome: x.name, orcado: Math.round(x.plan), gasto: Math.round(x.spent) })) }; }
  return { obra: r.name, sistema_construtivo: r.build_system || undefined, itens: D.bi.map(x => ({ secao: x.category, titulo: x.title, descricao: String(x.description || '').slice(0, 200) })).slice(0, 30) };
}
async function dosBuild() {
  const r = S.cur, D = await dosLoad(r.id), cfg = await obCfg().catch(() => null), C = (cfg && cfg.company) || {}, sel = S.dosSel;
  const owners = (S.ownersByRes && S.ownersByRes[r.id]) || [], hoje = new Date().toISOString().slice(0, 10), brl = obBrl, pctN = (a, b) => b > 0 ? Math.round(a / b * 100) : 0;
  const logo = S.logo, mark = logo ? `<img class="mk" src="${esc(cld(logo, 500))}" alt="Astell">` : '<span class="wm">ASTELL®<small>ENGENHARIA</small></span>', small = logo ? `<img src="${esc(cld(logo, 300))}" alt="">` : '<b>ASTELL</b>';
  const secs = []; const add = (title, pages) => { if (pages.length) secs.push({ title, pages }); };   // cada seção = lista de folhas (HTML interno)
  // apresentação
  if (sel.has('apr')) { const hero = (D.apr && D.apr.image_url) || (D.im[0] && D.im[0].url), kp = [[r.area_m2 ? obNum(r.area_m2) + ' m²' : '', 'Área construída'], [r.build_system || '', 'Sistema construtivo'], [r.delivery_date ? fmt(r.delivery_date) : '', 'Entrega prevista']].filter(x => x[0]);
    add('Apresentação', [`${hero ? `<div class="frimg" style="margin-top:0;height:52mm"><img src="${esc(cld(hero, 1000))}" alt=""></div>` : ''}${kp.length ? `<div class="kpis">${kp.map(([v, l]) => `<div class="kpi"><b>${esc(v)}</b><span>${l}</span></div>`).join('')}</div>` : ''}<p class="lead">${esc(D.t.apresentacao || 'Este dossiê reúne as principais informações da obra: orçamento, despesas, pagamentos, sistema construtivo e registros fotográficos.').replace(/\n/g, '<br>')}</p>${cfg && cfg.about ? `<h3>Sobre a ${esc(C.name || 'Astell Engenharia')}</h3><p>${esc(cfg.about)}</p>` : ''}`]); }
  // orçamento por categoria
  const cs = dosCats(r, D), spentAll = D.ex.reduce((a, e) => a + Number(e.amount), 0);
  if (sel.has('orc')) {
    const kp = `<div class="kpis"><div class="kpi"><b>${cs.B > 0 ? brl(cs.B) : '—'}</b><span>Orçamento geral</span></div><div class="kpi"><b>${brl(spentAll)}</b><span>Despesas registradas</span></div><div class="kpi"><b>${cs.B > 0 ? brl(cs.B - spentAll) : '—'}</b><span>${cs.B > 0 && cs.B - spentAll < 0 ? 'Acima do orçamento' : 'Saldo'}</span></div></div>`;
    const pg = dosPaginate(cs.rows, 10), row = x => { const p = pctN(x.spent, x.plan); return `<tr><td>${esc(x.name)}${x.auto ? '<small class="mut" style="display:block;font-size:6.4pt">divisão automática</small>' : ''}${cs.B > 0 ? `<div class="bar${p > 100 ? ' over' : ''}"><i style="width:${Math.min(100, p)}%"></i></div>` : ''}</td><td class="r">${cs.B > 0 ? brl(x.plan) : ''}</td><td class="r">${brl(x.spent)}</td><td class="r mut">${cs.B > 0 ? p + '%' : ''}</td></tr>`; };
    add('Orçamento por categoria', (pg.length ? pg : [[]]).map((ch, n) => (n === 0 ? kp + (D.t.orcamento ? `<p>${esc(D.t.orcamento).replace(/\n/g, '<br>')}</p>` : '') + (cs.B > 0 ? '' : '<div class="note">O orçamento geral ainda não foi definido; por isso não há orçamento por categoria. Abaixo, o que já foi gasto em cada categoria.</div>') : '') + (ch.length ? `<table class="inv"><thead><tr><th>Categoria</th><th class="r">Orçado</th><th class="r">Gasto</th><th class="r">%</th></tr></thead><tbody>${ch.map(row).join('')}</tbody></table>` : '<p class="empty">Nenhuma despesa registrada.</p>')));
  }
  // maiores despesas
  if (sel.has('desp')) { const top = [...D.ex].sort((a, b) => Number(b.amount) - Number(a.amount)).slice(0, 30); add('Maiores despesas', dosPaginate(top, 14).map(ch => `<table class="inv"><thead><tr><th>Data</th><th>Descrição</th><th class="r">Valor</th></tr></thead><tbody>${ch.map(e => `<tr><td style="width:17mm">${fmt(e.spent_on)}</td><td>${esc(e.description)}<small class="mut" style="display:block;font-size:6.4pt">${esc(e.category || '')}${e.supplier ? ' · ' + esc(e.supplier) : ''}</small></td><td class="r">${brl(e.amount)}</td></tr>`).join('')}</tbody></table>`)); }
  // pagamentos
  if (sel.has('pag')) {
    const pend = D.ins.filter(i => !i.paid_on), paid = D.ins.filter(i => i.paid_on), late = pend.filter(i => i.due_on < hoje), sum = a => a.reduce((t, i) => t + Number(i.amount), 0), nxt = [...pend].sort((a, b) => String(a.due_on).localeCompare(b.due_on)).slice(0, 12), expOf = id => D.ex.find(e => e.id === id);
    add('Pagamentos', [`<div class="kpis"><div class="kpi"><b>${brl(sum(paid))}</b><span>Pagas (${paid.length})</span></div><div class="kpi"><b>${brl(sum(pend))}</b><span>A pagar (${pend.length})</span></div><div class="kpi"><b>${brl(sum(late))}</b><span>Vencidas (${late.length})</span></div></div>${nxt.length ? `<h3>Próximos vencimentos</h3><table class="inv"><thead><tr><th>Vence</th><th>Conta</th><th class="r">Valor</th></tr></thead><tbody>${nxt.map(i => `<tr><td style="width:17mm">${fmt(i.due_on)}</td><td>${esc((expOf(i.expense_id) || {}).description || 'Conta')} <span class="mut">${i.num}/${i.total}</span>${i.due_on < hoje ? ' <b style="color:#ff8a8a">vencida</b>' : ''}</td><td class="r">${brl(i.amount)}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Nenhuma conta a pagar.</p>'}`]);
  }
  // construção
  let conIntro = D.t.construcao ? `<p class="lead">${esc(D.t.construcao).replace(/\n/g, '<br>')}</p>` : '';
  if (sel.has('con')) Object.values(BCATS).forEach(([lab, , val]) => { const its = D.bi.filter(x => x.category === val); if (!its.length) return;
    add(lab, dosPackBi(its).map((ch, pi) => (pi === 0 && conIntro ? (() => { const t = conIntro; conIntro = ''; return t; })() : '') + ch.map(x => { const imgs = (x.media || []).filter(m => m.type === 'image').slice(0, 2); return `<div class="bi"><b>${esc(x.title)}</b>${x.description ? `<p>${esc(x.description)}</p>` : ''}${x.highlights ? `<ul class="bl">${obLines(x.highlights).map(h => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}${imgs.map(m => `<img src="${esc(cld(m.url, 500))}" alt="">`).join('')}</div>`; }).join(''))); });
  // fotos
  if (sel.has('fot')) add('Fotos da obra', dosPaginate(D.im.slice(0, 24), 6).map(ch => `<div class="ph2">${ch.map(x => `<figure><img src="${esc(cld(x.url, 600))}" alt=""><figcaption>${esc(x.caption || '')}</figcaption></figure>`).join('')}</div>`));
  // extras
  if (sel.has('ext')) D.ext.forEach(x => add(x.title || 'Anexo', [`<div class="full"><img src="${esc(dosImg(x.image_url, 1200))}" alt=""></div>${x.body ? `<p class="mut">${esc(x.body)}</p>` : ''}`]));
  // encerramento
  const contacts = [C.phone, C.email, C.site].filter(Boolean).map(esc).join(' · ');
  add('Encerramento', [`<p class="lead">${esc(D.t.encerramento || (cfg && cfg.closing) || 'A Astell Engenharia agradece a confiança. Seguimos à disposição para acompanhar cada etapa da obra.').replace(/\n/g, '<br>')}</p><p class="mut">${esc([C.city, obLong(hoje)].filter(Boolean).join(' • '))}${contacts ? '<br>' + contacts : ''}</p>`]);
  // numeração: capa = 1, folha de rosto = 2, sumário = 3
  let n = 4; secs.forEach(s => { s.n = n; n += s.pages.length; });
  const foot = k => `<div class="pf"><span>${esc(C.name || 'Astell Engenharia')} · ${esc(r.name)}</span><span class="pn">${String(k).padStart(2, '0')}</span></div>`;
  const hd = '<div class="ph">' + small + '<span>DOSSIÊ DA OBRA</span></div>';
  const info = [['Código', r.code], ['Endereço', r.address], ['Área construída', r.area_m2 ? obNum(r.area_m2) + ' m²' : ''], ['Pavimentos', r.floors], ['Sistema construtivo', r.build_system], ['Nº do projeto', r.project_no], ['Início da obra', r.start_date ? fmt(r.start_date) : ''], ['Entrega prevista', r.delivery_date ? fmt(r.delivery_date) : ''], ['Responsável técnico', r.tech_lead]].filter(x => x[1] !== '' && x[1] != null);
  const fr = `<section class="pg fr">${mark}<span class="tag">DOSSIÊ DA OBRA</span><h1>${esc(r.name)}</h1><div class="cv-sub">${esc(owners.map(o => o.name).join(' e ') || '')}${r.address ? (owners.length ? ' • ' : '') + esc(r.address) : ''}</div><div class="cv-meta">${info.map(([l, v]) => `<div><small>${l}</small><b>${esc(v)}</b></div>`).join('')}<div><small>Emitido em</small><b>${fmt(hoje)}</b></div></div>${foot(2)}</section>`;
  const toc = `<section class="pg">${hd}<h2>Sumário</h2><ol class="toc">${secs.map((s, i) => `<li><i>${String(i + 1).padStart(2, '0')}</i><span>${esc(s.title)}</span><em>${s.n}</em></li>`).join('')}</ol>${foot(3)}</section>`;
  let k = 4; const body = secs.map(s => s.pages.map((p, j) => `<section class="pg">${hd}<h2>${j === 0 ? '' : ''}${esc(s.title)}${s.pages.length > 1 ? ` <span class="mut" style="font-size:8pt;font-weight:500">(${j + 1}/${s.pages.length})</span>` : ''}</h2>${p}${foot(k++)}</section>`).join('')).join('');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Dossiê — ${esc(r.name)}</title>${A5_FONT}<style>${DOS_CSS}</style></head><body>${a5Cover('Dossiê<br>da obra', 'capa-dossie.jpg')}${fr}${toc}${body}</body></html>`;
}
document.addEventListener('change', e => { const c = e.target.closest && e.target.closest('[data-dossel]'); if (!c || !S.dosSel) return; c.checked ? S.dosSel.add(c.dataset.dossel) : S.dosSel.delete(c.dataset.dossel); });
document.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('[data-dosact]'); if (!b || !S.cur) return; const act = b.dataset.dosact, rid = S.cur.id, id = b.dataset.id;
  try {
    if (act === 'pdf') { const w = obWin(); if (!w) return; try { const html = await dosBuild(); w.document.open(); w.document.write(html); w.document.close(); w.focus(); setTimeout(() => { try { w.print(); } catch (x) { /* imprime manualmente */ } }, 1200); } catch (x) { w.close(); throw x; } return; }
    const put = async (kind, patch) => { const { data } = await sb.from('dossier_items').select('id').eq('residence_id', rid).eq('kind', kind).limit(1), ex = data && data[0]; const r = ex ? await sb.from('dossier_items').update(patch).eq('id', ex.id) : await sb.from('dossier_items').insert({ residence_id: rid, kind, ...patch }); if (r.error) throw r.error; };
    if (act === 'savetxt') { await put(b.dataset.kind, { body: $('#dostx-' + b.dataset.kind).value.trim() }); return toast('Texto salvo.'); }
    if (act === 'ai') { const k = b.dataset.kind, ta = $('#dostx-' + k); if (ta.value.trim() && !await ask('Substituir o texto atual pela sugestão da IA?', 'Substituir')) return; b.disabled = true; const old = b.textContent; b.textContent = 'Escrevendo…';
      try { const dados = await dosFacts(k), { data: out, error } = await sb.functions.invoke('dossier-write', { body: { section: k, dados } });
        if (error) throw new Error(await dosErr(error));
        if (!out || !out.text) throw new Error('A IA não devolveu texto.'); ta.value = out.text; toast('Sugestão pronta. Revise e clique em “Salvar texto”.'); } finally { b.disabled = false; b.textContent = old; } return; }
    if (act === 'apimg') { const f = $('#dosapf').files[0]; if (!f) return toast('Escolha a imagem.', 1); toast('Enviando a imagem…'); const j = await cldPost(f, 'astell-home/dossie'); await put('apresentacao', { image_url: j.secure_url }); toast('Imagem salva.'); return dossieAdmin(rid); }
    if (act === 'apimgdel') { await put('apresentacao', { image_url: null }); return dossieAdmin(rid); }
    if (act === 'add') { const f = $('#dosxf').files[0], title = $('#dosxt').value.trim(); if (!f) return toast('Escolha a imagem ou o PDF.', 1); if (!title) return toast('Informe o título da página.', 1);
      toast('Enviando o arquivo…'); const j = await cldPost(f, 'astell-home/dossie'), { data } = await sb.from('dossier_items').select('position').eq('residence_id', rid).eq('kind', 'extra').order('position', { ascending: false }).limit(1);
      const r = await sb.from('dossier_items').insert({ residence_id: rid, kind: 'extra', title, body: $('#dosxc').value.trim() || null, image_url: j.secure_url, position: ((data && data[0] && data[0].position) || 0) + 1 }); if (r.error) throw r.error; toast('Página adicionada.'); return dossieAdmin(rid); }
    if (act === 'del') { if (!await ask('Excluir esta página extra?')) return; const r = await sb.from('dossier_items').delete().eq('id', id); if (r.error) throw r.error; return dossieAdmin(rid); }
    if (act === 'mv') { const { data } = await sb.from('dossier_items').select('id,position,created_at').eq('residence_id', rid).eq('kind', 'extra'), L = (data || []).sort((a, b) => a.position - b.position || String(a.created_at).localeCompare(b.created_at)), i = L.findIndex(x => x.id === id), j = i + Number(b.dataset.dir);
      if (i < 0 || j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; const res = await Promise.all(L.map((x, p) => sb.from('dossier_items').update({ position: p + 1 }).eq('id', x.id))); if (res.some(x => x.error)) throw new Error('não foi possível reordenar'); return dossieAdmin(rid); }
  } catch (err) { toast('Dossiê: ' + (err.message || err), 1); }
});

// ----- eventos do módulo
async function obRender() {
  const arg = location.hash.slice(1).split('/')[1] || '', editor = !!arg && !['cat', 'cfg'].includes(arg);
  view.classList.toggle('wide', editor);
  try {
    await obCfg(); const { data } = await sb.from('budget_catalog').select('*').order('name'); S.obCat = data || [];
    if (arg === 'cat') return await obCatalog(); if (arg === 'cfg') return await obSettings(); if (editor) return await obOpen(arg); return await obList();
  } catch (e) { view.innerHTML = head('Gerador de Orçamentos', null) + `<p class="empty">${esc(e.message || 'Não foi possível carregar.')}</p>`; }
}
const obStage = i => S.ob.d.stages[i];
document.addEventListener('input', e => {
  const t = e.target; if (!t.dataset) return;
  if (t.dataset.cfg !== undefined && S.obCfg) { setPath(S.obCfg, t.dataset.cfg, t.value); return; }
  if (t.dataset.ob === undefined || !S.ob) return; if (obLocked() && t.dataset.obrow === undefined) return;
  let val = t.value; if (/\.dem2?$/.test(t.dataset.ob)) val = t.value = t.value.replace(/\D/g, '').replace(/^0+(?=\d)/, ''); if (t.dataset.brl !== undefined) { const dg = t.value.replace(/\D/g, '').replace(/^0+/, ''), n = dg ? parseInt(dg, 10) / 100 : 0; t.value = dg ? obBrl(n) : ''; val = dg ? n.toFixed(2).replace('.', ',') : ''; } setPath(S.ob.d, t.dataset.ob, val); { const mm = /^(stages\.\d+\.items\.\d+)\.mat$/.exec(t.dataset.ob); if (mm) setPath(S.ob.d, mm[1] + '.desc', val); } obDirty(); obRefreshSums(); if (S.ob.step === 3) obBreak(); if (S.ob.step === 4) obGantt();
});
document.addEventListener('change', async e => {
  const t = e.target; if (!t.dataset || !S.ob) return;
  if (t.dataset.obrow) { S.ob.row[t.dataset.obrow] = t.value; obDirty(); if (t.dataset.obrow === 'status') { await obSave(true); obPaint(); } return; }
  if (t.dataset.obres !== undefined) { const r = (S.res || []).find(x => x.id === t.value); S.ob.d.residence_id = t.value;
    if (r) { const link = (S.links || []).find(l => l.residence_id === r.id), ow = link && (S.owners || []).find(x => x.id === link.cpf_id); if (!S.ob.d.client.name && ow) S.ob.d.client.name = ow.name; if (!S.ob.d.obra.local && r.address) S.ob.d.obra.local = r.address; if (!S.ob.d.obra.title) S.ob.d.obra.title = r.name; }
    obDirty(); obPaint(); return; }
  if (t.dataset.obsys !== undefined) { const c = S.obCfg.systems[t.value]; if (c != null && (!S.ob.d.obra.system_text || Object.values(S.obCfg.systems).includes(S.ob.d.obra.system_text))) { S.ob.d.obra.system_text = c; obDirty(); obPaint(); } return; }
  if (t.dataset.obcatadd !== undefined && t.value) { if (obGuard()) return; const c = (S.obCat || []).find(x => x.id === t.value), s = obStage(+t.dataset.obcatadd); if (c) { if (s.items.length && obIsBlank(s.items[s.items.length - 1])) s.items.pop(); s.items.push({ desc: c.name, unit: c.unit, qty: '1', cost: '', spec: c.description || '', comp: [{ t: 'Outros', d: 'Custo do banco de serviços', q: '1', p: String(c.unit_cost).replace('.', ',') }] }); s._open = true; obDirty(); obPaint(); } return; }
  if (t.dataset.obcover !== undefined && t.files[0]) {
    const f = t.files[0]; if (!/^image\//.test(f.type)) return toast('Envie uma imagem.', 1); if (f.size > 10 * 1048576) return toast('A imagem deve ter até 10 MB.', 1);
    toast('Enviando a imagem…'); try { const j = await cldPost(f, 'astell-home/propostas'); S.ob.d.cover_url = j.secure_url; obDirty(); obPaint(); toast('Imagem da capa enviada.'); } catch (err) { toast('Não foi possível enviar a imagem: ' + err.message, 1); }
  }
});
document.addEventListener('toggle', e => {
  const t = e.target; if (!S.ob || !t.matches) return;
  if (t.matches('details.obstage')) { const s = S.ob.d.stages[+t.dataset.stage]; if (!s || s._open === t.open) return; s._open = t.open; if (t.open && !obSubs(s) && !s.items.length && !obLocked()) { s.items.push(obBlankItem(s)); obPaint(); } }
  else if (t.matches('details.obsubd')) { const s = S.ob.d.stages[+t.dataset.stage], sub = t.dataset.sub; if (!s) return; s._sub = s._sub || {}; if (s._sub[sub] === t.open) return; s._sub[sub] = t.open; if (t.open && !s.items.some(it => it.sub === sub) && !obLocked()) { s.items.push(obBlankItem(s, sub)); obPaint(); } }
  else if (t.matches('details.obcomp')) { const [i, j] = (t.dataset.comp || '').split('.').map(Number), it = S.ob.d.stages[i] && S.ob.d.stages[i].items[j]; if (it) it._o = t.open; }
}, true);
document.addEventListener('input', e => { const t = e.target; if (t && t.dataset && t.dataset.obcbl !== undefined) obCbShow(t); });
document.addEventListener('change', e => { const t = e.target; if (!t || !t.dataset || !S.ob) return; if (t.dataset.obsfc !== undefined) { if (obGuard()) { t.checked = !t.checked; return; } const [i, sub] = t.dataset.obsfc.split('|'), s2 = S.ob.d.stages[+i]; s2.fc = s2.fc || {}; s2.fc[sub] = t.checked; s2._sub = s2._sub || {}; s2._sub[sub] = true; obDirty(); obPaint(); }
  else if (t.dataset.obchk !== undefined) { if (obGuard()) { t.checked = !t.checked; return; } setPath(S.ob.d, t.dataset.obchk, t.checked); obDirty(); } else if (['cobertura', 'abMatExt', 'abMatInt'].includes(t.dataset.obcbl)) obPaint(); });
document.addEventListener('focusin', e => { const t = e.target; if (t && t.dataset && t.dataset.obcbl !== undefined) obCbShow(t, true); });
document.addEventListener('focusout', e => { const t = e.target; if (t && t.dataset && t.dataset.obcbl !== undefined && t.nextElementSibling) t.nextElementSibling.hidden = true; });
document.addEventListener('mousedown', e => { const li = e.target.closest && e.target.closest('.obcbl li[data-v]'); if (!li) return; e.preventDefault(); const box = li.closest('.obcb'), inp = box.querySelector('input'); inp.value = li.dataset.v; inp.dispatchEvent(new Event('input', { bubbles: true })); box.querySelector('.obcbl').hidden = true; if (['cobertura', 'abMatExt', 'abMatInt'].includes(inp.dataset.obcbl)) obPaint(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && e.target.dataset && e.target.dataset.obcbl !== undefined) e.target.nextElementSibling.hidden = true; });
document.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('[data-obstep],[data-obprev],[data-obnext],[data-obsave],[data-obstageadd],[data-obstagedel],[data-obitemadd],[data-obitemdel],[data-obcompadd],[data-obcompdel],[data-obpayadd],[data-obpaydel],[data-obcoverdel],[data-obpdf],[data-obpdfcur],[data-obdup],[data-obdel],[data-obnewver],[data-occsave],[data-occedit],[data-occdel],[data-occcancel],[data-obcfgsave]');
  if (!b) return; const D = b.dataset, o = S.ob, go = async n => { if (o.dirty) await obSave(true); o.step = n; obPaint(); if (n === 6) obVersions(); };
  if (D.obstep !== undefined) return go(+D.obstep); if (D.obprev !== undefined) return go(Math.max(0, o.step - 1)); if (D.obnext !== undefined) return go(Math.min(OB_STEPS.length - 1, o.step + 1));
  if (D.obsave !== undefined) { await obSave(false); return; }
  if (D.obstageadd !== undefined) { if (obGuard()) return; const n = ($('#obnewstage').value || '').trim(); if (!n) return toast('Informe o nome da etapa.', 1); o.d.stages.push({ name: n, items: [], ini: '', dur: '', _open: true }); obDirty(); return obPaint(); }
  if (D.obstagedel !== undefined) { if (obGuard()) return; if (!await ask('Remover esta etapa e os serviços dela?')) return; o.d.stages.splice(+D.obstagedel, 1); obDirty(); return obPaint(); }
  if (D.obitemadd !== undefined) { if (obGuard()) return; const s = obStage(+D.obitemadd); s.items.push(obBlankItem(s, D.sub)); s._open = true; if (D.sub) { s._sub = s._sub || {}; s._sub[D.sub] = true; } obDirty(); return obPaint(); }
  if (D.obitemdel !== undefined) { if (obGuard()) return; const [i, j] = D.obitemdel.split('.').map(Number); obStage(i).items.splice(j, 1); obDirty(); return obPaint(); }
  if (D.obcompadd !== undefined) { if (obGuard()) return; const [i, j] = D.obcompadd.split('.').map(Number), it = obStage(i).items[j]; (it.comp = it.comp || []).push({ t: 'Material', d: '', q: '1', p: '' }); it._o = true; obStage(i)._open = true; obDirty(); return obPaint(); }
  if (D.obcompdel !== undefined) { if (obGuard()) return; const [i, j, k] = D.obcompdel.split('.').map(Number); obStage(i).items[j].comp.splice(k, 1); obDirty(); return obPaint(); }
  if (D.obpayadd !== undefined) { if (obGuard()) return; o.d.payment.schedule.push({ d: '', pct: '' }); obDirty(); return obPaint(); }
  if (D.obpaydel !== undefined) { if (obGuard()) return; o.d.payment.schedule.splice(+D.obpaydel, 1); obDirty(); return obPaint(); }
  if (D.obcoverdel !== undefined) { if (obGuard()) return; o.d.cover_url = ''; obDirty(); return obPaint(); }
  if (D.obpdfcur !== undefined) { const w = obWin(); if (!w) return; if (o.dirty) await obSave(true); return obPdfOpen(D.obpdfcur, w, o.row, o.d); }
  if (D.obpdf !== undefined) { const [id, model] = D.obpdf.split('|'), w = obWin(); if (!w) return; const { data } = await sb.from('budgets').select('*').eq('id', id).single(); if (!data) { w.close(); return toast('Não foi possível abrir o orçamento.', 1); }
    const d = obMerge(obBlank(await obCfg()).d, data.data || {}); d.stages = (data.data && data.data.stages) || d.stages; obFixSt(d); return obPdfOpen(model, w, { number: data.number, version: data.version, status: data.status, modality: data.modality }, d); }
  if (D.obdup !== undefined) return obDuplicate(D.obdup);
  if (D.obnewver !== undefined) return obNewVersion();
  if (D.obdel !== undefined) { if (!await ask('Excluir este orçamento e todas as suas versões?')) return; const { error } = await sb.from('budgets').delete().eq('root_id', D.obdel); if (error) return toast('Não foi possível excluir.', 1); if (S.ob && S.ob.row.root_id === D.obdel) S.ob = null; toast('Orçamento excluído.'); return obList(); }
  // banco de serviços
  if (D.occedit !== undefined) { S.obCatEdit = D.occedit; return obCatalog(); } if (D.occcancel !== undefined) { S.obCatEdit = null; return obCatalog(); }
  if (D.occdel !== undefined) { if (!await ask('Excluir este serviço do banco? Os orçamentos já feitos não mudam.')) return; const { error } = await sb.from('budget_catalog').delete().eq('id', D.occdel); if (error) return toast('Não foi possível excluir.', 1); return obCatalog(); }
  if (D.occsave !== undefined) { const row = { stage: $('#ocs').value, name: $('#ocn').value.trim(), unit: $('#ocu').value.trim() || 'un', unit_cost: pn($('#occ').value), description: $('#ocd').value.trim() || null };
    if (!row.name) return toast('Informe o nome do serviço.', 1); const r = D.occsave ? await sb.from('budget_catalog').update(row).eq('id', D.occsave) : await sb.from('budget_catalog').insert(row);
    if (r.error) return toast('Não foi possível salvar: ' + r.error.message, 1); S.obCatEdit = null; toast('Serviço salvo no banco.'); return obCatalog(); }
  if (D.obcfgsave !== undefined) { const { error } = await sb.from('budget_settings').upsert({ key: 'cfg', value: S.obCfg, updated_at: new Date().toISOString() }); if (error) return toast('Não foi possível salvar: ' + error.message, 1); toast('Configurações salvas.'); }
});

const PAGES = {
  async orc() { return obRender(); },
  async dos() { return dossieList(); },
  async via() { return viaRender(); },
  async res() { if (S.arg) return S.sub ? resSection(S.arg, S.sub) : resDetail(S.arg); return resList(); },
  async own() {
    await loadOwners();
    setItems({ mlist: S.owners.map(c => {
      const rs = S.links.filter(l => l.cpf_id === c.id).map(l => S.res.find(r => r.id === l.residence_id)).filter(Boolean);
      return { hay: norm([c.name, ...rs.map(r => r.name + ' ' + r.code)].join(' ')), html: `<div class="card"><b>${esc(c.name)}</b><span class="mute meta">Residências: ${rs.map(r => esc(r.name)).join(', ') || '—'}</span><span class="mute meta">${esc(cpfShow(c.cpf_mask))} · ${c.claimed_by ? 'Acesso ativo' : 'Aguardando primeiro acesso'}${c.expected_email ? ' · ' + esc(c.expected_email) : ''}</span>${contactLine(c)}${acts(`<button class="link" data-oedit="${c.id}">Editar</button>`, c.claimed_by && `<button class="link danger" data-rel="${c.id}">Liberar CPF</button>`)}</div>` };
    }) });
    view.innerHTML = head('Proprietários', 'own') + SHELL + '<p class="notice">Uma residência pode ter vários proprietários, cada um com o seu CPF. Cada um cria a própria conta no app e informa o CPF para ver a casa. Se você cadastrar o e-mail do proprietário, só a conta com esse e-mail consegue usar o CPF.</p>';
    paintItems();
  },
  async docs() { if (!S.dcat) return docsHub(); return S.dcat === 'geral' ? docsGeral() : dcList(S.dcat); },
  async rep() { await loadOwners(); reportsPage(); },
  async logo() { logoPage(); },
  async bk() { backupPage(); },
  eq: () => listPage('equipment'), gar: () => listPage('warranties'), man: () => listPage('maintenance_tasks'), bld: () => S.cat ? listPage('building_items') : bldHub(),
  async ast() {
    await loadOwners(); S.stMode = ST_A; await sb.rpc('mark_late_requests');   // passa para "Atrasada" o que passou da data prevista sem ser concluído
    const { data } = await scoped(sb.from('service_requests').select('*')).order('created_at', { ascending: false }); S.rows.service_requests = data || [];
    await astLoadMsgs((data || []).map(r => r.id));
    setItems({ mlist: (data || []).map(r => ({ st: r.status, ur: UR[r.urgency] ? r.urgency : 'Média', hay: hayOf(r.residence_id, r.protocol, r.category, r.place, r.description), html: `<div class="card"><b>${esc(r.protocol)} — ${esc(r.category)}</b>${r.staff_unread ? ' <span class="badge s-late">Cliente respondeu</span>' : ''}${metaHtml(r.residence_id)}<div class="pickrow"><span class="pk"><span class="mute">Situação</span>${astStPick(r)}</span><span class="pk"><span class="mute">Urgência</span>${astUrPick(r)}</span></div><p class="mute meta">Local: ${esc(r.place || '—')}</p><p class="mute meta">Data prevista de atendimento: <b>${r.scheduled_for ? fmt(r.scheduled_for) : 'não definida'}</b></p>${r.preferred_date || r.contact_time ? `<p class="mute meta">Sugestão do cliente: <b>${r.preferred_date ? fmt(r.preferred_date) : ''}${r.preferred_date && r.contact_time ? ' · ' : ''}${r.contact_time ? esc(r.contact_time) : ''}</b></p>` : ''}<div class="reqdesc"><span class="lbl">O que o cliente descreveu</span><p>${esc(r.description || '—')}</p></div>${r.staff_note ? `<div class="reqdesc"><span class="lbl">Assistência que será feita</span><p>${esc(r.staff_note)}</p></div>` : ''}${astPreview(r.id)}<p class="mute">Contato: ${esc(r.contact_time || '—')} · aberta em ${fmt(r.created_at)}</p>${acts(`<button type="button" class="link" data-astv="${r.id}">Visualizar e responder</button>`, `<button type="button" class="link" data-em="service_requests:${r.id}:m">Mídias (${emSplit('service_requests', r, []).m.length})</button>`)}</div>` })) }, { mlist: 'Nenhuma solicitação de assistência.' });
    view.innerHTML = head('Assistência técnica', null) + `<div class="stbar" id="stbar" role="group" aria-label="Filtrar por situação">${stBarInner()}</div><div class="stbar" id="urbar" role="group" aria-label="Filtrar por urgência">${urBarInner()}</div>` + SHELL; paintItems();
  },
  async pl() { if (S.arg) return plantaDetail(S.arg); return plantasList(); },
};
async function plantasList() {
  await loadOwners(); await limparImagensPlantas();
  const { data } = await scoped(sb.from('floorplans').select('*')).order('created_at', { ascending: false });
  setItems({ mlist: (data || []).map(p => ({ hay: hayOf(p.residence_id, p.title, p.description), html: `<a class="card rescard" href="${S.scope ? `#res/${S.scope}/pl/${p.id}` : `#pl/${p.id}`}"><b>${esc(p.title)}</b>${metaHtml(p.residence_id)}${p.description ? `<span class="mute meta">${esc(p.description)}</span>` : ''}<span class="mute meta">${[...[['pdf', 'PDF', 'PDFs'], ['image', 'imagem', 'imagens'], ['video', 'vídeo', 'vídeos'], ['3d', 'arquivo 3D', 'arquivos 3D']].map(([t, a, b]) => { const n = (p.files || []).filter(x => x.type === t).length; return n ? n + ' ' + (n === 1 ? a : b) : ''; })].filter(Boolean).join(' · ') || 'Sem arquivos'}</span></a>` })) }, { mlist: 'Nenhuma planta cadastrada. Toque em + para cadastrar.' });
  view.innerHTML = head('Planta técnica', 'pl') + SHELL.replace('id="mlist"', 'id="mlist" class="rescards"'); paintItems();
}

async function render() {
  if (!S.profile || S.profile.role !== 'admin') return;
  const [key, arg, sub, cat] = (location.hash.slice(1) || 'res').split('/'), m = MENU.find(x => x[0] === key) || MENU[0]; S.menu = m[0];
  S.arg = ['res', 'pl'].includes(S.menu) ? (arg || null) : null; S.sub = S.menu === 'res' && S.arg && SECTIONS[sub] ? sub : null; S.scope = null;
  S.cat = S.menu === 'bld' && BCATS[arg] ? arg : (S.sub === 'bld' && BCATS[cat] ? cat : null);   // tipo de construção aberto (est, mat ou sis)
  S.plan = S.sub === 'pl' && cat ? cat : null;   // planta aberta dentro da residência
  S.dcat = S.menu === 'docs' && DCATS[arg] ? arg : (S.sub === 'docs' && DCATS[cat] ? cat : null);   // pasta de documentos aberta
  view.classList.toggle('wide', !!S.arg);
  $('#searchbar').hidden = (S.menu === 'res' && !!S.arg) || (S.menu === 'bld' && !S.cat) || (S.menu === 'docs' && !S.dcat) || (S.menu === 'pl' && !!S.arg) || !!S.plan || ['rep', 'logo', 'bk', 'orc', 'dos', 'via'].includes(S.menu);   // residência já escolhida, ou tela só com cards: a pesquisa não é necessária
  const tela = S.menu + '|' + (S.sub || '') + '|' + (S.cat || '') + '|' + (S.dcat || '');   // pesquisa e página voltam ao início ao trocar de módulo ou de seção da residência
  if (S.lastMenu !== tela) { S.q = ''; $('#resSearch').value = ''; S.lastMenu = tela; S.pages = {}; S.stf = new Set(); S.urf = new Set(); S.vgf = null; }
  S.noun = null;   // cada módulo começa com a pesquisa vazia
  document.querySelectorAll('#drawer a[data-m]').forEach(a => a.classList.toggle('on', a.dataset.m === S.menu));
  S.items = null;
  try { await PAGES[S.menu](); } catch (e) { view.innerHTML = '<p class="empty">Não foi possível carregar esta tela. ' + esc(e.message || '') + '</p>'; }
}
async function loadRes(pick) {
  await reloadRes();
  S.cur = S.res.find(r => r.id === pick) || S.res.find(r => S.cur && r.id === S.cur.id) || S.res[0] || null; render();
}


// ---------- menu lateral
function buildDrawer() {
  $('#drawer').innerHTML = `<div class="dhead"><strong class="logo">ASTELL<span>PAINEL ADMINISTRATIVO</span></strong><button type="button" class="dclose" data-dclose aria-label="Fechar menu">×</button></div><div class="dnav">${MENU.map(([k, l, i]) => `<a href="#${k}" data-m="${k}">${ico(IC[i])}<span>${l}</span></a>`).join('')}</div><div class="dfoot"><a href="index.html">${ico(IC.casa)}<span>Ver app do cliente</span></a><button type="button" class="ghost" data-out>Sair</button></div>`;
}
function drawer(open) { $('#drawer').classList.toggle('open', open); document.body.classList.toggle('nav-open', open); $('#drawer').setAttribute('aria-hidden', !open); $('#menuBtn').setAttribute('aria-expanded', open); if (open) { const x = $('#drawer .dclose'); if (x) x.focus(); } }
$('#menuBtn').onclick = () => drawer(true);   // o menu só abre aqui; para fechar é preciso clicar no X
$('#resSearch').addEventListener('input', e => {   // filtra a lista do módulo aberto (residências, ou os cards de cada módulo)
  S.q = e.target.value; const parts = (location.hash.slice(1) || 'res').split('/');
  if (parts.length === 2 && ['res', 'pl'].includes(parts[0])) location.hash = '#' + parts[0]; else { S.pages = {}; paintItems(); }
});
addEventListener('hashchange', () => { S.place = false; render(); });
addEventListener('keydown', e => {
  if (!$('#lb').hidden) { if (e.key === 'Escape') lbClose(); else if (e.key === 'ArrowRight') lbMove(1); else if (e.key === 'ArrowLeft') lbMove(-1); return; }
  if (e.key === 'Escape') { if (!closeFloating()) { const em = !!document.querySelector('#modal .emsheet, #modal form[data-form=ast]'); closeModal(); if (em) render(); } }
});

// ---------- acesso
// Login do painel: CPF + senha (cada CPF vira um e-mail interno no Supabase) ou conta Google
const PW_RULES = [['Mínimo de 8 caracteres', p => p.length >= 8], ['Letra maiúscula', p => /[A-Z]/.test(p)], ['Letra minúscula', p => /[a-z]/.test(p)], ['Número', p => /\d/.test(p)], ['Caractere especial (! @ # $ ...)', p => /[^A-Za-z0-9]/.test(p)]];
const pwList = p => PW_RULES.map(([t, f]) => `<li class="${f(p) ? 'ok' : ''}">${f(p) ? '✓' : '○'} ${t}</li>`).join('');
const strongPw = p => PW_RULES.every(([, f]) => f(p));
document.addEventListener('input', e => { const t = e.target; if (t.id === 'pw' && document.getElementById('pr')) document.getElementById('pr').innerHTML = pwList(t.value); });
const EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A10.7 10.7 0 0112 5c6.4 0 10 7 10 7a17 17 0 01-3.2 4.2M6.6 6.6A17 17 0 002 12s3.6 7 10 7a10.5 10.5 0 004.4-1M9.9 9.9a3 3 0 004.2 4.2"/></svg>';
const pwInput = (id, label, auto) => `<label>${label}<span class="pwbox"><input id="${id}" type="password" required autocomplete="${auto}"><button type="button" class="pweye" data-eye aria-label="Mostrar senha" aria-pressed="false">${EYE}</button></span></label>`;
document.addEventListener('click', async e => {   // olho do CPF no "Editar proprietário"
  const b = e.target.closest && e.target.closest('[data-cpfeye]'); if (!b) return; const i = $('#cpfv'), c = (S.owners || []).find(x => x.id === b.dataset.cpfeye); if (!i || !c) return;
  if (b.getAttribute('aria-pressed') === 'true') { i.value = cpfShow(c.cpf_mask); b.innerHTML = EYE; b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', 'Mostrar CPF'); return; }
  b.disabled = true; const { data, error } = await sb.rpc('admin_reveal_cpf', { p_id: c.id }); b.disabled = false;
  if (error) return toast('Não foi possível mostrar o CPF: ' + error.message, 1);
  if (!data) return toast('O CPF completo deste proprietário ainda não está guardado. Digite-o em "Novo CPF" e salve para poder visualizá-lo.', 1);
  i.value = cpfMask(data); b.innerHTML = EYE_OFF; b.setAttribute('aria-pressed', 'true'); b.setAttribute('aria-label', 'Ocultar CPF');
});
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-eye]'); if (!b) return; const i = b.parentElement.querySelector('input'), show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.innerHTML = show ? EYE_OFF : EYE; b.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha'); b.setAttribute('aria-pressed', String(show)); });
let REC_FLOW = /[#&]type=recovery/.test(location.hash);   // aberto pelo link de recuperação de senha
const msgBox = (el, html) => { el.innerHTML = html; el.hidden = !html; };
const CPFIN = '<label>CPF<input id="cp" class="cpf" inputmode="numeric" maxlength="14" placeholder="000.000.000-00" required autocomplete="off"></label>';
function loginScreen(mode = 'login') {
  $('#top').hidden = true; drawer(false);
  const su = mode === 'signup';
  view.innerHTML = `<div class="login"><form id="lf"><h1>ASTELL<span>PAINEL ADMINISTRATIVO</span></h1><p class="tag">Acesso restrito à equipe Astell.</p><h2>${su ? 'Primeiro acesso: crie sua senha' : 'Entrar'}</h2>
    ${su ? '<p class="lead">Informe o CPF e o e-mail liberados para o painel. Sugerimos o Gmail que você usa no celular: enviaremos um link de confirmação e a recuperação de senha também vai por ele.</p>' : `<button type="button" class="btn-google" id="gg">${GOOGLE_SVG}<span>Entrar com o Google</span></button><div class="or"><span>ou</span></div>`}
    ${CPFIN}${su ? '<label>E-mail<input id="em" type="email" required autocomplete="email" placeholder="seuemail@gmail.com"></label>' : ''}
    ${pwInput('pw', 'Senha', su ? 'new-password' : 'current-password')}
    ${su ? `<ul class="pwrules" id="pr">${pwList('')}</ul>${pwInput('pw2', 'Confirmar senha', 'new-password')}` : ''}
    <p class="warn" id="lm" hidden></p>
    <button class="btn-main">${su ? 'Criar acesso' : 'Entrar no painel'}</button>
    ${su ? '' : '<button type="button" id="fg" class="btn-text">Esqueci minha senha</button>'}
    <p class="switch">${su ? 'Já criou sua senha?' : 'Primeiro acesso?'} <button type="button" id="sw" class="btn-text">${su ? 'Entrar' : 'Criar senha'}</button></p>
    <p class="fine"><a href="index.html" style="color:#9fb5c1">Ir para o aplicativo do cliente</a></p></form></div>`;
  $('#sw').onclick = () => loginScreen(su ? 'login' : 'signup');
  if ($('#fg')) $('#fg').onclick = forgotScreen;
  if ($('#gg')) $('#gg').onclick = async () => { if (location.protocol === 'file:') return toast('O login com Google não funciona com o arquivo aberto direto. Abra por um endereço http ou https.', 1); const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } }); if (error) toast('Não foi possível entrar com o Google.', 1); };
  $('#lf').onsubmit = async e => {
    e.preventDefault(); const cpf = cpfDigits($('#cp').value), password = $('#pw').value, btn = $('#lf .btn-main'), lm = $('#lm'); msgBox(lm, '');
    if (!cpfOk(cpf)) return toast('CPF inválido. Confira os números.', 1);
    if (!su) {
      if (!strongPw(password)) return toast('CPF ou senha incorretos.', 1);
      btn.disabled = true; const { data: em } = await sb.rpc('cpf_login_email', { p_cpf: cpf });
      const r = em ? await sb.auth.signInWithPassword({ email: em, password }) : { error: { message: 'x' } }; btn.disabled = false;
      if (r.error) msgBox(lm, /confirm/i.test(r.error.message) ? 'Confirme seu e-mail pelo link que enviamos e tente de novo.' : /rate|too many/i.test(r.error.message) ? 'Muitas tentativas. Aguarde alguns minutos.' : 'CPF ou senha incorretos. Se acabou de criar o acesso, confirme primeiro o link enviado ao seu e-mail.'); return;
    }
    const email = $('#em').value.trim().toLowerCase();
    if (!strongPw(password)) return toast('A senha não atende a todos os requisitos.', 1);
    if (password !== $('#pw2').value) return toast('As senhas não são iguais.', 1);
    btn.disabled = true; const { data: ck } = await sb.rpc('signup_check', { p_cpf: cpf, p_email: email, p_scope: 'admin' });
    if (!ck || !ck.ok) { btn.disabled = false; return msgBox(lm, 'Este CPF e e-mail não estão liberados para o painel.'); }
    const { data, error } = await sb.auth.signUp({ email, password, options: { data: { cpf }, emailRedirectTo: location.origin + location.pathname } }); btn.disabled = false;
    if ((error && /registered|exists/i.test(error.message)) || (data && data.user && data.user.identities && data.user.identities.length === 0)) {   // e-mail que já tem acesso (ex.: Google): o dono define a senha pelo link enviado ao próprio e-mail
      const r = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      return msgBox(lm, r.error ? 'Este e-mail já tem acesso, mas não foi possível enviar o link agora (' + esc(r.error.message) + '). Tente em alguns minutos.' : 'Este e-mail já tinha acesso. Enviamos um link para você definir a senha de CPF: abra o e-mail (veja o spam), toque no link, informe o CPF e crie a senha.');
    }
    if (error) return msgBox(lm, 'Não foi possível criar o acesso: ' + esc(error.message));
    if (!data.session) confirmScreen(email, true);
  };
}
function forgotScreen() {
  $('#top').hidden = true; drawer(false);
  view.innerHTML = `<div class="login"><form id="ff"><h1>ASTELL<span>PAINEL ADMINISTRATIVO</span></h1><h2>Recuperar senha</h2><p class="lead">Informe seu CPF. Enviaremos um link para o e-mail usado no primeiro acesso.</p>${CPFIN}<p class="warn" id="lm" hidden></p><button class="btn-main">Enviar link</button><button type="button" id="bk" class="btn-text">Voltar</button></form></div>`;
  $('#bk').onclick = () => loginScreen();
  $('#ff').onsubmit = async e => { e.preventDefault(); const cpf = cpfDigits($('#cp').value), btn = $('#ff .btn-main'); if (!cpfOk(cpf)) return toast('CPF inválido. Confira os números.', 1);
    btn.disabled = true; const { data: em } = await sb.rpc('cpf_login_email', { p_cpf: cpf }); const rr = em ? await sb.auth.resetPasswordForEmail(em, { redirectTo: location.origin + location.pathname }) : {}; btn.disabled = false;
    if (rr.error) return msgBox($('#lm'), 'Não foi possível enviar o e-mail agora (' + esc(rr.error.message) + '). Tente novamente em alguns minutos.');
    msgBox($('#lm'), 'Se o CPF tiver acesso, enviamos o link para o e-mail cadastrado. Confira também a caixa de spam.'); };
}
function recoveryScreen(session) {
  $('#top').hidden = true; drawer(false);
  const needCpf = !/^\d{11}$/.test(String(((session && session.user && session.user.user_metadata) || {}).cpf || ''));   // conta que já existia (ex.: Google): confirma o CPF aqui
  view.innerHTML = `<div class="login"><form id="rf"><h1>ASTELL<span>PAINEL ADMINISTRATIVO</span></h1><h2>${needCpf ? 'Crie sua senha de acesso' : 'Crie uma nova senha'}</h2>
    ${needCpf ? CPFIN : ''}${pwInput('pw', 'Nova senha', 'new-password')}<ul class="pwrules" id="pr">${pwList('')}</ul>${pwInput('pw2', 'Confirmar nova senha', 'new-password')}<button class="btn-main">Salvar senha</button></form></div>`;
  $('#rf').onsubmit = async e => {
    e.preventDefault(); const p = $('#pw').value, cpf = needCpf ? cpfDigits($('#cp').value) : '';
    if (needCpf && !cpfOk(cpf)) return toast('CPF inválido. Confira os números.', 1); if (!strongPw(p)) return toast('A senha não atende a todos os requisitos.', 1); if (p !== $('#pw2').value) return toast('As senhas não são iguais.', 1);
    const { error } = await sb.auth.updateUser(needCpf ? { password: p, data: { cpf } } : { password: p }); if (error) return toast('Não foi possível salvar a senha: ' + error.message, 1);
    if (needCpf) {   // vincula a conta ao CPF (exige e-mail confirmado igual ao cadastrado pela Astell)
      const { data: c } = await sb.rpc('claim_my_cpf');
      if (!c || !c.ok) { toast('Senha salva, mas o CPF e o e-mail não conferem com o cadastro. Fale com a Astell.', 1); REC_FLOW = false; history.replaceState(null, '', location.pathname); const { data: s2 } = await sb.auth.getSession(); return start(s2.session); }
      REC_FLOW = false; history.replaceState(null, '', location.pathname); toast('Senha criada! Da próxima vez entre com CPF e senha.'); const { data: s2 } = await sb.auth.getSession(); return start(s2.session);
    }
    REC_FLOW = false; history.replaceState(null, '', location.pathname); toast('Senha alterada! Entre com seu CPF e a nova senha.'); await sb.auth.signOut();
  };
}
function confirmScreen(email, fresh) {
  $('#top').hidden = true; drawer(false);
  view.innerHTML = `<div class="login"><form id="cm"><h1>ASTELL<span>PAINEL ADMINISTRATIVO</span></h1><h2>Confirme seu e-mail</h2><p class="lead">${fresh ? 'Acesso criado! ' : ''}Enviamos um link de confirmação para <b>${esc(email)}</b>. Toque no link (veja também o spam) e volte aqui para entrar.</p><button type="button" id="rs" class="btn-main">Reenviar e-mail</button><button type="button" id="bk" class="btn-text">Voltar ao login</button></form></div>`;
  $('#bk').onclick = async () => { await sb.auth.signOut(); loginScreen(); };
  $('#rs').onclick = async () => { const { error } = await sb.auth.resend({ type: 'signup', email }); toast(error ? 'Não foi possível reenviar agora. Tente em alguns minutos.' : 'E-mail reenviado.', !!error); };
}
function deniedScreen() {
  $('#top').hidden = true; drawer(false);
  view.innerHTML = `<div class="login"><form><h1>ASTELL<span>PAINEL ADMINISTRATIVO</span></h1><h2 style="margin-top:28px">Acesso restrito</h2><p class="lead">Esta conta não tem permissão de administrador. Se você é cliente, use o aplicativo.</p><a href="index.html"><button type="button" class="btn-main">Ir para o aplicativo</button></a><button type="button" class="btn-text" data-out>Sair</button></form></div>`;
}
async function start(session) {
  if (!session) { S.profile = null; S.cur = null; return loginScreen(); }
  if (REC_FLOW) return recoveryScreen(session);
  if (/^\d{11}$/.test(String((session.user.user_metadata || {}).cpf || ''))) { const { data: c } = await sb.rpc('claim_my_cpf'); if (c && c.code === 'UNCONFIRMED') return confirmScreen(session.user.email); }   // libera o painel para CPF + e-mail autorizados (staff_cpfs)
  const { data } = await sb.from('profiles').select('*').eq('id', session.user.id).single();
  S.profile = data;
  if (!data || data.role !== 'admin') return deniedScreen();
  $('#top').hidden = false; buildDrawer(); await loadLogo(); await loadRes();
}
sb.auth.getSession().then(({ data }) => start(data.session));
sb.auth.onAuthStateChange((ev, s) => {
  if (ev === 'PASSWORD_RECOVERY') REC_FLOW = true;
  if (ev === 'SIGNED_IN' && S.profile && s && S.profile.id === s.user.id) return;
  if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') setTimeout(() => start(s), 0);
});


// ---------- ações
document.addEventListener('click', async e => {
  if (e.target.id === 'modal') return closeModal();
  if (e.target.id === 'lb') { if ($('#lb').classList.contains('fresh')) return; return lbClose(); }   // logo após abrir, um segundo clique do duplo clique não fecha
  if (e.target.classList && e.target.classList.contains('comboq')) comboList(e.target.closest('.combo'));
  closeFloating(e.target);   // clique fora fecha calendário e listas de pesquisa
  const el = e.target.closest('[data-lbx],[data-lbn],[data-mi],[data-dclose],[data-cal],[data-calnav],[data-day],[data-caltoday],[data-calclear],[data-pg],[data-newres],[data-newown],[data-ownunlink],[data-ownedit],[data-oedit],[data-addopt],[data-reedit],[data-reunlink],[data-upl],[data-pickfiles],[data-unstage],[data-savefiles],[data-mtab],[data-selmode],[data-selid],[data-seldel],[data-mvis],[data-gal],[data-gvis],[data-gdel],[data-add],[data-edit],[data-vis],[data-del],[data-done],[data-open],[data-rel],[data-deldoc],[data-delplan],[data-close],[data-place],[data-plan],[data-pledit],[data-dl],[data-stopen],[data-stset],[data-stf],[data-urf],[data-vgf],[data-astv],[data-astsend],[data-copy],[data-em],[data-emup],[data-emtab],[data-emselmode],[data-emsid],[data-emdel],[data-emdd],[data-emvis],[data-emi],[data-bm],[data-v3d],[data-pm],[data-deldc],[data-reprint],[data-repcsv],[data-bk],[data-logodel],[data-out]');
  if (!el) return; const d = el.dataset, done = (err, ok) => { err ? toast(err, 1) : toast(ok); render(); };
  if (d.close !== undefined) { if (S.stack.length) popModal(null); else { hardClose(); await render(); } }
  // botão "Cadastrar" ao lado do select de residência: abre o cadastro por cima e, ao salvar, volta com a nova residência já selecionada
  if (d.newres !== undefined) { const box = el.closest('.combo'); pushModal(r => comboPick(box, r.id)); ADD.res(box.dataset.combo === 'resmulti'); }
  if (d.dclose !== undefined) drawer(false);
  if (d.lbx !== undefined) lbClose();
  if (d.lbn) lbMove(+d.lbn);
  if (d.mi && !S.sel.on) {
    const mx = (S.mediaRows || []).find(x => x.id === d.mi);
    if (mx && isVid(mx)) lbOpen(d.mi);   // vídeo: um clique já amplia (sem tocar sozinho)
    else { const t = Date.now(); if (S.lastMi === d.mi && t - S.lastMiT < 450) { S.lastMi = null; lbOpen(d.mi); } else { S.lastMi = d.mi; S.lastMiT = t; } }   // imagem: dois cliques seguidos (vale também no toque do celular)
  }
  if (d.cal !== undefined) { const box = el.closest('[data-date]'), pop = box.querySelector('.calpop'); if (pop.hidden) calOpen(box); else pop.hidden = true; }
  if (d.calnav) { const box = el.closest('[data-date]'), pop = box.querySelector('.calpop'), dt = new Date(+pop.dataset.y, +pop.dataset.m + +d.calnav, 1); calRender(box, dt.getFullYear(), dt.getMonth()); calReveal(pop); }
  if (d.day) { const box = el.closest('[data-date]'); calSet(box, d.day); box.querySelector('.calpop').hidden = true; }
  if (d.caltoday !== undefined) { const box = el.closest('[data-date]'), n = new Date(); calSet(box, isoOf(n.getFullYear(), n.getMonth(), n.getDate())); box.querySelector('.calpop').hidden = true; }
  if (d.calclear !== undefined) { const box = el.closest('[data-date]'); calSet(box, ''); box.querySelector('.calpop').hidden = true; }
  if (d.pg) { const [id, n] = d.pg.split(':'); S.pages[id] = +n; paintItems(); const t = $('#' + id); if (t) window.scrollTo({ top: Math.max(0, t.getBoundingClientRect().top + scrollY - 160), behavior: 'smooth' }); }
  // botão "Cadastrar" ao lado dos proprietários (dentro do cadastro de residência)
  if (d.newown !== undefined) { const box = el.closest('.ownpick'), hid = box.querySelector('[name=owner_ids]'); pushModal(o => { hid.value = [...(hid.value ? hid.value.split(',') : []), o.id].join(','); refreshOwnPick(box); }); openOwnerAdd(true); }
  if (d.ownunlink) { const box = el.closest('.ownpick'), h = box.querySelector('[name=owner_ids]'); h.value = h.value.split(',').filter(x => x && x !== d.ownunlink).join(','); refreshOwnPick(box); }
  if (d.ownedit) { const box = el.closest('.ownpick'); pushModal(() => refreshOwnPick(box)); openOwnerEdit(d.ownedit, { fromRes: true }); }
  if (d.gal) { const [, id] = d.gal.split(':'), t = S.rows.maintenance_tasks.find(x => x.id === id); S.gal = { kind: 'maintenance', refId: id, resId: t.residence_id, title: t.name }; gallery(); }
  if (d.stopen !== undefined) { const m = el.parentElement.querySelector('.stmenu'), abrir = m.hidden; closeFloating(); m.hidden = !abrir; el.setAttribute('aria-expanded', abrir); }
  if (d.astv) astView(d.astv);
  if (d.astsend) astSend(d.astsend);
  if (d.urf) { if (S.urf.has(d.urf)) S.urf.delete(d.urf); else S.urf.add(d.urf); S.pages = {}; $('#urbar').innerHTML = urBarInner(); paintItems(); }
  if (d.stset) { const [tb, col, sid, sv] = d.stset.split('|'); const { error } = await sb.from(tb).update({ [col]: sv }).eq('id', sid);
    if (!error && tb === 'service_requests' && col === 'status') { const rr = (S.rows.service_requests || []).find(x => x.id === sid); if (rr) await sb.from('history_events').insert({ residence_id: rr.residence_id, category: 'Assistência', description: 'Solicitação atualizada: ' + sv }); }
    const msg = (col === 'urgency' ? 'Urgência alterada para ' : 'Situação alterada para ') + sv + '.';
    if (el.closest('#modal')) { if (error) return toast('Não foi possível alterar.', 1); const rr = (S.rows.service_requests || []).find(x => x.id === sid); if (rr) rr[col] = sv; const ta = $('#modal textarea[name=staff_note]'); const di = $('#modal input[name=scheduled_for]'); astView(sid, ta ? ta.value : undefined, di ? di.value : undefined); return toast(msg); }
    done(error && 'Não foi possível alterar.', msg); }
  if (d.vgf) { S.vgf = S.vgf === d.vgf ? null : d.vgf; S.pages = {}; $('#vgbar').innerHTML = vgBarInner(); paintItems(); }
  if (d.stf) { if (d.stf === 'all') S.stf = new Set(); else { if (S.stMode === WST) S.stf = S.stf.has(d.stf) ? new Set() : new Set([d.stf]); else { if (S.stf.has(d.stf)) S.stf.delete(d.stf); else S.stf.add(d.stf); if (S.stf.size === Object.keys(stMap()).length) S.stf = new Set(); } } S.pages = {}; $('#stbar').innerHTML = stBarInner(); paintItems(); }
  if (d.v3d) { const [vp, vn, vs] = d.v3d.split('|'), { data: vu } = await sb.storage.from('documents').createSignedUrl(vp, 3600); $('#modal').innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="Arquivo 3D"><div class="sheethead"><b>Arquivo 3D</b><button type="button" class="x" data-close aria-label="Fechar">×</button></div>${plFileBlock({ type: '3d', name: vn, path: vp, size: +vs }, vu ? vu.signedUrl : '')}</div>`; $('#modal').hidden = false; if (PL_VIEW.includes(plExt(vn))) { loadMV(); $('#modal').querySelectorAll('model-viewer').forEach(m => m.addEventListener('error', () => { const p = m.parentElement.querySelector('.mvfail'); if (p) p.hidden = false; })); } }
  if (d.pm) { const [pi] = d.pm.split('|'), cp = S.curPlan, vis = ((cp && cp.files) || []).map((x, j) => ({ x, j })).filter(o => o.x.type === 'image' || o.x.type === 'video'); lbOpenList(vis.map(({ x, j }) => ({ id: cp.id + j, url: x.url, media_type: x.type })), Math.max(0, vis.findIndex(o => o.j === +pi))); }
  if (d.bm) { const [bk, bid, bi] = d.bm.split('|'), row = (S.rows[bk] || []).find(x => x.id === bid); if (row) { const vis = (row.media || []).map((x, j) => ({ x, j })).filter(o => o.x.type === 'image' || o.x.type === 'video'); lbOpenList(vis.map(({ x, j }) => ({ id: bid + j, url: x.url, media_type: x.type === 'video' ? 'video' : 'image' })), Math.max(0, vis.findIndex(o => o.j === +bi))); } }
  if (d.upl) openUpload(d.upl.split(':')[1]);
  if (d.pickfiles !== undefined) $('#fileIn').click();
  if (d.unstage !== undefined) { S.up.files.splice(+d.unstage, 1); renderStage(); }
  if (d.savefiles !== undefined) saveStaged();
  if (d.mtab) { S.mTab = d.mtab; resetSel(); renderMedia(); }
  if (d.selmode !== undefined) { S.sel = { on: !S.sel.on, ids: new Set() }; renderMedia(); }
  if (d.selid) { const s = S.sel.ids; if (s.has(d.selid)) s.delete(d.selid); else s.add(d.selid); renderMedia(); }
  if (d.seldel !== undefined && S.sel.ids.size) {
    const ids = [...S.sel.ids];
    if (await ask(`Excluir ${ids.length} ${ids.length === 1 ? 'item selecionado' : 'itens selecionados'}? Eles deixam de aparecer no app. Os arquivos continuam guardados no Cloudinary.`)) {
      const { error } = await sb.from('images').delete().in('id', ids);
      if (error) toast('Não foi possível excluir.', 1); else toast(ids.length === 1 ? 'Item excluído.' : ids.length + ' itens excluídos.');
      resetSel(); await loadMedia(); renderMedia();
    }
  }
  if (d.mvis) { const x = S.mediaRows.find(i => i.id === d.mvis); const { error } = await sb.from('images').update({ visible: x.visible === false }).eq('id', x.id); if (error) toast('Não foi possível alterar.', 1); await loadMedia(); renderMedia(); }
  if (d.gvis) { const x = S.imgs.find(i => i.id === d.gvis); const { error } = await sb.from('images').update({ visible: x.visible === false }).eq('id', x.id); if (error) toast('Não foi possível alterar.', 1); await gallery(); }
  if (d.gdel && await ask('Excluir esta imagem do sistema? O arquivo continua guardado no Cloudinary.')) { const { error } = await sb.from('images').delete().eq('id', d.gdel); if (error) toast('Não foi possível excluir.', 1); else toast('Imagem excluída.'); await gallery(); }
  if (d.add) openAdd(d.add);
  if (d.em) { const [ek, eid, ev] = d.em.split(':'); await emOpen(ek, eid, ev); }
  if (d.emup) { const fi = $('#emFile'); if (fi) { const C = EM[S.em.k]; fi.dataset.kind = d.emup; fi.accept = d.emup === 'm' ? (C.vid ? 'image/*,video/*' : 'image/*') : '.pdf,application/pdf' + (S.em.k === 'building_items' && (emRow(S.em.k, S.em.id) || {}).category === 'Estrutura' ? accept3d() : ''); fi.click(); } }
  if (d.emtab) { S.em.tab = d.emtab; S.em.sel = { on: false, ids: new Set() }; emRender(); }
  if (d.emselmode !== undefined) { S.em.sel = { on: !S.em.sel.on, ids: new Set() }; emRender(); }
  if (d.emsid) { const q = S.em.sel.ids; if (q.has(d.emsid)) q.delete(d.emsid); else q.add(d.emsid); emRender(); }
  if (d.emdel !== undefined && S.em.sel.ids.size && await ask(`Excluir ${S.em.sel.ids.size} ${S.em.sel.ids.size === 1 ? 'item selecionado' : 'itens selecionados'}?`)) await emRemove([...S.em.sel.ids]);
  if (d.emdd !== undefined && await ask('Excluir este documento?')) await emRemove(['a' + d.emdd]);
  if (d.emvis) { const E = S.em, row = emRow(E.k, E.id), C = EM[E.k], vis = emSplit(E.k, row, E.imgs).m.find(x => x.key === d.emvis);
    if (vis) { if (vis.src === 'i') { const r = await sb.from('images').update({ visible: !vis.visible }).eq('id', vis.id); if (r.error) toast('Não foi possível alterar.', 1); } else { const arr = (row[C.arr] || []).map((x, i) => i === vis.idx ? { ...x, visible: vis.visible ? false : true } : x); const r = await emSave(arr); if (r.error) toast('Não foi possível alterar.', 1); } await emLoad(); emRender(); } }
  if (d.emi && !S.em.sel.on) { const E = S.em, row = emRow(E.k, E.id), m = emSplit(E.k, row, E.imgs).m; m.forEach(x => { if (x.path) x.url = E.urls[x.path]; }); const shown = { all: m, img: m.filter(x => x.type === 'image'), vid: m.filter(x => x.type === 'video') }[E.tab] || m, i = shown.findIndex(x => x.key === d.emi), x = shown[i];
    const abrir = () => lbOpenList(shown.map(y => ({ id: y.key, url: y.url, media_type: y.type })), i);
    if (x && x.type === 'video') abrir(); else if (x) { const t = Date.now(); if (S.lastEmi === d.emi && t - S.lastEmiT < 450) { S.lastEmi = null; abrir(); } else { S.lastEmi = d.emi; S.lastEmiT = t; } } }
  if (d.copy) { const [ck, ...cr] = d.copy.split(':'); openCopy(ck, cr.join(':')); }
  if (d.edit) { const [k, id] = d.edit.split(':'); openEdit(k, id); }
  if (d.vis) { const [k, id] = d.vis.split(':'), r = S.rows[k].find(x => x.id === id); const { error } = await sb.from(k).update({ visible: !r.visible }).eq('id', id); done(error && 'Não foi possível alterar.', r.visible ? 'Oculto do cliente.' : 'Visível ao cliente.'); }
  if (d.del && await ask('Excluir este registro?')) { const [k, id] = d.del.split(':'), old = ((S.rows[k] || []).find(x => x.id === id) || {}).media || []; const { error } = await sb.from(k).delete().eq('id', id); const pp = old.filter(x => x.path).map(x => x.path); if (!error && pp.length) await sb.storage.from('documents').remove(pp); done(error && 'Não foi possível excluir.', 'Registro excluído.'); }
  if (d.deldoc && await ask('Excluir este documento?')) { const [id, p] = d.deldoc.split('|'); await sb.storage.from('documents').remove([p]); const { error } = await sb.from('documents').delete().eq('id', id); done(error && 'Não foi possível excluir.', 'Documento excluído.'); }
  if (d.delplan && await ask('Excluir esta planta, os arquivos dela e todos os pontos marcados nela?')) { const cp = S.curPlan, paths = cp ? [cp.path, ...(cp.files || []).map(x => x.path)].filter(Boolean) : []; const { error } = await sb.from('floorplans').delete().eq('id', d.delplan); if (!error && paths.length) await sb.storage.from('documents').remove(paths); if (error) toast('Não foi possível excluir.', 1); else { toast('Planta excluída.'); location.hash = S.scope ? '#res/' + S.scope + '/pl' : '#pl'; } }
  if (d.pledit && S.curPlan) openPlEdit(S.curPlan);
  if (d.dl) { const [dp, dn] = d.dl.split('|'); const { data, error } = await sb.storage.from('documents').createSignedUrl(dp, 60, { download: dn }); if (error) toast('Não foi possível baixar.', 1); else { const a = document.createElement('a'); a.href = data.signedUrl; a.download = dn; document.body.appendChild(a); a.click(); a.remove(); } }
  if (d.open) { const { data, error } = await sb.storage.from('documents').createSignedUrl(d.open, 60); error ? toast('Não foi possível abrir.', 1) : window.open(data.signedUrl, '_blank', 'noopener'); }
  if (d.done) {
    const t = S.rows.maintenance_tasks.find(x => x.id === d.done), today = new Date().toISOString().slice(0, 10), nx = t.interval_months ? addMonths(today, +t.interval_months).toISOString().slice(0, 10) : null;
    const { error } = await sb.from('maintenance_tasks').update({ last_done: today, next_due: nx, status: nx ? 'Pendente' : 'Concluída' }).eq('id', t.id);
    if (!error) await sb.from('history_events').insert({ residence_id: t.residence_id, category: 'Manutenção', description: 'Manutenção executada: ' + t.name });
    done(error && 'Não foi possível registrar.', 'Execução registrada.');
  }
  if (d.oedit) openOwnerEdit(d.oedit);
  if (d.addopt) comboPick(el.closest('.combo'), d.addopt);
  if (d.reunlink) { const box = el.closest('.resmulti'), h = box.querySelector('[name=res_ids]'); h.value = h.value.split(',').filter(x => x && x !== d.reunlink).join(','); refreshResMulti(box); }
  if (d.reedit) { const box = el.closest('.resmulti'); pushModal(() => refreshResMulti(box)); openEdit('res', d.reedit, { fromOwner: true }); }
  if (d.rel && await ask('Liberar este CPF? O acesso atual do cliente será removido e outro cadastro poderá usá-lo.', 'Liberar')) { const { error } = await sb.rpc('admin_release_cpf', { p_cpf: d.rel }); done(error && 'Não foi possível liberar.', 'CPF liberado.'); }
  if (d.place !== undefined) { S.place = !S.place; render(); }
  if (d.plan && S.place) { const b = el.getBoundingClientRect(); S.pend = { x: +((e.clientX - b.left) / b.width * 100).toFixed(2), y: +((e.clientY - b.top) / b.height * 100).toFixed(2) }; modal('Novo ponto na planta', fld(['category', 'Categoria', PT_CATS]) + '<label>Identificação<input name="label" required></label><label>Detalhes<textarea name="description" rows="3"></textarea></label>', 'data-form="add:pt"', 'Salvar ponto'); }
  if (d.deldc && await ask('Excluir este registro e os arquivos dele?')) {
    const row = (S.rows.doc_records || []).find(x => x.id === d.deldc), paths = row ? (row.files || []).map(x => x.path) : [];
    const { error } = await sb.from('doc_records').delete().eq('id', d.deldc); if (!error && paths.length) await sb.storage.from('documents').remove(paths);
    done(error && 'Não foi possível excluir.', 'Registro excluído.');
  }
  if (d.reprint !== undefined) repPrint();
  if (d.repcsv !== undefined) repCsv();
  if (d.bk) runBackup(d.bk === 'full', !!($('#bkhash') && $('#bkhash').checked));
  if (d.logodel !== undefined && await ask('Remover a logo? O sistema volta a mostrar o texto ASTELL.', 'Remover')) { const { error } = await sb.from('app_settings').delete().eq('key', 'logo_url'); if (error) toast('Não foi possível remover.', 1); else { S.logo = null; applyLogo(); toast('Logo removida.'); render(); } }
  if (d.out !== undefined) sb.auth.signOut();
});
document.addEventListener('change', e => {
  if (e.target.id === 'emFile') { const fl = [...e.target.files], kd = e.target.dataset.kind; e.target.value = ''; emUpload(fl, kd); return; }
  if (e.target.name === 'category' && e.target.form) { const mi = e.target.form.querySelector('input[name=media][data-d3]'); if (mi) { const on = e.target.value === mi.dataset.d3; mi.accept = mi.dataset.base + (on ? accept3d() : ''); const h = e.target.form.querySelector('[data-mhint]'); if (h) h.textContent = mediaHint('building_items', e.target.value); } }
  if (e.target.name === 'type' && e.target.closest && e.target.closest('.repform')) { const n = $('#repnote'); if (n) n.textContent = repNote(e.target.value); }
  if (e.target.id === 'fileIn') { stageFiles([...e.target.files]); e.target.value = ''; }
  if (e.target.matches && e.target.matches('[data-pp]')) { S.pp = +e.target.value; try { localStorage.setItem('astell_pp', S.pp); } catch (x) { /* ok */ } S.pages = {}; paintItems(); }
});
document.addEventListener('dragover', e => { if ($('#modal').hidden) return; e.preventDefault(); const z = $('#drop'); if (z) z.classList.toggle('over', !!(e.target.closest && e.target.closest('#drop'))); });
document.addEventListener('dragleave', e => { const z = $('#drop'); if (z && !e.relatedTarget) z.classList.remove('over'); });
document.addEventListener('drop', e => { if ($('#modal').hidden) return; e.preventDefault(); const z = $('#drop'); if (z) z.classList.remove('over'); if (e.target.closest && e.target.closest('#drop') && e.dataTransfer) stageFiles([...e.dataTransfer.files]); });
document.addEventListener('input', e => {
  const t = e.target; if (!t.classList) return;
  if (t.classList.contains('cpf')) t.value = cpfMask(t.value);
  if (t.classList.contains('tel')) t.value = telMask(t.value);
  if (t.classList.contains('datetxt')) {   // dd/mm/aaaa
    const box = t.closest('[data-date]'), d = t.value.replace(/\D/g, '').slice(0, 8);
    t.value = d.length > 4 ? `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}` : d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
    const iso = parseBr(t.value); box.querySelector('[type=hidden]').value = iso || ''; t.setCustomValidity(t.value && !iso ? 'Data inválida. Use dd/mm/aaaa.' : '');
    if (iso && box.querySelector('[type=hidden]').name === 'last_done') maintAuto(t.closest('form'));
    if (iso && !box.querySelector('.calpop').hidden) calRender(box, +iso.slice(0, 4), +iso.slice(5, 7) - 1);
  }
  if (t.classList.contains('comboq')) { const box = t.closest('.combo'); if (box.dataset.combo === 'res') { box.querySelector('[name=residence_id]').value = ''; if (t.required) t.setCustomValidity('Escolha uma residência da lista.'); } comboList(box); }
});
document.addEventListener('focusin', e => { if (e.target.classList && e.target.classList.contains('comboq')) comboList(e.target.closest('.combo')); });
document.addEventListener('mousedown', e => { const li = e.target.closest && e.target.closest('.combolist li[data-opt]'); if (!li) return; e.preventDefault(); const box = li.closest('.combo'); if (!['resmulti', 'own'].includes(box.dataset.combo)) comboPick(box, li.dataset.opt); });   // na lista de residências do proprietário só o botão Adicionar escolhe
document.addEventListener('keydown', e => {   // setas, Enter e Esc dentro da pesquisa de residência/proprietário
  const q = e.target.classList && e.target.classList.contains('comboq') ? e.target : null; if (!q) return;
  const box = q.closest('.combo'), ul = box.querySelector('.combolist'), lis = [...ul.querySelectorAll('li[data-opt]')]; let i = lis.findIndex(l => l.classList.contains('on'));
  if (e.key === 'Escape' && !ul.hidden) { e.preventDefault(); comboClose(box); e.stopPropagation(); return; }   // preventDefault: o Esc nativo do campo de busca apagaria o texto
  if (e.key === 'Enter') { e.preventDefault(); if (!ul.hidden && i >= 0) comboPick(box, lis[i].dataset.opt); return; }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (ul.hidden) return comboList(box); if (!lis.length) return; if (i >= 0) lis[i].classList.remove('on'); i = (i + (e.key === 'ArrowDown' ? 1 : -1) + lis.length) % lis.length; lis[i].classList.add('on'); lis[i].scrollIntoView({ block: 'nearest' }); }
});

const ownerParams = (o, cpf) => ({ p_name: o.name, p_cpf: cpf, p_email: o.email || null, ...(o.phone ? { p_phone: o.phone } : {}), ...(o.whatsapp ? { p_whatsapp: o.whatsapp } : {}) });
const sameSet = (a, b) => a.length === b.length && a.every(x => b.includes(x));
document.addEventListener('submit', async e => {
  const f = e.target, id = f.dataset.form; if (!id) return; e.preventDefault();
  if (id === 'gal') return uploadImages(f);
  const o = clean(Object.fromEntries(new FormData(f))), [op, k] = id.split(':'), nested = S.stack.length > 0; let r;
  if (id === 'rep') return runReport(f);
  if (k === 'warranties' && !telOk(o.supplier_phone)) return toast('Telefone inválido. Use DDD + número.', 1);
  if (k === 'maintenance_tasks' && o.interval_months) o.frequency = `${o.interval_months} ${+o.interval_months === 1 ? 'mês' : 'meses'}`;
  if (id === 'logo') {
    const file = f.file.files[0]; if (!file) return;
    if (!/^image\/(png|jpeg|svg\+xml|webp)$/.test(file.type)) return toast('Envie PNG, JPG, SVG ou WEBP.', 1);
    if (file.size > 5 * 1048576) return toast('A logo deve ter até 5 MB.', 1);
    const b = f.querySelector('button'); b.disabled = true; toast('Enviando a logo…');
    try {
      const j = await cldPost(file, 'astell-home/logo');
      const { error } = await sb.from('app_settings').upsert({ key: 'logo_url', value: j.secure_url, updated_at: new Date().toISOString() });
      if (error) throw new Error(error.message + ' (rode o schema_v9.sql)');
      S.logo = j.secure_url; applyLogo(); toast('Logo salva.'); render();
    } catch (err) { b.disabled = false; toast('Não foi possível salvar a logo: ' + err.message, 1); }
    return;
  }
  if (op === 'add' && (T[k] || ['docs', 'dc', 'pl'].includes(k)) && !o.residence_id) return toast('Selecione a residência (ou cadastre uma nova ao lado).', 1);
  const rid = o.residence_id;
  if (id === 'ast') { r = await sb.from('service_requests').update({ staff_note: (o.staff_note || '').trim() || null, scheduled_for: o.scheduled_for || null }).eq('id', f.dataset.id); }
  else if (id === 'add:res') {
    const { owner_ids, ...fields } = o; r = await sb.from('residences').insert(fields).select().single();
    if (!r.error) {
      const ids = (owner_ids || '').split(',').filter(Boolean); let linkErr = false;
      for (const oid of ids) { const l = await sb.rpc('admin_link_cpf', { p_cpf: oid, p_res: r.data.id }); if (l.error) linkErr = true; }
      await reloadRes(); const novo = r.data;
      if (linkErr) toast('Residência cadastrada, mas não foi possível vincular todos os proprietários.', 1);
      if (nested) { popModal(novo); if (!linkErr) toast('Residência cadastrada e selecionada.'); return; }
      closeModal(); await loadRes(novo.id); location.hash = '#res/' + novo.id; if (!linkErr) toast('Residência cadastrada. Complete o cadastro e envie as imagens e vídeos.'); return;
    }
  }
  else if (id === 'edit:res') {
    const { owner_ids, ...fields } = o; r = await sb.from('residences').update(fields).eq('id', f.dataset.id);
    if (!r.error) {
      if ('owner_ids' in o) {   // só sincroniza proprietários quando o campo existe (ele some ao editar a residência a partir de um proprietário)
        const antes = (S.ownersByRes[f.dataset.id] || []).map(x => x.id), depois = (owner_ids || '').split(',').filter(Boolean);
        for (const oid of depois.filter(x => !antes.includes(x))) await sb.rpc('admin_link_cpf', { p_cpf: oid, p_res: f.dataset.id });
        for (const oid of antes.filter(x => !depois.includes(x))) await sb.rpc('admin_unlink_cpf', { p_cpf: oid, p_res: f.dataset.id });
      }
      if (nested) { await reloadRes(); popModal({ id: f.dataset.id }); return toast('Dados da residência salvos.'); }
      closeModal(); await loadRes(f.dataset.id); return toast('Dados da residência salvos.');
    }
  }
  else if (id === 'add:own') {
    const cpf = cpfDigits(o.cpf); if (!cpfOk(cpf)) return toast('CPF inválido. Confira os números.', 1);
    if (!telOk(o.phone) || !telOk(o.whatsapp)) return toast('Celular ou WhatsApp inválido. Use DDD + número.', 1);
    r = await sb.rpc('admin_register_cpf', ownerParams(o, cpf));
    if (!r.error) {
      const newId = r.data;
      if (f.dataset.nested === '1') { S.owners.push({ id: newId, name: o.name, cpf_mask: '***.' + cpf.slice(3, 6) + '.' + cpf.slice(6, 9) + '-**', claimed_by: null, expected_email: o.email || null, phone: o.phone || null, whatsapp: o.whatsapp || null }); popModal({ id: newId }); return toast('Proprietário cadastrado e selecionado.'); }
      let falha = null;   // a residência é opcional: vincula todas as que estiverem na lista
      for (const rr of (o.res_ids || '').split(',').filter(Boolean)) { const l = await sb.rpc('admin_link_cpf', { p_cpf: newId, p_res: rr }); if (l.error) falha = l; }
      r = falha || { error: null };
    }
  }
  else if (id === 'edit:own') {
    const cpf = cpfDigits(o.cpf || ''); if (cpf && !cpfOk(cpf)) return toast('CPF inválido. Confira os números.', 1);
    if (!telOk(o.phone) || !telOk(o.whatsapp)) return toast('Celular ou WhatsApp inválido. Use DDD + número.', 1);
    r = await sb.rpc('admin_update_cpf', { p_id: f.dataset.id, ...ownerParams(o, null), p_cpf: cpf || null });
    if (!r.error && 'res_ids' in o) {   // vínculos: grava a diferença entre a lista de antes e a de agora (a lista não existe quando o proprietário é editado a partir de uma residência)
      const antes = S.links.filter(l => l.cpf_id === f.dataset.id).map(l => l.residence_id), depois = (o.res_ids || '').split(',').filter(Boolean); let falha = null;
      for (const rr of depois.filter(x => !antes.includes(x))) { const l = await sb.rpc('admin_link_cpf', { p_cpf: f.dataset.id, p_res: rr }); if (l.error) falha = l; }
      for (const rr of antes.filter(x => !depois.includes(x))) { const l = await sb.rpc('admin_unlink_cpf', { p_cpf: f.dataset.id, p_res: rr }); if (l.error) falha = l; }
      if (falha) r = falha;
    }
    if (!r.error && nested) { await loadOwners(); popModal({ id: f.dataset.id }); return toast('Proprietário salvo.'); }
  }
  else if (id === 'add:docs') { const file = f.file.files[0]; delete o.file; const path = `${rid}/${Date.now()}_${file.name.replace(/[^\w.-]/g, '_')}`; r = await sb.storage.from('documents').upload(path, file); if (!r.error) r = await sb.from('documents').insert({ ...o, path }); }
  else if (id === 'add:dc' || id === 'edit:dc') { const b = f.querySelector('button:not([type])'); if (b) b.disabled = true; r = await saveDc(f, o, op); if (b) b.disabled = false; }
  else if (id === 'add:pl' || id === 'edit:pl') { const b = f.querySelector('button:not([type])'); if (b) b.disabled = true; r = await savePl(f, o, op); if (b) b.disabled = false; }
  else if (id === 'add:pt') r = await sb.from('plan_points').insert({ ...o, residence_id: S.curPlan.residence_id, floorplan_id: S.curPlan.id, x: S.pend.x, y: S.pend.y });
  else if (MEDIA_T[k] && (op === 'add' || op === 'edit')) { const b = f.querySelector('button:not([type])'); if (b) b.disabled = true; r = await saveBld(f, o, op, k); if (b) b.disabled = false; }
  else if (op === 'add') r = await sb.from(k).insert(o);
  else if (op === 'edit') r = await sb.from(k).update(o).eq('id', f.dataset.id);
  if (r && r.error) return toast('Não foi possível salvar: ' + r.error.message, 1);
  closeModal(); toast('Salvo com sucesso.'); await render();
});

// prazos (meses/anos): só números inteiros, nunca negativos
document.addEventListener('keydown', e => { if (e.target.matches && e.target.matches('input[data-nonneg]') && (e.key === '-' || e.key === '+' || e.key === 'e' || e.key === 'E' || e.key === '.' || e.key === ',')) e.preventDefault(); });
document.addEventListener('input', e => { const t = e.target; if (t.matches && t.matches('input[data-nonneg]') && t.value !== '' && !/^\d+$/.test(t.value)) t.value = t.value.replace(/\D/g, ''); });
/* ===== CASA3D (início) — motor 3D leve em canvas, sem bibliotecas. Mesmo código no app e no painel admin. ===== */
const C3 = (() => {
  const T = 0.15, CUT = 0.35, SILL = 0.9, HEAD = 2.1, FOV = 0.8;   // espessura da parede, altura da parede "cortada", peitoril, verga, abertura da câmera (rad)
  const PAL = ['#2f5d6e', '#35634f', '#4f4f7a', '#6b5a43', '#42607f', '#566b3f', '#7a4f5f', '#3f6663'];
  const WALLN = { N: 'Norte (topo da planta)', S: 'Sul (base da planta)', O: 'Oeste (esquerda)', L: 'Leste (direita)' };
  const num = (v, d = 0) => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : d; };
  const r2 = v => Math.round(v * 100) / 100;

  function norm(d) {   // aceita qualquer coisa vinda do banco/IA e devolve um modelo limpo
    d = d && typeof d === 'object' ? d : {};
    const rooms = (Array.isArray(d.rooms) ? d.rooms : []).map(r => ({
      name: String(r.name || '').slice(0, 40), x: r2(num(r.x)), y: r2(num(r.y)), w: r2(num(r.w)), d: r2(num(r.d)),
      op: (Array.isArray(r.op) ? r.op : []).map(o => ({ t: o.t === 'janela' ? 'janela' : 'porta', wall: ['N', 'S', 'O', 'L'].includes(o.wall) ? o.wall : 'N', at: r2(num(o.at)), w: r2(num(o.w, o.t === 'janela' ? 1.2 : 0.8)) }))
    }));
    return { v: 1, h: Math.min(4.5, Math.max(2, num(d.h, 2.7))), rooms };
  }
  function validate(m) {   // { err: [...], warn: [...] }
    const err = [], warn = [];
    if (!m.rooms.length) err.push('Cadastre pelo menos um cômodo.');
    m.rooms.forEach((r, i) => {
      const n = r.name || 'Cômodo ' + (i + 1);
      if (!r.name) warn.push(`Cômodo ${i + 1} está sem nome.`);
      if (!(r.w >= 0.5 && r.d >= 0.5)) err.push(`${n}: largura e profundidade precisam ser de pelo menos 0,5 m.`);
      if (r.w > 40 || r.d > 40) err.push(`${n}: medidas acima de 40 m — confira se estão em metros.`);
      r.op.forEach((o, j) => { const L = o.wall === 'N' || o.wall === 'S' ? r.w : r.d; if (!(o.w >= 0.3)) err.push(`${n}: abertura ${j + 1} muito estreita.`); else if (o.at < -0.01 || o.at + o.w > L + 0.01) err.push(`${n}: ${o.t} ${j + 1} passa do tamanho da parede (${String(L).replace('.', ',')} m).`); });
      for (let k = i + 1; k < m.rooms.length; k++) { const q = m.rooms[k], ix = Math.min(r.x + r.w, q.x + q.w) - Math.max(r.x, q.x), iy = Math.min(r.y + r.d, q.y + q.d) - Math.max(r.y, q.y); if (ix > 0.05 && iy > 0.05 && ix * iy > 0.1) warn.push(`"${n}" e "${q.name || 'Cômodo ' + (k + 1)}" estão sobrepostos (${String(r2(ix * iy)).replace('.', ',')} m²).`); }
    });
    return { err, warn };
  }
  const area = r => r2(r.w * r.d);

  function build(m) {   // paredes (uma só por linha compartilhada) cortadas pelas aberturas, em pedaços curtos para ordenar bem
    const lines = {}, key = (ax, c) => ax + '|' + (Math.round(c * 20) / 20);
    m.rooms.forEach(r => {
      [['N', 'H', r.y, r.x, r.x + r.w], ['S', 'H', r.y + r.d, r.x, r.x + r.w], ['O', 'V', r.x, r.y, r.y + r.d], ['L', 'V', r.x + r.w, r.y, r.y + r.d]].forEach(([wl, ax, c, a, b]) => {
        const k = key(ax, c), L = lines[k] || (lines[k] = { ax, c, iv: [], op: [] }); L.iv.push([a, b]);
        r.op.filter(o => o.wall === wl).forEach(o => L.op.push([a + o.at, a + o.at + o.w, o.t]));
      });
    });
    const out = [];
    Object.values(lines).forEach(L => {
      const iv = L.iv.slice().sort((p, q) => p[0] - q[0]), mg = [];
      iv.forEach(s => { const l = mg[mg.length - 1]; if (l && s[0] <= l[1] + 0.02) l[1] = Math.max(l[1], s[1]); else mg.push(s.slice()); });
      mg.forEach(([a, b]) => {
        const ops = L.op.filter(o => o[1] > a && o[0] < b).map(o => [Math.max(a, o[0]), Math.min(b, o[1]), o[2]]).sort((p, q) => p[0] - q[0]);
        const push = (s, e, y0, y1, glass) => { if (e - s < 0.01 || y1 - y0 < 0.01) return; const n = Math.max(1, Math.ceil((e - s) / 1.2)); for (let i = 0; i < n; i++) out.push({ ax: L.ax, c: L.c, a: s + (e - s) * i / n, b: s + (e - s) * (i + 1) / n, y0, y1, glass: !!glass, ext: L.ax === 'H' }); };
        let cur = a;
        ops.forEach(o => { push(cur, o[0], 0, m.h); if (o[2] === 'janela') { push(o[0], o[1], 0, SILL); push(o[0], o[1], SILL, HEAD, true); } push(o[0], o[1], HEAD, m.h); cur = Math.max(cur, o[1]); });
        push(cur, b, 0, m.h);
      });
    });
    return out;
  }

  function mount(host, model, opt) {
    opt = Object.assign({ cut: true, labels: true, bar: true }, opt || {});
    if (!document.getElementById('c3css')) {
      const st = document.createElement('style'); st.id = 'c3css';
      st.textContent = '.c3{position:relative;border:1px solid var(--line,#24384a);border-radius:14px;overflow:hidden;background:#0d1b29;touch-action:none;user-select:none;-webkit-user-select:none}.c3 canvas{display:block;width:100%;height:100%;cursor:grab}.c3 canvas:active{cursor:grabbing}' +
        '.c3bar{position:absolute;left:8px;right:8px;bottom:8px;display:flex;flex-wrap:wrap;gap:6px;justify-content:center;pointer-events:none}.c3bar button{pointer-events:auto;margin:0;min-height:34px;padding:0 12px;border-radius:17px;font-size:.78rem;font-weight:600;background:#12202fe6;color:#dfe9ee;border:1px solid #2c4258;cursor:pointer}.c3bar button.on{background:var(--gold,#3dc08c);color:#06231a;border-color:transparent}' +
        '.c3hint{position:absolute;left:10px;top:8px;font-size:.72rem;color:#8da3b3;pointer-events:none}.c3empty[hidden]{display:none}.c3empty{position:absolute;inset:0;display:grid;place-items:center;color:#8da3b3;font-size:.9rem;text-align:center;padding:20px;pointer-events:none}';
      document.head.appendChild(st);
    }
    host.classList.add('c3'); host.innerHTML = '';
    const cv = document.createElement('canvas'), ctx = cv.getContext('2d'); host.appendChild(cv);
    const hint = document.createElement('div'); hint.className = 'c3hint'; hint.textContent = 'Arraste para girar · pinça para aproximar'; host.appendChild(hint);
    const empty = document.createElement('div'); empty.className = 'c3empty'; empty.hidden = true; empty.textContent = 'Cadastre os cômodos para ver a casa.'; host.appendChild(empty);
    let bar = null, M = norm(model), walls = [], R = 5, ctr = [0, 0], bb = [0, 0, 0, 0], W = 300, H = 300, DPR = 1, cam = { yaw: 0.6, pitch: 0.95, dist: 20 }, raf = 0, dead = false;

    function fit() {
      const rs = M.rooms.filter(r => r.w > 0 && r.d > 0);
      if (!rs.length) { R = 5; ctr = [0, 0]; empty.hidden = false; return; } empty.hidden = true;
      const x0 = Math.min(...rs.map(r => r.x)), x1 = Math.max(...rs.map(r => r.x + r.w)), y0 = Math.min(...rs.map(r => r.y)), y1 = Math.max(...rs.map(r => r.y + r.d));
      bb = [x0, x1, y0, y1]; ctr = [(x0 + x1) / 2, (y0 + y1) / 2]; R = Math.max(2, Math.hypot(x1 - x0, y1 - y0, M.h) / 2);
    }
    function reset(plan) { cam = plan ? { yaw: 0, pitch: 1.55, dist: R * 1.05 / Math.sin(FOV / 2) } : { yaw: 0.6, pitch: 0.95, dist: R * 1.15 / Math.sin(FOV / 2) }; draw(); }
    function setModel(m, keep) { const had = M.rooms.some(r => r.w > 0 && r.d > 0); M = norm(m); walls = build(M); fit(); if (keep && had) draw(); else reset(false); }
    function resize() { const b = host.getBoundingClientRect(); W = Math.max(120, b.width); H = Math.max(120, b.height); DPR = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); draw(); }
    function sched() { if (!raf && !dead) raf = requestAnimationFrame(() => { raf = 0; draw(); }); }

    function draw() {
      if (dead) return; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#13283a'); g.addColorStop(1, '#0a1520'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      if (!M.rooms.some(r => r.w > 0 && r.d > 0)) return;
      const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), E = [ctr[0] + cam.dist * cp * Math.sin(cam.yaw), cam.dist * sp, ctr[1] + cam.dist * cp * Math.cos(cam.yaw)];
      let f = [ctr[0] - E[0], 0 - E[1], ctr[1] - E[2]]; const fl0 = Math.hypot(...f); f = f.map(v => v / fl0);
      let rt = [-f[2], 0, f[0]]; const rl = Math.hypot(...rt); rt = rt.map(v => v / rl);   // direita = f × up
      const up = [rt[1] * f[2] - rt[2] * f[1], rt[2] * f[0] - rt[0] * f[2], rt[0] * f[1] - rt[1] * f[0]], FL = 0.5 * Math.min(W, H) / Math.tan(FOV / 2);
      const P = p => { const d = [p[0] - E[0], p[1] - E[1], p[2] - E[2]], z = d[0] * f[0] + d[1] * f[1] + d[2] * f[2]; return [W / 2 + FL * (d[0] * rt[0] + d[1] * rt[1] + d[2] * rt[2]) / z, H / 2 - FL * (d[0] * up[0] + d[1] * up[1] + d[2] * up[2]) / z, z]; };
      const Ld = [-0.35, 0.8, 0.5], Ll = Math.hypot(...Ld), shade = n => 0.5 + 0.5 * Math.max(0, (n[0] * Ld[0] + n[1] * Ld[1] + n[2] * Ld[2]) / Ll);
      const mul = (hex, k) => { const n = parseInt(hex.slice(1), 16); return `rgb(${Math.min(255, (n >> 16) * k) | 0},${Math.min(255, (n >> 8 & 255) * k) | 0},${Math.min(255, (n & 255) * k) | 0})`; };
      // chão
      M.rooms.forEach((r, i) => { if (!(r.w > 0 && r.d > 0)) return; const q = [[r.x, 0, r.y], [r.x + r.w, 0, r.y], [r.x + r.w, 0, r.y + r.d], [r.x, 0, r.y + r.d]].map(P); if (q.some(p => p[2] < 0.1)) return; ctx.beginPath(); q.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fillStyle = PAL[i % PAL.length]; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 1; ctx.stroke(); });
      // paredes
      const faces = [], near = w => { const cp2 = w.ax === 'H' ? E[2] : E[0], cen = w.ax === 'H' ? ctr[1] : ctr[0]; return Math.abs(w.c - cen) > 0.05 && (cp2 - w.c) * (w.c - cen) > 0; };
      const cutOn = opt.cut && cam.pitch > 0.35;
      walls.forEach(w => {
        const inner = w.ax === 'H' ? (w.c > bb[2] + 0.1 && w.c < bb[3] - 0.1) : (w.c > bb[0] + 0.1 && w.c < bb[1] - 0.1), cut = cutOn && (inner || near(w)); let y1 = w.y1; if (cut) { if (w.glass) return; y1 = Math.min(y1, CUT); } if (y1 - w.y0 < 0.01) return;
        const x0 = w.ax === 'H' ? w.a - (w.ext ? T / 2 : 0) : w.c - T / 2, x1 = w.ax === 'H' ? w.b + (w.ext ? T / 2 : 0) : w.c + T / 2, z0 = w.ax === 'H' ? w.c - T / 2 : w.a, z1 = w.ax === 'H' ? w.c + T / 2 : w.b;
        const col = w.glass ? '#9fd4ee' : '#e4e9ee';
        const add = (pts, n, base, alpha) => { const c = [0, 1, 2].map(k => (pts[0][k] + pts[1][k] + pts[2][k] + pts[3][k]) / 4); if (!alpha && (n[0] * (E[0] - c[0]) + n[1] * (E[1] - c[1]) + n[2] * (E[2] - c[2])) <= 0) return; faces.push({ pts, d: (E[0] - c[0]) ** 2 + (E[1] - c[1]) ** 2 + (E[2] - c[2]) ** 2, col: alpha ? 'rgba(150,205,235,.38)' : mul(base, shade(n)), line: alpha ? 'rgba(190,225,245,.7)' : 'rgba(10,20,30,.35)' }); };
        if (w.glass) { const zc = w.ax === 'H' ? [[w.a, w.y0, w.c], [w.b, w.y0, w.c], [w.b, y1, w.c], [w.a, y1, w.c]] : [[w.c, w.y0, w.a], [w.c, w.y0, w.b], [w.c, y1, w.b], [w.c, y1, w.a]]; add(zc, [0, 0, 1], col, true); return; }
        add([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0], '#f4f7fa');
        add([[x0, w.y0, z0], [x1, w.y0, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -1], col); add([[x1, w.y0, z1], [x0, w.y0, z1], [x0, y1, z1], [x1, y1, z1]], [0, 0, 1], col);
        add([[x0, w.y0, z1], [x0, w.y0, z0], [x0, y1, z0], [x0, y1, z1]], [-1, 0, 0], col); add([[x1, w.y0, z0], [x1, w.y0, z1], [x1, y1, z1], [x1, y1, z0]], [1, 0, 0], col);
      });
      faces.sort((a, b) => b.d - a.d);
      faces.forEach(fc => { const q = fc.pts.map(P); if (q.some(p => p[2] < 0.1)) return; ctx.beginPath(); q.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fillStyle = fc.col; ctx.fill(); ctx.strokeStyle = fc.line; ctx.lineWidth = 0.6; ctx.stroke(); });
      // nomes
      if (opt.labels) {
        const seen = {}; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
        M.rooms.forEach(r => { if (!(r.w > 0 && r.d > 0) || !r.name || seen[r.name]) return; seen[r.name] = 1; const p = P([r.x + r.w / 2, 0.02, r.y + r.d / 2]); if (p[2] < 0.1) return;
          const px = Math.max(10, Math.min(20, FL * 0.3 / p[2])), nm = r.name, ar = String(area(r)).replace('.', ',') + ' m²';
          ctx.font = `700 ${px}px system-ui,sans-serif`; ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(8,16,24,.85)'; ctx.strokeText(nm, p[0], p[1]); ctx.fillStyle = '#fff'; ctx.fillText(nm, p[0], p[1]);
          ctx.font = `500 ${px * 0.78}px system-ui,sans-serif`; ctx.strokeText(ar, p[0], p[1] + px * 1.05); ctx.fillStyle = '#cfe6dc'; ctx.fillText(ar, p[0], p[1] + px * 1.05); });
      }
    }

    // gestos: 1 dedo gira, 2 dedos aproximam; roda do mouse aproxima; toque duplo restaura
    const ptr = new Map(); let pinch = 0, lastTap = 0;
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 2) { const a = [...ptr.values()]; pinch = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); } hint.style.opacity = 0; const t = Date.now(); if (ptr.size === 1 && t - lastTap < 300) reset(false); lastTap = t; });
    cv.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptr.size === 1) { cam.yaw -= dx * 0.008; cam.pitch = Math.max(0.2, Math.min(1.55, cam.pitch + dy * 0.006)); }
      else if (ptr.size === 2) { const a = [...ptr.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (pinch > 0) cam.dist = Math.max(R * 0.7, Math.min(R * 6, cam.dist * pinch / d)); pinch = d; }
      sched(); });
    const up = e => { ptr.delete(e.pointerId); pinch = 0; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); cam.dist = Math.max(R * 0.7, Math.min(R * 6, cam.dist * (e.deltaY > 0 ? 1.1 : 0.9))); sched(); }, { passive: false });

    if (opt.bar) {
      bar = document.createElement('div'); bar.className = 'c3bar';
      const mk = (txt, fn, tgl, on) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; if (tgl) b.classList.toggle('on', on()); b.addEventListener('click', () => { fn(); if (tgl) b.classList.toggle('on', on()); }); bar.appendChild(b); return b; };
      mk('Vista 3D', () => reset(false)); mk('Planta (topo)', () => reset(true));
      mk('Paredes baixas', () => { opt.cut = !opt.cut; draw(); }, true, () => opt.cut); mk('Nomes', () => { opt.labels = !opt.labels; draw(); }, true, () => opt.labels);
      host.appendChild(bar);
    }
    const ro = window.ResizeObserver ? new ResizeObserver(() => resize()) : null; if (ro) ro.observe(host); else window.addEventListener('resize', resize);
    walls = build(M); fit(); resize(); reset(false);
    return { setModel, reset, redraw: draw, destroy() { dead = true; if (ro) ro.disconnect(); host.innerHTML = ''; host.classList.remove('c3'); }, get model() { return M; }, _cam: () => cam };
  }
  return { mount, norm, validate, area, WALLN, build };
})();
/* ===== fim do CASA3D ===== */

// ---------- Casa 3D: planta (PDF) → cômodos conferidos pelo admin → modelo 3D para o cliente
const H3W = [['N', 'Norte (topo)'], ['S', 'Sul (base)'], ['O', 'Oeste (esquerda)'], ['L', 'Leste (direita)']];
const h3n = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : 0; };
async function casa3dAdmin() {
  const id = S.scope, { data, error } = await sb.from('house_models').select('*').eq('residence_id', id);
  if (error) { view.innerHTML = head('Casa 3D', null) + '<p class="empty">Não foi possível carregar. Rode o schema_v41.sql no Supabase e tente de novo.</p>'; return; }
  const row = (data || [])[0]; if (S.h3 && S.h3.api) { try { S.h3.api.destroy(); } catch { } }
  const st = S.h3 = { id: row ? row.id : null, pub: !!(row && row.published), m: C3.norm(row ? row.data : {}), api: null, pdf: null };
  view.innerHTML = head('Casa 3D', null) + `<div class="h3box" id="h3box">
    <section class="card"><h3 style="margin-top:0">1. Planta técnica (PDF)</h3>
      <p class="mute">Envie a planta da residência (1 pavimento). A IA sugere cômodos, medidas, portas e janelas; <b>você confere e corrige</b> abaixo antes de publicar. Se preferir, monte tudo à mão.</p>
      <div class="h3file"><input type="file" id="h3file" accept="application/pdf,.pdf"><button type="button" class="up" id="h3ai">Ler planta com IA</button></div>
      <p class="mute" id="h3st" role="status"></p><div class="notice" id="h3notes" hidden></div>
      <details id="h3pdf" hidden><summary>Ver a planta enviada (para conferir)</summary><iframe id="h3frame" title="Planta enviada"></iframe></details></section>
    <section class="card"><h3 style="margin-top:0">2. Cômodos e medidas (em metros)</h3>
      <p class="mute">Origem (0, 0) no canto superior esquerdo da casa. X cresce para a direita e Y para baixo; o topo da planta é o Norte. Os cômodos devem encostar uns nos outros, como na planta. Cômodo em L: cadastre em dois retângulos com o mesmo nome.</p>
      <label class="h3pd">Pé-direito (m)<input id="h3h" type="number" step="0.05" min="2" max="4.5" value="${st.m.h}"></label>
      <div id="h3rooms"></div><button type="button" class="up" id="h3addroom">+ Adicionar cômodo</button></section>
    <section class="card"><h3 style="margin-top:0">3. Conferir</h3><div id="h3val"></div><div id="h3prev" class="h3prev"></div></section>
    <section class="card h3pub"><label class="chk"><input type="checkbox" id="h3pub" ${st.pub ? 'checked' : ''}> Publicar para o cliente (aparece em Minha Casa › Casa 3D)</label>
      <button type="button" class="up" id="h3save">Salvar</button></section></div>`;
  const box = $('#h3box'), say = t => { $('#h3st').textContent = t; };
  const redraw = (keep) => { const v = C3.validate(C3.norm(st.m)), el = $('#h3val'); el.innerHTML = v.err.map(x => `<p class="h3err">⚠ ${esc(x)}</p>`).join('') + v.warn.map(x => `<p class="h3warn">• ${esc(x)}</p>`).join('') + (!v.err.length && !v.warn.length ? '<p class="mute">Tudo certo com as medidas.</p>' : ''); if (st.api) st.api.setModel(st.m, keep); };
  const paintRooms = () => {
    $('#h3rooms').innerHTML = st.m.rooms.length ? st.m.rooms.map((r, i) => `<div class="h3room" data-i="${i}">
      <div class="h3g"><label class="h3n">Nome<input data-f="name" value="${esc(r.name)}" maxlength="40"></label>${[['x', 'X (m)'], ['y', 'Y (m)'], ['w', 'Largura (m)'], ['d', 'Profund. (m)']].map(([k, l]) => `<label>${l}<input data-f="${k}" type="number" step="0.05" inputmode="decimal" value="${r[k]}"></label>`).join('')}</div>
      <details ${r.op.length ? 'open' : ''}><summary>Portas e janelas (${r.op.length})</summary>${r.op.map((o, j) => `<div class="h3op" data-j="${j}"><select data-o="t"><option value="porta" ${o.t === 'porta' ? 'selected' : ''}>Porta</option><option value="janela" ${o.t === 'janela' ? 'selected' : ''}>Janela</option></select><select data-o="wall">${H3W.map(([k, l]) => `<option value="${k}" ${o.wall === k ? 'selected' : ''}>${l}</option>`).join('')}</select><label>Início (m)<input data-o="at" type="number" step="0.05" inputmode="decimal" value="${o.at}"></label><label>Largura (m)<input data-o="w" type="number" step="0.05" inputmode="decimal" value="${o.w}"></label><button type="button" class="link" data-delop>Remover</button></div>`).join('')}
        <div class="h3btns"><button type="button" class="ghost" data-addop="porta">+ Porta</button><button type="button" class="ghost" data-addop="janela">+ Janela</button></div>
        <p class="mute">Início = distância do começo da parede (da esquerda nas paredes Norte/Sul, de cima nas Oeste/Leste) até a abertura.</p></details>
      <button type="button" class="link" data-delroom>Excluir cômodo</button></div>`).join('') : '<p class="empty">Nenhum cômodo ainda. Use a leitura por IA ou adicione manualmente.</p>';
  };
  paintRooms(); st.api = C3.mount($('#h3prev'), st.m); redraw(false);
  box.addEventListener('input', e => {
    const t = e.target, rm = t.closest('.h3room');
    if (t.id === 'h3h') { st.m.h = h3n(t.value) || 2.7; return redraw(true); }
    if (!rm) return; const r = st.m.rooms[+rm.dataset.i]; if (!r) return;
    if (t.dataset.f) r[t.dataset.f] = t.dataset.f === 'name' ? t.value : h3n(t.value);
    else if (t.dataset.o) { const o = r.op[+t.closest('.h3op').dataset.j]; if (o) o[t.dataset.o] = ['t', 'wall'].includes(t.dataset.o) ? t.value : h3n(t.value); }
    redraw(true);
  });
  box.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; const rm = b.closest('.h3room'), r = rm && st.m.rooms[+rm.dataset.i];
    if (b.id === 'h3addroom') { const last = st.m.rooms[st.m.rooms.length - 1]; st.m.rooms.push({ name: '', x: last ? last.x + last.w : 0, y: last ? last.y : 0, w: 3, d: 3, op: [] }); paintRooms(); redraw(true); }
    else if (b.dataset.delroom !== undefined && r) { if (!confirm(`Excluir o cômodo "${r.name || 'sem nome'}"?`)) return; st.m.rooms.splice(+rm.dataset.i, 1); paintRooms(); redraw(true); }
    else if (b.dataset.addop && r) { r.op.push({ t: b.dataset.addop, wall: 'N', at: 0.5, w: b.dataset.addop === 'janela' ? 1.2 : 0.8 }); paintRooms(); redraw(true); }
    else if (b.dataset.delop !== undefined && r) { r.op.splice(+b.closest('.h3op').dataset.j, 1); paintRooms(); redraw(true); }
    else if (b.id === 'h3save') {
      const m = C3.norm(st.m), v = C3.validate(m); if (v.err.length) return toast(v.err[0], 1);
      const pub = $('#h3pub').checked; b.disabled = true;
      const { data: d2, error } = await sb.from('house_models').upsert({ residence_id: id, data: m, published: pub, updated_at: new Date().toISOString() }, { onConflict: 'residence_id' }).select();
      b.disabled = false; if (error) return toast('Não foi possível salvar: ' + error.message, 1);
      st.id = d2 && d2[0] ? d2[0].id : st.id; st.pub = pub; toast(pub ? 'Casa 3D salva e publicada para o cliente.' : 'Casa 3D salva (ainda não visível para o cliente).');
    }
    else if (b.id === 'h3ai') {
      const f = $('#h3file').files[0]; if (!f) return toast('Escolha o PDF da planta primeiro.', 1); if (f.size > 10e6) return toast('PDF muito grande (máximo 10 MB).', 1);
      if (st.m.rooms.length && !confirm('A leitura por IA vai substituir os cômodos atuais. Continuar?')) return;
      b.disabled = true; say('Lendo a planta com IA… pode levar até 1 minuto.');
      try {
        const b64 = await new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1]); fr.onerror = no; fr.readAsDataURL(f); });
        const { data: out, error } = await sb.functions.invoke('plan-read', { body: { pdf: b64 } });
        if (error) { let msg = 'Não foi possível ler a planta agora.'; try { const j = await error.context.json(); if (j && j.error) msg = j.error; } catch { } throw new Error(msg); }
        if (!out || !(out.rooms || []).length) throw new Error('A IA não encontrou cômodos nessa planta. Monte à mão.');
        st.m = C3.norm({ h: out.h, rooms: out.rooms }); $('#h3h').value = st.m.h; paintRooms(); redraw(false);
        const nt = $('#h3notes'); nt.hidden = !out.notes; nt.innerHTML = out.notes ? `<b>Observações da IA:</b> ${esc(out.notes)}` : ''; say(`${st.m.rooms.length} cômodos sugeridos. Confira cada medida com a planta antes de publicar.`);
      } catch (er) { say(''); toast(er.message || 'Falha ao ler a planta.', 1); } finally { b.disabled = false; }
    }
  });
  $('#h3file').addEventListener('change', e => { const f = e.target.files[0]; if (st.pdf) URL.revokeObjectURL(st.pdf); st.pdf = f ? URL.createObjectURL(f) : null; $('#h3pdf').hidden = !f; $('#h3frame').src = st.pdf || 'about:blank'; });
}
