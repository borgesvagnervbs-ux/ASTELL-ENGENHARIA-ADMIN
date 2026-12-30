// ASTELL VIABILITY — Estudo de viabilidade (painel admin). Etapa 1: cadastro em etapas, importação de um orçamento e indicadores calculados pelo sistema.
// Carregado depois do admin.js (usa os mesmos helpers: S, sb, view, head, crumbs, esc, fmt, toast, ask, pn, r2, obBrl, obPct, obNum, obCalc, obBlank, obCfg, obMerge, setPath).
const VIA_STEPS = ['Identificação', 'Características', 'Financeiro', 'Documentos', 'Cenários', 'Análise IA', 'Perguntas', 'Resumo'], VS = { doc: 3, scn: 4, ai: 5, chat: 6 };
const VIA_TIPOS = ['Residencial', 'Comercial', 'Industrial', 'Reforma', 'Outro'];
const VIA_ST_C = { 'Rascunho': 'ob-gray', 'Analisado': 'ob-blue', 'Aprovado': 'ob-ok', 'Arquivado': 'ob-gray' };

const viaBlank = () => {
  const id = crypto.randomUUID();
  return { row: { id, isNew: true, status: 'Rascunho', budget_id: null }, step: 0, dirty: false, bud: null, res: [], sel: 0, chat: [],
    d: { ident: { project_name: '', client_name: '', study_type: VIA_TIPOS[0], location: '', owner: (S.profile && S.profile.name) || '', desc: '' },
      tec: { area_built: '', area_land: '', floors: '1', system: 'Steel Frame', padrao: 'Médio', months: '', terrain: '', special: '' },
      fin: { revenue: '', materials: '', labor: '', third: '', admin: '', taxes: '', contingency: '', capital: '' },
      scn: viaScnDef(), sim: { rev: '', mat: '', lab: '', third: '', delay: '', tgt: '15' } } };
};

// ----- cálculo (sem IA): tudo em JavaScript, a partir dos números informados
function viaCalc(d) {
  const f = d.fin, t = d.tec, rev = pn(f.revenue), direct = r2(pn(f.materials) + pn(f.labor) + pn(f.third)), cont = pn(f.contingency), adm = pn(f.admin), tax = pn(f.taxes);
  const total = r2(direct + cont + adm + tax), result = r2(rev - total), margin = rev > 0 ? result / rev * 100 : 0, markup = total > 0 ? (rev / total - 1) * 100 : 0;
  const area = pn(t.area_built), months = pn(t.months), cap = pn(f.capital);
  return { rev, direct, cont, adm, tax, total, result, margin, markup, cost_m2: area > 0 ? r2(total / area) : 0, price_m2: area > 0 && rev ? r2(rev / area) : 0,
    monthly: months > 0 ? r2(result / months) : 0, cap, cap_gap: cap > 0 ? r2(cap - total) : null, has: rev > 0 || total > 0,
    parts: [['Materiais', pn(f.materials)], ['Mão de obra', pn(f.labor)], ['Terceirizados', pn(f.third)], ['Administrativo e indiretos', adm], ['Impostos e taxas', tax], ['Reserva para imprevistos', cont]] };
}
// classificação objetiva pela margem (a IA, nas próximas etapas, só comenta — não decide)
const viaFlag = c => !c.has || c.rev <= 0 ? ['Sem dados suficientes', 'ob-gray'] : c.margin >= 15 ? ['Margem saudável', 'ob-ok'] : c.margin >= 8 ? ['Margem apertada — revisar', 'ob-warn'] : c.result > 0 ? ['Margem muito baixa', 'ob-bad'] : ['Prejuízo projetado', 'ob-bad'];


// ----- cenários e simulação (sem IA): mesmas regras de viaCalc, aplicando variações percentuais sobre os números informados
const VIA_SC = [['opt', 'Otimista'], ['real', 'Realista'], ['pes', 'Pessimista']];
const VIA_VAR = [['rev', 'Receita (%)'], ['mat', 'Materiais (%)'], ['lab', 'Mão de obra (%)'], ['third', 'Terceirizados (%)'], ['delay', 'Atraso da obra (meses)']];
function viaScnDef() { return { opt: { rev: '3', mat: '-3', lab: '-3', third: '-3', delay: '0' }, real: { rev: '0', mat: '0', lab: '0', third: '0', delay: '0' }, pes: { rev: '-5', mat: '10', lab: '10', third: '10', delay: '2' } }; }
// p: { rev, mat, lab, third, adm (todos em %), delay (meses) } — impostos acompanham a receita; custos administrativos crescem com o prazo; a reserva de imprevistos fica fixa
function viaVar(d, p) {
  const f = d.fin, m = pn(d.tec.months), k = x => 1 + pn(x) / 100;
  return viaCalc({ ...d, fin: { ...f, revenue: pn(f.revenue) * k(p.rev), materials: pn(f.materials) * k(p.mat), labor: pn(f.labor) * k(p.lab), third: pn(f.third) * k(p.third),
    admin: pn(f.admin) * k(p.adm) * (m > 0 ? (m + pn(p.delay)) / m : 1), taxes: pn(f.taxes) * k(p.rev) } });
}
// receita mínima para atingir a margem m (%): R = (custos que não dependem da receita) / (1 − m − alíquota de impostos)
function viaMinRev(c, m) { const t = c.rev > 0 ? c.tax / c.rev : 0, den = 1 - m / 100 - t; return den > 0 ? r2((c.direct + c.cont + c.adm) / den) : null; }
function viaSens(d) {   // impacto no resultado de uma variação de 10% em cada fator, do maior para o menor
  const base = viaCalc(d), v = (l, p) => [l, r2(viaVar(d, p).result - base.result)];
  return [v('Receita −10%', { rev: -10 }), v('Materiais +10%', { mat: 10 }), v('Mão de obra +10%', { lab: 10 }), v('Terceirizados +10%', { third: 10 }), v('Custos administrativos +10%', { adm: 10 }), v('Obra atrasa 2 meses', { delay: 2 })].filter(x => x[1] !== 0).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
}
function viaScnTable(d, editable) {
  const rows = (editable ? VIA_VAR : []).map(([k, l]) => `<tr><td>${l}</td>${VIA_SC.map(([s]) => `<td><input class="viasi" data-via="scn.${s}.${k}" inputmode="decimal" value="${esc(d.scn[s][k])}" aria-label="${l} — ${s}"></td>`).join('')}</tr>`).join('');
  const out = [['Receita', 'rev'], ['Custo total', 'total'], ['Resultado', 'result'], ['Margem', 'margin']].map(([l, k]) => `<tr class="${k === 'result' ? 'tot' : ''}"><td>${l}</td>${VIA_SC.map(([s]) => `<td class="r" data-vc="${s}.${k}"></td>`).join('')}</tr>`).join('');
  return `<div class="viascnw"><table class="obtbl viascn"><thead><tr><th></th>${VIA_SC.map(x => `<th class="r">${x[1]}</th>`).join('')}</tr></thead><tbody>${rows}${out}<tr><td></td>${VIA_SC.map(([s]) => `<td class="r" data-vc="${s}.flag"></td>`).join('')}</tr></tbody></table></div>`;
}
function viaScnFill(d) {   // atualiza só os números calculados (os campos digitados não são redesenhados)
  VIA_SC.forEach(([s]) => { const c = viaVar(d, d.scn[s]), fl = viaFlag(c), set = (k, v, h) => document.querySelectorAll(`[data-vc="${s}.${k}"]`).forEach(el => { h ? el.innerHTML = v : el.textContent = v; });
    set('rev', obBrl(c.rev)); set('total', obBrl(c.total)); set('result', obBrl(c.result)); set('margin', obPct(c.margin)); set('flag', `<span class="obbadge ${fl[1]}">${fl[1] === 'ob-ok' ? 'Saudável' : fl[1] === 'ob-warn' ? 'Apertada' : fl[1] === 'ob-bad' ? (c.result > 0 ? 'Baixa' : 'Prejuízo') : '—'}</span>`, 1); });
  const b = $('#viasimout'); if (b) b.innerHTML = viaSimOut(d);
  const a = $('#viabe'); if (a) a.innerHTML = viaBe(d);
}
function viaSimOut(d) {
  const base = viaCalc(d), c = viaVar(d, d.sim), dr = r2(c.result - base.result), dm = c.margin - base.margin, sg = (n, f) => (n > 0 ? '+' : '') + f(n);
  return `<div class="obkpis viakp"><div class="obkpi"><small>Resultado no cenário</small><b>${obBrl(c.result)}</b></div><div class="obkpi"><small>Margem no cenário</small><b>${obPct(c.margin)}</b></div><div class="obkpi"><small>Diferença no resultado</small><b>${sg(dr, obBrl)}</b></div><div class="obkpi"><small>Diferença na margem</small><b>${sg(r2(dm), x => obPct(x))}</b></div></div><p><span class="obbadge ${viaFlag(c)[1]}">${esc(viaFlag(c)[0])}</span></p>`;
}
function viaBe(d) {
  const c = viaCalc(d), tg = pn(d.sim.tgt), be = viaMinRev(c, 0), mn = viaMinRev(c, tg), fall = be && c.rev > 0 ? (c.rev - be) / c.rev * 100 : null;
  return `<table class="obtbl"><tbody><tr><td>Receita no ponto de equilíbrio (resultado zero)</td><td class="r">${be ? obBrl(be) : '—'}</td></tr>
  ${fall != null ? `<tr><td>Queda de receita suportada até o equilíbrio</td><td class="r">${obPct(fall)}</td></tr>` : ''}
  <tr><td>Preço mínimo para a margem desejada de ${obPct(tg)}</td><td class="r">${mn ? obBrl(mn) : '—'}</td></tr>
  ${mn && c.rev > 0 ? `<tr><td>Diferença para a receita prevista</td><td class="r">${obBrl(r2(c.rev - mn))}</td></tr>` : ''}</tbody></table>`;
}
function viaStepScn(d) {
  const c = viaCalc(d); if (!c.has) return '<div class="card obsec"><h3>Cenários</h3><p class="mute">Preencha a receita e os custos na etapa <b>Financeiro</b> para simular cenários.</p></div>';
  const sens = viaSens(d), mx = Math.max(1, ...sens.map(x => Math.abs(x[1])));
  return `<div class="card obsec"><h3>Cenários</h3><p class="mute">Variações em % sobre os valores informados. Impostos acompanham a receita, o custo administrativo cresce com o atraso e a reserva de imprevistos fica fixa. Pode editar as variações.</p>${viaScnTable(d, true)}</div>
  <div class="card obsec"><h3>E se…?</h3><p class="mute">Teste uma alteração e veja o resultado na hora. Ex.: aço +10% (materiais), mão de obra +15%, obra atrasa 2 meses.</p><div class="obgrid obg3">${VIA_VAR.map(([k, l]) => `<label>${l}<input data-via="sim.${k}" inputmode="decimal" value="${esc(d.sim[k])}" placeholder="0"></label>`).join('')}</div><div id="viasimout">${viaSimOut(d)}</div></div>
  <div class="card obsec"><h3>O que mais pesa no resultado</h3><p class="mute">Efeito no resultado de cada variação, do maior para o menor.</p>${sens.map(([l, v]) => `<div class="viabar"><span>${l}</span><i style="width:${Math.max(4, Math.abs(v) / mx * 100)}%" class="${v < 0 ? 'neg' : 'pos'}"></i><b>${(v > 0 ? '+' : '') + obBrl(v)}</b></div>`).join('') || '<p class="mute">Sem dados.</p>'}</div>
  <div class="card obsec"><h3>Equilíbrio e preço mínimo</h3><label>Margem desejada (%)<input data-via="sim.tgt" inputmode="decimal" value="${esc(d.sim.tgt)}"></label><div id="viabe">${viaBe(d)}</div></div>`;
}


