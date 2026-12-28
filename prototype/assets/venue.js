/* 两端共用：会场数据、路线计算、示意图。
   会场 = 点位 + 通路 + 展会，全部由后台配置；这里只有两份演示数据，没有写死的路线。 */
window.V = (() => {
  'use strict';
  const KEY = 'zhanxing_demo_v4', clone = x => JSON.parse(JSON.stringify(x));
  const nowStr = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
  const TYPES = { hall: '展馆', gate: '入口', start: '到达点', service: '服务设施', hub: '通道点' };
  const PT_STATUS = { normal: '正常', diverted: '临时分流', closed: '临时封闭' };

  /* ---------- 演示会场一：国展，四叶草布局 ---------- */
  function cloverVenue() {
    const at = (a, r) => { const t = (a - 90) * Math.PI / 180; return [Math.round((200 + r * Math.cos(t)) * 10) / 10, Math.round((200 + r * Math.sin(t)) * 10) / 10]; };
    const arc = (a, b, r) => { const d = ((b - a) % 360 + 540) % 360 - 180, n = Math.max(1, Math.round(Math.abs(d) / 8)); return Array.from({ length: n + 1 }, (_, i) => at(a + d * i / n, r)); };
    const LEAF = 'M 4 -62 H 28 L 62 -98 V -150 Q 62 -175 37 -175 H 4 Z', points = [], links = [];
    const add = (id, type, name, p, o) => points.push({ id, type, name, x: p[0], y: p[1], location: '', guide: '', status: 'normal', tempGuide: '', ...o });
    const link = (a, b, min, via) => links.push({ id: a + '-' + b, a, b, min, dir: 'both', via: via || [] });
    const hallGuides = {
      '1.1H': ['1 层东侧', '从东入口大厅或北登录厅安检入场后，沿中央圆环向东步行约 4 分钟即达 1.1H 馆。'],
      '2.1H': ['1 层东北侧', '地铁 17 号线至北登录厅入场最近，过安检沿中央圆环向东北步行约 4 分钟即达。'],
      '3H': ['1 层西北侧', '从北登录厅或西入口大厅入场，沿 8 米层中央圆环向西北方向步行约 4-5 分钟。'],
      '4.1H': ['1 层西侧', '地铁 2 号线 5 号口直达西入口大厅，安检后经中央圆环西侧步行约 4 分钟即达 4.1H 馆。'],
      '4.2H': ['2 层西侧（16 米层）', '从西入口大厅入场至中央圆环，乘西侧扶梯上至 16 米层即达 4.2H 馆。'],
      '5.1H': ['1 层西南侧', '地铁 2 号线 4/5 号口至西入口或南入口入场，沿中央圆环向西南步行约 5 分钟。'],
      '6.1H': ['1 层南侧', '自驾停南广场停车场后走南入口大厅，过安检沿中央圆环向南步行约 4 分钟。'],
      '7.1H': ['1 层东南侧', '从南入口大厅或东入口大厅入场，沿中央圆环向东南步行约 4 分钟。'],
      '8.1H': ['1 层东侧', '网约车东广场下客走东入口大厅，过安检沿中央圆环向东南步行约 4 分钟。']
    };
    ['2.1H', '1.1H', '8.1H', '7.1H', '6.1H', '5.1H', '4.1H', '3H'].forEach((h, i) => { const rot = 45 + Math.floor(i / 2) * 90, p = at(rot + (i % 2 ? 15.6 : -15.6), 122); const [location, guide] = hallGuides[h] || ['', '']; add(h, 'hall', h, p, { shape: LEAF, rot, flip: !(i % 2), ox: p[0], oy: p[1], location, guide }); });
    const up = points.find(p => p.id === '4.1H'); points.push({ ...up, id: '4.2H', name: '4.2H', location: hallGuides['4.2H'][0], guide: hallGuides['4.2H'][1] });
    [['N', '北登录厅', 0, 48, 5, '北侧 8 米层', '地铁 17 号线诸光路站步行约 6 分钟可达北登录厅安检口。'], ['E', '东入口大厅', 90, 8, -15, '东侧 8 米层', '网约车东广场上下客点步行约 3 分钟可达东入口大厅。'], ['S', '南入口大厅', 180, 54, 5, '南侧 8 米层', '南广场停车场步行约 5 分钟可达南入口大厅。'], ['W', '西入口大厅', 270, -8, -15, '西侧 8 米层', '地铁 2 号线 5 号口出站步行约 4 分钟直达西入口大厅。']].forEach(([k, n, a, lx, ly, location, guide]) => { add('g' + k, 'gate', n, at(a, 150), { lx, ly, tip: '安检、登录', location, guide }); add('r' + k, 'hub', '中央圆环', at(a, 50), { tip: '沿圆环走，看馆号标识', location: '8 米层中央圆环' }); });
    add('sv1', 'service', '西侧总服务台与寄存处', at(270, 92), { location: '8 米层中央圆环西侧', guide: '从西入口大厅安检进入后直行约 2 分钟，位于 8 米层中央圆环西侧，提供行李寄存、问询与失物招领。' });
    add('sv2', 'service', '商业广场餐饮区', [200, 200], { location: '中央商业广场（圆环中心）', guide: '从任意展馆出来走至 8 米层中央圆环，向圆环中心商业广场步行 2 分钟即达各层餐饮区。' });
    [['gW', 'rW', 3], ['gS', 'rS', 2], ['gN', 'rN', 2], ['gE', 'rE', 2]].forEach(x => link(...x));
    [['rN', 'rE', 0, 90], ['rE', 'rS', 90, 180], ['rS', 'rW', 180, 270], ['rW', 'rN', 270, 360]].forEach(([a, b, x, y]) => link(a, b, 3, arc(x, y, 50)));
    const A = { N: 0, E: 90, S: 180, W: 270 }, H = { '2.1H': 29.4, '1.1H': 60.6, '8.1H': 119.4, '7.1H': 150.6, '6.1H': 209.4, '5.1H': 240.6, '4.1H': 299.4, '4.2H': 299.4, '3H': 330.6 };
    [['N', '2.1H', 2], ['N', '3H', 2], ['E', '1.1H', 2], ['E', '8.1H', 2], ['S', '7.1H', 2], ['S', '6.1H', 2], ['S', '5.1H', 3], ['W', '5.1H', 2], ['W', '4.1H', 1], ['W', '4.2H', 2], ['W', '3H', 3]].forEach(([r, h, m]) => link('r' + r, h, m, [...arc(A[r], H[h], 50), at(H[h], 104)]));
    const start = (id, name, method, a) => add(id, 'start', name, at(a, 205), { method, a });
    start('m5', '2 号线 5 号口', '地铁 2 号线', 278); start('m4', '2 号线 4 号口', '地铁 2 号线', 258); start('m17', '17 号线出站口', '地铁 17 号线', 40); start('park', '南广场停车场', '自驾', 168); start('taxi', '西广场上下客点', '出租车', 286); start('car', '东广场上下客点', '网约车', 82);
    [['m5', 'W', 4], ['m4', 'S', 9], ['m4', 'N', 8], ['m4', 'E', 14], ['m17', 'N', 6], ['m17', 'E', 7], ['m17', 'W', 13], ['m17', 'S', 14], ['park', 'S', 5], ['park', 'E', 9], ['park', 'W', 10], ['park', 'N', 16], ['taxi', 'W', 3], ['taxi', 'N', 9], ['taxi', 'S', 8], ['car', 'E', 3], ['car', 'N', 8], ['car', 'S', 9], ['car', 'W', 15]].forEach(([s, g, m]) => link(s, 'g' + g, m, arc(points.find(p => p.id === s).a, A[g], 205)));
    return {
      name: '国家会展中心（上海）', address: '上海市青浦区崧泽大道 333 号', hotline: '021-67008888', desk: '8 米层圆环，四个方向各有一处', open: '09:00', close: '17:00', exit: '18:00', image: '', points, links,
      intro: '国家会展中心（上海）采用四叶草造型，共设 8 个大型展馆。地铁 2 号线国家会展中心站 4/5 号口直达西入口大厅，17 号线诸光路站可步行至北登录厅。',
      services: '行李寄存：8 米层圆环西、北咨询处提供 09:00-17:30 行李寄存服务；餐饮区分布于商业广场及各馆夹层；无障碍通道位于各主入口安检最右侧。',
      tempNote: '目前场馆内各通道正常开放；如遇客流高峰，西入口大厅将实施分流引导。',
      customFields: [
        { id: 'cf1', label: 'Wi-Fi 接入', content: '连接 NECC-Free 后按页面提示短信验证即可免费使用。' },
        { id: 'cf2', label: '失物招领', content: '请前往 8 米层中央圆环西侧总服务台登记查询。' }
      ],
      updatedAt: '2026-12-28 08:30',
      events: [{ name: '家居生活展', halls: ['5.1H', '6.1H'], gates: ['gW', 'gS'] }, { name: '智能制造展', halls: ['4.1H', '3H', '4.2H'], gates: ['gW', 'gN'] }, { name: '医疗健康展', halls: ['1.1H', '2.1H'], gates: ['gN', 'gE'] }],
      booths: '云杉医疗,医疗健康展,1.1H,1.1A2-01\n和颂影像,医疗健康展,1.1H,1.1B4-03\n澄光康复,医疗健康展,2.1H,2.1C1-06\n禾木护理,医疗健康展,2.1H,2.1A5-02\n青木家居,家居生活展,5.1H,5.1B3-02\n南枝照明,家居生活展,5.1H,5.1A1-08\n素白陶瓷,家居生活展,6.1H,6.1C2-04\n半山织物,家居生活展,6.1H,6.1B6-01\n星际制造,智能制造展,4.1H,4.1B2-03\n衡准传感,智能制造展,4.1H,4.1A6-05\n北辰机器人,智能制造展,3H,3A4-01\n启元数控,智能制造展,4.2H,4.2C3-07'
    };
  }
  /* ---------- 演示会场二：一字排开的展馆 ---------- */
  function rowVenue() {
    const P = (id, type, name, x, y, o) => ({ id, type, name, x, y, location: '', guide: '', status: 'normal', tempGuide: '', ...o }), L = (a, b, min, dir = 'both') => ({ id: a + '-' + b, a, b, min, dir, via: [] });
    return {
      name: '滨江会议中心（示例）', address: '滨江路 88 号', hotline: '400-000-0000', desk: '主通道中段', open: '09:30', close: '18:00', exit: '19:00', image: '',
      intro: '滨江会议中心为一字排开的单层展馆布局，A1 至 B1 馆由主通道直接相连，步行换馆仅需 2-6 分钟。',
      services: '主通道中段设有咨询台与免费行李寄存处，P1 停车场位于 2 号门东侧。',
      tempNote: '目前各出入口畅通，暂无临时管制。',
      customFields: [
        { id: 'cf_row1', label: '停车收费', content: 'P1 停车场前 2 小时免费，后续每小时 10 元，当日封顶 60 元。' }
      ],
      updatedAt: '2026-12-28 08:30',
      points: [
        P('A1', 'hall', 'A1 馆', 65, 125, { w: 80, h: 100, location: '1 层西侧', guide: '地铁滨江站 B 口走 1 号门安检入场，沿主通道向左走 2 分钟即达 A1 馆。' }),
        P('A2', 'hall', 'A2 馆', 155, 125, { w: 80, h: 100, location: '1 层中偏西', guide: '从 1 号门入场直行至主通道，步行约 2 分钟即达 A2 馆。' }),
        P('A3', 'hall', 'A3 馆', 245, 125, { w: 80, h: 100, location: '1 层中偏东', guide: '从 2 号门入场直行至主通道，步行约 2 分钟即达 A3 馆。' }),
        P('B1', 'hall', 'B1 馆', 335, 125, { w: 80, h: 100, location: '1 层东侧', guide: '自驾停 P1 停车场走 2 号门入场，沿主通道向右步行 2 分钟即达 B1 馆。' }),
        P('c1', 'hub', '主通道', 65, 220), P('c2', 'hub', '主通道', 155, 220), P('c3', 'hub', '主通道', 245, 220), P('c4', 'hub', '主通道', 335, 220),
        P('d1', 'gate', '1 号门', 110, 290, { lx: 34, ly: 5, location: '南广场西侧', guide: '地铁滨江站 B 口出站步行 3 分钟即达 1 号门。' }),
        P('d2', 'gate', '2 号门', 290, 290, { lx: 34, ly: 5, location: '南广场东侧', guide: 'P1 停车场出口步行 3 分钟即达 2 号门。' }),
        P('s1', 'start', '滨江站 B 口', 50, 370, { method: '地铁' }), P('s2', 'start', '滨江路公交站', 200, 370, { method: '公交' }), P('s3', 'start', 'P1 停车场', 350, 370, { method: '自驾' })
      ],
      links: [L('c1', 'c2', 2), L('c2', 'c3', 2), L('c3', 'c4', 2), L('c1', 'A1', 1), L('c2', 'A2', 1), L('c3', 'A3', 1), L('c4', 'B1', 1), L('d1', 'c1', 1), L('d1', 'c2', 1), L('d2', 'c3', 1), L('d2', 'c4', 1), L('s1', 'd1', 3), L('s1', 'd2', 7), L('s2', 'd1', 4), L('s2', 'd2', 4), L('s3', 'd2', 3), L('s3', 'd1', 7)],
      events: [{ name: '文创博览会', halls: ['A1', 'A2'], gates: [] }, { name: '食品饮料展', halls: ['A3', 'B1'], gates: [] }],
      booths: '拾光文具,文创博览会,A1 馆,A1-012\n山野茶坊,食品饮料展,A3 馆,A3-105'
    };
  }
  /* ---------- 演示会场三：纯点位文字指引示例（无图纸连线也可直接导航） ---------- */
  function simpleVenue() {
    const P = (id, type, name, x, y, location, guide, o = {}) => ({ id, type, name, x, y, location, guide, status: 'normal', tempGuide: '', ...o });
    return {
      name: '未来科技中心（纯点位示例）', address: '高新区科创大道 166 号', hotline: '021-88990000', desk: '一层中庭大堂', open: '09:00', close: '17:30', exit: '18:30', image: '',
      intro: '本场馆未绘制拓扑连线，仅维护各点位位置与文字走法说明，客商查路线或问 AI 助手均可直接获得清晰的文字指引。',
      services: '一层中庭大堂设有签到台、寄存处与茶歇区；二层报告厅外设有母婴室与卫生间。',
      tempNote: '目前各楼层正常开放。',
      customFields: [{ id: 'cf_s1', label: '接驳班车', content: '地铁 9 号线科创站 2 号口每 15 分钟有一班免费接驳车直达主入口。' }],
      updatedAt: '2026-12-28 09:00',
      points: [
        P('mh', 'hall', '主论坛报告厅', 140, 140, '2 层东侧', '从南门主入口进入一层中庭大堂，乘右侧扶梯上至 2 层，沿“主论坛”地贴向东步行约 2 分钟即达。'),
        P('eh', 'hall', 'AI 体验展区', 260, 140, '1 层西侧', '从南门主入口安检进场后，在一层中庭大堂左转直行 50 米即达 AI 体验展区。'),
        P('gt1', 'gate', '南门主入口', 200, 290, '1 层南广场', '地铁 9 号线科创站 2 号口乘接驳车或步行 8 分钟即达南门主入口；网约车可直接定位“未来科技中心南门”。'),
        P('sv_reg', 'service', '嘉宾签到与寄存台', 200, 210, '1 层中庭大堂正中', '通过南门主入口安检后正前方 20 米即达，支持扫码领证与随身行李寄存。')
      ],
      links: [],
      events: [{ name: 'AI 开发者峰会', halls: ['mh', 'eh'], gates: ['gt1'] }],
      booths: '商汤展台,AI 开发者峰会,AI 体验展区,T01\n星火大模型,AI 开发者峰会,AI 体验展区,T02'
    };
  }
  const blankVenue = name => ({ name: name || '新会场', address: '', hotline: '', desk: '', open: '09:00', close: '17:00', exit: '18:00', image: '', intro: '', services: '', tempNote: '', customFields: [], updatedAt: nowStr(), points: [], links: [], events: [], booths: '' });
  const wrap = (id, v, live = true) => ({ id, live: live ? clone(v) : null, draft: clone(v), change: { status: 'none' } });

  /* ---------- 存储 ---------- */
  const baseKnowledge = () => ({
    version: 1,
    docs: [
      { id: 'D1', name: '展馆通用服务与安检须知.txt', format: 'TXT', size: '2.4 KB', scope: '全部场馆', owner: '场馆运营组', validUntil: '2027-01-31', uploadedAt: '2026-12-27 14:20', status: '已生效', content: '入场安检需携带本人有效身份证件（身份证/护照/港澳台通行证）及电子门票二维码，严禁携带打火机、管制刀具及易燃易爆物品。8 米层圆环西、北咨询处提供 09:00 至 17:30 行李寄存服务，大件行李请前往西登录厅寄存点。场馆内提供免费饮水点、医疗急救站（西登录厅旁）及母婴室（各馆卫生间旁）。' }
    ],
    items: [
      { id: 'K1', question: '哪里可以寄存行李？', answer: '8 米层圆环西、北咨询处提供 09:00 至 17:30 行李寄存服务，大件行李请前往西登录厅寄存点。', source: '展馆通用服务与安检须知.txt', docId: 'D1', scope: '全部场馆', updatedAt: '2026-12-27 14:20' },
      { id: 'K2', question: '入场安检需要带什么证件？', answer: '入场安检需携带本人有效身份证件（身份证/护照/港澳台通行证）及电子门票二维码，严禁携带打火机及违禁品。', source: '展馆通用服务与安检须知.txt', docId: 'D1', scope: '全部场馆', updatedAt: '2026-12-27 14:20' }
    ],
    feedback: []
  });
  const baseAnnouncements = () => [
    { id: 'N1', title: '展会期间开放时间与入场提示', type: '场馆通知', content: '每日 09:00 开馆，17:00 停止入场，18:00 清场。建议错峰出行，优先选择地铁 2 号线或 17 号线到达。', source: '场馆运营中心', time: '2026-12-28 08:30', status: 'published', urgent: false, pinned: true, venueId: 'all' },
    { id: 'N2', title: '8 米层中央圆环餐饮与休息区开放说明', type: '服务公告', content: '8 米层商业广场及各展馆夹层餐饮区已全面开放，高峰时段（11:30-13:30）建议前往北侧及东侧餐饮区就餐。', source: '现场服务组', time: '2026-12-28 09:15', status: 'published', urgent: false, pinned: false, venueId: 'necc' }
  ];
  const baseSessions = () => [
    {
      id: 'SES1001', userName: '陈一帆', userPhone: '13800000000', venueId: 'necc', startedAt: '2026-12-28 09:42', updatedAt: '2026-12-28 09:45',
      messages: [
        { id: 'M101', time: '09:42', question: '明天 10 点去智能制造展怎么走？', answer: '请走西入口大厅。', source: '入口规则 v1', flagged: false, flagReason: '', corrected: false, correctedAnswer: '' },
        { id: 'M102', time: '09:45', question: '场馆里哪里有母婴室？', answer: '这个问题我暂时没有查到。可以问我入场路线、展位、开放时间和临时调整。', source: '未命中知识库', flagged: true, flagReason: '客商标记回答有误', corrected: false, correctedAnswer: '' }
      ]
    },
    {
      id: 'SES1002', userName: '林思远', userPhone: '13912345678', venueId: 'necc', startedAt: '2026-12-28 10:12', updatedAt: '2026-12-28 10:14',
      messages: [
        { id: 'M201', time: '10:12', question: '哪里可以寄存行李？', answer: '8 米层圆环西、北咨询处提供 09:00 至 17:30 行李寄存服务，大件行李请前往西登录厅寄存点。', source: '展馆通用服务与安检须知.txt', flagged: false, flagReason: '', corrected: false, correctedAnswer: '' }
      ]
    }
  ];
  const baseAdmins = () => [
    { id: 'ADM1', name: '张明远', username: 'admin', phone: '13600000001', role: 'admin', status: 'active', createdAt: '2026-12-01' },
    { id: 'ADM2', name: '周悦', username: 'ops_zhou', phone: '13600000002', role: 'operator', status: 'active', createdAt: '2026-12-10' },
    { id: 'ADM3', name: '李强', username: 'staff_li', phone: '13600000003', role: 'staff', status: 'active', createdAt: '2026-12-15' }
  ];
  const baseAccounts = () => ({
    '13800000000': { name: '陈一帆', phone: '13800000000', status: 'active', createdAt: '2026-12-26 10:00' },
    '13912345678': { name: '林思远', phone: '13912345678', status: 'active', createdAt: '2026-12-27 15:30' }
  });
  const initial = () => ({
    version: 1, change: { status: 'none' }, trips: [], helps: [], history: [],
    knowledge: baseKnowledge(), announcements: baseAnnouncements(), sessions: baseSessions(),
    admins: baseAdmins(), accounts: baseAccounts(), session: null, readVersion: 0, readNoticeIds: [],
    venueId: 'necc', venues: [wrap('necc', cloverVenue()), wrap('row', rowVenue()), wrap('simple', simpleVenue())]
  });
  let memory = initial(), ven = memory.venues[0].live, venId = 'necc';
  const seat = d => { const w = d.venues.find(v => v.id === d.venueId) || d.venues[0]; ven = w.live; venId = w.id; return d; };
  function read() {
    try {
      const x = JSON.parse(localStorage.getItem(KEY));
      if (x && x.change && Array.isArray(x.trips) && Array.isArray(x.helps)) { const d = seat(Object.assign(initial(), x)); if (d.change.status !== 'none' && !d.change.point) d.change = { status: 'none' }; return d; }
    } catch (e) { }
    return seat(memory);
  }
  function write(d) { memory = d; seat(d); try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch (e) { return false; } }

  const min = t => { const [h, m] = String(t).split(':'); return h * 60 + Number(m || 0); };
  const clock = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const of = (v, type) => v.points.filter(p => p.type === type), byId = (v, id) => v.points.find(p => p.id === id), uniq = a => [...new Set(a)];
  const names = (v, ids) => ids.map(i => byId(v, i)).filter(Boolean).map(p => p.name);
  const eventMap = v => Object.fromEntries(v.events.map(e => [e.name, { halls: names(v, e.halls), gates: e.gates.length ? names(v, e.gates) : of(v, 'gate').map(p => p.name) }]));
  const booths = v => v.booths.split('\n').map(l => l.split(/[,，\t]/).map(s => s.trim())).filter(r => r.length >= 4 && r[0]).map(([name, event, hall, number]) => ({ name, event, hall, number }));

  /* ---------- 路线：在后台画好的通路上找最短时间 ---------- */
  function search(v, from, to, ban, way) {
    const dist = {}, prev = {}, done = new Set(), node = Object.fromEntries(v.points.map(p => [p.id, p])), edge = {};
    for (const l of v.links) { if (l.off || !node[l.a] || !node[l.b]) continue; if (l.dir !== 'ba') (edge[l.a] ||= []).push([l.b, l]); if (l.dir !== 'ab') (edge[l.b] ||= []).push([l.a, l]); }
    from.forEach(id => dist[id] = 0);
    for (; ;) {
      let cur = null; for (const id in dist) if (!done.has(id) && (cur === null || dist[id] < dist[cur])) cur = id;
      if (cur === null) return null; if (to.includes(cur)) { const path = []; let x = cur; while (prev[x]) { path.unshift({ id: x, link: prev[x][1] }); x = prev[x][0]; } path.unshift({ id: x, link: null }); return path; }
      done.add(cur);
      for (const [n, l] of edge[cur] || []) {
        const p = node[n]; if (ban(p) || (p.type === 'start' && !to.includes(n))) continue;
        /* 穿过其他展馆只在没有别的路时才用 */
        const d = dist[cur] + Number(l.min) + (p.type === 'hall' && !to.includes(n) ? 1000 : 0);
        if (dist[n] === undefined || d < dist[n]) { dist[n] = d; prev[n] = [cur, l]; }
      }
    }
  }
  const TIP = { start: '从这里出发', gate: '从这里进场', hub: '按标识继续走', hall: '到达目标展馆', service: '到达服务点位' };
  function textFallback(base, target, v, extraNote = '') {
    if (!target) return { ...base, ok: false, title: '未找到目标点位', text: '请重新选择展馆或点位，或联系现场工作人员。' };
    const guide = target.guide || target.tip || (v.intro ? `请按场馆指引前往 ${target.name}。${v.intro}` : `请按现场导引牌前往 ${target.name}，如需帮助可咨询 ${v.desk || '现场服务台'}。`);
    const closedGates = of(v, 'gate').filter(g => g.status && g.status !== 'normal');
    const warnParts = [];
    if (target.status && target.status !== 'normal') warnParts.push(`${target.name}当前状态：${PT_STATUS[target.status] || target.status}${target.tempGuide ? '（' + target.tempGuide + '）' : ''}`);
    closedGates.forEach(g => { if (g.id !== target.id) warnParts.push(`${g.name}${PT_STATUS[g.status] || ''}${g.tempGuide ? '：' + g.tempGuide : ''}`); });
    if (extraNote) warnParts.push(extraNote);
    const steps = [];
    if (target.location) steps.push(['点位位置', target.location]);
    steps.push(['路线文字指引', guide]);
    if (warnParts.length) steps.push(['临时调整提示', warnParts.join('；')]);
    return { ...base, ok: true, textOnly: true, head: target.name, location: target.location || '', guide, status: target.status || 'normal', tempGuide: warnParts.join('；'), changed: warnParts.length > 0, steps, legs: [], duration: 0, targetId: target.id, nodes: null };
  }
  function route(q, c, version, v = ven) {
    const mode = q.mode || 'in', t = min(q.time || v.open), base = { mode, version, q: { ...q } }, no = (title, text) => ({ ...base, ok: false, title, text });
    const targetName = mode === 'out' ? q.from : (q.point || q.hall);
    const hall = v.points.find(p => p.name === targetName) || v.points.find(p => p.type === 'hall' && p.name === targetName);
    const from = v.points.find(p => p.name === q.from);
    const starts = of(v, 'start').filter(p => !q.method || p.method === q.method).map(p => p.id), ev = v.events.find(e => e.name === q.event);
    const open = min(v.open), close = min(v.close), exit = min(v.exit || v.close);
    if (!hall) return no('这条路线需要重新选择', '会场点位有更新，请重新选择目标展馆或点位。');
    if (mode === 'swap' && from && from.id === hall.id) return no('你已经在这个展馆', '请选择另一个目标展馆。');
    // 若当前场馆无拓扑连线，或目标不是展馆/缺少到达点，直接降级为点位文字指引
    const hasLinks = (v.links || []).some(l => !l.off);
    if (!hasLinks || hall.type !== 'hall' || (mode !== 'swap' && !starts.length)) {
      if (t < open || t > (mode === 'out' ? exit : close)) return no('这个时间展馆不开放', `开放时间为 ${v.open} 到 ${v.close}，请换个时间。`);
      return textFallback(base, hall, v);
    }
    const build = path => {
      const dur = path.reduce((s, x) => s + (x.link ? Number(x.link.min) : 0), 0), steps = [], legs = [];
      path.forEach((x, i) => { const p = byId(v, x.id), m = x.link ? Number(x.link.min) : 0; if (i) legs[legs.length - 1] += m; if (p.type === 'hub' && (!p.name || steps.at(-1)[0] === p.name)) return; const edge = i === 0 || i === path.length - 1; const tip = mode === 'in' ? (p.tempGuide || p.tip || TIP[p.type]) : p.type === 'hall' && i === 0 ? '从展馆内门出来' : p.type === 'gate' ? '按出口标识离场' : p.type === 'start' ? '到达' + q.method : edge ? '到达目标展馆' : p.tip || TIP[p.type]; steps.push([p.name, tip]); legs.push(0); });
      const gates = path.map(x => byId(v, x.id)).filter(p => p.type === 'gate'), g = mode === 'out' ? gates.at(-1) : gates[0], mid = steps.slice(1, -1)[0];
      return { duration: dur, steps, legs, head: g ? g.name : mid ? mid[0] : steps.at(-1)[0], gateId: g ? g.id : null, nodes: path, location: hall.location || '', guide: hall.guide || '' };
    };
    if (mode === 'swap') {
      if (!from) return textFallback(base, hall, v);
      const p = search(v, [from.id], [hall.id], x => x.type === 'gate' || x.status === 'closed');
      if (!p) return textFallback(base, hall, v);
      const r = build(p); return t < open || t + r.duration > close ? no('这个时间展馆不开放', `开放时间为 ${v.open} 到 ${v.close}，请换个时间。`) : { ...base, ok: true, ...r };
    }
    if (mode === 'out') {
      const p = search(v, [hall.id], starts, x => x.status === 'closed');
      if (!p) return textFallback(base, hall, v);
      const r = build(p); return t < open || t + r.duration > exit ? no('这个时间无法确认离场路线', `离场通道开放到 ${v.exit || v.close}，请联系现场工作人员。`) : { ...base, ok: true, ...r };
    }
    const allow = ev && ev.gates.length ? ev.gates : of(v, 'gate').map(p => p.id);
    const go = (set, ignoreClosed) => search(v, starts, [hall.id], p => (p.type === 'gate' && !set.includes(p.id)) || (!ignoreClosed && p.status === 'closed'));
    const p0 = go(allow, true), old = p0 && build(p0);
    const closedIds = of(v, 'gate').filter(g => g.status === 'closed').map(g => g.id);
    const p1 = go(allow.filter(id => !closedIds.includes(id)), false);
    if (!p1) return textFallback(base, hall, v);
    const r = build(p1); if (t < open || t + r.duration > close) return no('这个时间不能入场', `${v.open} 到 ${v.close} 开放，请换个时间。`);
    const closedHit = old && closedIds.includes(old.gateId);
    const closedPt = closedHit ? byId(v, old.gateId) : null;
    const divertedPt = r.gateId && byId(v, r.gateId)?.status === 'diverted' ? byId(v, r.gateId) : null;
    const changed = Boolean(closedHit || divertedPt || (hall.status && hall.status !== 'normal'));
    const tempGuide = [closedPt && `${closedPt.name}临时封闭${closedPt.tempGuide ? '：' + closedPt.tempGuide : ''}`, divertedPt && `${divertedPt.name}临时分流${divertedPt.tempGuide ? '：' + divertedPt.tempGuide : ''}`, hall.status && hall.status !== 'normal' && `${hall.name}${PT_STATUS[hall.status]}${hall.tempGuide ? '：' + hall.tempGuide : ''}`].filter(Boolean).join('；');
    return { ...base, ok: true, ...r, changed, tempGuide, oldGate: closedHit && old ? old.head : '', oldDuration: old ? old.duration : 0, oldNodes: closedHit && old ? old.nodes : null };
  }
  /* 发布前检查：零强制画线门槛，只需场馆名称和基本点位不重名 */
  function check(v) {
    const stop = [], warn = [], pts = v.points.filter(p => p.type !== 'hub');
    if (!v.name.trim()) stop.push('还没有填写场馆名称');
    if (!pts.length) stop.push('请至少添加 1 个点位（如展馆、入口或服务点）');
    if (pts.some(p => !p.name.trim())) stop.push('有点位没有填写名称');
    uniq(pts.map(p => p.name).filter((n, i, a) => a.indexOf(n) !== i)).forEach(n => stop.push(`点位名称“${n}”重复`));
    uniq(v.events.map(e => e.name).filter((n, i, a) => !n.trim() || a.indexOf(n) !== i)).forEach(n => stop.push(n.trim() ? `展会名称“${n}”重复` : '有展会没有名称'));
    if (!(min(v.open) < min(v.close))) stop.push('闭馆时间要晚于开馆时间');
    const noGuide = pts.filter(p => !p.guide && !v.links.some(l => !l.off && (l.a === p.id || l.b === p.id)));
    if (noGuide.length) warn.push(`以下点位尚未连线且未填文字指引：${noGuide.slice(0, 4).map(p => p.name).join('、')}${noGuide.length > 4 ? ' 等' : ''}，建议补充文字走法说明`);
    return { stop, warn };
  }
  const live = d => d.change.status === 'published' ? d.change : null;
  const restricted = (c, v = ven) => { const E = eventMap(v); return Object.keys(E).filter(e => E[e].gates.includes(c.point) && !(c.action === '仅限指定展会' && (c.allow || []).includes(e))); };

  /* ---------- 临时调整：识别通知、缺项、公告 ---------- */
  function parse(raw) {
    const gates = of(ven, 'gate').map(p => p.name).sort((a, b) => b.length - a.length), events = ven.events.map(e => e.name), flat = s => s.replace(/\s/g, ''), text = flat(raw);
    const find = s => gates.find(g => s.includes(flat(g))) || gates.find(g => s.includes(flat(g).replace(/(登录厅|大厅|厅)$/, '')) && /大厅|厅$/.test(g)) || '';
    const cut = text.search(/改走|改由|改经/), head = cut < 0 ? text : text.slice(0, cut), tail = cut < 0 ? '' : text.slice(cut);
    const times = [...text.matchAll(/(\d{1,2})[:：点](\d{2})?/g)].map(m => clock(m[1] * 60 + Number(m[2] || 0))), only = /(仅供|仅限|只供|只限)(.*?)(入场|进入|使用|，|。|$)/.exec(head);
    const fields = { day: /今日|今天/.test(text) ? '今天' : /明日|明天/.test(text) ? '明天' : '', start: times[0] || '', end: times[1] || '', point: find(head), action: only ? '仅限指定展会' : /关闭|封闭/.test(head) ? '关闭' : '', allow: only ? events.filter(e => only[2].includes(flat(e))) : [], redirect: find(tail) };
    return { fields, filled: Object.keys(fields).filter(k => fields[k].length) };
  }
  function example() {
    const E = Object.entries(eventMap(ven));
    for (const [e2, b] of E) for (const [e1, a] of E) if (e1 !== e2) for (const g of a.gates) { const g2 = b.gates.find(x => x !== g); if (b.gates.includes(g) && g2) return `明日 ${Math.floor(min(ven.open) / 60) - 1}:30 至 ${Math.floor(min(ven.open) / 60) + 2}:00，${g}仅供${e1}入场，${e2}观众改走${g2}。`; }
    return '';
  }
  function missing(c) {
    const need = { day: '日期', start: '开始时间', end: '结束时间', point: '调整入口', action: '动作', reason: '原因', source: '来源' }, out = Object.keys(need).filter(k => !String(c[k] || '').trim()).map(k => need[k]);
    if (c.action === '仅限指定展会' && !(c.allow || []).length) out.push('准入展会'); if (c.start && c.end && min(c.start) >= min(c.end)) out.push('结束时间须晚于开始时间'); if (c.redirect && c.redirect === c.point) out.push('改走入口不能与调整入口相同');
    return out;
  }
  function notice(c) {
    const r = restricted(c), only = c.action === '仅限指定展会';
    return { title: `${c.day}${c.point}临时调整`, what: only ? `${c.point}仅供${c.allow.join('、')}入场。` : `${c.point}关闭，不能入场。`, who: r.length ? r.join('、') : '没有展会受影响', when: `${c.day} ${c.start} 到 ${c.end}`, how: r.length ? (c.redirect ? `${r.join('、')}观众请走${c.redirect}。` : `${r.join('、')}观众请查询路线，走其他入口。`) : '其他入口照常通行。' };
  }

  /* ---------- 知识库与当前场馆自定义信息统一检索 ---------- */
  function searchKnowledge(query, d, v = ven) {
    const q = String(query || '').trim().toLowerCase().replace(/[？?！!。，,、\s]/g, '');
    if (!q) return null;
    const score = (text, bonus = 0) => {
      const t = String(text || '').toLowerCase();
      if (!t) return 0;
      let s = 0;
      if (t.includes(q)) s += 12;
      const grams = [];
      for (let i = 0; i < q.length - 1; i++) grams.push(q.slice(i, i + 2));
      grams.forEach(g => { if (t.includes(g)) s += 2; });
      return s > 0 ? s + bonus : 0;
    };
    const pool = [];
    // 1. 人工纠偏与结构化问答条目（优先级最高）
    (d.knowledge?.items || []).forEach(item => {
      const sc = Math.max(score(item.question, 4), score(item.answer, 1));
      if (sc >= 4) pool.push({ sc, text: item.answer, src: item.source || '知识库' });
    });
    // 2. 当前场馆各点位信息与路线文字指引（含临时封闭/分流状态）
    (v.points || []).filter(p => p.type !== 'hub' && p.name).forEach(p => {
      const sc = Math.max(score(p.name, 5), score(p.location || '', 1), score(p.guide || '', 1));
      if (sc >= 4) {
        const parts = [];
        if (p.location) parts.push(`位于${p.location}`);
        if (p.guide) parts.push(p.guide);
        else if (p.tip) parts.push(p.tip);
        if (p.status && p.status !== 'normal') parts.push(`【当前${PT_STATUS[p.status] || p.status}】${p.tempGuide || ''}`);
        const txt = parts.length ? `${p.name}：${parts.join('。')}` : `${p.name}位于${v.name}内，请按现场导引牌前往。`;
        pool.push({ sc, text: txt, src: `场馆点位指引 · ${v.name}（${p.name}）`, point: p });
      }
    });
    // 3. 当前场馆自定义信息（修改后自动同步检索）
    const venueEntries = [
      v.tempNote && { label: '场馆临时调整说明', text: v.tempNote, keys: '临时调整变更通知分流管制' },
      v.services && { label: '场馆配套服务', text: v.services, keys: '寄存行李餐饮吃饭无障碍卫生间服务配套' },
      v.intro && { label: '场馆概况与交通', text: v.intro, keys: '场馆介绍概况交通地铁怎么来位置布局' },
      v.address && { label: '场馆地址', text: `${v.name}位于 ${v.address}。`, keys: '地址在哪位置怎么去' },
      v.hotline && { label: '服务热线', text: `${v.name}服务热线：${v.hotline}。`, keys: '电话热线联系客服' },
      v.desk && { label: '咨询处位置', text: `咨询处位于：${v.desk}。`, keys: '咨询处服务台问询' },
      ...(v.customFields || []).filter(f => f.label && f.content).map(f => ({ label: f.label, text: f.content, keys: f.label }))
    ].filter(Boolean);
    venueEntries.forEach(e => {
      const sc = Math.max(score(e.label + ' ' + e.keys, 3), score(e.text, 1));
      if (sc >= 4) pool.push({ sc, text: e.text, src: `当前场馆配置 · ${v.name}（${e.label}）` });
    });
    // 3. 已上传并生效的 TXT / PDF 知识库文档
    (d.knowledge?.docs || []).filter(doc => doc.status === '已生效' && doc.content).forEach(doc => {
      const sentences = doc.content.split(/[。\n！？!?]+/).map(x => x.trim()).filter(Boolean);
      let bestSent = '', bestSc = 0;
      sentences.forEach(sent => {
        const sc = score(sent, 0);
        if (sc > bestSc) { bestSc = sc; bestSent = sent; }
      });
      const titleSc = score(doc.name, 1);
      const finalSc = Math.max(bestSc, titleSc);
      if (finalSc >= 4) pool.push({ sc: finalSc, text: bestSent ? bestSent + '。' : doc.content.slice(0, 140), src: `知识库文档 · ${doc.name}` });
    });
    pool.sort((a, b) => b.sc - a.sc);
    return pool[0] || null;
  }

  /* ---------- 会场启用与切换 ---------- */
  function publish(d, id) {
    const w = d.venues.find(v => v.id === id), cur = d.venues.find(v => v.id === d.venueId);
    if (w !== cur) { cur.change = d.change; d.change = w.change || { status: 'none' }; w.change = { status: 'none' }; d.venueId = id; }
    w.draft.updatedAt = nowStr();
    w.live = clone(w.draft); d.version++; return write(d);
  }

  /* ---------- 示意图 ---------- */
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* 没有折点的通路，画到展馆边缘为止，不压住馆名 */
  const tip = (p, o) => { if (p.type !== 'hall') return [p.x, p.y]; const dx = o.x - p.x, dy = o.y - p.y, w = p.shape ? 40 : (p.w || 70) / 2, h = p.shape ? 40 : (p.h || 56) / 2, k = Math.min(1, w / (Math.abs(dx) || .01), h / (Math.abs(dy) || .01)); return [+(p.x + dx * k).toFixed(1), +(p.y + dy * k).toFixed(1)]; };
  const linePts = (v, l) => { const a = byId(v, l.a), b = byId(v, l.b), via = l.via || []; return via.length ? [[a.x, a.y], ...via, [b.x, b.y]] : [tip(a, b), tip(b, a)]; };
  /* 入口名称避开竖向通路 */
  const gateAt = (v, p) => { if (p.lx !== undefined) return [p.x + p.lx, p.y + (p.ly ?? -14)]; const up = v.links.some(l => { const o = l.a === p.id ? byId(v, l.b) : l.b === p.id ? byId(v, l.a) : null; return o && o.y < p.y && Math.abs(o.x - p.x) < (p.y - o.y) * 1.2; }); return up ? [p.x + wide(p.name) * 8.5 + 14, p.y + 5] : [p.x, p.y - 14]; };
  function frame(v) {
    const xs = [], ys = [], put = (x, y) => { xs.push(x); ys.push(y); }; v.points.forEach(p => { const w = p.type === 'hall' ? (p.shape ? 60 : (p.w || 70) / 2) : 8, h = p.type === 'hall' ? (p.shape ? 60 : (p.h || 56) / 2) : 8; put(p.x - w, p.y - h); put(p.x + w, p.y + h); if (p.type === 'gate') { const [x, y] = gateAt(v, p); put(x - wide(p.name) * 8.5, y - 14); put(x + wide(p.name) * 8.5, y + 4); } });
    if (!xs.length) return '-20 -20 440 440'; const x = Math.min(...xs) - 14, y = Math.min(...ys) - 14; return [x, y, Math.max(...xs) + 14 - x, Math.max(...ys) + 14 - y].map(Math.round).join(' ');
  }
  const toD = pts => 'M ' + pts.map(p => p.join(' ')).join(' L ');
  const linkD = (v, l) => { const b = byId(v, l.b), pts = linePts(v, l); if (b.type === 'hall' && (l.via || []).length) pts.pop(); return toD(pts); };
  function pathD(v, nodes) {
    const all = []; nodes.forEach((n, i) => { if (!i) return; const l = n.link, pts = linePts(v, l); const rev = l.b !== n.id, hallEnd = byId(v, l.b).type === 'hall' && (l.via || []).length; if (hallEnd) pts.pop(); all.push(...(rev ? pts.reverse() : pts)); }); return toD(all);
  }
  const wide = s => [...s].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 1 : .58), 0);
  function hallSvg(p, on, extra = '') {
    const k = `class="hall${on ? ' on' : ''}" ${extra}`;
    return p.shape ? `<path ${k} transform="translate(${200 + p.x - p.ox} ${200 + p.y - p.oy}) rotate(${p.rot})${p.flip ? ' scale(-1 1)' : ''}" d="${p.shape}"/>` : `<rect ${k} x="${p.x - (p.w || 70) / 2}" y="${p.y - (p.h || 56) / 2}" width="${p.w || 70}" height="${p.h || 56}" rx="6"/>`;
  }
  const hallText = (p, on) => { const w = p.shape ? 56 : (p.w || 70) - 8, fs = Math.min(21, Math.max(9, w / wide(p.name))); return `<text class="hn${on ? ' on' : ''}" style="font-size:${fs.toFixed(1)}px" x="${p.x}" y="${p.y + fs / 3}">${esc(p.name)}</text>`; };
  function map(o = {}) {
    const v = o.venue || ven, lit = o.lit || [], r = o.route && o.route.ok ? o.route : null, seen = [];
    [...of(v, 'hall')].sort((a, b) => lit.includes(b.name) - lit.includes(a.name)).forEach(p => { if (!seen.some(s => Math.hypot(s.x - p.x, s.y - p.y) < 12)) seen.push(p); });
    let s = `<svg class="vmap" viewBox="${frame(v)}" role="img" aria-label="${r ? '路线示意图，经' + esc(r.head) : '会场示意图'}">`;
    if (v.image) s += `<image href="${v.image}" x="-20" y="-20" width="440" height="440" preserveAspectRatio="xMidYMid meet" opacity=".45"/>`;
    v.links.forEach(l => { const a = byId(v, l.a), b = byId(v, l.b); if (a && b && !l.off && ![a.type, b.type].some(t => t === 'start' || t === 'hall')) s += `<path class="ring" d="${linkD(v, l)}"/>`; });
    seen.forEach(p => s += hallSvg(p, lit.includes(p.name)));
    if (r && r.nodes && r.nodes.length) {
      const hot = r.changed ? ' hot' : '', a = byId(v, r.nodes[0].id), z = byId(v, r.nodes.at(-1).id), st = r.mode === 'out' ? z : a, d = pathD(v, r.nodes), dot = (x, y, k) => `<circle class="${k}${hot}" cx="${x}" cy="${y}" r="8"/>`;
      if (r.oldNodes) s += `<path class="old" d="${pathD(v, r.oldNodes)}"/>`;
      s += `<path class="way${hot}" pathLength="100" d="${d}"/>`; const [, x0, y0] = d.split(' '); s += st.type === 'start' ? dot(st.x, st.y, 'start') : dot(x0, y0, 'start');
      if (r.gateId) { const g = byId(v, r.gateId); s += dot(g.x, g.y, 'gate'); }
    } else if (r && r.targetId) {
      const tp = byId(v, r.targetId);
      if (tp && tp.type !== 'hall') s += `<circle class="gate${r.changed ? ' hot' : ''}" cx="${tp.x}" cy="${tp.y}" r="9"/>`;
    }
    seen.forEach(p => s += hallText(p, lit.includes(p.name)));
    of(v, 'gate').forEach(p => s += `<text class="gn${r && (r.gateId === p.id || r.targetId === p.id) ? ' on' : ''}" x="${gateAt(v, p)[0]}" y="${gateAt(v, p)[1]}">${esc(p.name)}</text>`);
    of(v, 'service').forEach(p => s += `<circle cx="${p.x}" cy="${p.y}" r="5" fill="${r && r.targetId === p.id ? '#ffd166' : '#7fb2ff'}"/><text class="gn${r && r.targetId === p.id ? ' on' : ''}" x="${p.x}" y="${p.y - 11}" style="font-size:13px">${esc(p.name)}</text>`);
    return s + '</svg>';
  }
  const api = { KEY, TYPES, PT_STATUS, initial, read, write, min, clock, nowStr, clone, parse, missing, restricted, route, live, notice, searchKnowledge, map, check, publish, blankVenue, wrap, eventMap, booths, of, byId, uniq, esc, linkD, pathD, hallSvg, hallText, gateAt };
  Object.defineProperties(api, {
    venue: { get: () => ven }, venueId: { get: () => venId }, EXAMPLE: { get: example }, EVENTS: { get: () => eventMap(ven) }, BOOTHS: { get: () => booths(ven) },
    GATES: { get: () => Object.fromEntries(of(ven, 'gate').map(p => [p.name, p.id])) }, HALLS: { get: () => of(ven, 'hall').map(p => p.name) }, METHODS: { get: () => Object.fromEntries(of(ven, 'start').map(p => [p.method, 1])) }
  });
  return api;
})();
