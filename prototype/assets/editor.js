/* 管理端：场馆与路线编辑器（融合模式：点位文字指引保底 + 可选图纸与拓扑连线） */
window.Editor = (() => {
  'use strict';
  const esc = V.esc, $ = s => document.querySelector(s);
  let box, api, id = null, tab = 'points', tool = 'move', sel = null, from = null, undo = [], drag = null, tryQ = {}, result = null, ptFilter = 'all', editPtId = null;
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
    const ids = api.db().venues, c = V.check(D()), w = W();
    box.innerHTML = `<div class="vbar"><label class="field"><span>当前编辑场馆</span><select data-e="venue">${opts(ids.map(v => [v.id, v.draft.name + (v.id === api.db().venueId ? '（使用中）' : '')]), id)}</select></label><button type="button" class="btn" data-e="new">新建场馆</button><button type="button" class="btn" data-e="copy">复制场馆</button><span class="grow"></span><span class="muted">${!current() ? '客商端还没有启用这个场馆' : dirty() ? '有修改还没发布' : '客商端正在使用'}</span>${w.live && dirty() ? '<button type="button" class="btn" data-e="revert">放弃修改</button>' : ''}<button type="button" class="btn primary" data-e="publish" ${c.stop.length || (current() && !dirty()) ? 'disabled' : ''}>${current() ? '发布修改' : '启用这个场馆'}</button></div>
    ${tab === 'map' ? '' : stops(c)}
    <div class="subnav">${[['points', '点位与文字指引'], ['map', '图纸与路线（可选）'], ['events', '展会与展位'], ['info', '自定义场馆信息']].map(([k, n]) => `<button type="button" data-e="tab" data-v="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>${{ points: pointsTab, map: mapTab, events: eventsTab, info: infoTab }[tab](c)}`;
    result = null; if (tab === 'map') { svg(); test(); }
  }
  const stops = c => c.stop.length ? `<div class="stop"><b>发布前需要处理</b><ul>${c.stop.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '';

  /* ---- Tab 1: 点位与文字指引（保底模式，无需画线也可直接导航与临时状态调整） ---- */
  function pointsTab(c) {
    const v = D(), allPts = v.points.filter(p => ptFilter === 'all' ? p.type !== 'hub' : p.type === ptFilter);
    const hasLink = pid => (v.links || []).some(l => !l.off && (l.a === pid || l.b === pid));
    const ep = editPtId ? P(editPtId) : null;
    const statusPill = s => s === 'closed' ? '<span class="pill warn">临时封闭</span>' : s === 'diverted' ? '<span class="pill warn">临时分流</span>' : '<span class="pill ok">正常</span>';
    return `<div class="note" style="margin-bottom:16px"><b>点位文字指引（保底可用）：</b>在这里维护场馆内各点位的位置、文字走法与临时状态（如入口临时封闭/分流）。即使不画图纸连线，客商在前端查路线或问 AI 助手也能直接看到并听懂怎么走到该点位；需要可视化路径图时，可切到「图纸与路线（可选）」补充标点或连线。</div>
    <div class="grid" style="grid-template-columns:360px minmax(0,1fr)">
      <div class="card">
        <h2>${ep ? `编辑点位 · ${esc(ep.name)}` : '新增点位'}</h2>
        <div class="stack">
          <label class="field"><span>点位名称（必填）</span><input id="ptName" value="${esc(ep ? ep.name : '')}" placeholder="例如：A1 馆 / 北登录厅 / 母婴室"></label>
          <div class="two">
            <label class="field"><span>点位类型</span><select id="ptType">${opts([['hall', '展馆'], ['gate', '入口'], ['service', '服务设施'], ['start', '交通到达点']], ep ? ep.type : 'hall')}</select></label>
            <label class="field"><span>所在位置 / 楼层</span><input id="ptLoc" value="${esc(ep ? ep.location || '' : '')}" placeholder="例如：1 层西侧 / 8 米层"></label>
          </div>
          <label class="field" id="ptMethodWrap" style="${(ep ? ep.type : 'hall') === 'start' ? '' : 'display:none'}"><span>出行方式（到达点选填）</span><input id="ptMethod" value="${esc(ep ? ep.method || '' : '')}" placeholder="例如：地铁 / 自驾 / 出租车"></label>
          <label class="field"><span>怎么到这里（路线文字指引）</span><textarea id="ptGuide" style="min-height:92px" placeholder="例如：从南门主入口进入一层大堂，乘右侧扶梯上 2 层向东走 2 分钟即达。">${esc(ep ? ep.guide || '' : '')}</textarea></label>
          <div class="two">
            <label class="field"><span>当前通行状态</span><select id="ptStatus">${opts([['normal', '正常开放'], ['diverted', '临时分流'], ['closed', '临时封闭']], ep ? ep.status || 'normal' : 'normal')}</select></label>
            <label class="field"><span>简短提示（选填）</span><input id="ptTip" value="${esc(ep ? ep.tip || '' : '')}" placeholder="例如：安检、登录"></label>
          </div>
          <label class="field"><span>临时调整说明（封闭/分流时填写，实时同步前端与 AI）</span><input id="ptTemp" value="${esc(ep ? ep.tempGuide || '' : '')}" placeholder="例如：10:00-12:00 临时封闭，请改走北登录厅"></label>
          <div class="row wrap">
            <button type="button" class="btn primary" data-e="savePt">${ep ? '保存点位修改' : '添加到场馆'}</button>
            ${ep ? '<button type="button" class="btn" data-e="cancelPt">取消编辑</button>' : ''}
          </div>
        </div>
      </div>
      <div class="stack">
        <div class="card" style="margin:0">
          <div class="row" style="margin-bottom:12px">
            <h2>点位列表（${allPts.length}）</h2>
            <select data-e="ptFilter" class="role" style="min-height:32px;padding:4px 8px">
              ${opts([['all', '全部主要点位'], ['hall', '展馆'], ['gate', '入口'], ['service', '服务设施'], ['start', '到达点']], ptFilter)}
            </select>
          </div>
          ${allPts.length ? `<div class="records">${allPts.map(p => `<div class="record" style="align-items:start">
            <div style="flex:1;min-width:0">
              <div class="row wrap" style="gap:6px">
                <b>${esc(p.name)}</b>
                <span class="pill">${esc(V.TYPES[p.type] || p.type)}</span>
                ${statusPill(p.status)}
                <span class="pill">${hasLink(p.id) ? '图纸已连线' : '文字指引'}</span>
              </div>
              <p class="tiny" style="margin-top:4px">${p.location ? `位置：${esc(p.location)}` : '未填位置'}${p.type === 'start' && p.method ? ` · 出行方式：${esc(p.method)}` : ''}</p>
              <p style="margin:4px 0;font-size:13px">${p.guide ? esc(p.guide) : '<span class="muted">尚未填写文字走法，建议补充以便无连线时也能精准导引。</span>'}</p>
              ${p.status && p.status !== 'normal' ? `<p class="tiny" style="color:var(--hot-text)"><b>临时调整：</b>${esc(p.tempGuide || '已标记' + V.PT_STATUS[p.status])}</p>` : ''}
            </div>
            <div class="row wrap" style="flex:none">
              <button type="button" class="btn small" data-e="editPt" data-v="${esc(p.id)}">编辑 / 调状态</button>
              <button type="button" class="btn small danger" data-e="delPt" data-v="${esc(p.id)}">删除</button>
            </div>
          </div>`).join('')}</div>` : '<p class="muted">当前场馆还没有点位，请先在左侧添加展馆、入口或服务设施点位。</p>'}
        </div>
        ${c.warn.length ? `<div class="card" style="margin:0"><h3>提示</h3>${c.warn.map(x => `<p class="muted">${esc(x)}</p>`).join('')}</div>` : ''}
      </div>
    </div>`;
  }

  /* ---- Tab 2: 图纸与路线（可选增强） ---- */
  function mapTab(c) {
    const T = [['move', '选择和移动'], ['hall', '加展馆'], ['gate', '加入口'], ['service', '加服务点'], ['start', '加到达点'], ['hub', '加通道点'], ['link', '连通路']];
    return `<div class="note" style="margin-bottom:12px"><b>可选可视化增强：</b>可以上传场馆平面图并在图上调整点位坐标或连线；<b>不强制画完连线也能直接发布</b>，未连线的点位会自动使用「点位与文字指引」中的走法说明。</div>
    <div class="edit"><div class="canvas"><div class="tools">${T.map(([k, n]) => `<button type="button" data-e="tool" data-v="${k}" class="${tool === k ? 'on' : ''}" aria-pressed="${tool === k}">${n}</button>`).join('')}<span class="grow"></span><button type="button" data-e="undo" ${undo.length ? '' : 'disabled'}>撤销</button></div><p class="hint" id="hint">${hint()}</p><div id="stage"></div><div class="tools foot"><label class="up">${D().image ? '更换平面图' : '上传平面图（JPG/PNG）'}<input type="file" accept="image/*" data-e="image"></label>${D().image ? '<button type="button" data-e="noimage">移除平面图</button>' : '<span class="muted">可垫一张场馆平面图，照着摆放点位位置</span>'}</div></div><div class="stack">${stops(c)}<div class="card">${panel()}</div><div class="card"><h2>试查一次路线</h2><div id="try"></div></div></div></div>`;
  }
  const hint = () => ({ move: '拖动点位可改位置，点击点位或通路可编辑属性、文字指引与临时状态。', link: from ? `已选“${esc(P(from)?.name || '通道点')}”，再点另一个点位连起来。` : '依次点击两个点位，把它们连成通路（可选）。' }[tool] || `在图上点一下，放置${V.TYPES[tool]}。`);
  const lab = p => { const [x, y, k] = p.type === 'gate' ? [...V.gateAt(D(), p), 'middle'] : p.x < 130 ? [p.x - 13, p.y + 4, 'end'] : p.x > 270 ? [p.x + 13, p.y + 4, 'start'] : [p.x, p.y + 21, 'middle']; return `x="${x}" y="${y}" style="text-anchor:${k}"`; };
  function svg() {
    const v = D(), path = result && result.ok && result.nodes ? V.pathD(v, result.nodes) : '';
    let s = `<svg class="stage t-${tool}" viewBox="-20 -20 440 440" aria-label="会场编辑图">${v.image ? `<image href="${v.image}" x="-20" y="-20" width="440" height="440" preserveAspectRatio="xMidYMid meet" opacity=".55"/>` : ''}`;
    V.of(v, 'hall').forEach(p => s += V.hallSvg(p, sel === p.id || from === p.id, `data-p="${p.id}"`));
    v.links.forEach(l => { if (!P(l.a) || !P(l.b)) return; const d = V.linkD(v, l); s += `<path class="lk${sel === l.id ? ' on' : ''}${l.off ? ' off' : ''}" d="${d}"/><path class="lh" data-l="${l.id}" d="${d}"/>`; });
    if (path) s += `<path class="tw" d="${path}"/>`;
    V.of(v, 'hall').forEach((p, i, all) => { const n = all.slice(0, i).filter(o => Math.hypot(o.x - p.x, o.y - p.y) < 12).length; s += V.hallText({ ...p, y: p.y + n * 20 }, sel === p.id || from === p.id); });
    v.points.filter(p => p.type !== 'hall').forEach(p => {
      const closed = p.status === 'closed' ? ' stroke="#e94b1b"' : '';
      s += `<g class="pt ${p.type}${sel === p.id || from === p.id ? ' on' : ''}" data-p="${p.id}"><circle class="hit" cx="${p.x}" cy="${p.y}" r="13"/>${p.type === 'gate' ? `<rect x="${p.x - 7}" y="${p.y - 7}" width="14" height="14"${closed}/>` : `<circle cx="${p.x}" cy="${p.y}" r="${p.type === 'hub' ? 5 : 7}"${p.type === 'service' ? ' style="fill:#34a853"' : ''}${closed}/>`}${p.type !== 'hub' ? `<text ${lab(p)}>${esc(p.name)}</text>` : ''}</g>`;
    });
    $('#stage').innerHTML = s + '</svg>';
  }
  function panel() {
    const v = D(), p = sel && P(sel), l = sel && L(sel);
    const pick = `<label class="field"><span>选择点位</span><select data-e="pick">${opts(v.points.map(x => [x.id, `${V.TYPES[x.type]}：${x.name || '未命名'}`]), sel, '在图上点，或从这里选')}</select></label>`;
    if (l) {
      const a = P(l.a).name || '通道点', b = P(l.b).name || '通道点';
      return `<h2>通路</h2><div class="stack"><p>${esc(a)} 与 ${esc(b)}</p><label class="field"><span>步行分钟</span><input type="number" min="1" max="120" data-lf="min" value="${l.min}"></label><label class="field"><span>通行方向</span><select data-lf="dir">${opts([['both', '双向'], ['ab', `只能从${a}到${b}`], ['ba', `只能从${b}到${a}`]], l.dir)}</select></label><label class="checks"><input type="checkbox" data-lf="off" ${l.off ? 'checked' : ''}> 停用这条通路</label><button type="button" class="btn danger" data-e="del">删除通路</button></div>`;
    }
    if (!p) return `<h2>点位</h2>${pick}<p class="muted" style="margin-top:10px">${v.points.length ? `共 ${v.points.length} 个点位、${v.links.length} 条通路。` : '可在图上点选加点位，或在「点位与文字指引」中直接列表创建。'}</p>`;
    const methods = V.uniq([...V.of(v, 'start').map(x => x.method), '地铁', '公交', '自驾', '出租车', '网约车'].filter(Boolean)), ls = v.links.filter(x => x.a === p.id || x.b === p.id);
    return `<h2>${V.TYPES[p.type] || '点位'}</h2><div class="stack">${pick}
      <label class="field"><span>名称${p.type === 'hub' ? '（可不填）' : ''}</span><input data-pf="name" value="${esc(p.name)}"></label>
      <label class="field"><span>所在位置 / 楼层</span><input data-pf="location" value="${esc(p.location || '')}" placeholder="例如：1 层西侧"></label>
      ${p.type === 'start' ? `<label class="field"><span>出行方式</span><input data-pf="method" list="methods" value="${esc(p.method || '')}" placeholder="例如：地铁"><datalist id="methods">${opts(methods)}</datalist></label>` : ''}
      <label class="field"><span>怎么到这里（文字路线指引）</span><textarea data-pf="guide" style="min-height:76px" placeholder="无连线时将直接展示这段走法">${esc(p.guide || '')}</textarea></label>
      <label class="field"><span>通行状态</span><select data-pf="status">${opts([['normal', '正常开放'], ['diverted', '临时分流'], ['closed', '临时封闭']], p.status || 'normal')}</select></label>
      <label class="field"><span>临时调整说明</span><input data-pf="tempGuide" value="${esc(p.tempGuide || '')}" placeholder="封闭或分流时填写替代走法"></label>
      ${p.type === 'hall' && !p.shape ? `<div class="two"><label class="field"><span>宽</span><input type="number" min="20" max="400" data-pf="w" value="${p.w || 70}"></label><label class="field"><span>高</span><input type="number" min="20" max="400" data-pf="h" value="${p.h || 56}"></label></div>` : ''}
      ${ls.length ? `<div class="field"><span>相连通路，步行分钟</span>${ls.map(x => { const o = P(x.a === p.id ? x.b : x.a); return `<div class="lrow"><button type="button" data-e="sel" data-v="${x.id}">${esc(o?.name || '通道点')}${x.off ? '（停用）' : ''}</button><input type="number" min="1" max="120" aria-label="到${esc(o?.name || '通道点')}的步行分钟" data-lm="${x.id}" value="${x.min}"></div>`; }).join('')}</div>` : '<p class="tiny">尚未连线（不影响使用，将自动采用文字路线指引）。</p>'}
      <button type="button" class="btn danger" data-e="del">删除${V.TYPES[p.type] || '点位'}</button>
    </div>`;
  }
  function test() {
    const v = D(), targets = v.points.filter(p => p.type !== 'hub' && p.type !== 'start' && p.name);
    if (!targets.length) { result = null; $('#try').innerHTML = '<p class="muted">先添加至少一个展馆、入口或服务点，即可在这里试查路线。</p>'; return; }
    const ms = V.uniq(V.of(v, 'start').map(p => p.method).filter(Boolean));
    if (!targets.some(t => t.name === tryQ.point)) tryQ.point = targets[0].name;
    if (ms.length && !ms.includes(tryQ.method)) tryQ.method = ms[0];
    const ev = v.events.find(e => e.halls.some(hid => P(hid)?.name === tryQ.point));
    const r = result = V.route({ mode: 'in', event: ev?.name || '', hall: tryQ.point, point: tryQ.point, method: ms.length ? tryQ.method : '', day: '今天', time: v.open }, null, 0, v);
    $('#try').innerHTML = `<div class="stack">
      <label class="field"><span>目标点位</span><select data-t="point">${opts(targets.map(t => t.name), tryQ.point)}</select></label>
      ${ms.length ? `<label class="field"><span>出行方式</span><select data-t="method">${opts(ms, tryQ.method)}</select></label>` : ''}
      <div class="note">${r.ok ? (r.textOnly
        ? `<b>[文字指引模式] ${esc(r.head)}</b>${r.location ? `<div class="tiny">位置：${esc(r.location)}</div>` : ''}<p>${esc(r.guide)}</p>${r.tempGuide ? `<p style="color:var(--hot-text)"><b>临时提示：</b>${esc(r.tempGuide)}</p>` : ''}`
        : `<b>[路线图模式] 走${esc(r.head)}，约 ${r.duration} 分钟</b><div class="tiny">${r.steps.map(s => esc(s[0])).join(' → ')}</div>${r.tempGuide ? `<p style="color:var(--hot-text)"><b>临时提示：</b>${esc(r.tempGuide)}</p>` : ''}`) : `<b>${esc(r.title)}</b><p>${esc(r.text)}</p>`}</div>
    </div>`;
    svg();
  }

  /* ---- Tab 3 & 4: 展会与展位、自定义场馆信息 ---- */
  function eventsTab() {
    const v = D(), halls = V.of(v, 'hall'), gates = V.of(v, 'gate'), boxes = (i, k, list, cur) => `<div class="checks">${list.map(p => `<label><input type="checkbox" data-ev="${i}" data-k="${k}" value="${p.id}" ${cur.includes(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('') || '<span class="muted">先在点位管理中添加</span>'}</div>`;
    return `<div class="card" style="padding:0"><table><tr><th style="width:200px">展会名称</th><th>使用展馆</th><th>可走入口（不选表示都可以）</th><th></th></tr>${v.events.map((e, i) => `<tr><td><div class="field"><input data-ev="${i}" data-k="name" aria-label="展会名称" value="${esc(e.name)}"></div></td><td>${boxes(i, 'halls', halls, e.halls)}</td><td>${boxes(i, 'gates', gates, e.gates)}</td><td><button type="button" class="btn small danger" data-e="delEvent" data-v="${i}">删除</button></td></tr>`).join('')}</table><div style="padding:14px 12px"><button type="button" class="btn" data-e="addEvent">添加展会</button></div></div><div class="card"><h2>展位</h2><label class="field"><span>每行一个：展商名称,展会,展馆,展位号。可以从表格里直接粘贴。</span><textarea data-info="booths" style="min-height:200px">${esc(v.booths)}</textarea></label><p class="muted">已识别 ${V.booths(v).length} 个展位</p></div>`;
  }
  const infoTab = () => {
    const v = D(), f = (k, n, ph = '', t = 'text') => `<label class="field"><span>${n}</span><input type="${t}" data-info="${k}" value="${esc(v[k] || '')}" placeholder="${ph}"></label>`;
    const ta = (k, n, ph = '') => `<label class="field"><span>${n}</span><textarea data-info="${k}" placeholder="${ph}" style="min-height:84px">${esc(v[k] || '')}</textarea></label>`;
    const cfs = v.customFields || [];
    return `<div class="note" style="margin-bottom:16px"><b>联动 AI 知识库检索：</b>下一次活动切换新场馆，或当前场馆有临时内容调整时，直接在这里修改并点击右上角“${current() ? '发布修改' : '启用这个场馆'}”，系统会自动同步到大模型知识库索引，客商端 AI 助手将立即按最新场馆内容回答。</div>
    <div class="grid">
      <div class="card"><h2>基础场馆信息</h2><div class="stack">${f('name', '场馆名称')}${f('address', '场馆地址')}${f('hotline', '服务热线')}${f('desk', '咨询处位置', '例如：主通道中段')}<div class="two" style="grid-template-columns:repeat(3,1fr)">${f('open', '开馆', '', 'time')}${f('close', '闭馆', '', 'time')}${f('exit', '离场截止', '', 'time')}</div></div>${current() ? '' : '<hr class="divider"><button type="button" class="btn danger" data-e="delVenue">删除这个场馆</button>'}</div>
      <div class="card"><h2>场馆知识内容（供大模型检索）</h2><div class="stack">${ta('intro', '场馆概况与交通指引', '介绍场馆布局、地铁/公交/停车方式，供 AI 助手回答交通与场馆问题')}${ta('services', '配套服务说明（寄存 / 餐饮 / 无障碍等）', '填写寄存点、餐饮区、母婴室、医疗点等信息')}${ta('tempNote', '场馆内临时调整说明', '如有临时封闭、通道分流、设施维护等，直接在此更新即可同步至 AI 回答')}</div></div>
    </div>
    <div class="card"><div class="row" style="margin-bottom:12px"><div><h2>自定义场馆补充信息</h2><p class="muted">针对不同活动场馆的个性化说明（如 Wi-Fi、失物招领、停车收费、班车时刻等），大模型检索时自动命中。</p></div><button type="button" class="btn" data-e="addCustomField">新增自定义项</button></div>
    ${cfs.length ? `<div class="stack">${cfs.map((cf, i) => `<div class="record" style="align-items:start;gap:12px"><div class="field" style="width:180px;flex:none"><span>条目名称</span><input data-cf="${i}" data-cfk="label" value="${esc(cf.label)}" placeholder="例如：Wi-Fi 接入"></div><div class="field" style="flex:1"><span>条目内容</span><input data-cf="${i}" data-cfk="content" value="${esc(cf.content)}" placeholder="填写客商可查询的说明内容"></div><button type="button" class="btn small danger" style="margin-top:24px" data-e="delCustomField" data-v="${i}">删除</button></div>`).join('')}</div>` : '<p class="muted">暂无自定义补充项，点击右上角“新增自定义项”添加。</p>'}</div>`;
  };

  /* ---- 操作 ---- */
  function pick(i) { sel = i; draw(); }
  function removeById(i) {
    if (!i) return;
    if (sel === i) sel = null;
    if (editPtId === i) editPtId = null;
    edit(v => {
      v.links = v.links.filter(l => l.id !== i && l.a !== i && l.b !== i);
      v.points = v.points.filter(p => p.id !== i);
      v.events.forEach(e => { e.halls = e.halls.filter(x => x !== i); e.gates = e.gates.filter(x => x !== i); });
    });
  }
  function open(v, name) { const n = V.wrap(uid('v'), v, false); n.draft.name = name; api.db().venues.push(n); id = n.id; sel = from = editPtId = null; undo = []; save(); }
  const acts = {
    tab: v => { tab = v; editPtId = null; draw(); }, tool: v => { tool = v; from = null; draw(); }, sel: pick, del: () => removeById(sel),
    undo() { const s = undo.pop(); if (!s) return; W().draft = JSON.parse(s); sel = from = editPtId = null; save(); draw(); },
    new() { open(V.blankVenue(), '新场馆'); tab = 'info'; draw(); api.notify('已新建场馆，填完名称和点位即可直接启用'); },
    copy() { open(D(), D().name + ' 副本'); draw(); api.notify('已复制，可以在副本上修改'); },
    revert() { if (!confirm('放弃没有发布的修改？')) return; snap(); W().draft = V.clone(W().live); sel = editPtId = null; save(); draw(); },
    delVenue() { if (!confirm(`删除“${D().name}”？删除后不能恢复。`)) return; const d = api.db(); d.venues = d.venues.filter(v => v.id !== id); id = d.venueId; sel = editPtId = null; undo = []; save(); draw(); },
    publish() {
      const d = api.db(), name = D().name, sw = !current(), c = V.check(D());
      if (c.stop.length || (sw && !confirm(`客商端将改用“${name}”并同步点位与场馆知识库。现在启用？`))) return;
      api.log(sw ? '启用场馆并同步知识库' : '发布场馆修改并同步知识库', name);
      if (!V.publish(d, id)) return api.notify('没有发布成功：浏览器存储空间不够');
      api.done(); api.notify(sw ? `已启用${name}，点位与 AI 知识库已同步` : '场馆与点位修改已发布，客商端与 AI 助手已同步');
    },
    editPt: i => { editPtId = i; draw(); },
    cancelPt: () => { editPtId = null; draw(); },
    delPt: i => { if (!confirm('确认删除该点位？')) return; removeById(i); api.notify('点位已删除'); },
    savePt() {
      const name = $('#ptName')?.value.trim(), type = $('#ptType')?.value || 'hall', location = $('#ptLoc')?.value.trim() || '', method = $('#ptMethod')?.value.trim() || '', guide = $('#ptGuide')?.value.trim() || '', status = $('#ptStatus')?.value || 'normal', tip = $('#ptTip')?.value.trim() || '', tempGuide = $('#ptTemp')?.value.trim() || '';
      if (!name) return api.notify('点位名称不能为空');
      if (editPtId) {
        const pid = editPtId;
        editPtId = null;
        edit(v => {
          const p = V.byId(v, pid);
          if (p) Object.assign(p, { name, type, location, guide, status, tip, tempGuide, ...(type === 'start' ? { method } : {}) });
        });
        api.notify('点位信息已更新（点击右上角“发布修改”同步至客商端）');
      } else {
        const idx = D().points.length;
        const x = 80 + (idx % 4) * 80, y = 100 + Math.floor(idx / 4) * 75;
        edit(v => v.points.push({ id: uid('p'), type, name, x: Math.min(360, x), y: Math.min(360, y), location, guide, status, tip, tempGuide, ...(type === 'start' ? { method } : {}) }));
        api.notify('点位已添加（无需连线也可直接发布使用）');
      }
    },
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
    if (tool !== 'move') { const t = tool, nid = uid('p'); sel = nid; tool = 'move'; return edit(v => { let n = V.of(v, t).length + 1; const nm = i => `${V.TYPES[t]} ${i}`; while (v.points.some(q => q.name === nm(n))) n++; v.points.push({ id: nid, type: t, name: t === 'hub' ? '' : nm(n), x, y, location: '', guide: '', status: 'normal', tempGuide: '', ...(t === 'start' ? { method: '' } : {}) }); }); }
    if (p) { e.preventDefault(); const o = P(p); drag = { p, dx: o.x - x, dy: o.y - y, x, y, moved: false }; if (sel !== p) { sel = p; draw(); } } else if (l) pick(l); else if (sel) pick(null);
  });
  document.addEventListener('pointermove', e => { if (!drag) return; const [x, y] = at(e); if (!drag.moved) { if (Math.hypot(x - drag.x, y - drag.y) < 3) return; snap(); drag.moved = true; D().links.forEach(l => { if (l.a === drag.p || l.b === drag.p) l.via = []; }); } const o = P(drag.p); o.x = x + drag.dx; o.y = y + drag.dy; svg(); });
  document.addEventListener('pointerup', () => { if (!drag) return; const m = drag.moved; drag = null; if (m) { save(); draw(); } });
  document.addEventListener('click', e => { if (!mineEv(e)) return; const b = e.target.closest('button[data-e]'); if (b) acts[b.dataset.e]?.(b.dataset.v); });
  document.addEventListener('change', e => {
    if (!mineEv(e)) return; const t = e.target, d = t.dataset, num = () => Math.max(1, Math.min(400, Math.round(+t.value) || 1));
    if (t.id === 'ptType') { const w = $('#ptMethodWrap'); if (w) w.style.display = t.value === 'start' ? '' : 'none'; return; }
    if (d.e === 'venue') { id = t.value; sel = from = editPtId = null; undo = []; result = null; return draw(); }
    if (d.e === 'ptFilter') { ptFilter = t.value; return draw(); }
    if (d.e === 'pick') return pick(t.value || null);
    if (d.e === 'image') return image(t.files[0]);
    if (d.t) { tryQ[d.t] = t.value; return test(); }
    const later = fn => { snap(); fn(D()); save(); setTimeout(() => { const a = document.activeElement, key = a && box.contains(a) && [...a.attributes].filter(x => x.name.startsWith('data-')).map(x => `[${x.name}="${CSS.escape(x.value)}"]`).join(''); draw(); if (key) box.querySelector(key)?.focus(); }, 180); };
    if (d.pf) { const i = sel; later(v => { const p = V.byId(v, i); if (p) p[d.pf] = ['w', 'h'].includes(d.pf) ? num() : ['guide', 'tempGuide'].includes(d.pf) ? t.value : t.value.trim(); }); }
    if (d.lf) { const i = sel; later(v => { const l = v.links.find(x => x.id === i); if (l) l[d.lf] = d.lf === 'min' ? num() : d.lf === 'off' ? t.checked : t.value; }); }
    if (d.lm) later(v => v.links.find(x => x.id === d.lm).min = num());
    if (d.info) later(v => v[d.info] = ['booths', 'intro', 'services', 'tempNote'].includes(d.info) ? t.value : t.value.trim());
    if (d.cf !== undefined) later(v => { v.customFields ||= []; const cf = v.customFields[+d.cf]; if (cf) cf[d.cfk] = t.value.trim(); });
    if (d.ev !== undefined) later(v => { const x = v.events[+d.ev]; if (d.k === 'name') { const old = x.name; x.name = t.value.trim(); v.booths = v.booths.split('\n').map(r => r.split(/([,，\t])/).map((c, i) => i === 2 && c.trim() === old ? x.name : c).join('')).join('\n'); } else x[d.k] = t.checked ? [...x[d.k], t.value] : x[d.k].filter(i => i !== t.value); });
  });
  document.addEventListener('keydown', e => { if (!box || !box.isConnected || tab !== 'map' || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return; if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeById(sel); } if (e.key === 'Escape') { tool = 'move'; from = sel = null; draw(); } if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); acts.undo(); } });
  return { mount };
})();