// ----- análise com IA (Edge Function viability-analyze): a IA só interpreta os números calculados acima
const VIA_VER = { viavel: ['Viável', 'ob-ok'], viavel_ressalvas: ['Viável com ressalvas', 'ob-warn'], revisar: ['Precisa de revisão', 'ob-warn'], inviavel: ['Inviável', 'ob-bad'] };
const VIA_AV = { 'Favorável': 'ob-ok', 'Atenção': 'ob-warn', 'Desfavorável': 'ob-bad', 'Indefinida': 'ob-gray' }, VIA_LV = { Baixa: 'ob-ok', Baixo: 'ob-ok', 'Média': 'ob-warn', 'Médio': 'ob-warn', Alta: 'ob-bad', Alto: 'ob-bad' };
function viaFacts(d) {
  const c = viaCalc(d), i = d.ident, t = d.tec, tg = pn(d.sim.tgt), sc = {}, miss = [];
  VIA_SC.forEach(([k, l]) => { const x = viaVar(d, d.scn[k]); sc[l] = { variacoes_pct: d.scn[k], receita: x.rev, custo_total: x.total, resultado: x.result, margem_pct: r2(x.margin) }; });
  [[t.area_built, 'área construída'], [t.months, 'prazo da obra'], [t.terrain, 'condições do terreno'], [i.location, 'localização'], [d.fin.materials, 'custo de materiais'], [d.fin.labor, 'custo de mão de obra'], [d.fin.contingency, 'reserva de imprevistos'], [d.fin.capital, 'capital disponível']].forEach(([v, l]) => { if (!pn(v) && !String(v || '').trim()) miss.push(l); });
  return { projeto: i.project_name, cliente: i.client_name || undefined, tipo: i.study_type, local: i.location || undefined, descricao: (i.desc || '').slice(0, 600) || undefined,
    tecnica: { area_construida_m2: pn(t.area_built) || undefined, area_terreno_m2: pn(t.area_land) || undefined, pavimentos: t.floors, sistema: t.system, padrao: t.padrao, prazo_meses: pn(t.months) || undefined, terreno: t.terrain || undefined, observacoes: (t.special || '').slice(0, 600) || undefined },
    financeiro: { receita: c.rev, materiais: pn(d.fin.materials), mao_de_obra: pn(d.fin.labor), terceirizados: pn(d.fin.third), administrativo_indiretos: c.adm, impostos_taxas: c.tax, reserva_imprevistos: c.cont, custo_total: c.total, resultado: c.result, margem_pct: r2(c.margin), custo_por_m2: c.cost_m2 || undefined, capital_disponivel: c.cap || undefined, saldo_capital: c.cap_gap },
    classificacao_sistema: viaFlag(c)[0], cenarios: sc, sensibilidade_resultado_rs: Object.fromEntries(viaSens(d)), equilibrio_receita: viaMinRev(c, 0), margem_desejada_pct: tg, preco_minimo_margem_desejada: viaMinRev(c, tg),
    documentos_anexados: (S.via.docs || []).filter(x => x.extracted).slice(0, 8).map(x => ({ tipo: x.kind, arquivo: x.name, resumo: String((x.extracted || {}).resumo || '').slice(0, 300), fornecedor: (x.extracted || {}).fornecedor || undefined })), origem: S.via.bud ? 'importado do orçamento ' + (S.via.bud.number || '') : 'digitado manualmente', campos_nao_preenchidos: miss };
}
const viaHash = o => { const t = JSON.stringify(o); let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return String(h); };
async function viaErr(error, fn = 'viability-analyze') {
  let st = 0, body = null; try { const c = error.context; st = c.status || 0; const t = await c.text(); try { body = JSON.parse(t); } catch { body = { raw: t }; } } catch { /* sem resposta */ }
  const m = body && (body.error || body.message || body.raw) ? String(body.error || body.message || body.raw).slice(0, 220) : '';
  if (!st) return 'Não consegui falar com a função ' + fn + '. Ela foi publicada no Supabase? (' + (error.message || 'sem resposta') + ')';
  if (st === 404) return 'A função ' + fn + ' não foi encontrada no Supabase.';
  if (st === 401) return m && /equipe/i.test(m) ? m : 'O Supabase recusou o acesso (401). Saia do painel, entre de novo e tente outra vez.';
  return (m || 'Erro desconhecido') + ' [código ' + st + ']';
}
async function viaAnalyze(btn) {
  const o = S.via, c = viaCalc(o.d); if (!c.has) return toast('Preencha a receita e os custos antes de analisar.', 1);
  if (!(await viaSave(true))) return;
  btn.disabled = true; const old = btn.textContent; btn.textContent = 'Analisando…';
  try {
    const facts = viaFacts(o.d), { data: out, error } = await sb.functions.invoke('viability-analyze', { body: { dados: facts } });
    if (error) throw new Error(await viaErr(error)); if (!out || out.error || !out.analysis) throw new Error((out && out.error) || 'A IA não devolveu a análise.');
    const ver = (o.res.reduce((m, x) => Math.max(m, x.version), 0)) + 1, row = { study_id: o.row.id, version: ver, calc: { hash: viaHash(facts), rev: c.rev, total: c.total, result: c.result, margin: r2(c.margin), classificacao: viaFlag(c)[0] }, ai: out.analysis, verdict: out.analysis.veredito, ai_model: out.model || null };
    const ins = await sb.from('viability_results').insert(row).select().single(); if (ins.error) throw new Error('Não foi possível salvar a análise: ' + ins.error.message);
    if (!['Aprovado', 'Arquivado'].includes(o.row.status)) { await sb.from('viability_studies').update({ status: 'Analisado', updated_at: new Date().toISOString() }).eq('id', o.row.id); o.row.status = 'Analisado'; }
    o.res.unshift(ins.data || { ...row, created_at: new Date().toISOString() }); o.sel = 0; toast('Análise concluída (versão ' + ver + ').'); viaPaint();
  } catch (e) { toast(e.message || 'Não foi possível analisar.', 1); btn.disabled = false; btn.textContent = old; }
}
const viaLv = v => `<span class="obbadge ${VIA_LV[v] || 'ob-gray'}">${esc(v)}</span>`;
function viaAiView(r, d) {
  const a = r.ai || {}, vd = VIA_VER[a.veredito] || VIA_VER.revisar, stale = r.calc && r.calc.hash && r.calc.hash !== viaHash(viaFacts(d)), sec = (t, x) => x ? `<div class="card obsec"><h3>${t} ${x.avaliacao ? `<span class="obbadge ${VIA_AV[x.avaliacao] || 'ob-gray'}">${esc(x.avaliacao)}</span>` : ''}</h3><p>${esc(x.texto || '')}</p>${x.itens && x.itens.length ? `<ul>${x.itens.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}</div>` : '';
  return `${stale ? '<p class="notice">Os dados do estudo mudaram depois desta análise. Rode uma nova análise para atualizar o parecer.</p>' : ''}
  <div class="card obsec"><h3>Parecer geral <span class="obbadge ${vd[1]}">${vd[0]}</span></h3><p>${esc(a.resumo || '')}</p>${r.calc ? `<p class="mute">Classificação do sistema pela margem: <b>${esc(r.calc.classificacao || '')}</b> (${obPct(r.calc.margin)}).</p>` : ''}</div>
  ${sec('Viabilidade técnica', a.tecnica)}${sec('Viabilidade financeira', a.financeira)}${sec('Viabilidade comercial', a.comercial)}${sec('Aspectos legais e documentais <small class="mute">(a confirmar com a prefeitura e órgãos competentes)</small>', a.legal)}
  ${(a.riscos || []).length ? `<div class="card obsec"><h3>Matriz de riscos</h3><div class="viascnw"><table class="obtbl viarisk"><thead><tr><th>Risco</th><th>Prob.</th><th>Impacto</th></tr></thead><tbody>${a.riscos.map(x => `<tr><td><b>${esc(x.risco)}</b><br><span class="mute">${esc(x.prevencao || '')}</span></td><td>${viaLv(x.probabilidade)}</td><td>${viaLv(x.impacto)}</td></tr>`).join('')}</tbody></table></div></div>` : ''}
  ${(a.recomendacoes || []).length ? `<div class="card obsec"><h3>Recomendações</h3><ol>${a.recomendacoes.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>` : ''}
  ${(a.faltando || []).length ? `<div class="card obsec"><h3>Informações que ainda faltam</h3><ul>${a.faltando.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
  <p class="mute">Análise de apoio à decisão gerada por IA${r.ai_model ? ' (' + esc(r.ai_model) + ')' : ''} em ${fmt(r.created_at)}, a partir dos números calculados pelo sistema. Não substitui a avaliação de engenheiros, arquitetos, contadores ou advogados.</p>`;
}
function viaStepAi(d) {
  const o = S.via, c = viaCalc(d), res = o.res || [], sel = Math.min(o.sel || 0, Math.max(0, res.length - 1));
  const btn = `<button type="button" class="obsave" data-viaai ${c.has ? '' : 'disabled'}>${res.length ? 'Analisar de novo (nova versão)' : 'Analisar com IA'}</button>`;
  if (!res.length) return `<div class="card obsec"><h3>Análise com IA</h3><p class="mute">A IA lê os indicadores e os cenários deste estudo e escreve o parecer, a matriz de riscos e as recomendações. Ela não calcula nada: usa os números do sistema.</p>${c.has ? '' : '<p class="notice">Preencha a receita e os custos na etapa Financeiro para liberar a análise.</p>'}<p>${btn}</p></div>`;
  return `<div class="card obsec"><h3>Análise com IA</h3><div class="viavers">${res.map((r, i) => `<button type="button" class="${i === sel ? 'on' : ''}" data-viaver="${i}">v${r.version} · ${fmt(r.created_at)}</button>`).join('')}</div><p>${btn}</p></div>${viaAiView(res[sel], d)}`;
}


// ----- relatório em PDF (A4, identidade Astell: páginas alternando escura e clara; sai pela impressão do navegador → "Salvar como PDF")
const VIA_PDF_CSS = `.vb{display:inline-block;padding:.5mm 2.2mm;border-radius:2mm;font-size:6.6pt;font-weight:700;letter-spacing:.04em;white-space:nowrap}.vb.ok{background:#27e07f26;color:#27e07f}.vb.warn{background:#f5b94226;color:#f5b942}.vb.bad{background:#ff6b6b26;color:#ff8a8a}.vb.gray{background:#8aa0b426;color:#9db0c0}
.lt .vb.ok{background:#0c9c5322;color:#0a7a41}.lt .vb.warn{background:#d9910022;color:#9a6200}.lt .vb.bad{background:#dc262622;color:#b91c1c}.lt .vb.gray{background:#5b6f8222;color:#44566a}
.cvx{position:absolute;left:17mm;right:17mm;bottom:24mm}.cvx small{display:block;color:var(--gr);letter-spacing:.3em;font-size:7.4pt}.cvx b{display:block;color:#fff;font-size:16pt;margin:1.5mm 0 4mm}.cvx p{margin:0;color:#c9d6e0;font-size:9pt;line-height:1.5}
.cover .cvfb h1{margin-top:60mm;font-size:36pt}.sev{width:100%;border-collapse:collapse}.vsum p{margin:1mm 0 2.4mm}.vlist{margin:1mm 0 0;padding-left:4.4mm}.vlist li{margin:0 0 1.4mm}
.vb2 b{white-space:nowrap}.vb2{display:grid;grid-template-columns:38mm 1fr 24mm;align-items:center;gap:2mm;margin:1.4mm 0;font-size:7.6pt}.vb2 i{display:block;height:2.4mm;border-radius:1.2mm}.vb2 i.neg{background:#ff6b6b}.vb2 i.pos{background:#27e07f}.vb2 b{text-align:right}`;
const viaBd = (t, c) => `<span class="vb ${c}">${esc(t)}</span>`, viaCls = c => ({ 'ob-ok': 'ok', 'ob-warn': 'warn', 'ob-bad': 'bad', 'ob-gray': 'gray' }[c] || 'gray');
async function viaPdfHtml() {
  const o = S.via, d = o.d, i = d.ident, t = d.tec, f = d.fin, c = viaCalc(d), cfg = await obCfg().catch(() => null), C = (cfg && cfg.company) || {}, res = (o.res || [])[Math.min(o.sel || 0, Math.max(0, (o.res || []).length - 1))] || null, a = res && res.ai;
  const logo = S.logo, mark = logo ? `<img class="mk" src="${esc(cld(logo, 500))}" alt="Astell">` : '<span class="wm">ASTELL®<small>ENGENHARIA</small></span>', small = logo ? `<img src="${esc(cld(logo, 300))}" alt="">` : '<b>ASTELL</b>';
  const hoje = new Date().toISOString().slice(0, 10), nome = i.project_name || 'Estudo de viabilidade', who = i.owner || (S.profile && S.profile.name) || '', fl = viaFlag(c);
  let k = 2; const foot = () => `<div class="pf"><span class="ft">${esc(C.name || 'Astell Engenharia')} · Estudo de viabilidade · ${esc(nome)}</span><span class="fg">${small}</span><span class="pn">${String(k).padStart(2, '0')}</span></div>`;
  const hd = t => `<div class="ph">${small}<span>${esc(t)}</span></div>`, page = (tag, h, body) => { k++; return `<section class="pg">${hd(tag)}<h2>${h}</h2>${body}${foot()}</section>`; };
  const kp = (x, y, z) => `<div class="kpis">${[x, y, z].map(([v, l]) => `<div class="kpi"><b>${esc(v)}</b><span>${l}</span></div>`).join('')}</div>`;
  const cover = `<section class="pg cover"><div class="cvfb"><b>ASTELL®</b><span>ENGENHARIA</span><h1>Estudo de<br>viabilidade</h1></div><div class="cvx"><small>PROJETO</small><b>${esc(nome)}</b><p>${esc([i.client_name, i.location].filter(Boolean).join(' • '))}${i.client_name || i.location ? '<br>' : ''}${esc(obLong(hoje))}</p></div></section>`;
  const info = [['Cliente', i.client_name], ['Tipo', i.study_type], ['Localização', i.location], ['Área construída', pn(t.area_built) ? obNum(pn(t.area_built)) + ' m²' : ''], ['Sistema construtivo', t.system], ['Padrão', t.padrao], ['Prazo estimado', pn(t.months) ? pn(t.months) + ' meses' : ''], ['Responsável', who]].filter(x => x[1]);
  const fr = `<section class="pg fr">${mark}<span class="tag">ESTUDO DE VIABILIDADE</span><h1>${esc(nome)}</h1><div class="cv-sub">${esc(i.desc ? i.desc.slice(0, 160) : '')}</div><div class="cv-meta">${info.map(([l, v]) => `<div><small>${l}</small><b>${esc(v)}</b></div>`).join('')}<div><small>Emitido em</small><b>${fmt(hoje)}</b></div></div>${foot()}</section>`;
  const pages = [];
  // 3 — indicadores
  const be = viaMinRev(c, 0), tg = pn(d.sim.tgt), mn = viaMinRev(c, tg);
  pages.push(page('INDICADORES', 'Indicadores financeiros', `${kp([obBrl(c.rev), 'Receita prevista'], [obBrl(c.total), 'Custo total previsto'], [obBrl(c.result), 'Resultado estimado'])}${kp([obPct(c.margin), 'Margem estimada'], [c.cost_m2 ? obBrl(c.cost_m2) : '—', 'Custo por m²'], [c.price_m2 ? obBrl(c.price_m2) : '—', 'Preço por m²'])}
    <p>${viaBd(fl[0], viaCls(fl[1]))}${c.monthly ? ` <span class="mut">Resultado por mês de obra: <b>${obBrl(c.monthly)}</b></span>` : ''}</p>
    <h3>Composição dos custos</h3><table class="inv"><thead><tr><th>Item</th><th class="r">Valor</th><th class="r">%</th></tr></thead><tbody>${c.parts.filter(x => x[1] > 0).map(([l, v]) => `<tr><td>${l}<div class="bar"><i style="width:${c.total > 0 ? Math.min(100, v / c.total * 100) : 0}%"></i></div></td><td class="r">${obBrl(v)}</td><td class="r mut">${c.total > 0 ? obPct(v / c.total * 100) : ''}</td></tr>`).join('')}<tr><td><b>Total dos custos</b></td><td class="r"><b>${obBrl(c.total)}</b></td><td></td></tr></tbody></table>
    <h3>Equilíbrio e preço mínimo</h3><table class="inv"><tbody><tr><td>Receita no ponto de equilíbrio</td><td class="r">${be ? obBrl(be) : '—'}</td></tr>${be && c.rev > 0 ? `<tr><td>Queda de receita suportada até o equilíbrio</td><td class="r">${obPct((c.rev - be) / c.rev * 100)}</td></tr>` : ''}<tr><td>Preço mínimo para margem de ${obPct(tg)}</td><td class="r">${mn ? obBrl(mn) : '—'}</td></tr>${c.cap_gap != null ? `<tr><td>Capital disponível ${obBrl(c.cap)}</td><td class="r">${c.cap_gap < 0 ? 'faltam ' + obBrl(-c.cap_gap) : 'cobre os custos'}</td></tr>` : ''}</tbody></table>`));
  // 4 — cenários
  const sc = VIA_SC.map(([s, l]) => [l, d.scn[s], viaVar(d, d.scn[s])]), sens = viaSens(d), mx = Math.max(1, ...sens.map(x => Math.abs(x[1])));
  pages.push(page('CENÁRIOS', 'Cenários e sensibilidade', `<table class="inv"><thead><tr><th></th>${sc.map(x => `<th class="r">${x[0]}</th>`).join('')}</tr></thead><tbody>${VIA_VAR.map(([key, l]) => `<tr><td class="mut">${l}</td>${sc.map(x => `<td class="r mut">${esc(x[1][key] || '0')}</td>`).join('')}</tr>`).join('')}
    <tr><td>Receita</td>${sc.map(x => `<td class="r">${obBrl(x[2].rev)}</td>`).join('')}</tr><tr><td>Custo total</td>${sc.map(x => `<td class="r">${obBrl(x[2].total)}</td>`).join('')}</tr><tr><td><b>Resultado</b></td>${sc.map(x => `<td class="r"><b>${obBrl(x[2].result)}</b></td>`).join('')}</tr><tr><td><b>Margem</b></td>${sc.map(x => `<td class="r"><b>${obPct(x[2].margin)}</b></td>`).join('')}</tr><tr><td></td>${sc.map(x => `<td class="r">${viaBd(viaFlag(x[2])[1] === 'ob-ok' ? 'Saudável' : viaFlag(x[2])[1] === 'ob-warn' ? 'Apertada' : viaFlag(x[2])[1] === 'ob-bad' ? (x[2].result > 0 ? 'Baixa' : 'Prejuízo') : '—', viaCls(viaFlag(x[2])[1]))}</td>`).join('')}</tr></tbody></table>
    <p class="mut">Variações em % sobre os valores informados. Impostos acompanham a receita; o custo administrativo cresce com o atraso; a reserva de imprevistos permanece fixa.</p>
    <h3>O que mais pesa no resultado</h3>${sens.map(([l, v]) => `<div class="vb2"><span>${esc(l)}</span><span><i class="${v < 0 ? 'neg' : 'pos'}" style="width:${Math.max(3, Math.abs(v) / mx * 100)}%"></i></span><b>${(v > 0 ? '+' : '') + obBrl(v)}</b></div>`).join('')}`));
  // 5.. — parecer da IA
  if (a) {
    const vd = VIA_VER[a.veredito] || VIA_VER.revisar, L = z => String(z || '').length * 0.066, stale = res.calc && res.calc.hash && res.calc.hash !== viaHash(viaFacts(d)), tk = [];
    const sec = (tt, x) => { if (!x) return; tk.push({ w: 16 + L(x.texto) + (x.itens || []).reduce((m, z) => m + 6 + L(z), 0), h: `<div class="bi"><b>${tt} ${x.avaliacao ? viaBd(x.avaliacao, viaCls(VIA_AV[x.avaliacao])) : ''}</b><p>${esc(x.texto || '')}</p>${x.itens && x.itens.length ? `<ul class="vlist">${x.itens.map(z => `<li>${esc(z)}</li>`).join('')}</ul>` : ''}</div>` }); };
    tk.push({ w: 22 + L(a.resumo) + (stale ? 16 : 0), h: `<p>${viaBd(vd[0], viaCls(vd[1]))} <span class="mut">Versão ${res.version} · ${fmt(res.created_at)}${res.ai_model ? ' · ' + esc(res.ai_model) : ''}</span></p>${stale ? '<div class="note">Os dados do estudo foram alterados depois desta análise. Rode uma nova análise para atualizar o parecer.</div>' : ''}<p class="lead">${esc(a.resumo || '')}</p>` });
    sec('Viabilidade técnica', a.tecnica); sec('Viabilidade financeira', a.financeira); sec('Viabilidade comercial', a.comercial); sec('Aspectos legais e documentais <span class="mut" style="font-weight:500">— a confirmar com a prefeitura e órgãos competentes</span>', a.legal);
    if ((a.faltando || []).length) tk.push({ w: 16 + a.faltando.reduce((m, z) => m + 5 + L(z), 0), h: `<div class="bi"><b>Informações que ainda faltam</b><ul class="vlist">${a.faltando.map(z => `<li>${esc(z)}</li>`).join('')}</ul></div>` });
    (a.riscos || []).forEach(x => tk.push({ k: 'risk', w: 12 + (x.prevencao || '').length * 0.075, h: `<tr><td><b>${esc(x.risco)}</b><small class="mut" style="display:block;font-size:7pt">${esc(x.prevencao || '')}</small></td><td class="r">${viaBd(x.probabilidade, viaCls(VIA_LV[x.probabilidade]))}</td><td class="r">${viaBd(x.impacto, viaCls(VIA_LV[x.impacto]))}</td></tr>` }));
    (a.recomendacoes || []).forEach(x => tk.push({ k: 'rec', w: 5 + L(x) * 1.15, h: `<li>${esc(x)}</li>` }));
    const pk = []; let cur = [], w = 0; tk.forEach(x => { if (cur.length && w + x.w + (x.k && cur[cur.length - 1].k !== x.k ? 14 : 0) > 190) { pk.push(cur); cur = []; w = 0; } cur.push(x); w += x.w + (x.k && (!cur.length || cur[cur.length - 2] && cur[cur.length - 2].k !== x.k) ? 14 : 0); }); if (cur.length) pk.push(cur);
    pk.forEach(grp => { let html = '', i = 0; while (i < grp.length) { const x = grp[i]; if (x.k) { let j = i; while (j < grp.length && grp[j].k === x.k) j++; const rows = grp.slice(i, j).map(y => y.h).join(''); html += x.k === 'risk' ? `<table class="inv"><thead><tr><th>Risco e prevenção</th><th class="r">Prob.</th><th class="r">Impacto</th></tr></thead><tbody>${rows}</tbody></table>` : `<h3>Recomendações</h3><ol class="vlist">${rows}</ol>`; i = j; } else { html += x.h; i++; } }
      pages.push(page(grp[0].k ? 'RISCOS' : 'PARECER', grp[0].k ? 'Matriz de riscos e recomendações' : 'Parecer da análise', html)); });
  }
  // última — premissas e aviso
  const prem = [['Origem dos dados', o.bud ? 'Orçamento ' + (o.bud.number || '') + (o.bud.version > 1 ? ' v' + o.bud.version : '') : 'Informados manualmente'], ['Área do terreno', pn(t.area_land) ? obNum(pn(t.area_land)) + ' m²' : ''], ['Pavimentos', t.floors], ['Condições do terreno', t.terrain], ['Observações técnicas', t.special], ['Análise por IA', a ? 'Sim — versão ' + res.version : 'Não realizada']].filter(x => x[1]);
  pages.push(page('PREMISSAS', 'Premissas e aviso', `<table class="inv"><tbody>${prem.map(([l, v]) => `<tr><td class="mut" style="width:42mm">${l}</td><td>${esc(v)}</td></tr>`).join('')}</tbody></table>
    <h3>Aviso importante</h3><p>Este estudo é uma ferramenta de apoio à decisão. Os indicadores financeiros foram calculados pelo sistema a partir dos valores informados; o parecer, quando presente, foi redigido por inteligência artificial sobre esses números e não os substitui. A análise não substitui a avaliação de engenheiros, arquitetos, contadores ou advogados responsáveis, e as exigências legais e documentais devem ser confirmadas junto à prefeitura e aos órgãos competentes.</p>
    <p class="mut">Responsável pela análise: <b>${esc(who || '—')}</b><br>${esc([C.city, obLong(hoje)].filter(Boolean).join(' • '))}</p>`));
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Estudo de viabilidade — ${esc(nome)}</title>${A5_FONT}<style>${DOS_CSS}${OB_ALT}${VIA_PDF_CSS}body.alt .pg:before{width:140mm;height:150mm;top:44mm;right:-34mm}</style></head><body class="alt">${alt(cover + fr + pages.join(''))}</body></html>`;
}


// ----- comparação entre estudos (tudo calculado no navegador, sem IA)
function viaCmpBar() {
  const el = $('#viacmpbar'); if (!el) return; const n = (S.viaCmp || new Set()).size;
  el.innerHTML = n >= 2 ? `<a class="newreq viacmpgo" href="#via/compare">Comparar ${Math.min(n, 4)} estudos${n > 4 ? ' (máx. 4)' : ''}</a>` : n === 1 ? '<p class="mute">Marque mais um estudo para comparar (de 2 a 4).</p>' : '';
}
async function viaCompare() {
  const ids = [...(S.viaCmp || [])].slice(0, 4);
  if (ids.length < 2) { view.innerHTML = head('Comparar', null) + '<p class="empty">Marque de 2 a 4 estudos na lista para compará-los.</p><a class="newreq" href="#via">Voltar à lista</a>'; return; }
  const [a, b] = await Promise.all([sb.from('viability_studies').select('*').in('id', ids), sb.from('viability_results').select('study_id,version,verdict,ai,created_at').in('study_id', ids).order('version', { ascending: false })]);
  if (a.error) throw a.error;
  const rows = ids.map(id => (a.data || []).find(r => r.id === id)).filter(Boolean), last = {}; (b.data || []).forEach(x => { if (!last[x.study_id]) last[x.study_id] = x; });
  const E = rows.map(r => { const d = viaFromRow(r), c = viaCalc(d), pes = viaVar(d, d.scn.pes), ot = viaVar(d, d.scn.opt), be = viaMinRev(c, 0), ai = last[r.id], hi = ai && ai.ai ? (ai.ai.riscos || []).filter(x => x.probabilidade === 'Alta' || x.impacto === 'Alto').length : null;
    return { r, d, c, pes, ot, fall: be && c.rev > 0 ? (c.rev - be) / c.rev * 100 : null, ai, hi, area: pn(d.tec.area_built), months: pn(d.tec.months) }; });
  const money = x => x ? obBrl(x) : '—', per = (x, y) => y > 0 ? obBrl(x / y) : '—';
  // [rótulo, valor numérico (para destacar), texto exibido, 'high' = maior é melhor | 'low' = menor é melhor | null = só informativo]
  const R = [
    ['Receita prevista', E.map(e => e.c.rev), E.map(e => money(e.c.rev)), 'high'], ['Custo total', E.map(e => e.c.total), E.map(e => money(e.c.total)), 'low'], ['Resultado estimado', E.map(e => e.c.result), E.map(e => obBrl(e.c.result)), 'high'],
    ['Margem estimada', E.map(e => e.c.margin), E.map(e => obPct(e.c.margin)), 'high'], ['Margem no cenário pessimista', E.map(e => e.pes.margin), E.map(e => obPct(e.pes.margin)), 'high'], ['Margem no cenário otimista', E.map(e => e.ot.margin), E.map(e => obPct(e.ot.margin)), null],
    ['Queda de receita suportada', E.map(e => e.fall), E.map(e => e.fall == null ? '—' : obPct(e.fall)), 'high'], ['Resultado por mês de obra', E.map(e => e.c.monthly), E.map(e => e.c.monthly ? obBrl(e.c.monthly) : '—'), 'high'],
    ['Custo por m²', E.map(e => e.c.cost_m2 || null), E.map(e => e.c.cost_m2 ? obBrl(e.c.cost_m2) : '—'), 'low'], ['Preço por m²', E.map(e => e.c.price_m2 || null), E.map(e => e.c.price_m2 ? obBrl(e.c.price_m2) : '—'), null],
    ['Área construída', E.map(e => e.area || null), E.map(e => e.area ? obNum(e.area) + ' m²' : '—'), null], ['Prazo', E.map(e => e.months || null), E.map(e => e.months ? e.months + ' meses' : '—'), null],
    ['Sistema / padrão', E.map(() => null), E.map(e => esc([e.d.tec.system, e.d.tec.padrao].filter(Boolean).join(' · ') || '—')), null]];
  const best = (vals, mode) => { if (!mode) return {}; const v = vals.map((x, i) => [x, i]).filter(x => x[0] != null && isFinite(x[0])); if (v.length < 2) return {}; const mx = Math.max(...v.map(x => x[0])), mn = Math.min(...v.map(x => x[0])); if (mx === mn) return {}; const hi = mode === 'high'; const o = {}; v.forEach(([x, i]) => { if (x === (hi ? mx : mn)) o[i] = 'viabest'; else if (x === (hi ? mn : mx)) o[i] = 'viaworst'; }); return o; };
  const fl = E.map(e => viaFlag(e.c)), mxm = Math.max(1, ...E.map(e => Math.abs(e.c.margin)));
  const rank = [...E.keys()].sort((x, y) => E[y].c.margin - E[x].c.margin);
  view.classList.add('wide');
  view.innerHTML = crumbs([['Painel', '#res'], ['Estudo de Viabilidade', '#via'], ['Comparar estudos']]) + `<div class="pagehead"><div><h2>Comparar estudos</h2><p class="mute">Os melhores valores aparecem em verde e os piores em vermelho, linha por linha.</p></div></div>
  <div class="card obsec"><h3>Margem estimada</h3>${rank.map(i => `<div class="vb2c"><span>${esc(E[i].r.project_name)}</span><span><i class="${E[i].c.margin < 0 ? 'neg' : 'pos'}" style="width:${Math.max(3, Math.abs(E[i].c.margin) / mxm * 100)}%"></i></span><b>${obPct(E[i].c.margin)}</b></div>`).join('')}</div>
  <div class="card obsec"><div class="viascnw"><table class="obtbl viacmp"><thead><tr><th></th>${E.map(e => `<th class="r"><a class="link" href="#via/${e.r.id}">${esc(e.r.project_name)}</a><small class="mute" style="display:block;font-weight:400">${esc(e.r.client_name || '')}</small></th>`).join('')}</tr></thead><tbody>
  ${R.map(([l, v, t, m]) => { const bt = best(v, m); return `<tr><td>${l}</td>${t.map((x, i) => `<td class="r ${bt[i] || ''}">${x}</td>`).join('')}</tr>`; }).join('')}
  <tr><td>Classificação pela margem</td>${fl.map(x => `<td class="r"><span class="obbadge ${x[1]}">${esc(x[0].split(' — ')[0])}</span></td>`).join('')}</tr>
  <tr><td>Parecer da IA</td>${E.map(e => `<td class="r">${e.ai && e.ai.ai ? `<span class="obbadge ${(VIA_VER[e.ai.ai.veredito] || VIA_VER.revisar)[1]}">${(VIA_VER[e.ai.ai.veredito] || VIA_VER.revisar)[0]}</span><small class="mute" style="display:block">v${e.ai.version}</small>` : '<span class="mute">sem análise</span>'}</td>`).join('')}</tr>
  <tr><td>Riscos altos (prob. ou impacto)</td>${E.map(e => `<td class="r">${e.hi == null ? '—' : e.hi}</td>`).join('')}</tr></tbody></table></div></div>
  <div class="card obsec"><h3>Resumo</h3><p>${esc(E[rank[0]].r.project_name)} tem a maior margem (${obPct(E[rank[0]].c.margin)})${E.length > 1 ? ` e ${esc(E[rank[rank.length - 1]].r.project_name)} a menor (${obPct(E[rank[rank.length - 1]].c.margin)})` : ''}. ${E.some(e => e.ai == null || !e.ai.ai) ? 'Estudos sem análise de IA ficam sem parecer na comparação.' : ''} Em cada estudo, a margem no cenário pessimista mostra quanto o lucro suporta de imprevistos.</p></div>
  <div class="obnav"><a class="ghost2 btnlike" href="#via">Voltar à lista</a></div>`;
}


// ----- chat sobre o estudo (Edge Function viability-chat): a IA descreve a variação, o painel calcula os números
const VIA_CHIPS = ['E se os materiais subirem 12%?', 'E se a mão de obra ficar 15% mais cara?', 'E se a obra atrasar 2 meses?', 'Qual o preço mínimo para 20% de margem?', 'Onde posso reduzir custos?', 'O que ainda falta para concluir o estudo?'];
function viaSimCard(d, base, sm) {
  const c = viaVar(d, sm), dr = r2(c.result - base.result), dm = c.margin - base.margin, fl = viaFlag(c), sg = (n, f) => (n > 0 ? '+' : '') + f(n);
  return `<div class="viasim"><b>${esc(sm.titulo)}</b><div class="viasimg"><span>Resultado</span><b>${obBrl(c.result)}</b><em class="${dr < 0 ? 'neg' : 'pos'}">${sg(dr, obBrl)}</em><span>Margem</span><b>${obPct(c.margin)}</b><em class="${dm < 0 ? 'neg' : 'pos'}">${sg(r2(dm), x => obPct(x))}</em></div><span class="obbadge ${fl[1]}">${esc(fl[0])}</span></div>`;
}
function viaMsgHtml(m, d) {
  if (m.role === 'user') return `<div class="vm u">${esc(m.text)}</div>`;
  const base = viaCalc(d);
  const sims = base.has ? (m.sims || []).map(sm => viaSimCard(d, base, sm)).join('') : '';
  const tg = m.tgt != null && base.has ? (() => { const mn = viaMinRev(base, m.tgt); return `<div class="viasim"><b>Preço mínimo para ${obPct(m.tgt)} de margem</b><div class="viasimg"><span>Receita mínima</span><b>${mn ? obBrl(mn) : '—'}</b>${mn && base.rev > 0 ? `<em class="${base.rev - mn < 0 ? 'neg' : 'pos'}">${base.rev - mn < 0 ? 'faltam ' + obBrl(mn - base.rev) : 'folga de ' + obBrl(base.rev - mn)}</em>` : '<em></em>'}</div></div>`; })() : '';
  return `<div class="vm a"><p>${esc(m.text).replace(/\n/g, '<br>')}</p>${sims}${tg}${sims || tg ? '<small class="mute">Números calculados pelo sistema com os dados atuais do estudo.</small>' : ''}</div>`;
}
function viaChatPaint(busy) {
  const o = S.via, box = $('#viachat'); if (!box) return;
  box.innerHTML = (o.chat.length ? o.chat.map(m => viaMsgHtml(m, o.d)).join('') : '<p class="mute">Faça uma pergunta sobre este estudo. Para simular uma mudança de custo, escreva como em “e se os materiais subirem 12%?”.</p>') + (busy ? '<div class="vm a mute">Pensando…</div>' : '');
  box.scrollTop = box.scrollHeight;
}
function viaStepChat(d) {
  const c = viaCalc(d); if (!c.has) return '<div class="card obsec"><h3>Perguntas</h3><p class="mute">Preencha a receita e os custos na etapa <b>Financeiro</b> para conversar com a IA sobre o estudo.</p></div>';
  return `<div class="card obsec"><h3>Pergunte à IA sobre este estudo</h3><p class="mute">A IA conhece os dados atuais do estudo. Ela não faz contas: quando você pergunta “e se…?”, o sistema calcula e mostra o resultado exato.</p>
  <div id="viachat" class="viachat"></div><div class="viachips">${VIA_CHIPS.map(x => `<button type="button" data-viachip="${esc(x)}">${esc(x)}</button>`).join('')}</div>
  <div class="viaask"><textarea id="viaq" rows="2" maxlength="500" placeholder="Digite sua pergunta…" aria-label="Pergunta sobre o estudo"></textarea><button type="button" class="obsave" data-viasend>Enviar</button></div>
  ${S.via.chat.length ? '<p><button type="button" class="link danger" data-viaclr>Limpar conversa</button></p>' : ''}</div>`;
}
async function viaSend(text) {
  const o = S.via, q = String(text || '').trim(); if (!q || o.busy) return; if (!viaCalc(o.d).has) return toast('Preencha a receita e os custos antes de conversar.', 1);
  const hist = o.chat.slice(-8).map(m => ({ role: m.role, text: m.text })); o.chat.push({ role: 'user', text: q }); o.busy = true; const ta = $('#viaq'); if (ta) ta.value = ''; viaChatPaint(true);
  try {
    const { data: out, error } = await sb.functions.invoke('viability-chat', { body: { dados: viaFacts(o.d), historico: hist, pergunta: q } });
    if (error) throw new Error(await viaErr(error, 'viability-chat')); if (!out || out.error || !out.answer) throw new Error((out && out.error) || 'A IA não respondeu.');
    const a = out.answer; o.chat.push({ role: 'ai', text: a.resposta, sims: a.simulacoes || [], tgt: a.margem_alvo_pct == null ? null : a.margem_alvo_pct }); o.chat = o.chat.slice(-40);
    if (!o.row.isNew || String(o.d.ident.project_name || '').trim()) await viaSave(true); else o.dirty = true;
  } catch (e) { o.chat.pop(); if (ta) ta.value = q; toast(e.message || 'Não foi possível conversar agora.', 1); }
  o.busy = false; viaChatPaint(false);
}

// ----- importação de um orçamento do Gerador
async function viaImport(id) {
  const o = S.via, cfg = await obCfg(), { data, error } = await sb.from('budgets').select('*').eq('id', id).single();
  if (error || !data) return toast('Não foi possível ler esse orçamento.', 1);
  const b = obMerge(obBlank(cfg).d, data.data || {}); b.stages = (data.data && data.data.stages) || b.stages; const c = obCalc(b);
  let mat = 0, lab = 0, oth = 0;
  (b.stages || []).forEach(s => (s.items || []).forEach(it => {
    if (it.comp && it.comp.length) it.comp.forEach(l => { const v = r2(pn(it.qty) * pn(l.q) * pn(l.p)); if (l.t === 'Material') mat += v; else if (l.t === 'Mão de obra') lab += v; else oth += v; });
    else oth += r2(pn(it.qty) * pn(it.cost));
  }));
  const d = o.d, br = n => n ? String(r2(n)).replace('.', ',') : '', ob = b.obra || {}, tipo = VIA_TIPOS.includes(ob.tipo) ? ob.tipo : (ob.tipo === 'Serviço isolado' ? 'Outro' : VIA_TIPOS[0]);
  Object.assign(d.ident, { project_name: ob.title || data.title || d.ident.project_name, client_name: (b.client && b.client.name) || data.client_name || '', study_type: tipo, location: ob.local || '' });
  Object.assign(d.tec, { area_built: ob.area_built || '', floors: ob.floors || '1', system: ob.system || d.tec.system, padrao: ob.padrao || d.tec.padrao, months: b.duration_days ? String(Math.max(1, Math.round(pn(b.duration_days) / 30))) : d.tec.months, special: ob.notes || '' });
  Object.assign(d.fin, { revenue: br(c.price), materials: br(mat), labor: br(lab), third: br(oth), admin: br(c.indirect + c.adm), taxes: br(c.tax + c.comm), contingency: br(c.cont) });
  o.row.budget_id = id; o.bud = { number: data.number, version: data.version, total: c.price, mixed: oth > 0 && !(b.stages || []).some(s => (s.items || []).some(it => it.comp && it.comp.length)) };
  o.dirty = true; viaPaint(); toast('Dados importados do orçamento ' + (data.number || '') + '. Confira e complete o que falta.');
}

// ----- acesso aos dados
async function viaRender() {
  const arg = location.hash.slice(1).split('/')[1] || '';
  view.classList.toggle('wide', !!arg);
  try {
    if (!arg) return await viaList();
    if (arg === 'compare') return await viaCompare();
    if (arg === 'new') { S.via = viaBlank(); return viaPaint(); }
    if (S.via && S.via.row.id === arg && S.via.dirty) return viaPaint();
    const { data, error } = await sb.from('viability_studies').select('*').eq('id', arg).single();
    if (error || !data) { view.innerHTML = head('Estudo de Viabilidade', null) + '<p class="empty">Estudo não encontrado.</p>'; return; }
    const d = viaBlank().d, sv = data.data || {};
    ['ident', 'tec', 'fin', 'sim'].forEach(k => Object.assign(d[k], sv[k] || {})); if (sv.scn) VIA_SC.forEach(([k]) => Object.assign(d.scn[k], sv.scn[k] || {}));
    const rs = await sb.from('viability_results').select('*').eq('study_id', data.id).order('version', { ascending: false });
    S.via = { row: { id: data.id, isNew: false, status: data.status, budget_id: data.budget_id }, step: 0, dirty: false, bud: sv.bud || null, d, res: rs.data || [], sel: 0, chat: Array.isArray(sv.chat) ? sv.chat : [], orc: sv.orc || null, arqDe: sv.arq_de || null }; await viaLoadDocs(); viaPaint();
  } catch (e) { view.innerHTML = head('Estudo de Viabilidade', null) + `<p class="empty">${esc(/viability_/.test(e.message || '') ? 'Rode o schema_v44.sql no Supabase para habilitar o módulo de Viabilidade.' : (e.message || 'Não foi possível carregar.'))}</p>`; }
}
function viaFromRow(r) { const d = viaBlank().d, sv = r.data || {}; ['ident', 'tec', 'fin', 'sim'].forEach(k => Object.assign(d[k], sv[k] || {})); if (sv.scn) VIA_SC.forEach(([k]) => Object.assign(d.scn[k], sv.scn[k] || {})); return d; }
async function viaList() {
  const { data: all, error } = await sb.from('viability_studies').select('id,project_name,client_name,study_type,location,status,data,created_at,updated_at').order('updated_at', { ascending: false });
  if (error) throw error;
  const arq = !!S.viaArq, nArq = (all || []).filter(r => r.status === 'Arquivado').length, data = (all || []).filter(r => (r.status === 'Arquivado') === arq);
  S.viaCmp = new Set([...(S.viaCmp || [])].filter(id => (data || []).some(r => r.id === id)));
  const cards = (data || []).map(r => { const d = viaFromRow(r), c = viaCalc(d), fl = viaFlag(c);
    return `<div class="card obcard"><div class="obtop"><b>${esc(r.project_name)}</b><span class="obbadge ${VIA_ST_C[r.status] || ''}">${esc(r.status)}</span></div>
    <span class="mute meta">${esc(r.client_name || 'Sem cliente')} · ${esc(r.study_type || '')}${r.location ? ' · ' + esc(r.location) : ''}</span>
    <span class="mute meta">${c.has ? `Receita ${obBrl(c.rev)} · Custo ${obBrl(c.total)} · Margem ${obPct(c.margin)}` : 'Financeiro ainda não preenchido'}</span><span class="mute meta">${esc(fl[0])} · atualizado em ${fmt(r.updated_at)}</span>
    <label class="viachk"><input type="checkbox" data-viacmp="${r.id}"${S.viaCmp.has(r.id) ? ' checked' : ''}> Comparar</label><div class="acts"><a class="link" href="#via/${r.id}">Abrir</a><button type="button" class="link" data-viadup="${r.id}">Duplicar</button><button type="button" class="link" data-viaarq="${r.id}">${arq ? 'Desarquivar' : 'Arquivar'}</button><button type="button" class="link danger" data-viadel="${r.id}">Excluir</button></div></div>`; }).join('');
  view.innerHTML = head('Estudo de Viabilidade', null) + `<div class="pagehead"><div><p class="mute">Avalie uma oportunidade antes de fechar o orçamento: custos, margem e capital necessário.</p></div></div>
    <a class="newreq" href="#via/new">+ Novo estudo</a><div class="viatabs"><button type="button" class="${arq ? '' : 'on'}" data-viatab="0">Ativos</button><button type="button" class="${arq ? 'on' : ''}" data-viatab="1">Arquivados (${nArq})</button></div><div id="viacmpbar"></div><div class="cards">${cards || `<p class="empty">${arq ? 'Nenhum estudo arquivado.' : 'Nenhum estudo ainda. Crie o primeiro em “Novo estudo”.'}</p>`}</div>`;
  viaCmpBar();
}
async function viaSave(quiet) {
  const o = S.via, i = o.d.ident;
  if (!String(i.project_name || '').trim()) { toast('Informe o nome do projeto.', 1); return false; }
  const p = { project_name: i.project_name.trim(), client_name: i.client_name || null, study_type: i.study_type || null, location: i.location || null, budget_id: o.row.budget_id || null, status: o.row.status, updated_at: new Date().toISOString(), data: { ident: o.d.ident, tec: o.d.tec, fin: o.d.fin, scn: o.d.scn, sim: o.d.sim, chat: (o.chat || []).slice(-40), bud: o.bud || null, orc: o.orc || null, arq_de: o.arqDe || null } };
  const r = o.row.isNew ? await sb.from('viability_studies').insert({ id: o.row.id, ...p }) : await sb.from('viability_studies').update(p).eq('id', o.row.id);
  if (r.error) { toast('Não foi possível salvar: ' + (r.error.message || ''), 1); return false; }
  o.row.isNew = false; o.dirty = false; const el = $('#viasaved'); if (el) el.textContent = 'Salvo'; if (!quiet) toast('Estudo salvo.');
  if (location.hash === '#via/new') history.replaceState(null, '', '#via/' + o.row.id);
  return true;
}

// ----- documentos anexados (etapa 7): a IA só LÊ e SUGERE; nada entra no estudo sem o usuário confirmar
const VIA_KINDS = ['Orçamento de fornecedor', 'Projeto', 'Planilha', 'Terreno', 'Proposta', 'Outro'], VIA_MAXMB = 5;
const VIA_CAT = { materiais: ['materials', 'Materiais'], mao_de_obra: ['labor', 'Mão de obra'], terceirizados: ['third', 'Terceirizados e serviços'], administrativo: ['admin', 'Administrativo e indiretos'], impostos: ['taxes', 'Impostos, taxas e comissões'], reserva: ['contingency', 'Reserva para imprevistos'], receita: ['revenue', 'Receita'], outros: ['third', 'Terceirizados e serviços'] };
const VIA_FIELDS = [['materials', 'Materiais'], ['labor', 'Mão de obra'], ['third', 'Terceirizados e serviços'], ['admin', 'Administrativo e indiretos'], ['taxes', 'Impostos, taxas e comissões'], ['contingency', 'Reserva para imprevistos'], ['revenue', 'Receita']];
const viaMime = f => { const n = (f.name || '').toLowerCase(), t = f.type || ''; if (t) return t; if (n.endsWith('.pdf')) return 'application/pdf'; if (/\.jpe?g$/.test(n)) return 'image/jpeg'; if (n.endsWith('.png')) return 'image/png'; if (n.endsWith('.webp')) return 'image/webp'; if (n.endsWith('.csv')) return 'text/csv'; if (n.endsWith('.txt')) return 'text/plain'; return ''; };
const viaSize = n => n > 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
async function viaLoadDocs() {
  const o = S.via; o.docs = []; if (o.row.isNew) return;
  const { data, error } = await sb.from('viability_documents').select('*').eq('study_id', o.row.id).order('created_at', { ascending: false });
  if (error) { o.docsErr = /viability_documents/.test(error.message || '') ? 'Rode o schema_v45.sql no Supabase para habilitar os documentos.' : (error.message || 'Não foi possível carregar os documentos.'); return; }
  o.docsErr = ''; o.docs = data || [];
}
function viaSgInit(doc) {
  const o = S.via; o.sug = o.sug || {}; const x = doc.extracted || {};
  o.sug[doc.id] = { mode: 'add', items: (x.valores || []).map(v => ({ on: v.confianca !== 'baixa', desc: v.descricao, valor: String(v.valor).replace('.', ','), field: (VIA_CAT[v.categoria] || VIA_CAT.outros)[0], trecho: v.trecho, conf: v.confianca })), area: { on: false, v: x.area_m2 ? String(x.area_m2).replace('.', ',') : '' }, prazo: { on: false, v: x.prazo_meses ? String(x.prazo_meses).replace('.', ',') : '' } };
  return o.sug[doc.id];
}
function viaSgSet(t) {
  const [id, k, f] = t.dataset.viasg.split('|'), g = (S.via.sug || {})[id]; if (!g) return; const v = t.type === 'checkbox' ? t.checked : t.value;
  if (k === 'mode') g.mode = v; else if (k === 'area' || k === 'prazo') g[k][f] = v; else if (g.items[+k]) g.items[+k][f] = v;
}
function viaDocCard(doc) {
  const x = doc.extracted, o = S.via; let sg = '';
  if (x) {
    const g = (o.sug || {})[doc.id] || viaSgInit(doc), a = id => `data-viasg="${doc.id}|${id}"`;
    sg = `<div class="viadsg"><p>${esc(x.tipo_documento || 'Documento')}${x.fornecedor ? ' · <b>' + esc(x.fornecedor) + '</b>' : ''}${x.data_documento ? ' · ' + esc(x.data_documento) : ''}</p><p class="mute">${esc(x.resumo || '')}</p>
    ${(x.alertas || []).length ? `<ul class="viadal">${x.alertas.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    ${g.items.length ? `<p class="mute">Marque o que quer aproveitar, corrija o valor se precisar e escolha onde lançar. Confira cada valor no trecho do documento.</p>
    ${g.items.map((v, i) => `<div class="viasgi"><label class="viachk"><input type="checkbox" ${a(i + '|on')}${v.on ? ' checked' : ''}> <span>${esc(v.desc)}</span></label>
      <div class="viasgr"><input inputmode="decimal" ${a(i + '|valor')} value="${esc(v.valor)}" aria-label="Valor"><select ${a(i + '|field')} aria-label="Lançar em">${VIA_FIELDS.map(([k, l]) => `<option value="${k}"${k === v.field ? ' selected' : ''}>${l}</option>`).join('')}</select><span class="obbadge ${v.conf === 'alta' ? 'ob-ok' : v.conf === 'baixa' ? 'ob-bad' : 'ob-warn'}">${esc(v.conf || 'média')}</span></div>${v.trecho ? `<small class="mute">“${esc(v.trecho)}”</small>` : ''}</div>`).join('')}` : '<p class="mute">Nenhum valor encontrado neste documento.</p>'}
    ${g.area.v ? `<div class="viasgi"><label class="viachk"><input type="checkbox" ${a('area|on')}> <span>Área construída (m²)</span></label><div class="viasgr"><input inputmode="decimal" ${a('area|v')} value="${esc(g.area.v)}"></div></div>` : ''}
    ${g.prazo.v ? `<div class="viasgi"><label class="viachk"><input type="checkbox" ${a('prazo|on')}> <span>Prazo da obra (meses)</span></label><div class="viasgr"><input inputmode="decimal" ${a('prazo|v')} value="${esc(g.prazo.v)}"></div></div>` : ''}
    <div class="viasgr"><select ${a('mode')} aria-label="Modo"><option value="add"${g.mode === 'add' ? ' selected' : ''}>Somar ao que já está no estudo</option><option value="set"${g.mode === 'set' ? ' selected' : ''}>Substituir o valor do estudo</option></select><button type="button" class="obsave" data-viaapply="${doc.id}">Aplicar selecionados</button></div></div>`;
  }
  return `<div class="card obsec viadoc"><div class="obtop"><b>${esc(doc.name)}</b><span class="obbadge ob-gray">${esc(doc.kind || 'Outro')}</span></div><span class="mute meta">${viaSize(doc.size || 0)} · enviado em ${fmt(doc.created_at)}${doc.extracted_at ? ' · lido pela IA em ' + fmt(doc.extracted_at) : ' · ainda não lido'}</span>
    <div class="acts"><button type="button" class="link" data-viadread="${doc.id}">${x ? 'Ler de novo com IA' : 'Ler com IA'}</button><button type="button" class="link" data-viadopen="${doc.id}">Abrir</button><button type="button" class="link danger" data-viaddel="${doc.id}">Excluir</button></div>${sg}</div>`;
}
function viaStepDocs() {
  const o = S.via;
  if (o.docsErr) return `<div class="card obsec"><h3>Documentos</h3><p class="empty">${esc(o.docsErr)}</p></div>`;
  return `<div class="card obsec"><h3>Documentos do estudo</h3><p class="mute">Anexe orçamentos de fornecedores, projetos, planilhas ou documentos do terreno. A IA lê o arquivo e <b>sugere</b> valores; <b>nada entra no estudo sem a sua confirmação</b>. Formatos: PDF, JPG, PNG, CSV e TXT, até ${VIA_MAXMB} MB (planilha Excel: salve como PDF ou CSV).</p>
    ${o.row.isNew ? '<p class="notice">O estudo será salvo automaticamente no primeiro envio.</p>' : ''}
    <div class="obgrid"><label>Tipo do documento<select data-viakind>${viaOpts(VIA_KINDS, o.kind || VIA_KINDS[0])}</select></label><label>Arquivo<input type="file" data-viaup accept=".pdf,.jpg,.jpeg,.png,.webp,.csv,.txt,application/pdf,image/*,text/csv,text/plain"></label></div></div>
    <div id="viadocs">${o.docs.length ? o.docs.map(viaDocCard).join('') : '<p class="empty">Nenhum documento anexado ainda.</p>'}</div>`;
}
async function viaUpload(f) {
  const o = S.via, mime = viaMime(f); if (!/^(application\/pdf|image\/(jpeg|png|webp)|text\/(csv|plain)|application\/vnd\.ms-excel)$/.test(mime) || (mime === 'application/vnd.ms-excel' && !/\.csv$/i.test(f.name))) return toast('Formato não suportado. Use PDF, JPG, PNG, CSV ou TXT (Excel: salve como PDF ou CSV).', 1);
  if (f.size > VIA_MAXMB * 1048576) return toast('Arquivo acima de ' + VIA_MAXMB + ' MB. Reduza ou divida o arquivo.', 1);
  if (!(await viaSave(true))) return;
  const safe = f.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.\-]+/g, '_').slice(-80), path = o.row.id + '/' + (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '') + '-' + safe;
  toast('Enviando…'); const up = await sb.storage.from('documents').upload(path, f, { contentType: mime, upsert: false }); if (up.error) return toast('Não foi possível enviar: ' + (up.error.message || ''), 1);
  const ses = await sb.auth.getUser(), row = { study_id: o.row.id, name: f.name.slice(0, 160), kind: o.kind || VIA_KINDS[0], path, mime, size: f.size, created_by: ses && ses.data && ses.data.user ? ses.data.user.id : null };
  const ins = await sb.from('viability_documents').insert(row).select().single();
  if (ins.error) { await sb.storage.from('documents').remove([path]); return toast('Não foi possível registrar o documento: ' + (ins.error.message || ''), 1); }
  if (!o.docs) o.docs = []; o.docs.unshift(ins.data); toast('Documento anexado. Toque em “Ler com IA”.'); viaPaint();
}
const viaB64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(new Error('Falha ao ler o arquivo.')); r.readAsDataURL(blob); });
async function viaDocRead(id, btn) {
  const o = S.via, doc = (o.docs || []).find(x => x.id === id); if (!doc) return;
  btn.disabled = true; const old = btn.textContent; btn.textContent = 'Lendo…';
  try {
    const dl = await sb.storage.from('documents').download(doc.path); if (dl.error || !dl.data) throw new Error('Não foi possível baixar o arquivo.');
    const body = { name: doc.name, kind: doc.kind, mime: doc.mime }; if (/^text\//.test(doc.mime) || /\.(csv|txt)$/i.test(doc.name)) body.text = await dl.data.text(); else body.b64 = await viaB64(dl.data);
    const { data: out, error } = await sb.functions.invoke('viability-docs', { body }); if (error) throw new Error(await viaErr(error, 'viability-docs')); if (!out || out.error || !out.extracted) throw new Error((out && out.error) || 'A IA não devolveu a leitura.');
    const at = new Date().toISOString(), up = await sb.from('viability_documents').update({ extracted: out.extracted, extracted_at: at }).eq('id', id); if (up.error) throw new Error('Não foi possível salvar a leitura: ' + up.error.message);
    doc.extracted = out.extracted; doc.extracted_at = at; if (o.sug) delete o.sug[id]; toast('Leitura concluída. Confira as sugestões abaixo.'); viaPaint();
  } catch (e) { toast(e.message || 'Não foi possível ler o documento.', 1); btn.disabled = false; btn.textContent = old; }
}
async function viaDocOpen(id) {
  const doc = (S.via.docs || []).find(x => x.id === id); if (!doc) return; const w = obWin(); const { data, error } = await sb.storage.from('documents').createSignedUrl(doc.path, 300);
  if (error || !data) { if (w) w.close(); return toast('Não foi possível abrir o arquivo.', 1); } if (w) w.location.href = data.signedUrl; else window.open(data.signedUrl, '_blank');
}
async function viaDocDel(id) {
  const o = S.via, doc = (o.docs || []).find(x => x.id === id); if (!doc || !(await ask('Excluir o documento “' + doc.name + '”?'))) return;
  await sb.storage.from('documents').remove([doc.path]); const { error } = await sb.from('viability_documents').delete().eq('id', id); if (error) return toast('Não foi possível excluir.', 1);
  o.docs = o.docs.filter(x => x.id !== id); if (o.sug) delete o.sug[id]; toast('Documento excluído.'); viaPaint();
}
function viaApply(id) {
  const o = S.via, g = (o.sug || {})[id]; if (!g) return; const add = {}; let n = 0;
  g.items.forEach(v => { if (!v.on) return; const x = pn(v.valor); if (x > 0) { add[v.field] = (add[v.field] || 0) + x; n++; } });
  const br = x => String(r2(x)).replace('.', ',');
  Object.entries(add).forEach(([k, x]) => { o.d.fin[k] = br(g.mode === 'set' ? x : pn(o.d.fin[k]) + x); });
  if (g.area.on && pn(g.area.v) > 0) { o.d.tec.area_built = br(pn(g.area.v)); n++; }
  if (g.prazo.on && pn(g.prazo.v) > 0) { o.d.tec.months = String(Math.max(1, Math.round(pn(g.prazo.v)))); n++; }
  if (!n) return toast('Marque ao menos um item com valor para aplicar.', 1);
  g.items.forEach(v => { v.on = false; }); g.area.on = g.prazo.on = false; o.dirty = true; toast(n + ' item(ns) aplicado(s). Confira na etapa Financeiro.'); viaPaint();
}

// ----- arquivar, duplicar, aprovar e gerar orçamento
async function viaDup(id) {
  const { data, error } = await sb.from('viability_studies').select('*').eq('id', id).single(); if (error || !data) return toast('Não foi possível duplicar.', 1);
  const nid = crypto.randomUUID(), sv = JSON.parse(JSON.stringify(data.data || {})); sv.ident = { ...(sv.ident || {}), project_name: (data.project_name || '') + ' (cópia)' }; sv.chat = []; delete sv.orc; delete sv.arq_de;
  const r = await sb.from('viability_studies').insert({ id: nid, project_name: sv.ident.project_name, client_name: data.client_name, study_type: data.study_type, location: data.location, budget_id: data.budget_id, status: 'Rascunho', data: sv });
  if (r.error) return toast('Não foi possível duplicar: ' + r.error.message, 1); S.via = null; toast('Estudo duplicado (sem análises, conversa e documentos).'); location.hash = '#via/' + nid;
}
async function viaArchive(id) {
  const { data, error } = await sb.from('viability_studies').select('status,data').eq('id', id).single(); if (error || !data) return toast('Não foi possível arquivar.', 1);
  const un = data.status === 'Arquivado', sv = { ...(data.data || {}) }; let st;
  if (un) { st = sv.arq_de && sv.arq_de !== 'Arquivado' ? sv.arq_de : 'Rascunho'; delete sv.arq_de; } else { if (!(await ask('Arquivar este estudo? Ele sai da lista principal, mas pode ser desarquivado depois.'))) return; sv.arq_de = data.status; st = 'Arquivado'; }
  const r = await sb.from('viability_studies').update({ status: st, data: sv, updated_at: new Date().toISOString() }).eq('id', id); if (r.error) return toast('Não foi possível atualizar: ' + r.error.message, 1);
  if (S.via && S.via.row.id === id) S.via = null; toast(un ? 'Estudo desarquivado.' : 'Estudo arquivado.'); viaList();
}
function viaApprCard() {
  const o = S.via, st = o.row.status; if (o.row.isNew) return '';
  const orc = o.orc ? `<p>Orçamento gerado: <a class="link" href="#orc/${o.orc.id}">${esc(o.orc.number || 'abrir orçamento')}</a> em ${fmt(o.orc.at)}.</p>` : '';
  return `<div class="card obsec"><h3>Aprovação e orçamento <span class="obbadge ${VIA_ST_C[st] || ''}">${esc(st)}</span></h3>
    ${st === 'Aprovado' ? `<p class="mute">Estudo aprovado. Você pode gerar um orçamento no Gerador de Orçamentos com os custos e a receita deste estudo.</p>${orc}<p><button type="button" class="obsave" data-viagenorc>${o.orc ? 'Gerar outro orçamento' : 'Gerar orçamento a partir deste estudo'}</button> <button type="button" class="ghost2" data-viaappr="0">Voltar para análise</button></p>`
    : st === 'Arquivado' ? '<p class="mute">Estudo arquivado. Desarquive na lista para aprovar ou gerar orçamento.</p>'
    : `<p class="mute">Aprove o estudo quando a oportunidade estiver validada. Só estudos aprovados geram orçamento.</p>${orc}<p><button type="button" class="obsave" data-viaappr="1">Aprovar estudo</button></p>`}</div>`;
}
async function viaApprove(v) {
  const o = S.via; if (o.dirty && !(await viaSave(true))) return; const ap = v === '1';
  if (ap && !viaCalc(o.d).has && !(await ask('O financeiro do estudo está vazio. Aprovar mesmo assim?'))) return;
  const st = ap ? 'Aprovado' : ((o.res || []).length ? 'Analisado' : 'Rascunho'), r = await sb.from('viability_studies').update({ status: st, updated_at: new Date().toISOString() }).eq('id', o.row.id);
  if (r.error) return toast('Não foi possível atualizar: ' + r.error.message, 1); o.row.status = st; toast(ap ? 'Estudo aprovado.' : 'Estudo voltou para análise.'); viaPaint();
}
async function viaGenBudget() {
  const o = S.via, c = viaCalc(o.d); if (o.row.status !== 'Aprovado') return toast('Aprove o estudo antes de gerar o orçamento.', 1);
  if (!c.has) return toast('Preencha receita e custos no estudo.', 1);
  if (o.dirty && !(await viaSave(true))) return;
  if (o.orc && !(await ask('Este estudo já gerou um orçamento. Gerar outro, separado?'))) return;
  try {
    const cfg = await obCfg(), b = obBlank(cfg), d = b.d, i = o.d.ident, t = o.d.tec, f = o.d.fin, nid = crypto.randomUUID();
    const mat = pn(f.materials), lab = pn(f.labor), thr = pn(f.third), direct = r2(mat + lab + thr), cont = pn(f.contingency), adm = pn(f.admin), tax = pn(f.taxes), rev = pn(f.revenue);
    if (direct <= 0) return toast('Informe materiais, mão de obra ou terceirizados para gerar o orçamento.', 1);
    d.client.name = i.client_name || ''; d.obra.title = i.project_name; d.obra.local = i.location || ''; d.obra.tipo = i.study_type === 'Outro' ? 'Serviço isolado' : (OB_TIPO.includes(i.study_type) ? i.study_type : OB_TIPO[0]);
    d.obra.area_built = t.area_built || ''; d.obra.floors = t.floors || '1'; if (t.system) { d.obra.system = t.system; d.obra.system_text = cfg.systems[t.system] || d.obra.system_text; } if (OB_PADRAO.includes(t.padrao)) d.obra.padrao = t.padrao;
    d.obra.notes = [t.terrain ? 'Terreno: ' + t.terrain : '', t.special || ''].filter(Boolean).join('\n'); d.duration_days = pn(t.months) ? String(Math.round(pn(t.months) * 30)) : '';
    const br = n => String(r2(n)).replace('.', ','), its = [['Materiais', mat, 'Material'], ['Mão de obra', lab, 'Mão de obra'], ['Terceirizados e serviços', thr, 'Outros']].filter(x => x[1] > 0).map(([n, x, t]) => ({ desc: n + ' (estudo de viabilidade)', unit: 'vb', qty: '1', cost: '', spec: '', comp: [{ t, d: 'Custo do estudo de viabilidade', q: '1', p: br(x) }] }));
    d.stages = d.stages.filter(s => s.items.length); d.stages.push({ name: 'Custos do estudo de viabilidade', items: its, ini: '', dur: '', _open: true });
    const P = d.pricing, r4 = x => Math.round(x * 10000) / 10000; P.indirect = '0'; P.commission = '0'; P.contingency = String(r4(cont / direct * 100)); P.admin = String(r4(adm / (direct + cont) * 100));
    if (rev > 0) P.final = br(rev); if (rev > 0) { const cost = direct + cont + adm; P.tax = String(r4(tax / rev * 100)); P.margin = String(r4((rev - cost - tax) / rev * 100)); }
    d.issued_on = todayIso(); d.responsible = (S.profile && S.profile.name) || d.responsible; d.intro = d.intro;
    const calc = obCalc(d), clean = JSON.parse(JSON.stringify(d, (k, x) => k.startsWith('_') ? undefined : x));
    const r = await sb.from('budgets').insert({ id: nid, root_id: nid, version: 1, number: '', status: 'Em elaboração', modality: OB_MOD[0], client_name: d.client.name || null, title: d.obra.title || null, valid_until: d.valid_until || null, residence_id: null, total: calc.price, data: clean }).select('number').single();
    if (r.error) throw new Error(r.error.message);
    o.orc = { id: nid, number: (r.data && r.data.number) || '', at: new Date().toISOString() }; o.dirty = true; await viaSave(true); S.ob = null;
    toast('Orçamento gerado' + (r.data && r.data.number ? ' (' + r.data.number + ')' : '') + '. Revise e detalhe os itens.'); location.hash = '#orc/' + nid;
  } catch (e) { toast('Não foi possível gerar o orçamento: ' + (e.message || ''), 1); }
}

// ----- telas
const viaIn = (p, v, ex = '') => `<input data-via="${p}" value="${esc(v ?? '')}" ${ex}>`, viaNum = (p, v) => `<input data-via="${p}" inputmode="decimal" value="${esc(v ?? '')}">`;
const viaOpts = (list, cur) => list.map(x => `<option${x === cur ? ' selected' : ''}>${esc(x)}</option>`).join('');
function viaSummary(c) {
  if (!c.has) return '<p class="mute">Preencha a receita e os custos para ver os indicadores.</p>';
  const fl = viaFlag(c);
  return `<div class="obkpis viakp"><div class="obkpi"><small>Receita prevista</small><b>${obBrl(c.rev)}</b></div><div class="obkpi"><small>Custo total previsto</small><b>${obBrl(c.total)}</b></div><div class="obkpi"><small>Resultado estimado</small><b>${obBrl(c.result)}</b></div><div class="obkpi"><small>Margem estimada</small><b>${obPct(c.margin)}</b></div></div>
  <p><span class="obbadge ${fl[1]}">${esc(fl[0])}</span></p>
  <table class="obtbl"><tbody>${c.parts.filter(x => x[1] > 0).map(([l, v]) => `<tr><td>${l}</td><td class="r">${obBrl(v)}</td><td class="r mute">${c.total > 0 ? obPct(v / c.total * 100) : ''}</td></tr>`).join('')}<tr><td><b>Total dos custos</b></td><td class="r"><b>${obBrl(c.total)}</b></td><td></td></tr></tbody></table>
  <p class="mute">${c.cost_m2 ? `Custo por m²: <b>${obBrl(c.cost_m2)}</b> · Preço por m²: <b>${obBrl(c.price_m2)}</b> · ` : ''}Acréscimo sobre o custo: <b>${obPct(c.markup)}</b>${c.monthly ? ` · Resultado por mês de obra: <b>${obBrl(c.monthly)}</b>` : ''}</p>
  ${c.cap_gap != null ? `<p class="${c.cap_gap < 0 ? 'notice' : 'mute'}">Capital disponível ${obBrl(c.cap)} — ${c.cap_gap < 0 ? `faltam <b>${obBrl(-c.cap_gap)}</b> para cobrir os custos previstos.` : `cobre os custos previstos (sobra ${obBrl(c.cap_gap)}).`}</p>` : ''}`;
}
async function viaStepHtml() {
  const o = S.via, d = o.d, i = d.ident, t = d.tec, f = d.fin, c = viaCalc(d);
  if (o.step === 0) {
    const { data } = await sb.from('budgets').select('id,number,version,client_name,title,total,status').order('created_at', { ascending: false }).limit(60), bl = data || [];
    return `<div class="card obsec"><h3>Partir de um orçamento (opcional)</h3><p class="mute">Puxa cliente, obra, área, prazo, receita e custos do Gerador de Orçamentos, para você não digitar de novo.</p>
      <label>Orçamento<select data-viaimp><option value="">— não usar —</option>${bl.map(b => `<option value="${b.id}"${b.id === o.row.budget_id ? ' selected' : ''}>${esc((b.number || 'Rascunho') + (b.version > 1 ? ' · v' + b.version : '') + ' — ' + (b.title || b.client_name || 'sem título') + ' — ' + obBrl(b.total))}</option>`).join('')}</select></label>
      ${o.bud ? `<p class="mute">Origem: orçamento <b>${esc(o.bud.number || '')}</b>${o.bud.version > 1 ? ' v' + o.bud.version : ''}.${o.bud.mixed ? ' Os itens desse orçamento não têm composição detalhada; os custos diretos foram lançados em “Terceirizados e serviços” — redistribua entre materiais e mão de obra, se souber.' : ''}</p>` : ''}</div>
      <div class="card obsec"><h3>Identificação</h3><div class="obgrid"><label class="s2">Nome do projeto<input data-via="ident.project_name" value="${esc(i.project_name)}" placeholder="Ex.: Residência Fernanda"></label>
      <label>Cliente ou interessado${viaIn('ident.client_name', i.client_name)}</label><label>Tipo de empreendimento<select data-via="ident.study_type">${viaOpts(VIA_TIPOS, i.study_type)}</select></label>
      <label>Localização${viaIn('ident.location', i.location, 'placeholder="Cidade / UF"')}</label><label>Responsável pela análise${viaIn('ident.owner', i.owner)}</label>
      <label class="s2">Descrição da oportunidade<textarea data-via="ident.desc" rows="3">${esc(i.desc)}</textarea></label></div></div>`;
  }
  if (o.step === 1) return `<div class="card obsec"><h3>Características técnicas</h3><div class="obgrid"><label>Área construída (m²)${viaNum('tec.area_built', t.area_built)}</label><label>Área do terreno (m²)${viaNum('tec.area_land', t.area_land)}</label>
      <label>Nº de pavimentos<input data-via="tec.floors" inputmode="numeric" value="${esc(t.floors)}"></label><label>Prazo estimado (meses)<input data-via="tec.months" inputmode="numeric" value="${esc(t.months)}"></label>
      <label>Sistema construtivo${viaIn('tec.system', t.system, 'list="viasys"')}<datalist id="viasys"><option>Steel Frame</option><option>Alvenaria</option><option>Wood Frame</option><option>Concreto pré-moldado</option><option>Misto</option></datalist></label>
      <label>Padrão de acabamento<select data-via="tec.padrao">${viaOpts(['Simples', 'Médio', 'Alto', 'Premium'], t.padrao)}</select></label>
      <label class="s2">Condições do terreno${viaIn('tec.terrain', t.terrain, 'placeholder="Ex.: plano, aterro necessário, sondagem pendente"')}</label>
      <label class="s2">Necessidades especiais / observações técnicas<textarea data-via="tec.special" rows="3">${esc(t.special)}</textarea></label></div></div>`;
  if (o.step === 2) return `<div class="card obsec obint"><span class="obtag">USO INTERNO</span><h3>Informações financeiras</h3><p class="mute">Valores em reais (R$). Quem calcula é o sistema; nada aqui é estimado pela IA.</p><div class="obgrid">
      <label class="s2">Valor estimado de venda ou contratação (receita)${viaNum('fin.revenue', f.revenue)}</label>
      <label>Materiais${viaNum('fin.materials', f.materials)}</label><label>Mão de obra${viaNum('fin.labor', f.labor)}</label>
      <label>Terceirizados e serviços${viaNum('fin.third', f.third)}</label><label>Administrativo e custos indiretos${viaNum('fin.admin', f.admin)}</label>
      <label>Impostos, taxas e comissões${viaNum('fin.taxes', f.taxes)}</label><label>Reserva para imprevistos${viaNum('fin.contingency', f.contingency)}</label>
      <label class="s2">Capital disponível para iniciar (opcional)${viaNum('fin.capital', f.capital)}</label></div></div><div class="card obsec" id="viasum"><h3>Indicadores</h3>${viaSummary(c)}</div>`;
  if (o.step === VS.doc) { if (!o.docs) await viaLoadDocs(); return viaStepDocs(); }
  if (o.step === VS.scn) return viaStepScn(d);
  if (o.step === VS.ai) return viaStepAi(d);
  if (o.step === VS.chat) return viaStepChat(d);
  return `<div class="card obsec"><h3>${esc(i.project_name || 'Estudo sem nome')}</h3><p class="mute">${esc(i.client_name || 'Sem cliente')} · ${esc(i.study_type || '')}${i.location ? ' · ' + esc(i.location) : ''}${pn(t.area_built) ? ' · ' + obNum(pn(t.area_built)) + ' m²' : ''}${t.system ? ' · ' + esc(t.system) : ''}${pn(t.months) ? ' · ' + pn(t.months) + ' meses' : ''}</p>${viaSummary(c)}</div>
    ${viaApprCard()}
    ${c.has ? `<div class="card obsec"><h3>Cenários</h3>${viaScnTable(d, false)}</div>` : ''}${c.has ? '<div class="card obsec"><h3>Relatório</h3><p class="mute">Gera o estudo completo em PDF (A4), com indicadores, cenários, parecer e matriz de riscos. Na janela de impressão escolha “Salvar como PDF”.</p><p><button type="button" class="obsave" data-viapdf>Gerar relatório (PDF A4)</button></p></div>' : ''}${(o.res || [])[0] ? `<div class="card obsec"><h3>Parecer da IA <span class="obbadge ${(VIA_VER[o.res[0].ai.veredito] || VIA_VER.revisar)[1]}">${(VIA_VER[o.res[0].ai.veredito] || VIA_VER.revisar)[0]}</span></h3><p>${esc(o.res[0].ai.resumo || '')}</p><p class="mute">Versão ${o.res[0].version} · ${fmt(o.res[0].created_at)}. Detalhes na etapa Análise IA.</p></div>` : ''}<div class="card obsec"><h3>Próximas etapas</h3><p class="mute">O relatório em PDF e a comparação entre estudos entram nas próximas etapas. Este estudo fica salvo e será reaproveitado.</p></div>`;
}
async function viaPaint() {
  const o = S.via, r = o.row; view.classList.add('wide');
  const body = await viaStepHtml();
  view.innerHTML = crumbs([['Painel', '#res'], ['Estudo de Viabilidade', '#via'], [r.isNew ? 'Novo estudo' : (o.d.ident.project_name || 'Estudo')]]) + `<div class="pagehead"><div><h2>${r.isNew ? 'Novo Estudo de Viabilidade' : esc(o.d.ident.project_name || 'Estudo de viabilidade')}</h2><p class="mute" id="viasaved">${r.isNew ? 'Ainda não salvo' : (o.dirty ? 'Alterações não salvas' : 'Salvo')}</p></div></div>
  <nav class="obsteps" aria-label="Etapas do estudo">${VIA_STEPS.map((s, i) => `<button type="button" class="${i === o.step ? 'on' : ''}${i < o.step ? ' done' : ''}" data-viastep="${i}"><i>${i + 1}</i><span>${s}</span></button>`).join('')}</nav>
  <div id="viabody">${body}</div>
  <div class="obnav"><button type="button" class="ghost2" data-viaprev ${o.step === 0 ? 'hidden' : ''}>Voltar</button><button type="button" class="obsave" data-viasave>Salvar</button><button type="button" data-vianext ${o.step === VIA_STEPS.length - 1 ? 'hidden' : ''}>Avançar</button></div>`;
  if (o.step === VS.scn && viaCalc(o.d).has) viaScnFill(o.d);
  if (o.step === VS.chat) viaChatPaint(false);
}

// ----- eventos
document.addEventListener('input', e => {
  const t = e.target; if (t && t.dataset && t.dataset.viasg !== undefined && S.via) return viaSgSet(t);
  if (!t.dataset || t.dataset.via === undefined || !S.via) return;
  setPath(S.via.d, t.dataset.via, t.value); S.via.dirty = true; const s = $('#viasaved'); if (s) s.textContent = 'Alterações não salvas';
  const sum = $('#viasum'); if (sum) sum.innerHTML = '<h3>Indicadores</h3>' + viaSummary(viaCalc(S.via.d)); if (S.via.step === VS.scn) viaScnFill(S.via.d);
});
document.addEventListener('change', async e => {
  const t = e.target; if (t && t.dataset && t.dataset.viacmp !== undefined) { S.viaCmp = S.viaCmp || new Set(); t.checked ? S.viaCmp.add(t.dataset.viacmp) : S.viaCmp.delete(t.dataset.viacmp); return viaCmpBar(); }
  if (!t.dataset || !S.via) return;
  if (t.dataset.viasg !== undefined) return viaSgSet(t);
  if (t.dataset.viakind !== undefined) { S.via.kind = t.value; return; }
  if (t.dataset.viaup !== undefined) { const f = t.files && t.files[0]; t.value = ''; return f ? viaUpload(f) : undefined; }
  if (t.dataset.viaimp !== undefined) { if (t.value) await viaImport(t.value); else { S.via.row.budget_id = null; S.via.bud = null; S.via.dirty = true; viaPaint(); } return; }
  if (t.dataset.via !== undefined && t.tagName === 'SELECT') { setPath(S.via.d, t.dataset.via, t.value); S.via.dirty = true; }
});
document.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('[data-viastep],[data-viaprev],[data-vianext],[data-viasave],[data-viadel],[data-viaai],[data-viaver],[data-viapdf],[data-viasend],[data-viachip],[data-viaclr],[data-viadread],[data-viaddel],[data-viadopen],[data-viaapply],[data-viadup],[data-viaarq],[data-viatab],[data-viaappr],[data-viagenorc]'); if (!b) return; const D = b.dataset, o = S.via;
  if (D.viadel !== undefined) { if (!await ask('Excluir este estudo de viabilidade e as análises dele?')) return; const { error } = await sb.from('viability_studies').delete().eq('id', D.viadel); if (error) return toast('Não foi possível excluir.', 1); toast('Estudo excluído.'); return viaList(); }
  if (D.viatab !== undefined) { S.viaArq = D.viatab === '1'; return viaList(); }
  if (D.viadup !== undefined) return viaDup(D.viadup);
  if (D.viaarq !== undefined) return viaArchive(D.viaarq);
  if (!o) return;
  if (D.viaappr !== undefined) return viaApprove(D.viaappr);
  if (D.viagenorc !== undefined) return viaGenBudget();
  const go = async n => { if (o.dirty && !(await viaSave(true))) return; o.step = Math.max(0, Math.min(VIA_STEPS.length - 1, n)); viaPaint(); };
  if (D.viadread !== undefined) return viaDocRead(D.viadread, b);
  if (D.viaddel !== undefined) return viaDocDel(D.viaddel);
  if (D.viadopen !== undefined) return viaDocOpen(D.viadopen);
  if (D.viaapply !== undefined) return viaApply(D.viaapply);
  if (D.viasend !== undefined) return viaSend($('#viaq').value);
  if (D.viachip !== undefined) return viaSend(D.viachip);
  if (D.viaclr !== undefined) { if (!await ask('Apagar a conversa deste estudo?')) return; o.chat = []; o.dirty = true; await viaSave(true); return viaPaint(); }
  if (D.viapdf !== undefined) { if (o.dirty && !(await viaSave(true))) return; const w = obWin(); if (!w) return; try { const html = await viaPdfHtml(); w.document.open(); w.document.write(html); w.document.close(); w.focus(); setTimeout(() => { try { w.print(); } catch (x) { /* imprime manualmente */ } }, 1200); } catch (x) { w.close(); toast('Não foi possível gerar o relatório: ' + (x.message || ''), 1); } return; }
  if (D.viaai !== undefined) return viaAnalyze(b);
  if (D.viaver !== undefined) { o.sel = +D.viaver; return viaPaint(); }
  if (D.viasave !== undefined) { await viaSave(false); return; }
  if (D.viastep !== undefined) return go(+D.viastep); if (D.viaprev !== undefined) return go(o.step - 1); if (D.vianext !== undefined) return go(o.step + 1);
});
