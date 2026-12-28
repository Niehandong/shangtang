/* 管理端：会场与路线编辑器 */
window.Editor = (() => {
  'use strict';
  const esc = V.esc, $ = s => document.querySelector(s);
  let box, api, id = null, tab = 'map', tool = 'move', sel = null, from = null, undo = [], drag = null, tryQ = {}, result = null;
  const W = () => api.db().venues.find(v => v.id === id), D = () => W().draft;
  const uid = p => p + Date.now().toString(36) + Math.floor(Math.random() * 1e3).toString(36);
  const dirty = () => JSON.stringify(W().live) !== JSON.stringify(W().draft), current = () => api.db().venueId === id;
  const snap = () => { undo.push(JSON.stringify(D())); if (undo.length > 50) undo.shift(); };
  const save = () => { if (!V.write(api.db())) api.notify('浏览器存储空间不够，请换一张更小的平面图'); };
  const edit = fn => { snap(); fn(D()); save(); draw(); };
  const P = i => V.byId(D(), i), L = i => D().links.find(l => l.id === i);
  const opts = (list, cur, ph) => (ph ? `<option value="">${ph}</option>` : '') + list.map(x => { const [v, n] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(n)}</option>`; }).join('');

  function mount(el, a) { box = el; api = a; if (!id || !api.db().venues.some(v => v.id === id)) id = api.db().venueId; draw(); }
  function draw() {
    const ids = api.db().venues, c = V.check(D(), current() ? api.db().change : W().change), w = W();
    box.innerHTML = `<div class="vbar"><label class="field"><span>会场</span><select data-e="venue">${opts(ids.map(v => [v.id, v.draft.name + (v.id === api.db().venueId ? '（使用中）' : '')]), id)}</select></label><button type="button" class="btn" data-e="new">新建会场</button><button type="button" class="btn" data-e="copy">复制会场</button><span class="grow"></span><span class="muted">${!current() ? '客商端还没有使用这个会场' : dirty() ? '有修改还没发布' : '客商端正在使用'}</span>${w.live && dirty() ? '<button type="button" class="btn" data-e="revert">放弃修改</button>' : ''}<button type="button" class="btn primary" data-e="publish" ${c.stop.length || (current() && !dirty()) ? 'disabled' : ''}>${current() ? '发布修改' : '启用这个会场'}</button></div>
    ${tab === 'map' ? '' : stops(c)}
    <div class="subnav">${[['map', '点位与通路'], ['events', '展会与展位'], ['info', '自定义场馆信息']].map(([k, n]) => `<button type="button" data-e="tab" data-v="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>${{ map: mapTab, events: eventsTab, info: infoTab }[tab](c)}`;
    result = null; if (tab === 'map') { svg(); test(); }
  }
  const stops = c => c.stop.length ? `<div class="stop"><b>发布前需要处理</b><ul>${c.stop.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '';
  /* ---- 地图 ---- */
  function mapTab(c) {
    const T = [['move', '选择和移动'], ['hall', '加展馆'], ['gate', '加入口'], ['start', '加到达点'], ['hub', '加通道点'], ['link', '连通路']];
    return `<div class="edit"><div class="canvas"><div class="tools">${T.map(([k, n]) => `<button type="button" data-e="tool" data-v="${k}" class="${tool === k ? 'on' : ''}" aria-pressed="${tool === k}">${n}</button>`).join('')}<span class="grow"></span><button type="button" data-e="undo" ${undo.length ? '' : 'disabled'}>撤销</button></div><p class="hint" id="hint">${hint()}</p><div id="stage"></div><div class="tools foot"><label class="up">${D().image ? '更换平面图' : '上传平面图'}<input type="file" accept="image/*" data-e="image"></label>${D().image ? '<button type="button" data-e="noimage">移除平面图</button>' : '<span class="muted">可以垫一张会场平面图，照着描点位</span>'}</div></div><div class="stack">${stops(c)}<div class="card">${panel()}</div><div class="card"><h2>试走一次</h2><div id="try"></div></div>${c.warn.length ? `<div class="card"><h2>提醒</h2>${c.warn.map(x => `<p>${esc(x)}</p>`).join('')}</div>` : ''}</div></div>`;
  }
  const hint = () => ({ move: '拖动点位可以改位置，点击点位或通路可以修改。', link: from ? `已选“${esc(P(from)?.name || '通道点')}”，再点另一个点位连起来。` : '依次点击两个点位，把它们连成通路。' }[tool] || `在图上点一下，放置${V.TYPES[tool]}。`);
  const lab = p => { const [x, y, k] = p.type === 'gate' ? [...V.gateAt(D(), p), 'middle'] : p.x < 130 ? [p.x - 13, p.y + 4, 'end'] : p.x > 270 ? [p.x + 13, p.y + 4, 'start'] : [p.x, p.y + 21, 'middle']; return `x="${x}" y="${y}" style="text-anchor:${k}"`; };
  function svg() {
    const v = D(), path = result && result.ok ? V.pathD(v, result.nodes) : '';
    let s = `<svg class="stage t-${tool}" viewBox="-20 -20 440 440" aria-label="会场编辑图">${v.image ? `<image href="${v.image}" x="-20" y="-20" width="440" height="440" preserveAspectRatio="xMidYMid meet" opacity=".55"/>` : ''}`;
    V.of(v, 'hall').forEach(p => s += V.hallSvg(p, sel === p.id || from === p.id, `data-p="${p.id}"`));
    v.links.forEach(l => { if (!P(l.a) || !P(l.b)) return; const d = V.linkD(v, l); s += `<path class="lk${sel === l.id ? ' on' : ''}${l.off ? ' off' : ''}" d="${d}"/><path class="lh" data-l="${l.id}" d="${d}"/>`; });
    if (path) s += `<path class="tw" d="${path}"/>`;
    V.of(v, 'hall').forEach((p, i, all) => { const n = all.slice(0, i).filter(o => Math.hypot(o.x - p.x, o.y - p.y) < 12).length; s += V.hallText({ ...p, y: p.y + n * 20 }, sel === p.id || from === p.id); });
    v.points.filter(p => p.type !== 'hall').forEach(p => { s += `<g class="pt ${p.type}${sel === p.id || from === p.id ? ' on' : ''}" data-p="${p.id}"><circle class="hit" cx="${p.x}" cy="${p.y}" r="13"/>${p.type === 'gate' ? `<rect x="${p.x - 7}" y="${p.y - 7}" width="14" height="14"/>` : `<circle cx="${p.x}" cy="${p.y}" r="${p.type === 'hub' ? 5 : 7}"/>`}${p.type !== 'hub' ? `<text ${lab(p)}>${esc(p.name)}</text>` : ''}</g>`; });
    $('#stage').innerHTML = s + '</svg>';
  }
  function panel() {
    const v = D(), p = sel && P(sel), l = sel && L(sel);
    const pick = `<label class="field"><span>选择点位</span><select data-e="pick">${opts(v.points.map(x => [x.id, `${V.TYPES[x.type]}：${x.name || '未命名'}`]), sel, '在图上点，或从这里选')}</select></label>`;
    if (l) {
      const a = P(l.a).name || '通道点', b = P(l.b).name || '通道点';
      return `<h2>通路</h2><div class="stack"><p>${esc(a)} 与 ${esc(b)}</p><label class="field"><span>步行分钟</span><input type="number" min="1" max="120" data-lf="min" value="${l.min}"></label><label class="field"><span>通行方向</span><select data-lf="dir">${opts([['both', '双向'], ['ab', `只能从${a}到${b}`], ['ba', `只能从${b}到${a}`]], l.dir)}</select></label><label class="checks"><input type="checkbox" data-lf="off" ${l.off ? 'checked' : ''}> 停用这条通路</label><button type="button" class="btn danger" data-e="del">删除通路</button></div>`;
    }
    if (!p) return `<h2>点位</h2>${pick}<p class="muted" style="margin-top:10px">${v.points.length ? `共 ${v.points.length} 个点位、${v.links.length} 条通路。` : '先加展馆、入口和到达点，再用“连通路”把它们连起来。'}</p>`;
    const methods = V.uniq([...V.of(v, 'start').map(x => x.method), '地铁', '公交', '自驾', '出租车', '网约车'].filter(Boolean)), ls = v.links.filter(x => x.a === p.id || x.b === p.id);
    return `<h2>${V.TYPES[p.type]}</h2><div class="stack">${pick}<label class="field"><span>名称${p.type === 'hub' ? '（可不填）' : ''}</span><input data-pf="name" value="${esc(p.name)}"></label>${p.type === 'start' ? `<label class="field"><span>出行方式</span><input data-pf="method" list="methods" value="${esc(p.method || '')}" placeholder="例如：地铁"><datalist id="methods">${opts(methods)}</datalist></label>` : ''}${p.type === 'hall' && !p.shape ? `<div class="two"><label class="field"><span>宽</span><input type="number" min="20" max="400" data-pf="w" value="${p.w || 70}"></label><label class="field"><span>高</span><input type="number" min="20" max="400" data-pf="h" value="${p.h || 56}"></label></div>` : ''}<label class="field"><span>给客商的说明</span><input data-pf="tip" value="${esc(p.tip || '')}" placeholder="例如：安检、登录"></label>${ls.length ? `<div class="field"><span>相连通路，步行分钟</span>${ls.map(x => { const o = P(x.a === p.id ? x.b : x.a); return `<div class="lrow"><button type="button" data-e="sel" data-v="${x.id}">${esc(o?.name || '通道点')}${x.off ? '（停用）' : ''}</button><input type="number" min="1" max="120" aria-label="到${esc(o?.name || '通道点')}的步行分钟" data-lm="${x.id}" value="${x.min}"></div>`; }).join('')}</div>` : '<p class="muted">还没有连到其他点位。</p>'}<button type="button" class="btn danger" data-e="del">删除${V.TYPES[p.type]}</button></div>`;
  }
  function test() {
    const v = D(), E = V.eventMap(v), en = Object.keys(E); if (!en.length || !V.of(v, 'start').length) { result = null; $('#try').innerHTML = '<p class="muted">有了到达点和展会，就能在这里检查路线。</p>'; return; }
    const ms = V.uniq(V.of(v, 'start').map(p => p.method).filter(Boolean)); if (!E[tryQ.event]) tryQ.event = en[0]; const hs = E[tryQ.event].halls; if (!hs.includes(tryQ.hall)) tryQ.hall = hs[0]; if (!ms.includes(tryQ.method)) tryQ.method = ms[0];
    const r = result = V.route({ ...tryQ, day: '', time: v.open }, null, 0, v);
    $('#try').innerHTML = `<div class="stack">${[['event', '展会', en], ['hall', '展馆', hs], ['method', '出行方式', ms]].map(([k, n, l]) => `<label class="field"><span>${n}</span><select data-t="${k}">${opts(l, tryQ[k])}</select></label>`).join('')}<p>${r.ok ? `<b>走${esc(r.head)}，约 ${r.duration} 分钟</b><br>${r.steps.map(s => esc(s[0])).join('，')}` : `<b>${r.title}</b><br>${r.text}`}</p></div>`; svg();
  }
  /* ---- 展会、信息 ---- */
  function eventsTab() {
    const v = D(), halls = V.of(v, 'hall'), gates = V.of(v, 'gate'), boxes = (i, k, list, cur) => `<div class="checks">${list.map(p => `<label><input type="checkbox" data-ev="${i}" data-k="${k}" value="${p.id}" ${cur.includes(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('') || '<span class="muted">先在图上添加</span>'}</div>`;
    return `<div class="card" style="padding:0"><table><tr><th style="width:200px">展会名称</th><th>使用展馆</th><th>可走入口（不选表示都可以）</th><th></th></tr>${v.events.map((e, i) => `<tr><td><div class="field"><input data-ev="${i}" data-k="name" aria-label="展会名称" value="${esc(e.name)}"></div></td><td>${boxes(i, 'halls', halls, e.halls)}</td><td>${boxes(i, 'gates', gates, e.gates)}</td><td><button type="button" class="btn small danger" data-e="delEvent" data-v="${i}">删除</button></td></tr>`).join('')}</table><div style="padding:14px 12px"><button type="button" class="btn" data-e="addEvent">添加展会</button></div></div><div class="card"><h2>展位</h2><label class="field"><span>每行一个：展商名称,展会,展馆,展位号。可以从表格里直接粘贴。</span><textarea data-info="booths" style="min-height:200px">${esc(v.booths)}</textarea></label><p class="muted">已识别 ${V.booths(v).length} 个展位</p></div>`;
  }
  const infoTab = () => {
    const v = D(), f = (k, n, ph = '', t = 'text') => `<label class="field"><span>${n}</span><input type="${t}" data-info="${k}" value="${esc(v[k] || '')}" placeholder="${ph}"></label>`;
    const ta = (k, n, ph = '') => `<label class="field"><span>${n}</span><textarea data-info="${k}" placeholder="${ph}" style="min-height:84px">${esc(v[k] || '')}</textarea></label>`;
    const cfs = v.customFields || [];
    return `<div class="note" style="margin-bottom:16px"><b>联动 AI 知识库检索：</b>下一次活动切换新场馆，或当前场馆有临时内容调整时，直接在这里修改并点击右上角“${current() ? '发布修改' : '启用这个会场'}”，系统会自动同步到大模型知识库索引，客商端 AI 助手将立即按最新场馆内容回答。</div>
    <div class="grid">
      <div class="card"><h2>基础场馆信息</h2><div class="stack">${f('name', '场馆名称')}${f('address', '场馆地址')}${f('hotline', '服务热线')}${f('desk', '咨询处位置', '例如：主通道中段')}<div class="two" style="grid-template-columns:repeat(3,1fr)">${f('open', '开馆', '', 'time')}${f('close', '闭馆', '', 'time')}${f('exit', '离场截止', '', 'time')}</div></div>${current() ? '' : '<hr class="divider"><button type="button" class="btn danger" data-e="delVenue">删除这个会场</button>'}</div>
      <div class="card"><h2>场馆知识内容（供大模型检索）</h2><div class="stack">${ta('intro', '场馆概况与交通指引', '介绍场馆布局、地铁/公交/停车方式，供 AI 助手回答交通与场馆问题')}${ta('services', '配套服务说明（寄存 / 餐饮 / 无障碍等）', '填写寄存点、餐饮区、母婴室、医疗点等信息')}${ta('tempNote', '场馆内临时调整说明', '如有临时封闭、通道分流、设施维护等，直接在此更新即可同步至 AI 回答')}</div></div>
    </div>
    <div class="card"><div class="row" style="margin-bottom:12px"><div><h2>自定义场馆补充信息</h2><p class="muted">针对不同活动场馆的个性化说明（如 Wi-Fi、失物招领、停车收费、班车时刻等），大模型检索时自动命中。</p></div><button type="button" class="btn" data-e="addCustomField">新增自定义项</button></div>
    ${cfs.length ? `<div class="stack">${cfs.map((cf, i) => `<div class="record" style="align-items:start;gap:12px"><div class="field" style="width:180px;flex:none"><span>条目名称</span><input data-cf="${i}" data-cfk="label" value="${esc(cf.label)}" placeholder="例如：Wi-Fi 接入"></div><div class="field" style="flex:1"><span>条目内容</span><input data-cf="${i}" data-cfk="content" value="${esc(cf.content)}" placeholder="填写客商可查询的说明内容"></div><button type="button" class="btn small danger" style="margin-top:24px" data-e="delCustomField" data-v="${i}">删除</button></div>`).join('')}</div>` : '<p class="muted">暂无自定义补充项，点击右上角“新增自定义项”添加。</p>'}</div>`;
  };

  /* ---- 操作 ---- */
  function pick(i) { sel = i; draw(); }
  function removeSel() { if (!sel) return; const i = sel; sel = null; edit(v => { v.links = v.links.filter(l => l.id !== i && l.a !== i && l.b !== i); v.points = v.points.filter(p => p.id !== i); v.events.forEach(e => { e.halls = e.halls.filter(x => x !== i); e.gates = e.gates.filter(x => x !== i); }); }); }
  function open(v, name) { const n = V.wrap(uid('v'), v, false); n.draft.name = name; api.db().venues.push(n); id = n.id; sel = from = null; undo = []; save(); }
  const acts = {
    tab: v => { tab = v; draw(); }, tool: v => { tool = v; from = null; draw(); }, sel: pick, del: removeSel,
    undo() { const s = undo.pop(); if (!s) return; W().draft = JSON.parse(s); sel = from = null; save(); draw(); },
    new() { open(V.blankVenue(), '新会场'); tab = 'info'; draw(); api.notify('已新建会场，先填写名称和地址'); }, copy() { open(D(), D().name + ' 副本'); draw(); api.notify('已复制，可以在副本上修改'); },
    revert() { if (!confirm('放弃没有发布的修改？')) return; snap(); W().draft = V.clone(W().live); sel = null; save(); draw(); },
    delVenue() { if (!confirm(`删除“${D().name}”？删除后不能恢复。`)) return; const d = api.db(); d.venues = d.venues.filter(v => v.id !== id); id = d.venueId; sel = null; undo = []; save(); draw(); },
    publish() { const d = api.db(), name = D().name, sw = !current(), c = V.check(D(), sw ? W().change : d.change); if (c.stop.length || (sw && !confirm(`客商端将改用“${name}”并同步场馆知识库。现在启用？`))) return; api.log(sw ? '启用场馆并同步知识库' : '发布场馆修改并同步知识库', name); if (!V.publish(d, id)) return api.notify('没有发布成功：浏览器存储空间不够'); api.done(); api.notify(sw ? `已启用${name}，AI 知识库已同步` : '场馆修改已发布，路线与 AI 知识库已同步'); },
    noimage: () => edit(v => v.image = ''), addEvent: () => edit(v => v.events.push({ name: `新展会 ${v.events.length + 1}`, halls: [], gates: [] })), delEvent: i => edit(v => v.events.splice(+i, 1)),
    addCustomField: () => edit(v => { v.customFields ||= []; v.customFields.push({ id: uid('cf'), label: '', content: '' }); }),
    delCustomField: i => edit(v => { v.customFields ||= []; v.customFields.splice(+i, 1); })
  };
  function image(file) {
    if (!file) return; const im = new Image(), url = URL.createObjectURL(file);
    im.onload = () => { const k = Math.min(1, 1000 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); edit(v => v.image = c.toDataURL('image/jpeg', .7)); };
    im.onerror = () => api.notify('这个文件不是图片，请上传 PNG 或 JPG'); im.src = url;
  }
  const at = e => { const s = $('#stage svg'), m = s.getScreenCTM().inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m), k = n => Math.round(Math.max(-10, Math.min(410, n))); return [k(p.x), k(p.y)]; };
  const mineEv = e => box && box.isConnected && box.contains(e.target);
  document.addEventListener('pointerdown', e => {
    if (!mineEv(e) || !e.target.closest('#stage')) return; const p = e.target.closest('[data-p]')?.dataset.p, l = e.target.closest('[data-l]')?.dataset.l, [x, y] = at(e);
    if (tool === 'link') { if (!p) return; if (!from) { from = p; return draw(); } if (from === p) { from = null; return draw(); } const a = from; from = null; const ex = D().links.find(k => (k.a === a && k.b === p) || (k.a === p && k.b === a)); if (ex) return pick(ex.id); const nid = uid('l'), A = P(a), B = P(p); sel = nid; return edit(v => v.links.push({ id: nid, a, b: p, min: Math.max(1, Math.round(Math.hypot(A.x - B.x, A.y - B.y) / 30)), dir: 'both', via: [] })); }
    if (tool !== 'move') { const t = tool, nid = uid('p'); sel = nid; tool = 'move'; return edit(v => { let n = V.of(v, t).length + 1; const nm = i => `${V.TYPES[t]} ${i}`; while (v.points.some(q => q.name === nm(n))) n++; v.points.push({ id: nid, type: t, name: t === 'hub' ? '' : nm(n), x, y, ...(t === 'start' ? { method: '' } : {}) }); }); }
    if (p) { e.preventDefault(); const o = P(p); drag = { p, dx: o.x - x, dy: o.y - y, x, y, moved: false }; if (sel !== p) { sel = p; draw(); } } else if (l) pick(l); else if (sel) pick(null);
  });
  document.addEventListener('pointermove', e => { if (!drag) return; const [x, y] = at(e); if (!drag.moved) { if (Math.hypot(x - drag.x, y - drag.y) < 3) return; snap(); drag.moved = true; D().links.forEach(l => { if (l.a === drag.p || l.b === drag.p) l.via = []; }); } const o = P(drag.p); o.x = x + drag.dx; o.y = y + drag.dy; svg(); });
  document.addEventListener('pointerup', () => { if (!drag) return; const m = drag.moved; drag = null; if (m) { save(); draw(); } });
  document.addEventListener('click', e => { if (!mineEv(e)) return; const b = e.target.closest('button[data-e]'); if (b) acts[b.dataset.e]?.(b.dataset.v); });
  document.addEventListener('change', e => {
    if (!mineEv(e)) return; const t = e.target, d = t.dataset, num = () => Math.max(1, Math.min(400, Math.round(+t.value) || 1));
    if (d.e === 'venue') { id = t.value; sel = from = null; undo = []; result = null; return draw(); } if (d.e === 'pick') return pick(t.value || null); if (d.e === 'image') return image(t.files[0]);
    if (d.t) { tryQ[d.t] = t.value; return test(); }
    /* 等点击落定后再重绘，避免吃掉紧接着的点击 */
    const later = fn => { snap(); fn(D()); save(); setTimeout(() => { const a = document.activeElement, key = a && box.contains(a) && [...a.attributes].filter(x => x.name.startsWith('data-')).map(x => `[${x.name}="${CSS.escape(x.value)}"]`).join(''); draw(); if (key) box.querySelector(key)?.focus(); }, 180); };
    if (d.pf) { const i = sel; later(v => { const p = V.byId(v, i); if (p) p[d.pf] = ['w', 'h'].includes(d.pf) ? num() : t.value.trim(); }); }
    if (d.lf) { const i = sel; later(v => { const l = v.links.find(x => x.id === i); if (l) l[d.lf] = d.lf === 'min' ? num() : d.lf === 'off' ? t.checked : t.value; }); }
    if (d.lm) later(v => v.links.find(x => x.id === d.lm).min = num());
    if (d.info) later(v => v[d.info] = ['booths', 'intro', 'services', 'tempNote'].includes(d.info) ? t.value : t.value.trim());
    if (d.cf !== undefined) later(v => { v.customFields ||= []; const cf = v.customFields[+d.cf]; if (cf) cf[d.cfk] = t.value.trim(); });
    if (d.ev !== undefined) later(v => { const x = v.events[+d.ev]; if (d.k === 'name') { const old = x.name; x.name = t.value.trim(); v.booths = v.booths.split('\n').map(r => r.split(/([,，\t])/).map((c, i) => i === 2 && c.trim() === old ? x.name : c).join('')).join('\n'); } else x[d.k] = t.checked ? [...x[d.k], t.value] : x[d.k].filter(i => i !== t.value); });
  });
  document.addEventListener('keydown', e => { if (!box || !box.isConnected || tab !== 'map' || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return; if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeSel(); } if (e.key === 'Escape') { tool = 'move'; from = sel = null; draw(); } if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); acts.undo(); } });
  return { mount };
})();
