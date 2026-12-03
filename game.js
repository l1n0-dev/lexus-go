import * as THREE from 'three';

/* ============================================================
   LEXUS — Web Build 1.9.0
   ============================================================ */

/* ---------------- Constantes de jogo ---------------- */
const DURATIONS = [3, 5, 7, 10]; // minutos de partida (escolhidos no menu)
const START_TIMES = { amanhecer: 5.2, dia: 10, entardecer: 16.6, noite: 21.5 }; // horário inicial do ciclo dia/noite
const SCORE_LIMIT = 40;        // eliminações para vencer o TDM em 5 min (proporcional à duração)
const RESPAWN_TIME = 5;        // segundos até reentrar
const SPAWN_PROTECTION = 1.5;  // segundos de invulnerabilidade após reentrar
const KILL_REWARD = 100;
const HEADSHOT_BONUS = 25;
const WIN_BONUS = 300;
const TRAINING_REWARD = 10;
const MAX_HP = 100;
const MAX_SHIELD = 50;
const SHIELD_DELAY = 5;        // segundos sem dano até regenerar
const SHIELD_REGEN = 15;       // pontos por segundo
const PLAYER_RADIUS = 0.4;
const PLAYER_HEIGHT = 1.8;
const BOT_RADIUS = 0.45;
const EYE_HEIGHT = 1.65;
const SLIDE_EYE_HEIGHT = 0.95;
const SLIDE_TIME = 0.65;
const SLIDE_COOLDOWN = 1.2;

/* ---------------- Armas ---------------- */
const WEAPON_DATA = [
  ['VOLT-9','Rifle',28,700,30,120,1.5],['RAVEN-7','Rifle',32,560,25,100,1.5],['ION-9','Rifle',24,850,36,144,1.5],['FURY-X','Rifle',35,480,20,80,1.5],['PHANTOM-4','Rifle',26,760,32,128,1.5],
  ['SHOCK-12','Shotgun',12,850,8,40,1.2],['STRIKER-8','Shotgun',15,950,6,36,1.2],['CARNAGE-7','Shotgun',10,780,10,50,1.2],
  ['MAVERICK-6','Sniper',85,1200,5,25,2],['NOVA-8','Sniper',110,1500,4,20,2],
  ['ZERO-5','SMG',20,600,35,140,1.4],['VECTOR-9','SMG',22,540,30,120,1.4],['RAPTOR-7','SMG',19,650,40,160,1.4],['STORM-6','SMG',24,500,25,100,1.4],['TYPHOON-8','SMG',18,720,38,152,1.4],
  ['BLAZE-4','Pistol',32,420,12,60,1.5],['GHOST-7','Pistol',38,520,10,50,1.5],['OMEGA-9','Pistol',28,350,15,75,1.5],['RANGER-5','Pistol',42,650,8,40,1.5],['VIPER-6','Pistol',30,300,18,90,1.5],
  ['AXE-1','Melee',65,700,1,0,1],['KATANA-2','Melee',75,850,1,0,1],['DAGGER-1','Melee',45,350,1,0,1],['HAMMER-1','Melee',90,1100,1,0,1],['FANG-3','Melee',55,500,1,0,1]
];
// Os valores de "rate" originais (300–1500 ms) eram lentos demais para rifles/SMGs automáticos.
// Para armas automáticas o intervalo real é rate/6 (VOLT-9 = ~117 ms ≈ 510 RPM).
const TYPE_INFO = {
  Rifle:   { auto: true,  rateDiv: 6, range: 100, falloff: 35,  spread: 0.014, pellets: 1, reload: 1.8, base: 3500, slot: 0, kick: 0.012 },
  SMG:     { auto: true,  rateDiv: 6, range: 60,  falloff: 18,  spread: 0.022, pellets: 1, reload: 1.5, base: 2500, slot: 0, kick: 0.008 },
  Shotgun: { auto: false, rateDiv: 1, range: 24,  falloff: 7,   spread: 0.075, pellets: 8, reload: 2.0, base: 3000, slot: 0, kick: 0.05 },
  Sniper:  { auto: false, rateDiv: 1, range: 160, falloff: 999, spread: 0.05,  pellets: 1, reload: 2.4, base: 5000, slot: 0, kick: 0.06, scope: true },
  Pistol:  { auto: false, rateDiv: 2, range: 60,  falloff: 20,  spread: 0.01,  pellets: 1, reload: 1.2, base: 1500, slot: 1, kick: 0.02 },
  Melee:   { auto: false, rateDiv: 1, range: 2.6, falloff: 999, spread: 0,     pellets: 1, reload: 0,   base: 2000, slot: 2, kick: 0 }
};
const SLOT_NAMES = ['PRIMÁRIA', 'SECUNDÁRIA', 'CORPO A CORPO'];
// Balística: velocidade inicial (m/s) e arrasto (1/m). A bala perde velocidade conforme a distância percorrida
// (v = v0 · e^(−arrasto · distância)) e cai por gravidade. O dano também cai com a distância (falloff).
const BALLISTICS = {
  Rifle:   { speed: 860,  drag: 0.0016 },
  SMG:     { speed: 520,  drag: 0.0035 },
  Shotgun: { speed: 380,  drag: 0.012 },
  Sniper:  { speed: 1000, drag: 0.0009 },
  Pistol:  { speed: 360,  drag: 0.004 },
  Melee:   { speed: 0,    drag: 0 }
};
const BULLET_G = 9.8;
const typeRank = {};
const weapons = WEAPON_DATA.map(([name, type, damage, rate, mag, reserve, head], id) => {
  const info = TYPE_INFO[type];
  const rank = (typeRank[type] = (typeRank[type] ?? -1) + 1);
  return { id, name, type, damage, mag, reserve, head, ...info, interval: rate / info.rateDiv / 1000, price: info.base + rank * 700 };
});

/* ---------------- Cartas ---------------- */
// [nome, raridade, descrição, preço base, duração (s), efeito]
const CARD_DATA = [
  ['Passo Leve','Comum','+15% velocidade',5000,8,{speed:1.15}],['Combatente','Comum','+8% velocidade e corrida',6000,8,{speed:1.08,sprint:1.08}],['Maratonista','Comum','+20% corrida',6000,8,{sprint:1.2}],['Pena','Comum','-20% gravidade',7000,7,{gravity:.8}],['Surfista','Comum','+30% distância de slide',7000,7,{slide:1.3}],
  ['Sprinter','Incomum','+35% corrida',9000,7,{sprint:1.35}],['Bouncer','Incomum','+30% salto',9000,6,{jump:1.3}],['Controle Aéreo','Incomum','-15% gravidade',9500,7,{gravity:.85}],['Adrenalina','Incomum','+12% velocidade e corrida',10000,6,{speed:1.12,sprint:1.12}],['Parkour','Incomum','+18% salto e +15% slide',10000,7,{jump:1.18,slide:1.15}],
  ['Overdrive','Rara','+22% velocidade',14000,6,{speed:1.22}],['Slide Pro','Rara','+45% distância de slide',14000,6,{slide:1.45}],['Ninja','Rara','+10% velocidade e slide',15000,6,{speed:1.1,slide:1.1}],['Atleta','Rara','+12% corrida e salto',15000,7,{sprint:1.12,jump:1.12}],['Hyper','Rara','+15% velocidade e salto',16000,6,{speed:1.15,jump:1.15}],
  ['Impulso','Épica','+25% velocidade',22000,5,{speed:1.25}],['Baixa Gravidade','Épica','-35% gravidade',23000,6,{gravity:.65}],['Anti-Grav','Épica','-25% gravidade',23000,6,{gravity:.75}],['Salto Foguete','Lendária','+55% salto',35000,5,{jump:1.55}],['Blitz','Lendária','+10% velocidade, corrida e slide',40000,5,{speed:1.1,sprint:1.1,slide:1.1}]
];
// Cartas mais raras: efeito mais forte e recarga mais curta. A recarga começa quando o efeito termina.
const CARD_COOLDOWN = { 'Comum': 30, 'Incomum': 27, 'Rara': 24, 'Épica': 21, 'Lendária': 18 };
const cards = CARD_DATA.map(([name, rarity, desc, basePrice, duration, effect], id) => ({
  id, name, rarity, desc, duration, effect, cooldown: CARD_COOLDOWN[rarity], price: Math.round(basePrice * 0.4)
}));

/* ---------------- Utilidades de DOM ---------------- */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
let toastTimer = null;
function toast(text) {
  const t = $('#toast');
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 1700);
}

/* ---------------- Perfil salvo ---------------- */
const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* armazenamento indisponível */ }
  }
};
const DEFAULT_WEAPONS = [0, 10, 15, 22];   // VOLT-9, ZERO-5, BLAZE-4, DAGGER-1
const DEFAULT_LOADOUT = [0, 15, 22];
const DEFAULT_CARDS = [0, 1, 2];
const profile = {
  nick: store.get('nexusNick', 'Rookie'),
  credits: Number(store.get('nexusCredits', 0)) || 0,
  weapons: new Set([...DEFAULT_WEAPONS, ...asArray(store.get('nexusWeapons', []))]),
  cards: new Set([...DEFAULT_CARDS, ...asArray(store.get('nexusCards', []))]),
  equipped: asArray(store.get('nexusEquipped', DEFAULT_CARDS)),
  loadout: asArray(store.get('nexusLoadout', DEFAULT_LOADOUT)),
  stats: Object.assign({ kills: 0, deaths: 0, headshots: 0, matches: 0, wins: 0 }, store.get('nexusStats', {})),
  settings: Object.assign({ exposure: 1.1, quality: 'alta', sensitivity: 1, aim: 0, volume: 0.7, fov: 75, duration: 5, startTime: 'sorteio' }, store.get('nexusSettings', {}))
};
function asArray(v) { return Array.isArray(v) ? v : []; }
function sanitizeProfile() {
  const validW = id => Number.isInteger(id) && id >= 0 && id < weapons.length;
  const validC = id => Number.isInteger(id) && id >= 0 && id < cards.length;
  profile.nick = cleanNick(profile.nick);
  profile.credits = Math.max(0, Math.floor(profile.credits));
  profile.weapons = new Set([...profile.weapons].filter(validW));
  profile.cards = new Set([...profile.cards].filter(validC));
  let eq = [...new Set(profile.equipped.filter(id => validC(id) && profile.cards.has(id)))].slice(0, 3);
  for (const id of profile.cards) { if (eq.length >= 3) break; if (!eq.includes(id)) eq.push(id); }
  profile.equipped = eq;
  const st = profile.settings;
  st.exposure = THREE.MathUtils.clamp(Number(st.exposure) || 1.1, 0.5, 2.5);
  st.sensitivity = THREE.MathUtils.clamp(Number(st.sensitivity) || 1, 0.3, 3);
  if (st.quality !== 'alta' && st.quality !== 'baixa') st.quality = 'alta';
  profile.loadout = [0, 1, 2].map(slot => {
    const id = profile.loadout[slot];
    return validW(id) && profile.weapons.has(id) && weapons[id].slot === slot ? id : DEFAULT_LOADOUT[slot];
  });
}
function cleanNick(v) {
  const s = String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 16);
  return s || 'Rookie';
}
function saveProfile() {
  store.set('nexusNick', profile.nick);
  store.set('nexusCredits', profile.credits);
  store.set('nexusWeapons', [...profile.weapons]);
  store.set('nexusCards', [...profile.cards]);
  store.set('nexusEquipped', profile.equipped);
  store.set('nexusLoadout', profile.loadout);
  store.set('nexusStats', profile.stats);
  store.set('nexusSettings', profile.settings);
}
sanitizeProfile();
saveProfile();

/* ---------------- Menu e painéis ---------------- */
function refreshCredits() { $('#credits').textContent = profile.credits.toLocaleString('pt-BR'); }

// Ilustração da arma desenhada pelo próprio jogo (vista lateral, sem arquivos de imagem).
const iconCache = new Map();
function weaponIcon(w) {
  if (iconCache.has(w.id)) return iconCache.get(w.id);
  const c = document.createElement('canvas');
  c.width = 360; c.height = 130;
  const x = c.getContext('2d');
  const seed = w.id * 7 + w.name.length, accents = ['#a855f7', '#4da3ff', '#ff9a2e', '#4be0a0', '#ff5268'], accent = accents[seed % accents.length];
  const metal = () => { const g = x.createLinearGradient(0, 30, 0, 100); g.addColorStop(0, '#5b5478'); g.addColorStop(0.5, '#2a2440'); g.addColorStop(1, '#15101f'); return g; };
  const poly = (pts, fill) => {
    x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath();
    x.fillStyle = fill || metal(); x.fill(); x.lineWidth = 1.5; x.strokeStyle = 'rgba(200,170,255,.55)'; x.stroke();
  };
  const rect = (a, b, wd, h, fill) => poly([[a, b], [a + wd, b], [a + wd, b + h], [a, b + h]], fill);
  const lens = (a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, Math.PI * 2); x.fillStyle = accent; x.fill(); };
  x.shadowColor = accent; x.shadowBlur = 10;
  const t = w.type, n = w.name;
  if (t === 'Rifle') {
    rect(80, 52, 135, 20); rect(200, 56, 95, 7); rect(292, 53, 12, 13); rect(150, 48, 70, 28);
    poly([[20, 50], [82, 52], [82, 74], [40, 92], [20, 86]]); poly([[112, 72], [132, 72], [124, 100], [104, 100]]); poly([[150, 76], [176, 76], [184, 112], [160, 112]]);
    if (seed % 2) rect(112, 38, 52, 10); else rect(112, 44, 22, 6);
  } else if (t === 'SMG') {
    rect(90, 52, 100, 22); rect(188, 57, 52, 7); if (seed % 3 === 0) rect(236, 52, 56, 16);
    poly([[40, 54], [92, 54], [92, 61], [44, 63]]); poly([[40, 54], [44, 88], [50, 88], [48, 60]]);
    poly([[110, 74], [128, 74], [122, 102], [104, 102]]); poly([[148, 74], [166, 74], [166, 118], [150, 118]]); rect(110, 42, 50, 8);
  } else if (t === 'Shotgun') {
    rect(86, 52, 115, 20); rect(198, 54, 108, 8); rect(190, 66, 92, 8); rect(215, 60, 36, 16);
    poly([[18, 54], [88, 52], [88, 76], [36, 96], [18, 90]]); poly([[112, 72], [130, 72], [124, 98], [106, 98]]);
  } else if (t === 'Sniper') {
    rect(90, 54, 120, 18); rect(205, 58, 100, 6); rect(300, 55, 10, 12); rect(108, 34, 110, 12); lens(108, 40, 9); lens(218, 40, 7);
    rect(130, 46, 8, 8); rect(190, 46, 8, 8); poly([[14, 52], [92, 54], [92, 78], [50, 98], [14, 92]]); rect(140, 72, 18, 22);
    x.strokeStyle = '#8f86b0'; x.lineWidth = 3; x.beginPath(); x.moveTo(250, 64); x.lineTo(238, 100); x.moveTo(262, 64); x.lineTo(278, 100); x.stroke();
  } else if (t === 'Pistol') {
    rect(110, 46, 125, 22); poly([[118, 68], [196, 68], [200, 76], [150, 80], [116, 76]]); poly([[118, 72], [150, 72], [140, 108], [108, 108]]); rect(225, 42, 8, 5);
    x.beginPath(); x.arc(162, 82, 12, 0, Math.PI); x.lineWidth = 3; x.strokeStyle = '#8f86b0'; x.stroke();
  } else if (n.startsWith('AXE')) {
    rect(60, 60, 200, 8, '#6b4a2a'); poly([[210, 30], [270, 40], [270, 98], [210, 88], [225, 64]]);
  } else if (n.startsWith('KATANA')) {
    poly([[90, 58], [300, 48], [312, 54], [300, 60], [90, 64]]); rect(80, 50, 10, 22, accent); rect(30, 56, 52, 10, '#1b1428');
  } else if (n.startsWith('DAGGER')) {
    poly([[150, 52], [290, 62], [150, 76]]); rect(138, 46, 10, 36); rect(90, 56, 48, 16, '#1b1428');
  } else if (n.startsWith('HAMMER')) {
    rect(60, 60, 220, 9, '#6b4a2a'); rect(220, 34, 70, 58);
  } else {
    x.beginPath(); x.arc(200, 100, 80, Math.PI * 1.1, Math.PI * 1.75); x.lineWidth = 14; x.strokeStyle = '#6a6290'; x.stroke(); rect(70, 66, 70, 14, '#1b1428');
  }
  const url = c.toDataURL('image/png');
  iconCache.set(w.id, url);
  return url;
}
function itemCard({ tag, title, lines, button, onClick, highlight, img }) {
  const card = el('div', 'item' + (highlight ? ' highlight' : ''));
  if (img) card.append(Object.assign(el('img', 'gunimg'), { src: img, alt: title }));
  card.append(el('small', null, tag), el('h3', null, title));
  for (const line of lines) card.append(el('p', null, line));
  const b = el('button', null, button);
  b.onclick = onClick;
  card.append(b);
  return card;
}

// Linhas de ajustes, usadas no painel AJUSTES e no menu de pausa (compact = sem qualidade gráfica).
function buildSettings(compact) {
  const st = profile.settings;
  const wrap = el('div', 'item settings');
  const row = (label, input, note) => {
    const r = el('label', 'setrow');
    r.append(el('span', null, label), input);
    if (note) r.append(el('small', null, note));
    wrap.append(r);
  };
  const range = (min, max, step, key, fn) => {
    const i = Object.assign(el('input'), { type: 'range', min, max, step, value: st[key] });
    i.oninput = () => { st[key] = Number(i.value); fn?.(); saveProfile(); };
    return i;
  };
  row('SENSIBILIDADE DO MOUSE', range(0.3, 3, 0.05, 'sensitivity'));
  const aim = el('select');
  for (const [v, t] of [[0, 'DESLIGADA'], [1, 'LEVE — puxa a mira de leve'], [2, 'FORTE — gruda no alvo ao mirar'], [3, 'AIMBOT — trava na cabeça do inimigo']]) {
    const o = el('option', null, t); o.value = v; o.selected = Number(st.aim) === v; aim.append(o);
  }
  aim.onchange = () => { st.aim = Number(aim.value); saveProfile(); };
  row('ASSISTÊNCIA DE MIRA', aim, 'Vale contra os bots (modo solo). Em partidas online futuras será desligada.');
  row('VOLUME', range(0, 1, 0.05, 'volume', () => { if (audio.master) audio.master.gain.value = st.volume; }));
  row('CAMPO DE VISÃO (FOV)', range(60, 110, 1, 'fov'));
  row('BRILHO', range(0.5, 2.5, 0.05, 'exposure', () => { if (renderer) renderer.toneMappingExposure = st.exposure; }), compact ? '' : 'A noite é escura de propósito. Aumente se estiver escuro demais no seu monitor.');
  if (!compact) {
    const q = el('select');
    for (const [v, t] of [['alta', 'ALTA — sombras de todas as lâmpadas + brilho (bloom)'], ['baixa', 'BAIXA — só sombra da lua, sem bloom (PCs fracos)']]) {
      const o = el('option', null, t); o.value = v; o.selected = st.quality === v; q.append(o);
    }
    q.onchange = () => { st.quality = q.value; saveProfile(); if (renderer) toast('RECARREGUE A PÁGINA PARA APLICAR'); };
    row('QUALIDADE GRÁFICA', q, renderer ? 'Mudanças de qualidade valem depois de recarregar a página.' : '');
  }
  return wrap;
}
function showPanel(name) {
  $('#menu').classList.add('hidden');
  $('#panel').classList.remove('hidden');
  $('#panelTitle').textContent = { arsenal: 'ARSENAL', cards: 'CARTAS TÁTICAS', profile: 'PERFIL', settings: 'AJUSTES' }[name];
  const root = $('#panelContent');
  root.replaceChildren();

  if (name === 'arsenal') {
    root.append(el('p', 'panelnote', 'Equipe uma arma por slot: primária, secundária e corpo a corpo. Na partida, troque com Q ou com a roda do mouse.'));
    const grid = el('div', 'itemgrid');
    for (const w of weapons) {
      const owned = profile.weapons.has(w.id);
      const equipped = profile.loadout[w.slot] === w.id;
      const stats = w.type === 'Melee'
        ? [`${w.damage} de dano · alcance curto`]
        : [`${w.damage} DMG${w.pellets > 1 ? ` × ${w.pellets} projéteis` : ''} · ${Math.round(60 / w.interval)} RPM`, `${w.mag} no pente · ${w.auto ? 'automática' : 'semiautomática'}`];
      grid.append(itemCard({
        tag: `${w.type.toUpperCase()} · ${SLOT_NAMES[w.slot]}`,
        title: w.name,
        img: weaponIcon(w),
        lines: stats,
        highlight: equipped,
        button: owned ? (equipped ? 'EQUIPADA' : 'EQUIPAR') : `DESBLOQUEAR · ${w.price.toLocaleString('pt-BR')} LC`,
        onClick: () => {
          if (owned) {
            profile.loadout[w.slot] = w.id;
          } else if (profile.credits >= w.price) {
            profile.credits -= w.price;
            profile.weapons.add(w.id);
            toast(`${w.name} DESBLOQUEADA`);
          } else {
            return toast('CRÉDITOS INSUFICIENTES');
          }
          saveProfile(); refreshCredits(); showPanel(name);
        }
      }));
    }
    root.append(grid);
  } else if (name === 'cards') {
    root.append(el('p', 'panelnote', `Até 3 cartas equipadas (${profile.equipped.length}/3). Ative com as teclas 1, 2 e 3 na partida. A recarga começa quando o efeito acaba.`));
    const grid = el('div', 'itemgrid');
    for (const c of cards) {
      const owned = profile.cards.has(c.id);
      const slot = profile.equipped.indexOf(c.id);
      grid.append(itemCard({
        tag: `${c.rarity.toUpperCase()} · ${c.duration}s ATIVA / ${c.cooldown}s RECARGA`,
        title: c.name,
        lines: [c.desc],
        highlight: slot >= 0,
        button: owned ? (slot >= 0 ? `REMOVER (TECLA ${slot + 1})` : 'EQUIPAR') : `DESBLOQUEAR · ${c.price.toLocaleString('pt-BR')} LC`,
        onClick: () => {
          if (!owned) {
            if (profile.credits < c.price) return toast('CRÉDITOS INSUFICIENTES');
            profile.credits -= c.price;
            profile.cards.add(c.id);
            toast(`${c.name.toUpperCase()} DESBLOQUEADA`);
          } else if (slot >= 0) {
            profile.equipped.splice(slot, 1);
          } else if (profile.equipped.length < 3) {
            profile.equipped.push(c.id);
          } else {
            const removed = profile.equipped.shift();
            profile.equipped.push(c.id);
            toast(`${cards[removed].name.toUpperCase()} SUBSTITUÍDA`);
          }
          saveProfile(); refreshCredits(); showPanel(name);
        }
      }));
    }
    root.append(grid);
  } else if (name === 'settings') {
    root.append(buildSettings(false));
  } else {
    const s = profile.stats;
    const kd = s.deaths ? (s.kills / s.deaths).toFixed(2) : s.kills.toFixed(2);
    const card = el('div', 'item profilecard');
    card.append(
      el('h3', null, profile.nick),
      el('p', null, `Lexus Credits: ${profile.credits.toLocaleString('pt-BR')}`),
      el('p', null, `Partidas: ${s.matches} · Vitórias: ${s.wins}`),
      el('p', null, `Eliminações: ${s.kills} · Mortes: ${s.deaths} · K/D: ${kd}`),
      el('p', null, `Headshots: ${s.headshots}`),
      el('p', null, `Armas desbloqueadas: ${profile.weapons.size}/${weapons.length}`),
      el('p', null, `Cartas desbloqueadas: ${profile.cards.size}/${cards.length}`),
      el('p', null, `Equipamento: ${profile.loadout.map(id => weapons[id].name).join(' · ')}`),
      el('p', 'muted', 'Progresso salvo neste navegador.')
    );
    root.append(card);
  }
}

$$('button[data-panel]').forEach(b => (b.onclick = () => showPanel(b.dataset.panel)));
$('#back').onclick = () => { $('#panel').classList.add('hidden'); $('#menu').classList.remove('hidden'); refreshCredits(); };
$('#nickname').value = profile.nick;
$('#nickname').addEventListener('change', e => { profile.nick = cleanNick(e.target.value); e.target.value = profile.nick; saveProfile(); });
refreshCredits();

/* ============================================================
   MUNDO 3D
   ============================================================ */
let scene, camera, renderer, clock, player, gunHolder, gunModel, muzzle, muzzleFlash, flashLight;
const raycaster = new THREE.Raycaster();
const losRay = new THREE.Raycaster();
const colliderMeshes = [];
const colliderBoxes = [];
let bots = [];
let fx = [];
const keys = {};
let M = null; // estado da partida atual

const TEAM_COLOR = { blue: 0x3d8bff, red: 0xd34b5a };
const VISOR_COLOR = { blue: 0xa855f7, red: 0xff9a3c };
const TRACER_COLOR = { blue: 0x7fe9ff, red: 0xff7a6a, player: 0xffffff };
const sharedGeo = {
  spark: new THREE.SphereGeometry(0.05, 6, 4),
  flash: new THREE.PlaneGeometry(0.22, 0.22)
};
const sharedMat = {
  gunMetal: new THREE.MeshStandardMaterial({ color: 0x253c50, metalness: 0.8, roughness: 0.3 }),
  gunDark: new THREE.MeshStandardMaterial({ color: 0x131c27, metalness: 0.5, roughness: 0.55 }),
  gunBarrel: new THREE.MeshStandardMaterial({ color: 0x91b9c6, metalness: 0.9, roughness: 0.25 }),
  blade: new THREE.MeshStandardMaterial({ color: 0xcfe6f0, metalness: 0.95, roughness: 0.18 }),
  accent: new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0xa855f7, emissiveIntensity: 1.3 }),
  botGun: new THREE.MeshStandardMaterial({ color: 0x1b2633, metalness: 0.6, roughness: 0.4 }),
  flash: new THREE.MeshBasicMaterial({ color: 0xbffcff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
};

/* ---------------- Constantes visuais e de combate da 1.2.0 ---------------- */
const bxg = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyg = (r, h, seg = 12) => new THREE.CylinderGeometry(r, r, h, seg);
// Geometrias compartilhadas por personagens, destroços e cenário (criadas uma vez só).
const CG = {
  hips: bxg(0.42, 0.2, 0.26), torso: bxg(0.46, 0.6, 0.28), collar: bxg(0.22, 0.06, 0.2), belt: bxg(0.44, 0.09, 0.29),
  pouch: bxg(0.08, 0.11, 0.06), pocket: bxg(0.1, 0.1, 0.02), patch: bxg(0.07, 0.05, 0.02), vest: bxg(0.5, 0.44, 0.31),
  backpack: bxg(0.34, 0.42, 0.16), neck: cyg(0.05, 0.1, 10), upperArm: bxg(0.14, 0.32, 0.14), forearm: bxg(0.13, 0.3, 0.13),
  hand: bxg(0.12, 0.1, 0.11), thigh: bxg(0.17, 0.44, 0.18), shin: bxg(0.15, 0.42, 0.16), boot: bxg(0.17, 0.12, 0.27), sole: bxg(0.18, 0.04, 0.28),
  skull: new THREE.SphereGeometry(0.135, 14, 10), nose: bxg(0.03, 0.05, 0.03), eye: bxg(0.035, 0.022, 0.02), mouth: bxg(0.06, 0.012, 0.012),
  hairCap: new THREE.SphereGeometry(0.143, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), beard: bxg(0.13, 0.08, 0.09),
  helmet: new THREE.SphereGeometry(0.168, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), visor: bxg(0.3, 0.05, 0.1),
  capCrown: cyg(0.14, 0.1, 12), capBrim: cyg(0.2, 0.014, 14), bandana: bxg(0.29, 0.07, 0.29),
  gunBody: bxg(0.09, 0.11, 0.55), gunMag: bxg(0.06, 0.16, 0.05), gunStock: bxg(0.07, 0.12, 0.2),
  shard: bxg(0.05, 0.008, 0.035), streak: bxg(0.025, 0.025, 0.9), decal: new THREE.CircleGeometry(0.045, 10)
};
const CM = {
  dark: new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.4 }),
  glass: new THREE.MeshStandardMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0.1, emissive: 0x23587a, emissiveIntensity: 0.35, depthWrite: false }),
  pane: new THREE.MeshStandardMaterial({ color: 0x9fd6ff, transparent: true, opacity: 0.2, roughness: 0.04, depthWrite: false }),
  wood: new THREE.MeshStandardMaterial({ color: 0x5b452f, roughness: 0.9 }),
  streak: new THREE.MeshBasicMaterial({ color: 0xfff1b0, transparent: true, opacity: 0.9 }),
  roof: null
};
// Cores de equipe: emblema no peito, visor do capacete e tecido da bandana.
const TEAM_MAT = {};
for (const t of ['blue', 'red']) {
  TEAM_MAT[t] = {
    patch: new THREE.MeshStandardMaterial({ color: TEAM_COLOR[t], emissive: TEAM_COLOR[t], emissiveIntensity: 0.9 }),
    visor: new THREE.MeshStandardMaterial({ color: VISOR_COLOR[t], emissive: VISOR_COLOR[t], emissiveIntensity: 1.2 }),
    cloth: new THREE.MeshStandardMaterial({ color: TEAM_COLOR[t], roughness: 0.8 })
  };
}
// Aparências sorteadas para cada bot: pele, cabelo, uniforme (camuflagem ou cor sólida), colete, capacete...
const SKIN_TONES = ['#f0c6a0', '#d9a77d', '#b8835f', '#8d5d40', '#5c3b28'];
const HAIR_TONES = ['#17130f', '#3b2a1c', '#7a5230', '#c9a466', '#2a2a2a', '#8b8b8b'];
const UNIFORMS = [{ camo: 'woodland' }, { camo: 'desert' }, { camo: 'urban' }, { color: '#4d5a3a' }, { color: '#262a2e' }, { color: '#7d6c4f' }];
const HEADGEAR = ['helmet', 'helmet', 'cap', 'bandana', 'none'];
const HAIR_STYLES = ['short', 'buzz', 'bald', 'beard'];
const BOOT_TONES = ['#2a2118', '#1b1b1b', '#4a3a28'];
const VEST_TONES = ['#1d2226', '#3a3f2c', '#4a4536'];
const HELMET_TONES = ['#2f3731', '#5a5f4c', '#3a3a3a', '#6e6250'];
const pickOne = a => a[Math.floor(Math.random() * a.length)];
function randomLook() {
  return {
    skin: pickOne(SKIN_TONES), hair: pickOne(HAIR_TONES), hairStyle: pickOne(HAIR_STYLES),
    uniform: pickOne(UNIFORMS), pants: pickOne(UNIFORMS), boots: pickOne(BOOT_TONES), head: pickOne(HEADGEAR),
    vest: Math.random() < 0.65, backpack: Math.random() < 0.3, gloves: Math.random() < 0.4,
    vestColor: pickOne(VEST_TONES), helmetColor: pickOne(HELMET_TONES)
  };
}
const DUMMY_LOOK = {
  skin: '#d9a77d', hair: '#3b2a1c', hairStyle: 'short', uniform: { color: '#c87b3a' }, pants: { color: '#a85f2c' },
  boots: '#2a2118', head: 'none', vest: false, backpack: false, gloves: false, vestColor: '#4a3f30', helmetColor: '#6e6250'
};
CG.band = bxg(0.155, 0.06, 0.155);
CM.decal = new THREE.MeshBasicMaterial({ color: 0x0a0a0a, transparent: true, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
// Dificuldades dos bots (só no TDM). Treinamento ignora.
const DIFFS = {
  iniciante:     { label: 'INICIANTE',     speed: 1.4, acc: 0.2,  accMax: 0.35, accDist: 0.012, movePen: 0.05, dmg: [5, 8],   fire: [1.2, 2.0],  react: 0.9,  range: 22, head: 0,    cards: false, noStrafe: true, strafeT: [2, 3] },
  facil:         { label: 'FÁCIL',         speed: 3.3, acc: 0.4,  accMax: 0.5,  accDist: 0.012, movePen: 0.1,  dmg: [9, 13],  fire: [0.8, 1.3],  react: 0.5,  range: 30, head: 0.03, cards: false, strafeT: [1, 2.5] },
  intermediario: { label: 'INTERMEDIÁRIO', speed: 3.6, acc: 0.65, accMax: 0.62, accDist: 0.013, movePen: 0.12, dmg: [16, 22], fire: [0.6, 1.0],  react: 0.35, range: 38, head: 0.08, cards: false, strafeT: [1, 2.5] },
  dificil:       { label: 'DIFÍCIL',       speed: 3.9, acc: 0.75, accMax: 0.72, accDist: 0.01,  movePen: 0.1,  dmg: [17, 24], fire: [0.45, 0.8], react: 0.25, range: 44, head: 0.15, cards: true,  strafeT: [0.6, 1.4] },
  intenso:       { label: 'INTENSO',       speed: 4.5, acc: 0.95, accMax: 0.92, accDist: 0.005, movePen: 0.04, dmg: [20, 28], fire: [0.11, 0.28], react: 0.12, range: 55, head: 0.35, cards: true,  counter: true, strafeT: [0.3, 0.8] }
};
// Celular/tablet: controles de toque, e na primeira vez qualidade baixa + assistência de mira leve.
const TOUCH = (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window;
document.body.classList.toggle('touch', TOUCH);
if (TOUCH && !profile.settings.touchInit) { profile.settings.touchInit = true; profile.settings.quality = 'baixa'; profile.settings.aim = 1; saveProfile(); }
if (DIFFS[profile.settings.difficulty]) $('#difficulty').value = profile.settings.difficulty;
if (DURATIONS.includes(Number(profile.settings.duration))) $('#duration').value = String(profile.settings.duration);
if (profile.settings.startTime === 'sorteio' || START_TIMES[profile.settings.startTime] !== undefined) $('#startTime').value = profile.settings.startTime;
if (profile.settings.map === 'sorteio' || ['vila', 'industrial', 'ruinas'].includes(profile.settings.map)) $('#map').value = profile.settings.map;
// Construções (retângulos x0,x1,z0,z1): usadas para saber se um som acontece em local fechado (eco).
const BUILDINGS = [];
function insideBuilding(x, z) { return BUILDINGS.some(b => x > b[0] && x < b[1] && z > b[2] && z < b[3]); }
// Áudio sintetizado (WebAudio, sem arquivos). Reverb por convolução: tiros em locais fechados ecoam.
const audio = {
  ctx: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      const c = this.ctx = new AC();
      this.master = c.createGain(); this.master.gain.value = profile.settings.volume; this.master.connect(c.destination);
      const n = Math.floor(c.sampleRate * 1.8), ir = c.createBuffer(2, n, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.8); }
      this.verb = c.createConvolver(); this.verb.buffer = ir; this.verb.connect(this.master);
      const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), nd = nb.getChannelData(0);
      for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
      this.noise = nb;
    } catch { this.ctx = null; }
  },
  out(pos, vol, wet) {
    const c = this.ctx, g = c.createGain();
    g.gain.value = vol;
    let tail = g;
    if (pos && c.createStereoPanner) {
      const dx = pos.x - player.position.x, dz = pos.z - player.position.z, d = Math.hypot(dx, dz) || 1;
      const p = c.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, (dx * Math.cos(player.rotation.y) - dz * Math.sin(player.rotation.y)) / d));
      g.connect(p); tail = p;
    }
    tail.connect(this.master);
    if (wet > 0) { const w = c.createGain(); w.gain.value = wet; tail.connect(w); w.connect(this.verb); }
    return g;
  },
  burst(dest, t0, dur, freq, q, gain, type = 'lowpass') {
    const c = this.ctx, s = c.createBufferSource();
    s.buffer = this.noise; s.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const e = c.createGain(); e.gain.setValueAtTime(gain, t0); e.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    s.connect(f); f.connect(e); e.connect(dest);
    s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.02);
  },
  shot(type, pos) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const d = pos ? Math.hypot(pos.x - player.position.x, pos.z - player.position.z) : 0;
    const vol = 1 / (1 + d * 0.07);
    if (vol < 0.03) return;
    const inS = pos ? insideBuilding(pos.x, pos.z) : insideBuilding(player.position.x, player.position.z);
    const inL = insideBuilding(player.position.x, player.position.z);
    const wet = inS && inL ? 1.3 : (inS || inL) ? 0.7 : 0.12;
    const big = type === 'Shotgun' || type === 'Sniper';
    const o = this.out(pos, vol * (big ? 1 : 0.8), wet);
    this.burst(o, t, big ? 0.28 : 0.16, big ? 1800 : 3200, 0.7, 1);
    const osc = c.createOscillator(), g = c.createGain();
    osc.frequency.setValueAtTime(big ? 140 : 190, t); osc.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    g.gain.setValueAtTime(0.8, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g); g.connect(o); osc.start(t); osc.stop(t + 0.16);
  },
  step(pos, vol) {
    if (!this.ctx) return;
    const at = pos || player.position;
    const d = pos ? Math.hypot(pos.x - player.position.x, pos.z - player.position.z) : 0;
    const v = vol / (1 + d * 0.35);
    if (v < 0.04) return;
    const inside = insideBuilding(at.x, at.z);
    this.burst(this.out(pos, v, inside ? 0.25 : 0.03), this.ctx.currentTime, 0.07, inside ? 600 : 900, 1.2, 0.9);
  },
  glass(pos) {
    if (!this.ctx) return;
    const d = Math.hypot(pos.x - player.position.x, pos.z - player.position.z);
    const o = this.out(pos, 1 / (1 + d * 0.1), insideBuilding(pos.x, pos.z) ? 0.5 : 0.1), t = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) this.burst(o, t + i * 0.05 + Math.random() * 0.04, 0.18, 5000, 0.8, 0.7, 'highpass');
  }
};
// Estado de jogo: placar do Tab, corpos caídos, projéteis em voo e controles de cadência da HUD.
const roster = new Map();          // nome -> { name, team, k, d }
const corpses = [];                // bots caídos (somem após alguns segundos)
const bullets = [];                // projéteis em voo
const _rc = new THREE.Raycaster(); // raycast dos projéteis (separado do raycast de disparo)
let crossGap = -1, radarT = 0, sbT = 0;

/* ---------------- Texturas procedurais (sem downloads) ---------------- */
function canvasTexture(size, draw, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function speckle(ctx, size, count, light, dark, maxSize = 2) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? light : dark;
    const s = 0.5 + Math.random() * maxSize;
    ctx.fillRect(Math.random() * size, Math.random() * size, s, s);
  }
}
function blotches(ctx, size, count, color) {
  for (let i = 0; i < count; i++) {
    const x = Math.random() * size, y = Math.random() * size, r = 20 + Math.random() * 90;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
const TEX = {};
function buildTextures() {
  // Piso: placas de concreto de 4 m com juntas, manchas e granulado.
  TEX.floor = canvasTexture(512, (ctx, s) => {
    ctx.fillStyle = '#5b636b'; ctx.fillRect(0, 0, s, s);
    blotches(ctx, s, 26, 'rgba(20,24,28,0.16)');
    blotches(ctx, s, 14, 'rgba(160,170,180,0.08)');
    speckle(ctx, s, 14000, 'rgba(255,255,255,0.07)', 'rgba(0,0,0,0.13)');
    ctx.strokeStyle = 'rgba(15,18,22,0.75)'; ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, s - 3, s - 3);
    ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 1;
    ctx.strokeRect(4, 4, s - 8, s - 8);
  }, 25, 25);
  // Paredes: painéis metálicos com emendas e rebites.
  TEX.panel = canvasTexture(512, (ctx, s) => {
    ctx.fillStyle = '#6f7a85'; ctx.fillRect(0, 0, s, s);
    blotches(ctx, s, 18, 'rgba(20,25,30,0.18)');
    speckle(ctx, s, 9000, 'rgba(255,255,255,0.05)', 'rgba(0,0,0,0.1)', 1.5);
    for (let i = 0; i <= 2; i++) {
      const x = (i * s) / 2;
      ctx.fillStyle = 'rgba(10,12,15,0.7)'; ctx.fillRect(x - 2, 0, 4, s);
      ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(x + 2, 0, 1, s);
    }
    ctx.fillStyle = 'rgba(10,12,15,0.6)'; ctx.fillRect(0, s / 2 - 2, s, 4);
    ctx.fillStyle = 'rgba(15,18,22,0.8)';
    for (let x = 16; x < s; x += s / 2) for (let y = 16; y < s; y += s / 4) {
      ctx.beginPath(); ctx.arc(x, y, 3, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(x + s / 2 - 32, y, 3, 0, 6.29); ctx.fill();
    }
    // Sujeira escorrendo da parte de cima.
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * s, h = 30 + Math.random() * 160;
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(10,10,10,0.18)'); g.addColorStop(1, 'rgba(10,10,10,0)');
      ctx.fillStyle = g; ctx.fillRect(x, 0, 2 + Math.random() * 6, h);
    }
  });
  // Faixa de alerta amarela e preta (bordas de caixas e portas).
  TEX.hazard = canvasTexture(128, (ctx, s) => {
    ctx.fillStyle = '#c9a227'; ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#16181b';
    for (let i = -s; i < s * 2; i += 32) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 16, 0); ctx.lineTo(i + 16 - s, s); ctx.lineTo(i - s, s); ctx.fill(); }
    speckle(ctx, s, 1500, 'rgba(255,255,255,0.08)', 'rgba(0,0,0,0.25)', 1.5);
  });
  // Camuflagem em três paletas (mata, deserto, urbano) para os uniformes.
  const camo = (base, blobs) => canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, s, s);
    for (const [col, n] of blobs) for (let i = 0; i < n; i++) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(Math.random() * s, Math.random() * s, 14 + Math.random() * 34, 10 + Math.random() * 22, Math.random() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    speckle(ctx, s, 800, 'rgba(255,255,255,0.05)', 'rgba(0,0,0,0.15)', 1.2);
  });
  TEX.camo = {
    woodland: camo('#4b5a33', [['#2e3b22', 14], ['#6e6a3c', 10], ['#3a2f22', 8]]),
    desert: camo('#a58d63', [['#7d6a4a', 12], ['#c6b38a', 10], ['#8c6f4f', 6]]),
    urban: camo('#5a636c', [['#3b434c', 12], ['#7b858f', 10], ['#2b3138', 6]])
  };
  // Tijolo (casas) e telha de metal ondulada (telhados).
  TEX.brick = canvasTexture(512, (ctx, s) => {
    ctx.fillStyle = '#6b4a3a'; ctx.fillRect(0, 0, s, s);
    const bw = 64, bh = 24;
    for (let row = 0; row * bh < s; row++) {
      const off = row % 2 ? bw / 2 : 0;
      for (let x = -bw; x < s + bw; x += bw) {
        const tone = 120 + Math.random() * 40;
        ctx.fillStyle = `rgb(${tone + 30},${tone - 20},${tone - 40})`;
        ctx.fillRect(x + off + 2, row * bh + 2, bw - 4, bh - 4);
      }
    }
    speckle(ctx, s, 3000, 'rgba(255,255,255,0.06)', 'rgba(0,0,0,0.2)', 2);
    blotches(ctx, s, 10, 'rgba(30,25,20,0.12)');
  });
  TEX.roof = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#7d8790'; ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 16) {
      const g = ctx.createLinearGradient(x, 0, x + 16, 0);
      g.addColorStop(0, 'rgba(0,0,0,0.25)'); g.addColorStop(0.5, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0.25)');
      ctx.fillStyle = g; ctx.fillRect(x, 0, 16, s);
    }
    speckle(ctx, s, 1200, 'rgba(255,255,255,0.06)', 'rgba(0,0,0,0.18)', 1.5);
  }, 2, 2);
}

/* ---------------- Mundo ---------------- */
let composer = null;
const botFlashPool = [];
let flashlight = null;

/* ---------------- Mapas ---------------- */
function buildBoundary() {
  const outer = 0x8c98a4;
  block(-29, 2, 0, 2, 4, 62, outer);
  block(29, 2, 0, 2, 4, 62, outer);
  block(0, 2, -30, 56, 4, 2, outer);
  block(0, 2, 30, 56, 4, 2, outer);
}
function corrMat(color, w, h) {
  const t = TEX.roof.clone();
  t.repeat.set(Math.max(1, Math.round(w / 1.2)), Math.max(1, Math.round(h / 1.2)));
  t.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ map: t, color, roughness: 0.55, metalness: 0.6 });
}
const CONTAINER_COLORS = [0xb5482f, 0x2f5f9a, 0x3f7a4a, 0xc9962c, 0x7b3a6e, 0x8a8f96];
function container(x, z, axis, ci, layer = 0) {
  const L = 6, W = 2.4, H = 2.6;
  solid(x, H / 2 + layer * H, z, axis === 'x' ? L : W, H, axis === 'x' ? W : L, corrMat(CONTAINER_COLORS[ci % CONTAINER_COLORS.length], L, H), true);
}
function fuelTank(x, z) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 3.2, 20), corrMat(0x9aa0a6, 4, 3));
  m.position.set(x, 1.6, z); m.castShadow = true; m.receiveShadow = true;
  propCollider(m);
}
function mulberry(a) {
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Ruína: quatro paredes de alturas diferentes, cada uma com um grande buraco, sem telhado.
function ruin(cx, cz, w, d, H) {
  const rnd = mulberry(Math.floor(cx * 31 + cz * 17 + 1000));
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
  const mat = brickMaterial(w + d, H);
  const faces = [
    { axis: 'x', fixed: z1 - WALL_T / 2, from: x0, to: x1 }, { axis: 'x', fixed: z0 + WALL_T / 2, from: x0, to: x1 },
    { axis: 'z', fixed: x1 - WALL_T / 2, from: z0 + WALL_T, to: z1 - WALL_T }, { axis: 'z', fixed: x0 + WALL_T / 2, from: z0 + WALL_T, to: z1 - WALL_T }
  ];
  for (const f of faces) {
    const L = f.to - f.from, h = H * (0.55 + rnd() * 0.45), gw = 3 + rnd() * 1.2, gc = f.from + L * (0.3 + rnd() * 0.4);
    wallRun(f.axis, f.fixed, f.from, f.to, h, [{ a: gc - gw / 2, b: gc + gw / 2, y0: 0, y1: h }], mat);
  }
}
function buildIndustrial() {
  buildBoundary();
  for (const [x, z, dz] of [[-12, 25.5, -1], [12, 25.5, -1], [-12, -25.5, 1], [12, -25.5, 1]]) lampPost(x, z, 0, dz);
  lampPost(-26, 0, 1, 0); lampPost(26, 0, -1, 0);
  // Galpão central com duas portas (atravessa de norte a sul).
  house(0, 0, 18, 12, 5.5, { door: '+z', door2: '-z', windows: { '-x': 2, '+x': 2 } });
  for (const x of [-4.5, 4.5]) addLamp({ x, y: 5.3, z: 0, type: 'point', color: 0xffd9a8, intensity: 12, distance: 10, size: [0.7, 0.05, 0.7], offset: [0, -0.2, 0] });
  // Contêineres empilhados e soltos.
  const cs = [[-18, -14, 'x', 0], [-18, -9.5, 'x', 1], [18, 14, 'x', 2], [18, 9.5, 'x', 3], [-7, -17, 'z', 4], [7, 17, 'z', 5], [22, -4, 'z', 1], [-22, 4, 'z', 0]];
  for (const [x, z, a, ci] of cs) container(x, z, a, ci);
  container(-18, -14, 'x', 3, 1); container(18, 14, 'x', 4, 1);
  fuelTank(12, -6); fuelTank(-12, 6);
  const K = propKit();
  for (const [x, z, a, l] of [[-8, -9, 'x', 4], [8, 9, 'x', 4], [-4, 20, 'x', 4], [4, -20, 'x', 4]]) K.sandbags(x, z, a, l);
  K.barrel(14, -23, true); K.barrel(-14, 23, true);
  K.barrier(0, -22, 'x'); K.barrier(0, 22, 'x');
  K.barrel(-3, -9, false); K.barrel(3, 9, false);
  for (const [x, z, n] of [[-14, -4, 5], [14, 4, 5], [0, -12, 4], [0, 12, 4]]) K.debris(x, z, n);
}
function buildRuinas() {
  buildBoundary();
  lampPost(-12, 25.5, 0, -1); lampPost(12, 25.5, 0, -1, true); lampPost(-12, -25.5, 0, 1, true); lampPost(12, -25.5, 0, 1);
  ruin(-12, -12, 14, 10, 4.5); ruin(13, -11, 10, 8, 4); ruin(-14, 10, 10, 8, 4); ruin(12, 12, 14, 10, 4.5); ruin(0, 0, 8, 8, 3.5);
  house(-24, -1, 6, 5, 3, { door: '+x', windows: { '-x': 1 } });
  house(24, 1, 6, 5, 3, { door: '-x', windows: { '+x': 1 } });
  crate(-12, -12, 1.6, 1.2); crate(12, 12, 1.6, 1.2);
  // Carcaça de tanque.
  const olive = new THREE.MeshStandardMaterial({ color: 0x3f4d3b, roughness: 0.55, metalness: 0.6 });
  solid(0, 0.7, -19, 5.5, 1.4, 3.2, olive, true); solid(-0.3, 1.75, -19, 2.4, 0.7, 2.2, olive, true); solid(2.2, 1.9, -19, 3, 0.22, 0.22, olive, true);
  const rub = new THREE.MeshStandardMaterial({ color: 0x6b6560, roughness: 1 });
  for (const [x, z, sx, sy, sz] of [[-3, -8, 1.6, 1.0, 1.2], [4, 6, 1.4, 0.9, 1.8], [-8, 3, 1.2, 1.2, 1.2], [9, -3, 1.8, 0.8, 1.2], [-20, 18, 1.6, 1.0, 1.4], [20, -18, 1.6, 1.0, 1.4], [2, -5.6, 1.2, 0.8, 1.0], [-3, 8, 1.4, 1.0, 1.0], [-24, -14, 2, 1, 1.4], [24, 14, 2, 1, 1.4]]) solid(x, sy / 2, z, sx, sy, sz, rub, true);
  const K = propKit();
  for (const [x, z, a, l] of [[-4, -11, 'x', 4], [4, 11, 'x', 4], [-22, 8, 'z', 4], [22, -8, 'z', 4]]) K.sandbags(x, z, a, l);
  K.barrel(-18, 22, true); K.barrel(18, -22, true); K.barrel(0, 6.5, true);
  K.wreck(-6, 19); K.wreck(9, -23);
  for (const [x, z, n] of [[-12, -12, 8], [13, -11, 6], [-14, 10, 6], [12, 12, 8], [0, 0, 5]]) K.debris(x, z, n);
}
const MAPS = {
  vila: { name: 'VILA EM GUERRA', build: buildArena, fog: 0x0b0818, density: 0.014, floor: 0xffffff },
  industrial: { name: 'PÁTIO INDUSTRIAL', build: buildIndustrial, fog: 0x0a0e1c, density: 0.015, floor: 0x9aa4b4 },
  ruinas: { name: 'CIDADE EM RUÍNAS', build: buildRuinas, fog: 0x15101a, density: 0.017, floor: 0x948b7e }
};
let currentMap = null, pendingMap = 'vila', floorMesh = null;
const mapObjs = [];
// Monta o mapa escolhido (remove o anterior): colisão, lâmpadas, fogo, navegação dos bots e atmosfera.
function loadMap(key) {
  if (currentMap === key) return;
  const def = MAPS[key];
  for (const o of mapObjs) scene.remove(o);
  mapObjs.length = 0;
  colliderMeshes.length = 0; colliderBoxes.length = 0; lamps.length = 0; fires.length = 0; BUILDINGS.length = 0;
  const before = new Set(scene.children);
  def.build();
  for (const o of scene.children) if (!before.has(o)) mapObjs.push(o);
  buildNav();
  ENVC.mapFog.setHex(def.fog);
  ENV.density = def.density;
  floorMesh.material.color.setHex(def.floor);
  currentMap = key;
}
function chooseMap() {
  const v = $('#map').value;
  profile.settings.map = v;
  if (MAPS[v]) return v;
  const keys = Object.keys(MAPS).filter(k => k !== currentMap);
  return keys[Math.floor(Math.random() * keys.length)];
}
// Poeira flutuando no ar: dá profundidade à luz dos postes e lâmpadas.
let dust = null;
function addDust() {
  const n = 260, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 56; pos[i * 3 + 1] = 0.3 + Math.random() * 5; pos[i * 3 + 2] = (Math.random() - 0.5) * 58; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  dust = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xd8ccff, size: 0.06, transparent: true, opacity: 0.45, depthWrite: false, sizeAttenuation: true }));
  dust.frustumCulled = false;
  scene.add(dust);
}
function updateDust(dt) {
  const attr = dust && dust.geometry.attributes && dust.geometry.attributes.position;
  if (!attr) return;
  const a = attr.array, t = performance.now() / 1000;
  for (let i = 0; i < a.length; i += 3) {
    a[i] += Math.sin(t * 0.3 + i) * 0.15 * dt; a[i + 1] += Math.cos(t * 0.2 + i * 0.7) * 0.08 * dt; a[i + 2] += 0.12 * dt;
    if (a[i + 2] > 29) a[i + 2] = -29;
  }
  attr.needsUpdate = true;
}

function initWorld() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05030c);
  scene.fog = new THREE.FogExp2(0x0b0818, 0.014);

  camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 250);
  player = new THREE.Group();
  scene.add(player);
  player.add(camera);
  camera.position.set(0, EYE_HEIGHT, 0);
  camera.rotation.order = 'YXZ';

  const high = profile.settings.quality === 'alta';
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, high ? 1.8 : 1));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = profile.settings.exposure;
  $('#game').prepend(renderer.domElement);
  $('#game').classList.toggle('grade', high);
  clock = new THREE.Clock();

  buildTextures();
  // Filtragem anisotrópica: texturas do chão e das paredes ficam nítidas em ângulo rasante.
  try {
    const an = renderer.capabilities && renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1;
    for (const k in TEX) if (TEX[k] && TEX[k].isTexture) TEX[k].anisotropy = Math.min(an, high ? 8 : 2);
  } catch { /* sem suporte */ }

  // Luz do dia e da noite: hemisfério + uma luz direcional que é o sol de dia e a lua à noite (com sombra).
  // O ciclo (updateEnvironment) move a luz, troca cores, céu, névoa e acende/apaga as lâmpadas.
  hemi = new THREE.HemisphereLight(0x3a3f6e, 0x0a0710, 0.6);
  scene.add(hemi);
  skyLight = new THREE.DirectionalLight(0xb9b4ff, 0.85);
  skyLight.position.set(-18, 30, 12);
  skyLight.castShadow = true;
  Object.assign(skyLight.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 90 });
  skyLight.shadow.mapSize.set(high ? 2048 : 1024, high ? 2048 : 1024);
  skyLight.shadow.bias = -0.0005;
  skyLight.shadow.normalBias = 0.03;
  scene.add(skyLight);
  addSky();
  addDust();

  const floor = floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), new THREE.MeshStandardMaterial({ map: TEX.floor, bumpMap: TEX.floor, bumpScale: 0.5, roughness: 0.92, metalness: 0.05 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  loadMap(pendingMap);
  buildRadarBase();

  gunHolder = new THREE.Group();
  camera.add(gunHolder);
  flashLight = new THREE.PointLight(0xffd7a0, 0, 9, 2);
  gunHolder.add(flashLight);

  // Lanterna do jogador (tecla F).
  flashlight = new THREE.SpotLight(0xfff1dc, 0, 32, 0.42, 0.45, 2);
  flashlight.position.set(0.15, -0.1, 0);
  camera.add(flashlight);
  flashlight.target.position.set(0.05, -0.05, -1);
  camera.add(flashlight.target);

  // Clarões dos tiros dos bots: poucas luzes reutilizadas (mudar a quantidade de luzes recompila shaders).
  for (let i = 0; i < 3; i++) {
    const l = new THREE.PointLight(0xffc27a, 0, 8, 2);
    scene.add(l);
    botFlashPool.push({ light: l, until: 0 });
  }

  bindGameInput();
  if (high) { setupBloom(); setupEnvMap(); }
  animate();
}

/* ============================================================
   CICLO DIA/NOITE, CÉU E PÓS-PROCESSAMENTO
   ============================================================ */
let hemi, skyLight, skyMat, gradePass, bloomPass, envMapOn = false;
const sstep = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ENV = {
  dayK: 0, twiK: 0, lampK: -1, envI: -1, envAt: 0, density: 0.015, cloudCover: 0.45,
  sunDir: new THREE.Vector3(), moonDir: new THREE.Vector3(), tmp: new THREE.Vector3()
};
const ENVC = {
  nZen: new THREE.Color(0x03030a), nHor: new THREE.Color(0x2b1b52), dZen: new THREE.Color(0x2f6bd0), dHor: new THREE.Color(0xa9c9ee),
  twHor: new THREE.Color(0xff8a55), twZen: new THREE.Color(0x4a3a7a),
  hemN: new THREE.Color(0x3a3f6e), hemD: new THREE.Color(0x9ec4ff), grdN: new THREE.Color(0x0a0710), grdD: new THREE.Color(0x5a5446),
  sunLow: new THREE.Color(0xff8c4a), sunHigh: new THREE.Color(0xfff2dc), moon: new THREE.Color(0xb9b4ff),
  cN: new THREE.Color(0x0d0f1c), cD: new THREE.Color(0xdfe6f2), cT: new THREE.Color(0xff9d80),
  mapFog: new THREE.Color(0x0b0818), zen: new THREE.Color(0x03030a), hor: new THREE.Color(0x2b1b52), fog: new THREE.Color(0x0b0818), cloud: new THREE.Color(0x0d0f1c)
};

const SKY_VERT = `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const SKY_FRAG = `
uniform vec3 uSun; uniform vec3 uMoon; uniform vec3 uZen; uniform vec3 uHor; uniform vec3 uCloudCol;
uniform float uNight; uniform float uTwiK; uniform float uTime; uniform float uCloud;
varying vec3 vDir;
float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 11.7; a *= 0.5; }
  return s;
}
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  float up = clamp(h, 0.0, 1.0);
  vec3 col = mix(uHor, uZen, pow(up, 0.5));
  col = mix(col, uHor * 0.55, 1.0 - smoothstep(-0.3, 0.02, h));
  float sd = dot(d, uSun);
  float md = dot(d, uMoon);
  float sunUp = smoothstep(-0.08, 0.03, uSun.y);
  // brilho alaranjado do nascer/pôr do sol
  col += vec3(1.0, 0.45, 0.18) * uTwiK * (pow(max(sd, 0.0), 5.0) * 0.4 + pow(max(sd, 0.0), 1.5) * 0.08) * (1.0 - up * 0.6);
  // sol: disco forte (o bloom faz o brilho) + halo
  float disc = smoothstep(0.99935, 0.99965, sd);
  col += vec3(1.0, 0.9, 0.7) * (disc * 9.0 + pow(max(sd, 0.0), 64.0) * 0.6 + pow(max(sd, 0.0), 8.0) * 0.12) * sunUp;
  // lua
  float mdisc = smoothstep(0.9990, 0.9994, md);
  float crater = 0.8 + 0.2 * vnoise(d.xz * 90.0 + d.y * 70.0);
  col += vec3(0.82, 0.86, 1.0) * (mdisc * 1.5 * crater + pow(max(md, 0.0), 120.0) * 0.35) * uNight * smoothstep(-0.05, 0.05, uMoon.y);
  // estrelas
  if (uNight > 0.02 && h > 0.0) {
    vec2 uv = vec2(atan(d.z, d.x), asin(clamp(h, 0.0, 1.0))) * 50.0;
    vec2 cell = floor(uv);
    float rnd = hash21(cell);
    vec2 off = vec2(hash21(cell + 3.1), hash21(cell + 7.7)) * 0.6 + 0.2;
    float dist = length(fract(uv) - off);
    float star = smoothstep(0.08, 0.0, dist) * step(0.93, rnd);
    float tw = 0.65 + 0.35 * sin(uTime * (1.5 + rnd * 4.0) + rnd * 60.0);
    col += vec3(0.8, 0.88, 1.0) * star * tw * (0.4 + (rnd - 0.93) * 9.0) * uNight * smoothstep(0.0, 0.15, h);
  }
  // nuvens (só em qualidade alta)
  if (uCloud > 0.01 && h > 0.0) {
    vec2 cp = d.xz / (h + 0.22) * 1.6 + vec2(uTime * 0.012, uTime * 0.005);
    float n = fbm(cp);
    float t = 0.75 - 0.5 * uCloud;
    float c = smoothstep(t, t + 0.22, n) * smoothstep(0.0, 0.2, h);
    float n2 = fbm(cp + uSun.xz * 0.12);
    float lit = clamp(0.55 + (n - n2) * 3.0, 0.0, 1.0);
    vec3 cc = uCloudCol * (0.5 + 0.5 * lit);
    cc += vec3(1.0, 0.8, 0.6) * pow(max(sd, 0.0), 6.0) * 0.35 * sunUp;
    cc += vec3(0.5, 0.55, 0.8) * pow(max(md, 0.0), 10.0) * 0.5 * uNight;
    col = mix(col, cc, c * 0.9);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const GRADE_VERT = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const GRADE_FRAG = `
uniform sampler2D tDiffuse;
uniform float uTime; uniform float uVig; uniform float uGrain; uniform float uAberr; uniform float uSat;
uniform vec3 uTint;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 c = vUv - 0.5;
  float r2 = dot(c, c);
  vec2 o = c * r2 * uAberr;
  vec4 t = texture2D(tDiffuse, vUv);
  vec3 col = vec3(texture2D(tDiffuse, vUv + o).r, t.g, texture2D(tDiffuse, vUv - o).b);
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l), col, uSat) * uTint;
  col *= 1.0 - uVig * smoothstep(0.1, 0.5, r2);
  float gr = hash(vUv * vec2(1920.0, 1080.0) + fract(uTime) * 61.0) - 0.5;
  col += gr * uGrain * (0.25 + 1.5 * sqrt(max(l, 0.0)));
  gl_FragColor = vec4(max(col, vec3(0.0)), t.a);
}`;

// Céu procedural: gradiente, sol, lua, estrelas e nuvens (tudo no shader, acompanha a hora do jogo).
function addSky() {
  skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uSun: { value: ENV.sunDir }, uMoon: { value: ENV.moonDir }, uZen: { value: ENVC.zen }, uHor: { value: ENVC.hor }, uCloudCol: { value: ENVC.cloud },
      uNight: { value: 1 }, uTwiK: { value: 0 }, uTime: { value: 0 }, uCloud: { value: 0 }
    },
    vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 48, 24), skyMat);
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  scene.add(sky);
}

// Calcula tudo que depende da hora (M.tod, 0–24): posição do sol/lua, cores, névoa, lâmpadas e reflexos.
function updateEnvironment(force) {
  if (!skyMat) return;
  const tod = M ? M.tod : 22;
  const a = ((tod - 6) / 24) * Math.PI * 2;
  const sd = ENV.sunDir.set(-Math.cos(a), 0.95 * Math.sin(a), 0.38).normalize();
  const md = ENV.moonDir.copy(sd).multiplyScalar(-1);
  const h = sd.y;
  const dayK = sstep(h, -0.1, 0.28);
  const twiK = Math.pow(Math.max(0, 1 - Math.abs(h - 0.02) / 0.34), 1.5);
  ENV.dayK = dayK; ENV.twiK = twiK;

  // Luz direcional: sol quando está acima do horizonte, senão a lua.
  const sunOn = h > -0.06;
  ENV.tmp.copy(sunOn ? sd : md);
  if (ENV.tmp.y < 0.3) { ENV.tmp.y = 0.3; ENV.tmp.normalize(); }
  skyLight.position.copy(ENV.tmp).multiplyScalar(50);
  if (sunOn) { skyLight.color.lerpColors(ENVC.sunLow, ENVC.sunHigh, sstep(h, 0.02, 0.5)); skyLight.intensity = 3.4 * sstep(h, -0.06, 0.22); }
  else { skyLight.color.copy(ENVC.moon); skyLight.intensity = 0.85 * sstep(-h, 0.06, 0.3); }
  hemi.color.lerpColors(ENVC.hemN, ENVC.hemD, dayK).lerp(ENVC.twHor, twiK * 0.22);
  hemi.groundColor.lerpColors(ENVC.grdN, ENVC.grdD, dayK);
  hemi.intensity = 0.6 + 0.75 * dayK + 0.25 * twiK;

  // Céu, nuvens e névoa.
  ENVC.zen.lerpColors(ENVC.nZen, ENVC.dZen, dayK).lerp(ENVC.twZen, twiK * 0.35);
  ENVC.hor.lerpColors(ENVC.nHor, ENVC.dHor, dayK).lerp(ENVC.twHor, twiK * 0.45);
  ENVC.cloud.lerpColors(ENVC.cN, ENVC.cD, dayK).lerp(ENVC.cT, twiK * 0.55);
  const u = skyMat.uniforms;
  u.uNight.value = 1 - dayK; u.uTwiK.value = twiK; u.uTime.value = M ? M.t : 0;
  u.uCloud.value = profile.settings.quality === 'alta' ? ENV.cloudCover : 0;
  ENVC.fog.lerpColors(ENVC.mapFog, ENVC.hor, dayK * 0.85);
  scene.fog.color.copy(ENVC.fog);
  scene.fog.density = ENV.density * (1 - 0.45 * dayK);
  if (scene.background && scene.background.copy) scene.background.copy(ENVC.hor);
  if (dust) dust.material.opacity = 0.16 + 0.29 * (1 - dayK);

  // Lâmpadas: acendem ao entardecer, apagam de dia (as de dentro de construções ficam meio acesas).
  const lampK = 1 - sstep(h, 0.0, 0.3);
  if (force || Math.abs(lampK - ENV.lampK) > 0.004) {
    ENV.lampK = lampK;
    for (const lamp of lamps) {
      lamp.env = lamp.indoor ? Math.max(lampK, 0.35) : lampK;
      if (lamp.alive && (!lamp.faulty || force)) setLampLevel(lamp, 1);
    }
  }

  // Reflexos: a intensidade do mapa de ambiente acompanha o dia (r160 aplica por material).
  const now = performance.now();
  if (envMapOn && (force || now - ENV.envAt > 500)) {
    ENV.envAt = now;
    const ei = 0.05 + 0.7 * dayK;
    scene.traverse(o => { const m = o.material; if (m && m.isMeshStandardMaterial && m.envMapIntensity !== ei) m.envMapIntensity = ei; });
  }
}
function updatePost(dt) {
  if (!gradePass) return;
  const k = ENV.dayK, w = ENV.twiK;
  gradePass.uniforms.uTime.value += dt;
  gradePass.uniforms.uTint.value.set(0.94 + 0.1 * k + 0.08 * w, 0.98 + 0.01 * k - 0.01 * w, 1.07 - 0.13 * k - 0.14 * w);
  if (bloomPass) bloomPass.strength = 0.55 - 0.2 * k;
}

async function setupBloom() {
  try {
    const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { ShaderPass }, { OutputPass }] = await Promise.all([
      import('three/addons/postprocessing/EffectComposer.js'),
      import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/UnrealBloomPass.js'),
      import('three/addons/postprocessing/ShaderPass.js'),
      import('three/addons/postprocessing/OutputPass.js')
    ]);
    const pr = renderer.getPixelRatio ? renderer.getPixelRatio() : 1;
    // Alvo com MSAA 4x: sem isso o composer perde o antisserrilhado do renderer.
    let rt;
    try { rt = new THREE.WebGLRenderTarget(innerWidth * pr, innerHeight * pr, { type: THREE.HalfFloatType, samples: 4 }); } catch { rt = undefined; }
    const c = new EffectComposer(renderer, rt);
    if (c.setPixelRatio) c.setPixelRatio(pr);
    c.setSize(innerWidth, innerHeight);
    c.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.45, 0.82);
    c.addPass(bloomPass);
    gradePass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: 0.3 }, uGrain: { value: 0.016 }, uAberr: { value: 0.006 }, uSat: { value: 1.08 },
        uTint: { value: new THREE.Vector3(1, 1, 1) }
      },
      vertexShader: GRADE_VERT, fragmentShader: GRADE_FRAG
    });
    c.addPass(gradePass);
    c.addPass(new OutputPass());
    composer = c;
  } catch (e) {
    console.warn('Pós-processamento indisponível, seguindo sem ele.', e);
  }
}
// Mapa de ambiente (sala de estúdio) só para dar reflexo aos metais e vidros; a intensidade segue o dia.
async function setupEnvMap() {
  try {
    const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(renderer), 0.04).texture;
    pm.dispose();
    envMapOn = true; ENV.envI = -1;
    if (M) updateEnvironment(true);
  } catch (e) {
    console.warn('Reflexos indisponíveis.', e);
  }
}

function wallMaterial(sx, sy, sz, tint) {
  const t = TEX.panel.clone();
  t.needsUpdate = true;
  t.repeat.set(Math.max(1, Math.round(Math.max(sx, sz) / 3)), Math.max(1, Math.round(sy / 3)));
  return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 0.6, color: tint, metalness: 0.45, roughness: 0.62 });
}

function block(x, y, z, sx, sy, sz, tint = 0xb8c4d0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), wallMaterial(sx, sy, sz, tint));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  scene.add(m);
  m.updateMatrixWorld(true);
  colliderMeshes.push(m);
  colliderBoxes.push(new THREE.Box3().setFromObject(m));
  return m;
}

function crate(x, z, s = 3, h = 2.4) {
  const m = block(x, h / 2, z, s, h, s, 0x9aa7b3);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(s + 0.02, 0.18, s + 0.02), new THREE.MeshStandardMaterial({ map: TEX.hazard, roughness: 0.7 }));
  stripe.position.set(x, h - 0.2, z);
  stripe.receiveShadow = true;
  scene.add(stripe);
  return m;
}

// Bunker fechado com teto e três portas. Por dentro é escuro, exceto pela lâmpada do teto.
function bunker(cx, cz, side, faulty) {
  const W = 8, D = 12, H = 3.2, T = 0.4, DOOR = 2.4, DOOR_H = 2.4;
  const x0 = cx - W / 2, x1 = cx + W / 2, z0 = cz - D / 2, z1 = cz + D / 2;
  BUILDINGS.push([x0, x1, z0, z1]);
  const tint = 0x97a3ae;
  const outerX = side > 0 ? x1 - T / 2 : x0 + T / 2;
  const innerX = side > 0 ? x0 + T / 2 : x1 - T / 2;
  block(outerX, H / 2, cz, T, H, D, tint);
  const segD = (D - DOOR) / 2;
  block(innerX, H / 2, z0 + segD / 2, T, H, segD, tint);
  block(innerX, H / 2, z1 - segD / 2, T, H, segD, tint);
  block(innerX, (DOOR_H + H) / 2, cz, T, H - DOOR_H, DOOR, tint);
  const segW = (W - DOOR) / 2;
  for (const z of [z0 + T / 2, z1 - T / 2]) {
    block(x0 + segW / 2, H / 2, z, segW, H, T, tint);
    block(x1 - segW / 2, H / 2, z, segW, H, T, tint);
    block(cx, (DOOR_H + H) / 2, z, DOOR, H - DOOR_H, T, tint);
  }
  block(cx, H + 0.15, cz, W, 0.3, D, 0x7d8994);
  crate(cx + side * 1.8, cz + 3.2, 1.4, 1.1);
  crate(cx + side * 1.6, cz - 3.6, 1.2, 0.9);
  addLamp({ x: cx, y: H - 0.06, z: cz, type: 'spot', color: 0xffd9a8, intensity: 38, distance: 16, angle: 1.15, shadow: true, size: [1.2, 0.06, 0.25], faulty });
}

function lampPost(x, z, dirX, dirZ, faulty = false) {
  const pole = block(x, 2.6, z, 0.22, 5.2, 0.22, 0x5d6873);
  pole.castShadow = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(dirX) * 1.2 + 0.12, 0.1, Math.abs(dirZ) * 1.2 + 0.12), sharedMat.gunDark);
  arm.position.set(x + dirX * 0.6, 5.15, z + dirZ * 0.6);
  scene.add(arm);
  const lx = x + dirX * 1.15, lz = z + dirZ * 1.15;
  addLamp({ x: lx, y: 5.05, z: lz, type: 'spot', color: 0xfff0d6, intensity: 85, distance: 26, angle: 0.95, shadow: true, size: [0.5, 0.08, 0.5], target: [lx + dirX * 2, 0, lz + dirZ * 2], faulty });
}

function buildArena() {
  // Paredes externas.
  const outer = 0x8c98a4;
  block(-29, 2, 0, 2, 4, 62, outer);
  block(29, 2, 0, 2, 4, 62, outer);
  block(0, 2, -30, 56, 4, 2, outer);
  block(0, 2, 30, 56, 4, 2, outer);
  // Muros de cobertura na frente de cada base.
  for (let i = -1; i <= 1; i++) {
    block(i * 14, 1.5, -20, 8, 3, 1.5);
    block(i * 14, 1.5, 20, 8, 3, 1.5);
  }
  // Caixas espalhadas entre as construções (fora das casas).
  for (const [x, z] of [[-8, 0], [8, 0], [0, -9], [0, 9], [14, -1], [-14, 1]]) crate(x, z);
  // Bloco central com lâmpadas de parede nas quatro faces.
  block(0, 2, 0, 6, 4, 6, 0x7f95a3);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    addLamp({ x: dx * 3.08, y: 3.4, z: dz * 3.08, type: 'point', color: 0xa9dcff, intensity: 18, distance: 13, size: dx ? [0.08, 0.14, 0.7] : [0.7, 0.14, 0.08], offset: [dx * 0.4, -0.2, dz * 0.4] });
  }
  // Bunkers laterais (ambientes fechados).
  bunker(-20, 0, -1, false);
  bunker(20, 0, 1, true);
  // Postes de luz perto das bases.
  lampPost(-12, 25.5, 0, -1);
  lampPost(12, 25.5, 0, -1);
  lampPost(-12, -25.5, 0, 1);
  lampPost(12, -25.5, 0, 1);
  buildVillage();
  buildProps();
}

/* ---------------- Vila de guerra: casas grandes, médias e pequenas (interior vazio) ---------------- */
const WALL_T = 0.3;
// Bloco sólido com colisão. Paredes de casa não projetam sombra; o telhado sim (o interior fica escuro de noite).
function solid(x, y, z, sx, sy, sz, mat, cast = false) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  scene.add(m);
  m.updateMatrixWorld(true);
  colliderMeshes.push(m);
  colliderBoxes.push(new THREE.Box3().setFromObject(m));
  return m;
}
// Vidraça: bloqueia passagem e visão, mas quebra com tiro (a bala atravessa perdendo dano).
function pane(axis, fixed, a, b, y0, y1) {
  const len = b - a, h = y1 - y0, mid = (a + b) / 2, my = (y0 + y1) / 2;
  const geo = axis === 'x' ? new THREE.BoxGeometry(len, h, 0.05) : new THREE.BoxGeometry(0.05, h, len);
  const m = new THREE.Mesh(geo, CM.pane);
  m.position.set(axis === 'x' ? mid : fixed, my, axis === 'x' ? fixed : mid);
  m.userData = { glass: true };
  scene.add(m);
  m.updateMatrixWorld(true);
  colliderMeshes.push(m);
  colliderBoxes.push(new THREE.Box3().setFromObject(m));
}
// Parede ao longo de um eixo, com aberturas (porta ou janela) em [a, b] e alturas [y0, y1].
function wallRun(axis, fixed, from, to, H, openings, mat) {
  const piece = (a, b, y0, y1) => {
    if (b - a < 0.02 || y1 - y0 < 0.02) return;
    const mid = (a + b) / 2, my = (y0 + y1) / 2;
    if (axis === 'x') solid(mid, my, fixed, b - a, y1 - y0, WALL_T, mat);
    else solid(fixed, my, mid, WALL_T, y1 - y0, b - a, mat);
  };
  let cur = from;
  for (const o of [...openings].sort((p, q) => p.a - q.a)) {
    piece(cur, o.a, 0, H);
    piece(o.a, o.b, 0, o.y0);   // peitoril (ou soleira da porta)
    piece(o.a, o.b, o.y1, H);   // verga
    if (o.glass) pane(axis, fixed, o.a, o.b, o.y0, o.y1);
    cur = o.b;
  }
  piece(cur, to, 0, H);
}
function brickMaterial(size, H) {
  const t = TEX.brick.clone();
  t.repeat.set(Math.max(1, Math.round(size / 2.4)), Math.max(1, Math.round(H / 1.2)));
  t.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 0.6, roughness: 0.92, metalness: 0 });
}
// Casa: quatro paredes com porta e janelas, telhado e piso de madeira. Dá para entrar.
function house(cx, cz, w, d, H, { door, door2, windows = {}, lamp = false }) {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
  BUILDINGS.push([x0, x1, z0, z1]);
  const wall = brickMaterial(w + d, H);
  const faces = {
    '+z': { axis: 'x', fixed: z1 - WALL_T / 2, from: x0, to: x1 },
    '-z': { axis: 'x', fixed: z0 + WALL_T / 2, from: x0, to: x1 },
    '+x': { axis: 'z', fixed: x1 - WALL_T / 2, from: z0 + WALL_T, to: z1 - WALL_T },
    '-x': { axis: 'z', fixed: x0 + WALL_T / 2, from: z0 + WALL_T, to: z1 - WALL_T }
  };
  for (const [key, f] of Object.entries(faces)) {
    const L = f.to - f.from, openings = [];
    if (key === door || key === door2) { const c = (f.from + f.to) / 2; openings.push({ a: c - 0.7, b: c + 0.7, y0: 0, y1: 2.3 }); }
    const n = windows[key] || 0;
    for (let i = 0; i < n; i++) {
      const c = f.from + (L * (i + 1)) / (n + 1);
      openings.push({ a: c - 0.6, b: c + 0.6, y0: 1.0, y1: 2.1, glass: true });
    }
    wallRun(f.axis, f.fixed, f.from, f.to, H, openings, wall);
  }
  CM.roof ||= new THREE.MeshStandardMaterial({ map: TEX.roof, roughness: 0.7, metalness: 0.45 });
  solid(cx, H + 0.12, cz, w + 0.3, 0.24, d + 0.3, CM.roof, true);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w - WALL_T * 2, d - WALL_T * 2), CM.wood);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(cx, 0.012, cz);
  floor.receiveShadow = true;
  scene.add(floor);
  addLamp({ x: cx, y: H - 0.2, z: cz, type: 'point', color: 0xffd9a8, intensity: w * d > 70 ? 16 : 11, distance: 5 + Math.max(w, d) * 0.7, size: [0.7, 0.05, 0.7], offset: [0, -0.2, 0] });
}
// Layout com simetria pontual (x, z) → (−x, −z): bases nas pontas, casas no campo do meio.
function buildVillage() {
  house(-9, -9, 12, 9, 4.2, { door: '+z', windows: { '-x': 2, '+x': 2, '-z': 2 }, lamp: true });
  house(9, 9, 12, 9, 4.2, { door: '-z', windows: { '+x': 2, '-x': 2, '+z': 2 }, lamp: true });
  house(10, -10, 9, 7, 3.5, { door: '-x', windows: { '+x': 1, '-z': 1 } });
  house(-10, 10, 9, 7, 3.5, { door: '+x', windows: { '-x': 1, '+z': 1 } });
  house(22, -12, 9, 7, 3.5, { door: '-x', windows: { '+x': 1, '-z': 1 } });
  house(-22, 12, 9, 7, 3.5, { door: '+x', windows: { '-x': 1, '+z': 1 } });
  house(0.5, -15, 6, 5, 3, { door: '+z', windows: { '-x': 1, '+x': 1 } });
  house(-0.5, 15, 6, 5, 3, { door: '-z', windows: { '+x': 1, '-x': 1 } });
  house(-20, -12, 6, 5, 3, { door: '+x', windows: { '-x': 1, '-z': 1 } });
  house(20, 12, 6, 5, 3, { door: '-x', windows: { '+x': 1, '+z': 1 } });
}

/* ---------------- Cenário de guerra: sacos de areia, barris, barreiras, carcaças, entulho ---------------- */
const fires = [];
function propCollider(m) {
  scene.add(m);
  m.updateMatrixWorld(true);
  colliderMeshes.push(m);
  colliderBoxes.push(new THREE.Box3().setFromObject(m));
}
function propKit() {
  const mat = (color, rough = 0.9, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  const sand = mat(0x8a7a55, 1), sandDark = mat(0x76683f, 1), rust = mat(0x7a3f22, 0.7, 0.5), olive = mat(0x3f4d3b, 0.55, 0.6),
    concrete = mat(0x8d9096, 0.95), rubble = mat(0x6b6560, 1), tire = mat(0x111111, 0.9), car = mat(0x4a5640, 0.5, 0.55);
  const bag = new THREE.BoxGeometry(0.52, 0.28, 0.72), barrelGeo = new THREE.CylinderGeometry(0.34, 0.34, 1, 14), wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 14);
  const flameGeo = new THREE.CylinderGeometry(0.02, 0.24, 0.6, 8), flameMat = new THREE.MeshBasicMaterial({ color: 0xff9a2e, transparent: true, opacity: 0.85 });
  const decor = (geo, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = true; o.receiveShadow = true; scene.add(o); return o; };

  const sandbags = (x, z, axis, len) => {
    solid(x, 0.45, z, axis === 'x' ? len : 0.7, 0.9, axis === 'x' ? 0.7 : len, sand, true);
    for (let i = 0; i < Math.floor(len / 0.55); i++) {
      const o = -len / 2 + 0.3 + i * 0.55;
      decor(bag, i % 2 ? sandDark : sand, axis === 'x' ? x + o : x, 1.04, axis === 'x' ? z : z + o, axis === 'x' ? 0 : Math.PI / 2);
    }
  };
  const barrel = (x, z, fire) => {
    const m = new THREE.Mesh(barrelGeo, fire || Math.random() < 0.5 ? rust : olive);
    m.position.set(x, 0.5, z); m.castShadow = true; m.receiveShadow = true;
    propCollider(m);
    if (fire) {
      const flame = decor(flameGeo, flameMat, x, 1.3, z);
      const light = new THREE.PointLight(0xff8a2a, 14, 11, 2);
      light.position.set(x, 1.5, z);
      scene.add(light);
      fires.push({ light, flame, base: 14 });
    }
  };
  const barrier = (x, z, axis) => solid(x, 0.45, z, axis === 'x' ? 3 : 0.55, 0.9, axis === 'x' ? 0.55 : 3, concrete, true);
  const wreck = (x, z) => {
    solid(x, 0.7, z, 4.2, 0.9, 1.9, car, true);
    solid(x - 0.2, 1.45, z, 2.2, 0.65, 1.7, car, true);
    for (const wx of [-1.3, 1.3]) for (const wz of [-0.95, 0.95]) {
      const w = decor(wheelGeo, tire, x + wx, 0.38, z + wz); w.rotation.z = Math.PI / 2;
    }
  };
  const debris = (x, z, n) => {
    for (let i = 0; i < n; i++) {
      const sz = 0.2 + Math.random() * 0.45;
      const o = decor(new THREE.BoxGeometry(sz * (1 + Math.random()), sz, sz * (1 + Math.random())), rubble, x + (Math.random() - 0.5) * 2.4, sz / 2, z + (Math.random() - 0.5) * 2.4, Math.random() * 3);
      o.castShadow = false;
    }
  };

  return { sandbags, barrel, barrier, wreck, debris };
}
function buildProps() {
  const { sandbags, barrel, barrier, wreck, debris } = propKit();
  for (const [x, z, a, l] of [[-6, -3, 'x', 5], [6, 3, 'x', 5], [0, -19, 'x', 4], [0, 19, 'x', 4], [-19, -20, 'x', 4], [19, 20, 'x', 4]]) sandbags(x, z, a, l);
  for (const [x, z] of [[-3, 3], [-3.8, 3.5], [3, -4]]) barrel(x, z, false);
  barrel(-16, 19.5, true); barrel(16, -19.5, true);
  for (const [x, z, a] of [[-12, 22, 'x'], [12, -22, 'x'], [11, 2, 'z'], [-11, -2, 'z']]) barrier(x, z, a);
  wreck(12, -20); wreck(-12, 20);
  for (const [x, z, n] of [[-16, -9, 6], [16, 9, 6], [4, -17, 5], [-4, 17, 5], [24, -12, 5], [-24, 12, 5]]) debris(x, z, n);
}

/* ---------------- Lâmpadas (quebráveis) ---------------- */
const lamps = [];
const lampGeoCache = {};
let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}
function addLamp({ x, y, z, type, color, intensity, distance, angle = 0.9, shadow = false, size, target, offset = [0, -0.15, 0], faulty = false }) {
  const high = profile.settings.quality === 'alta';
  const key = size.join('x');
  const geo = lampGeoCache[key] || (lampGeoCache[key] = new THREE.BoxGeometry(...size));
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: color, emissiveIntensity: 3.2, roughness: 0.3 });
  const bulb = new THREE.Mesh(geo, bulbMat);
  bulb.position.set(x, y, z);
  scene.add(bulb);
  bulb.updateMatrixWorld(true);
  // Halo de luz (additivo): dá aparência de lâmpada acesa e some quando ela quebra.
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  const gs = Math.min(3.4, Math.max(size[0], size[2]) * 3.2 + 0.8);
  glow.scale.set(gs, gs, 1);
  glow.position.set(x, y - 0.12, z);
  scene.add(glow);

  let light;
  if (type === 'spot') {
    light = new THREE.SpotLight(color, intensity, distance, angle, 0.55, 2);
    light.position.set(x, y - 0.1, z);
    const [tx, ty, tz] = target || [x, 0, z];
    light.target.position.set(tx, ty, tz);
    scene.add(light.target);
  } else {
    light = new THREE.PointLight(color, intensity, distance, 2);
    light.position.set(x + offset[0], y + offset[1], z + offset[2]);
  }
  if (shadow && high) {
    light.castShadow = true;
    light.shadow.mapSize.set(1024, 1024);
    light.shadow.bias = -0.0008;
    light.shadow.normalBias = 0.03;
    light.shadow.camera.near = 0.2;
  }
  scene.add(light);
  const lamp = { id: lamps.length, light, bulb, bulbMat, glow, base: intensity, indoor: insideBuilding(x, z), env: 1, shadowOn: !!(shadow && high), alive: true, dieAt: 0, faulty, nextFlicker: 0, flickerOff: 0 };
  bulb.userData = { lamp };
  lamps.push(lamp);
  return lamp;
}
// k = estado da lâmpada (quebrada/piscando); lamp.env = quanto o ciclo dia/noite a mantém acesa.
function setLampLevel(lamp, k) {
  const e = k * lamp.env;
  lamp.light.intensity = lamp.base * e;
  lamp.bulbMat.emissiveIntensity = 3.2 * e;
  lamp.glow.material.opacity = 0.85 * e;
  lamp.glow.visible = lamp.alive && e > 0.02;
  if (lamp.shadowOn) lamp.light.shadow.autoUpdate = e > 0.02;   // lâmpada apagada não redesenha sombra
}
function breakLamp(lamp, point) {
  if (!lamp.alive) return false;
  lamp.alive = false;
  lamp.dieAt = M.t + 0.35;
  lamp.bulb.visible = false;
  lamp.glow.visible = false;
  shatter(point || lamp.bulb.position, 24, 1);
  return true;
}
function updateLamps() {
  for (const f of fires) { const k = 0.8 + Math.random() * 0.4; f.light.intensity = f.base * k; f.flame.scale.y = k; }
  for (const lamp of lamps) {
    if (!lamp.alive) {
      if (M.t < lamp.dieAt) setLampLevel(lamp, Math.random() < 0.5 ? 0.7 : 0);
      else if (lamp.light.intensity !== 0) { setLampLevel(lamp, 0); lamp.bulbMat.color.setHex(0x111111); }
      continue;
    }
    if (lamp.faulty) {
      // Lâmpada com mau contato: pisca de vez em quando.
      if (M.t >= lamp.nextFlicker) { lamp.flickerOff = M.t + 0.05 + Math.random() * 0.25; lamp.nextFlicker = M.t + 2 + Math.random() * 5; }
      setLampLevel(lamp, M.t < lamp.flickerOff ? (Math.random() < 0.5 ? 0.15 : 0.6) : 1);
    }
  }
}
function resetLamps() {
  for (const lamp of lamps) { lamp.alive = true; lamp.bulb.visible = true; lamp.glow.visible = true; lamp.bulbMat.color.setHex(0x222222); setLampLevel(lamp, 1); }
}

/* ---------------- Colisão (AABB por eixo) ---------------- */
function blocked(x, z, y, r, h) {
  for (const b of colliderBoxes) {
    if (y >= b.max.y - 0.05 || y + h <= b.min.y) continue;
    if (x + r > b.min.x && x - r < b.max.x && z + r > b.min.z && z - r < b.max.z) return true;
  }
  return false;
}
function groundAt(x, z, y, r) {
  let g = 0;
  for (const b of colliderBoxes) {
    if (b.max.y > y + 0.35) continue;
    if (x + r > b.min.x && x - r < b.max.x && z + r > b.min.z && z - r < b.max.z) g = Math.max(g, b.max.y);
  }
  return g;
}
function ceilingAt(x, z, head, r) {
  let c = Infinity;
  for (const b of colliderBoxes) {
    if (b.min.y < head - 0.05) continue;
    if (x + r > b.min.x && x - r < b.max.x && z + r > b.min.z && z - r < b.max.z) c = Math.min(c, b.min.y);
  }
  return c;
}
function moveEntity(pos, dx, dz, r, h) {
  let hit = false;
  if (dx) { if (!blocked(pos.x + dx, pos.z, pos.y, r, h)) pos.x += dx; else hit = true; }
  if (dz) { if (!blocked(pos.x, pos.z + dz, pos.y, r, h)) pos.z += dz; else hit = true; }
  pos.x = THREE.MathUtils.clamp(pos.x, -27.5, 27.5);
  pos.z = THREE.MathUtils.clamp(pos.z, -28.5, 28.5);
  return hit;
}
/* ---------------- Navegação (grade 1 m + BFS) ---------------- */
const NAV = { minX: -28, minZ: -29, w: 56, h: 58, free: null };
function buildNav() {
  NAV.free = new Uint8Array(NAV.w * NAV.h);
  for (let j = 0; j < NAV.h; j++) for (let i = 0; i < NAV.w; i++) {
    const x = NAV.minX + i + 0.5, z = NAV.minZ + j + 0.5;
    const inside = Math.abs(x) <= 27.5 && Math.abs(z) <= 28.5;
    NAV.free[j * NAV.w + i] = inside && !blocked(x, z, 0, BOT_RADIUS + 0.2, PLAYER_HEIGHT) ? 1 : 0;
  }
}
function navCell(p) {
  return [THREE.MathUtils.clamp(Math.floor(p.x - NAV.minX), 0, NAV.w - 1), THREE.MathUtils.clamp(Math.floor(p.z - NAV.minZ), 0, NAV.h - 1)];
}
function navPath(from, to) {
  const W = NAV.w, free = NAV.free;
  const [si, sj] = navCell(from), [ti, tj] = navCell(to);
  const start = sj * W + si, goal = tj * W + ti;
  const prev = new Int32Array(W * NAV.h).fill(-1);
  const queue = new Int32Array(W * NAV.h);
  let head = 0, tail = 0;
  queue[tail++] = start; prev[start] = start;
  const dirs = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  let found = false;
  while (head < tail) {
    const c = queue[head++];
    if (c === goal) { found = true; break; }
    const ci = c % W, cj = (c - ci) / W;
    for (const [di, dj] of dirs) {
      const ni = ci + di, nj = cj + dj;
      if (ni < 0 || nj < 0 || ni >= W || nj >= NAV.h) continue;
      const n = nj * W + ni;
      if (prev[n] !== -1 || !free[n]) continue;
      if (di && dj && (!free[cj * W + ni] || !free[nj * W + ci])) continue; // sem cortar quinas
      prev[n] = c; queue[tail++] = n;
    }
  }
  if (!found) return null;
  const path = [];
  for (let c = goal; c !== start; c = prev[c]) {
    const ci = c % W, cj = (c - ci) / W;
    path.push(new THREE.Vector3(NAV.minX + ci + 0.5, 0, NAV.minZ + cj + 0.5));
  }
  return path.reverse();
}

function hasLOS(from, to) {
  const dir = to.clone().sub(from);
  const dist = dir.length();
  if (dist < 0.01) return true;
  losRay.set(from, dir.divideScalar(dist));
  losRay.far = dist;
  return losRay.intersectObjects(colliderMeshes, false).length === 0;
}

/* ---------------- Modelos das armas (visão em 1ª pessoa) ---------------- */
function part(group, geo, mat, x, y, z, rx = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.x = rx;
  group.add(m);
  return m;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r, len) => new THREE.CylinderGeometry(r, r, len, 12);

function buildGunModel(w) {
  const g = new THREE.Group();
  const { gunMetal: metal, gunDark: dark, gunBarrel: barrel, accent, blade } = sharedMat;
  let muzzleZ = -0.6;
  switch (w.type) {
    case 'Rifle':
      part(g, box(0.1, 0.13, 0.55), metal, 0, 0, -0.05);
      part(g, cyl(0.026, 0.36), barrel, 0, 0.015, -0.5, Math.PI / 2);
      part(g, box(0.07, 0.19, 0.1), dark, 0, -0.14, -0.1, 0.2);
      part(g, box(0.08, 0.11, 0.24), dark, 0, -0.02, 0.33);
      part(g, box(0.012, 0.02, 0.42), accent, 0.052, 0.03, -0.05);
      muzzleZ = -0.69; break;
    case 'SMG':
      part(g, box(0.1, 0.12, 0.38), metal, 0, 0, -0.02);
      part(g, cyl(0.024, 0.18), barrel, 0, 0.01, -0.3, Math.PI / 2);
      part(g, box(0.06, 0.24, 0.07), dark, 0, -0.17, -0.05);
      part(g, box(0.012, 0.02, 0.3), accent, 0.052, 0.03, -0.02);
      muzzleZ = -0.4; break;
    case 'Shotgun':
      part(g, box(0.11, 0.12, 0.5), metal, 0, 0, 0);
      part(g, cyl(0.04, 0.56), barrel, 0, 0.02, -0.5, Math.PI / 2);
      part(g, box(0.085, 0.075, 0.2), dark, 0, -0.065, -0.45);
      part(g, box(0.08, 0.11, 0.22), dark, 0, -0.02, 0.34);
      part(g, box(0.012, 0.02, 0.36), accent, 0.057, 0.035, 0);
      muzzleZ = -0.79; break;
    case 'Sniper':
      part(g, box(0.1, 0.12, 0.62), metal, 0, 0, 0);
      part(g, cyl(0.022, 0.62), barrel, 0, 0.015, -0.62, Math.PI / 2);
      part(g, cyl(0.042, 0.32), dark, 0, 0.11, -0.04, Math.PI / 2);
      part(g, box(0.08, 0.12, 0.26), dark, 0, -0.02, 0.42);
      part(g, box(0.012, 0.02, 0.46), accent, 0.052, 0.03, 0);
      muzzleZ = -0.94; break;
    case 'Pistol':
      part(g, box(0.07, 0.08, 0.28), metal, 0, 0, -0.08);
      part(g, box(0.06, 0.16, 0.07), dark, 0, -0.1, 0.02, 0.25);
      part(g, box(0.01, 0.015, 0.2), accent, 0.037, 0.02, -0.08);
      muzzleZ = -0.23; break;
    case 'Melee': {
      part(g, cyl(0.022, 0.26), dark, 0, -0.08, 0.05, 0);
      if (w.name.startsWith('KATANA')) { part(g, box(0.015, 0.05, 0.95), blade, 0, 0, -0.45); part(g, box(0.12, 0.02, 0.05), metal, 0, -0.01, 0.02); }
      else if (w.name.startsWith('HAMMER')) { part(g, cyl(0.025, 0.55), dark, 0, 0, -0.2, Math.PI / 2); part(g, box(0.22, 0.13, 0.13), metal, 0, 0.02, -0.5); }
      else if (w.name.startsWith('AXE')) { part(g, cyl(0.022, 0.5), dark, 0, 0, -0.2, Math.PI / 2); part(g, box(0.02, 0.18, 0.14), blade, 0, 0.07, -0.42); }
      else { part(g, box(0.015, 0.04, w.name.startsWith('DAGGER') ? 0.26 : 0.34), blade, 0, 0, -0.17); }
      part(g, box(0.01, 0.01, 0.2), accent, 0.012, 0.03, -0.1);
      muzzleZ = -0.3; break;
    }
  }
  const m = new THREE.Object3D();
  m.position.set(0, 0.02, muzzleZ);
  g.add(m);
  const flash = new THREE.Mesh(sharedGeo.flash, sharedMat.flash);
  flash.visible = false;
  m.add(flash);
  return { group: g, muzzle: m, flash };
}

function equipViewModel() {
  if (gunModel) {
    gunHolder.remove(gunModel);
    gunModel.traverse(o => { if (o.isMesh && o.geometry !== sharedGeo.flash) o.geometry.dispose(); });
  }
  const built = buildGunModel(curWeapon());
  gunModel = built.group;
  muzzle = built.muzzle;
  muzzleFlash = built.flash;
  gunHolder.add(gunModel);
  flashLight.position.copy(muzzle.position);
}

/* ---------------- Bots ---------------- */
function matFor(spec) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.88 });
  if (spec.camo) m.map = TEX.camo[spec.camo]; else m.color.set(spec.color);
  return m;
}
// Personagem articulado: uniforme, colete, mochila, botas, cabelo e capacete sorteados; emblema da equipe no peito e braço.
const tagCache = new Map();
function nameTexture(name) {
  if (tagCache.has(name)) return tagCache.get(name);
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  x.font = '700 30px Rajdhani, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 6; x.strokeStyle = 'rgba(0,10,40,0.9)'; x.strokeText(name, 128, 24);
  x.fillStyle = '#5db0ff'; x.fillText(name, 128, 24);
  x.beginPath(); x.moveTo(116, 48); x.lineTo(140, 48); x.lineTo(128, 62); x.closePath(); x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  tagCache.set(name, t);
  return t;
}
function buildCharacter(team, look, name) {
  const g = new THREE.Group();
  g.rotation.order = 'YXZ';
  const mats = [], hitMeshes = [], legs = [], arms = [];
  const reg = m => (mats.push(m), m);
  const std = (c, r = 0.8, mt = 0) => reg(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt }));
  const uni = reg(matFor(look.uniform)), pants = reg(matFor(look.pants));
  const skin = std(look.skin, 0.65), boots = std(look.boots, 0.55), hair = std(look.hair, 0.9);
  const add = (geo, mat, x, y, z, parent, hit) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    (parent || g).add(m);
    if (hit) { m.userData = { bot: g, part: hit }; hitMeshes.push(m); }
    return m;
  };
  const shade = std('#2b2f26', 0.9), black = std(0x141414, 0.5);
  add(CG.hips, pants, 0, 1.0, 0, g, 'body');
  add(CG.torso, uni, 0, 1.38, 0, g, 'body');
  add(CG.belt, black, 0, 1.07, 0);
  add(CG.collar, uni, 0, 1.7, 0.02);
  add(CG.neck, skin, 0, 1.72, 0);
  add(CG.pocket, shade, 0.12, 1.45, 0.145); add(CG.pocket, shade, -0.12, 1.45, 0.145);
  add(CG.patch, TEAM_MAT[team].patch, -0.11, 1.56, 0.145);
  add(CG.pouch, shade, 0.2, 1.05, 0.1); add(CG.pouch, shade, -0.2, 1.05, 0.1);
  if (look.vest) {
    add(CG.vest, std(look.vestColor, 0.9), 0, 1.4, 0, g, 'body');
    for (const x of [-0.13, 0, 0.13]) add(CG.pouch, shade, x, 1.3, 0.18);
    add(CG.patch, TEAM_MAT[team].patch, -0.11, 1.56, 0.17);
  }
  if (look.backpack) add(CG.backpack, std('#3a3f2c', 0.9), 0, 1.4, -0.23);
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.11, 0.96, 0);
    g.add(leg);
    add(CG.thigh, pants, 0, -0.22, 0, leg, 'body');
    add(CG.shin, pants, 0, -0.65, 0.01, leg, 'body');
    add(CG.boot, boots, 0, -0.9, 0.04, leg);
    add(CG.sole, black, 0, -0.96, 0.04, leg);
    legs.push(leg);
    const arm = new THREE.Group();
    arm.position.set(side * 0.29, 1.62, 0);
    arm.rotation.x = -1.25;
    g.add(arm);
    add(CG.upperArm, uni, 0, -0.16, 0, arm, 'body');
    add(CG.forearm, uni, 0, -0.46, 0, arm, 'body');
    add(CG.hand, look.gloves ? black : skin, 0, -0.66, 0, arm);
    if (side === -1) add(CG.band, TEAM_MAT[team].cloth, 0, -0.1, 0, arm);
    arms.push(arm);
  }
  add(CG.skull, skin, 0, 1.86, 0, g, 'head');
  add(CG.eye, CM.dark, 0.05, 1.875, 0.12); add(CG.eye, CM.dark, -0.05, 1.875, 0.12);
  add(CG.nose, skin, 0, 1.85, 0.135);
  add(CG.mouth, std('#6b3a30', 0.8), 0, 1.81, 0.125);
  if (look.head === 'helmet') {
    add(CG.helmet, std(look.helmetColor, 0.6, 0.2), 0, 1.875, 0, g, 'head');
    add(CG.visor, TEAM_MAT[team].visor, 0, 1.9, 0.14);
  } else if (look.head === 'cap') {
    const cm = std(look.helmetColor, 0.85);
    add(CG.capCrown, cm, 0, 1.95, 0, g, 'head');
    add(CG.capBrim, cm, 0, 1.915, 0.06, g, 'head');
  } else if (look.head === 'bandana') {
    add(CG.bandana, TEAM_MAT[team].cloth, 0, 1.93, 0, g, 'head');
  }
  if (look.head === 'none' || look.head === 'bandana') {
    if (look.hairStyle !== 'bald') {
      const cap = add(CG.hairCap, hair, 0, 1.865, 0, g, 'head');
      if (look.hairStyle === 'buzz') cap.scale.set(1, 0.8, 1);
    }
    if (look.hairStyle === 'beard') add(CG.beard, hair, 0, 1.78, 0.09);
  }
  add(CG.gunBody, sharedMat.botGun, 0.06, 1.34, 0.38);
  add(CG.gunMag, sharedMat.botGun, 0.06, 1.22, 0.34);
  add(CG.gunStock, sharedMat.botGun, 0.06, 1.34, 0.04);
  let tag = null;
  if (team === 'blue' && name) {   // nome azul sobre os aliados (visível através de paredes)
    tag = new THREE.Sprite(reg(new THREE.SpriteMaterial({ map: nameTexture(name), depthTest: false, transparent: true, fog: false })));
    tag.scale.set(1.5, 0.375, 1);
    tag.position.set(0, 2.4, 0);
    tag.renderOrder = 20;
    g.add(tag);
  }
  return { g, mats, hitMeshes, legs, arms, tag };
}
// Balanço de pernas + som de passos conforme a velocidade real.
function animateRig(b, dt) {
  const u = b.userData;
  const k = Math.min(1, u.spd / 3.3);
  u.walkPhase += dt * u.spd * 2.4;
  const sw = Math.sin(u.walkPhase);
  u.legs[0].rotation.x = sw * 0.8 * k;
  u.legs[1].rotation.x = -sw * 0.8 * k;
  const sign = sw >= 0 ? 1 : -1;
  if (sign !== u.stepSign) { u.stepSign = sign; if (k > 0.25) audio.step(b.position, 0.5 * k); }
}
function spawnBot(team, name, dummy = false) {
  const r = buildCharacter(team, dummy ? DUMMY_LOOK : randomLook(), dummy ? null : name);
  const g = r.g;
  const pos = findSpawn(team, dummy);
  g.position.copy(pos);
  if (!dummy) g.rotation.y = team === 'blue' ? Math.PI : 0;
  g.userData = {
    team, name, dummy, hp: 100, tag: r.tag, mats: r.mats, hitMeshes: r.hitMeshes, legs: r.legs, arms: r.arms,
    nextFire: M.t + 1 + Math.random(), target: null, targetVisible: false, retarget: 0,
    strafe: Math.random() < 0.5 ? 1 : -1, strafeUntil: 0, detourUntil: 0, detourDir: new THREE.Vector3(), path: null, pathIdx: 0,
    flashUntil: 0, wasFlash: false, muzzleLocal: new THREE.Vector3(0.06, 1.36, 0.85),
    home: pos.x, swayAmp: Math.random() < 0.3 ? 0 : 1 + Math.random() * 2, swaySpeed: 0.7 + Math.random() * 0.9, phase: Math.random() * 6.28,
    walkPhase: 0, spd: 0, stepSign: 1, boostUntil: 0, boostCd: 4 + Math.random() * 6, healCd: 0, stopUntil: 0
  };
  scene.add(g);
  g.updateMatrixWorld(true);
  bots.push(g);
  return g;
}

function findSpawn(team, dummy) {
  for (let i = 0; i < 40; i++) {
    let x, z;
    if (dummy) { x = (Math.random() - 0.5) * 48; z = -18 + Math.random() * 22; }
    else { x = (Math.random() - 0.5) * 44; z = (team === 'blue' ? 24.5 : -24.5) + (Math.random() - 0.5) * 6; }
    if (blocked(x, z, 0, 0.6, PLAYER_HEIGHT)) continue;
    if (bots.some(b => Math.hypot(b.position.x - x, b.position.z - z) < 1.6)) continue;
    if (player && Math.hypot(player.position.x - x, player.position.z - z) < (dummy ? 6 : 1.6)) continue;
    if (!dummy && hostileNear(team, x, z, 9)) continue;
    return new THREE.Vector3(x, 0, z);
  }
  return new THREE.Vector3(0, 0, team === 'blue' ? 25 : -25);
}
function hostileNear(team, x, z, range) {
  return combatants().some(c => c.team !== team && Math.hypot(c.pos.x - x, c.pos.z - z) < range);
}
function combatants() {
  const list = bots.filter(b => !b.userData.dummy && b.userData.hp > 0)
    .map(b => ({ obj: b, team: b.userData.team, pos: b.position, isPlayer: false }));
  if (M && M.alive) list.push({ obj: player, team: 'blue', pos: player.position, isPlayer: true });
  return list;
}
function chestOf(c) {
  return c.isPlayer
    ? player.position.clone().add(new THREE.Vector3(0, M.sliding ? 0.7 : 1.2, 0))
    : c.pos.clone().add(new THREE.Vector3(0, 1.3, 0));
}

function updateBot(b, dt) {
  const u = b.userData, D = M.diff;
  u.spd = 0;
  const flashing = M.t < u.flashUntil;
  if (flashing !== u.wasFlash) {
    u.wasFlash = flashing;
    for (const m of u.mats) { m.emissive.setHex(flashing ? 0xffffff : 0x000000); m.emissiveIntensity = flashing ? 0.7 : 0; }
  }

  if (u.dummy) {
    const nx = u.home + Math.sin(M.t * u.swaySpeed + u.phase) * u.swayAmp;
    if (!blocked(nx, b.position.z, 0, BOT_RADIUS, PLAYER_HEIGHT)) { u.spd = Math.abs(nx - b.position.x) / Math.max(dt, 1e-4); b.position.x = nx; }
    animateRig(b, dt);
    return;
  }

  const eye = b.position.clone().add(new THREE.Vector3(0, 1.6, 0));
  if (M.t >= u.retarget) {
    u.retarget = M.t + D.react;
    const hostiles = combatants().filter(c => c.team !== u.team)
      .map(c => ({ c, d: c.pos.distanceTo(b.position) }))
      .sort((a, z) => a.d - z.d);
    u.target = null; u.targetVisible = false;
    for (const h of hostiles.slice(0, 3)) {
      if (hasLOS(eye, chestOf(h.c))) { u.target = h.c; u.targetVisible = true; break; }
    }
    if (!u.target && hostiles.length) u.target = hostiles[0].c;
    const goal = u.target ? u.target.pos : new THREE.Vector3(0, 0, u.team === 'blue' ? -24 : 24);
    u.path = (!u.targetVisible || goal.distanceTo(b.position) > 16) ? navPath(b.position, goal) : null;
    u.pathIdx = 0;
  }
  const t = u.target;
  if (t && (t.isPlayer ? !M.alive : t.obj.userData.hp <= 0)) { u.target = null; u.retarget = 0; }

  const move = new THREE.Vector3();
  let dist = Infinity;
  if (u.target) {
    const toT = u.target.pos.clone().sub(b.position); toT.y = 0;
    dist = toT.length();
    const dir = toT.clone().normalize();
    b.rotation.y = Math.atan2(dir.x, dir.z);
    if (!u.targetVisible || dist > 16) {
      move.copy(followPath(b, u) || dir);
    } else if (D.noStrafe) {
      if (dist > 9) move.copy(dir).multiplyScalar(0.6);   // iniciante: anda reto e para
    } else {
      move.set(-dir.z, 0, dir.x).multiplyScalar(u.strafe);
      if (dist < 6) move.addScaledVector(dir, -0.7);
      else if (dist > 11) move.addScaledVector(dir, 0.6);
    }
  } else {
    move.copy(followPath(b, u) || new THREE.Vector3(0, 0, u.team === 'blue' ? -24 : 24).sub(b.position).setY(0).normalize());
  }
  if (M.t > u.strafeUntil) { u.strafe *= -1; u.strafeUntil = M.t + D.strafeT[0] + Math.random() * (D.strafeT[1] - D.strafeT[0]); }
  if (M.t < u.detourUntil) move.copy(u.detourDir);

  // Cartas dos bots (difícil e intenso): impulso de velocidade ao engajar de longe e cura quando ferido.
  if (D.cards) {
    if (u.target && dist > 14 && M.t >= u.boostCd) { u.boostUntil = M.t + 4; u.boostCd = M.t + 16; }
    if (u.hp < 45 && M.t >= u.healCd) { u.hp = Math.min(100, u.hp + 40); u.healCd = M.t + 28; }
  }

  const others = bots.map(o => o.position).filter(p => p !== b.position);
  if (M.alive) others.push(player.position);
  for (const p of others) {
    const dx = b.position.x - p.x, dz = b.position.z - p.z, d = Math.hypot(dx, dz);
    if (d > 0.001 && d < 1.3) move.add(new THREE.Vector3(dx / d, 0, dz / d).multiplyScalar((1.3 - d) * 2));
  }
  if (M.t < u.stopUntil) move.set(0, 0, 0);   // contra-strafe: para para atirar

  if (move.lengthSq() > 0) {
    move.normalize();
    const speed = D.speed * (M.t < u.boostUntil ? 1.45 : 1), before = b.position.clone();
    moveEntity(b.position, move.x * speed * dt, move.z * speed * dt, BOT_RADIUS, PLAYER_HEIGHT);
    const moved = before.distanceTo(b.position);
    u.spd = moved / Math.max(dt, 1e-4);
    if (moved < speed * dt * 0.25 && M.t >= u.detourUntil) {
      const side = Math.random() < 0.5 ? 1 : -1;
      u.detourDir.set(-move.z * side, 0, move.x * side);
      u.detourUntil = M.t + 0.7;
    }
  }
  animateRig(b, dt);

  if (u.target && u.targetVisible && dist < D.range && M.t >= u.nextFire) {
    u.nextFire = M.t + D.fire[0] + Math.random() * (D.fire[1] - D.fire[0]);
    if (D.counter) u.stopUntil = M.t + 0.12;
    botShoot(b, u.target, dist);
  }
}

function followPath(b, u) {
  if (!u.path) return null;
  while (u.pathIdx < u.path.length) {
    const wp = u.path[u.pathIdx];
    const d = Math.hypot(wp.x - b.position.x, wp.z - b.position.z);
    if (d < 0.6) { u.pathIdx++; continue; }
    return new THREE.Vector3(wp.x - b.position.x, 0, wp.z - b.position.z).divideScalar(d);
  }
  return null;
}

function botShoot(b, target, dist) {
  const u = b.userData, D = M.diff;
  b.updateMatrixWorld(true);
  const from = b.localToWorld(u.muzzleLocal.clone());
  const aim = chestOf(target);
  if (!hasLOS(from, aim)) return;
  const targetMoving = target.isPlayer ? M.speedNow > 1 : true;
  const still = M.t < u.stopUntil;
  const chance = THREE.MathUtils.clamp(D.acc - dist * D.accDist - (targetMoving ? D.movePen : 0) + (still ? 0.08 : 0), 0.04, D.accMax);
  const hit = Math.random() < chance;
  if (!hit) aim.add(new THREE.Vector3((Math.random() - 0.5) * 2.4, (Math.random() - 0.3) * 1.2, (Math.random() - 0.5) * 2.4));
  tracer(from, aim, u.team);
  botMuzzleLight(from);
  audio.shot('Rifle', from);
  if (!hit) return;
  const head = Math.random() < D.head;
  const dmg = (D.dmg[0] + Math.random() * (D.dmg[1] - D.dmg[0])) * (head ? 1.8 : 1);
  if (target.isPlayer) damagePlayer(dmg, b.position, u.name, 'RIFLE', head);
  else damageBot(target.obj, dmg, head, { team: u.team, name: u.name, isPlayer: false, weapon: 'RIFLE' });
}

let botFlashIdx = 0;
function botMuzzleLight(pos) {
  const f = botFlashPool[botFlashIdx++ % botFlashPool.length];
  if (!f) return;
  f.light.position.copy(pos);
  f.light.intensity = 5;
  f.until = M.t + 0.05;
}

function damageBot(bot, dmg, head, attacker) {
  const u = bot.userData;
  if (u.hp <= 0) return false;
  u.hp -= dmg;
  u.flashUntil = M.t + 0.08;
  if (u.hp <= 0) { killBot(bot, attacker, head); return true; }
  return false;
}

function removeCorpse(c) {
  scene.remove(c.g);
  for (const m of c.mats) m.dispose();
}
function killBot(bot, attacker, head) {
  const u = bot.userData;
  bots = bots.filter(b => b !== bot);
  if (u.tag) u.tag.visible = false;
  corpses.push({ g: bot, t0: M.t, mats: u.mats });
  if (corpses.length > 8) removeCorpse(corpses.shift());
  M.pendingSpawns.push({ team: u.team, name: u.name, dummy: u.dummy, at: M.t + (u.dummy ? 2 : 3) });

  if (M.mode === 'tdm') {
    if (attacker.team === 'blue' && u.team === 'red') M.blue++;
    if (attacker.team === 'red' && u.team === 'blue') M.red++;
  }
  if (attacker.isPlayer) {
    M.kills++;
    profile.stats.kills++;
    let reward = M.mode === 'tdm' ? KILL_REWARD : TRAINING_REWARD;
    if (head) { M.headshots++; profile.stats.headshots++; if (M.mode === 'tdm') reward += HEADSHOT_BONUS; }
    M.earned += reward;
    profile.credits += reward;
    saveProfile();
    toast(`+${reward} LC${head ? ' · HEADSHOT' : ''}`);
  }
  rosterAdd(attacker.name, 'k'); rosterAdd(u.name, 'd');
  killFeed(attacker.name, u.name, head, attacker.team, attacker.weapon);
  updateScoreHud();
  checkScoreLimit();
}
function updateCorpses(dt) {
  for (let i = corpses.length - 1; i >= 0; i--) {
    const c = corpses[i], k = Math.min(1, (M.t - c.t0) / 0.5);
    c.g.rotation.x = -Math.PI / 2 * k;
    c.g.position.y = 0.16 * k;
    if (M.t - c.t0 > 7) { removeCorpse(c); corpses.splice(i, 1); }
  }
}

/* ---------------- Jogador ---------------- */
function curWeapon() { return weapons[profile.loadout[M ? M.slot : 0]]; }

function damagePlayer(dmg, fromPos, killerName, wpn, head) {
  if (!M.alive || M.t < M.protectUntil || M.mode !== 'tdm') return;
  if (M.shield > 0) { const n = Math.min(M.shield, dmg); M.shield -= n; dmg -= n; }
  M.hp = Math.max(0, M.hp - dmg);
  M.lastDamage = M.t;
  updateVitals();
  showDamageDirection(fromPos);
  if (M.hp <= 0) playerDie(killerName, wpn, head);
}

function playerDie(killerName, wpn, head) {
  M.alive = false;
  M.deaths++;
  profile.stats.deaths++;
  saveProfile();
  M.respawnAt = M.t + RESPAWN_TIME;
  M.mouseDown = false; M.ads = false; M.sliding = false; M.reloadingWeapon = null;
  if (M.mode === 'tdm') M.red++;
  rosterAdd(killerName, 'k'); rosterAdd(profile.nick, 'd');
  killFeed(killerName, profile.nick, !!head, 'red', wpn);
  $('#deathBy').textContent = `por ${killerName}`;
  $('#death').classList.remove('hidden');
  gunHolder.visible = false;
  updateScoreHud();
  checkScoreLimit();
}

function respawnPlayer() {
  const p = findSpawn('blue', false);
  player.position.copy(p);
  player.rotation.set(0, 0, 0);
  M.pitch = 0; M.recoilPitch = 0; camera.rotation.z = 0;
  camera.position.y = EYE_HEIGHT;
  M.vy = 0; M.onGround = true;
  M.hp = MAX_HP; M.shield = MAX_SHIELD; M.alive = true;
  M.protectUntil = M.t + SPAWN_PROTECTION;
  M.ammo = weapons.map(w => ({ mag: w.mag, reserve: w.reserve }));
  M.reloadingWeapon = null;
  $('#death').classList.add('hidden');
  gunHolder.visible = true;
  updateVitals(); updateAmmoHud();
  toast('REENTRADA NA ARENA');
}

function effects() {
  const e = { speed: 1, sprint: 1, jump: 1, gravity: 1, slide: 1 };
  for (const id of profile.equipped) {
    if ((M.activeUntil[id] || 0) > M.t) for (const k in cards[id].effect) e[k] *= cards[id].effect[k];
  }
  return e;
}

const _fwd = new THREE.Vector3(), _right = new THREE.Vector3(), _dir = new THREE.Vector3();
function inputDirection() {
  _fwd.set(-Math.sin(player.rotation.y), 0, -Math.cos(player.rotation.y));
  _right.set(-_fwd.z, 0, _fwd.x);
  _dir.set(0, 0, 0);
  if (keys.KeyW) _dir.add(_fwd);
  if (keys.KeyS) _dir.sub(_fwd);
  if (keys.KeyD) _dir.add(_right);
  if (keys.KeyA) _dir.sub(_right);
  return _dir.lengthSq() ? _dir.normalize() : _dir;
}

function updatePlayer(dt) {
  if (!M.alive) {
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, 0.45, Math.min(1, dt * 4));
    camera.rotation.z = THREE.MathUtils.lerp(camera.rotation.z, 0.5, Math.min(1, dt * 3));
    return;
  }
  const e = effects();
  const dir = inputDirection();
  const moving = dir.lengthSq() > 0;
  const sprinting = (keys.ShiftLeft || keys.ShiftRight) && moving && !M.ads;
  let speed = (sprinting ? 9.5 * e.sprint : 6) * e.speed;
  if (M.ads) speed *= 0.6;

  if (M.sliding) {
    if (M.t >= M.slideUntil || !M.onGround) M.sliding = false;
    else {
      dir.copy(M.slideDir);
      const remaining = (M.slideUntil - M.t) / SLIDE_TIME;
      speed = 9.5 * 1.5 * e.slide * e.speed * (0.55 + 0.45 * remaining);
    }
  }
  const horizontal = (moving || M.sliding) ? speed : 0;
  moveEntity(player.position, dir.x * horizontal * dt, dir.z * horizontal * dt, PLAYER_RADIUS, PLAYER_HEIGHT);
  M.speedNow = horizontal;

  if (keys.Space && M.onGround) { M.vy = 7 * e.jump; M.onGround = false; M.sliding = false; }
  M.vy -= 18 * e.gravity * dt;
  let y = player.position.y + M.vy * dt;
  if (M.vy > 0) {
    const ceil = ceilingAt(player.position.x, player.position.z, player.position.y + PLAYER_HEIGHT, PLAYER_RADIUS);
    if (y + PLAYER_HEIGHT > ceil) { y = ceil - PLAYER_HEIGHT; M.vy = 0; }
  }
  const ground = groundAt(player.position.x, player.position.z, player.position.y, PLAYER_RADIUS);
  if (y <= ground) { y = ground; M.vy = 0; M.onGround = true; } else M.onGround = false;
  player.position.y = y;

  const eye = M.sliding ? SLIDE_EYE_HEIGHT : EYE_HEIGHT;
  camera.position.y = THREE.MathUtils.lerp(camera.position.y, eye, Math.min(1, dt * 14));
  M.bob += moving && M.onGround && !M.sliding ? dt * (sprinting ? 13 : 9) : 0;
  if (moving && M.onGround && !M.sliding) {
    M.stepAcc = (M.stepAcc || 0) + horizontal * dt;
    if (M.stepAcc > 2.3) { M.stepAcc = 0; audio.step(null, sprinting ? 0.9 : 0.55); }
  }
}

// Assistência de mira (opcional): 1 leve, 2 forte, 3 aimbot (trava na cabeça). Só contra bots.
function applyAimAssist(dt) {
  const lvl = Number(profile.settings.aim) || 0;
  if (!lvl || !M.alive) return;
  if (lvl < 3 && !(M.mouseDown || M.ads)) return;
  const cone = [0, 0.12, 0.25, 0.6][lvl], pull = [0, 3, 9, 40][lvl];
  const eye = player.position.clone().add(new THREE.Vector3(0, EYE_HEIGHT, 0));
  const py = player.rotation.y, pp = M.pitch;
  const fwd = new THREE.Vector3(-Math.sin(py) * Math.cos(pp), Math.sin(pp), -Math.cos(py) * Math.cos(pp));
  let best = null, bestA = cone;
  for (const b of bots) {
    if (b.userData.team === 'blue' || b.userData.hp <= 0) continue;
    const pt = b.position.clone().add(new THREE.Vector3(0, lvl === 3 ? 1.86 : 1.45, 0));
    const to = pt.clone().sub(eye), len = to.length();
    if (len > 90) continue;
    const a = Math.acos(THREE.MathUtils.clamp(fwd.dot(to) / len, -1, 1));
    if (a < bestA && hasLOS(eye, pt)) { bestA = a; best = pt; }
  }
  if (!best) return;
  const to = best.clone().sub(eye);
  const ty = Math.atan2(-to.x, -to.z), tp = Math.atan2(to.y, Math.hypot(to.x, to.z));
  let dy = ty - py;
  dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  const k = Math.min(1, pull * dt);
  player.rotation.y += dy * k;
  M.pitch = THREE.MathUtils.clamp(M.pitch + (tp - M.pitch) * k, -1.45, 1.45);
}

function trySlide() {
  if (!M.alive || !M.onGround || M.sliding || M.t < M.slideCd) return;
  const dir = inputDirection();
  if (!dir.lengthSq()) return;
  M.slideDir.copy(dir);
  M.sliding = true;
  M.slideUntil = M.t + SLIDE_TIME;
  M.slideCd = M.t + SLIDE_COOLDOWN;
}

/* ---------------- Disparo ---------------- */
function tryShoot() {
  if (!M || M.state !== 'playing' || !M.alive) return;
  const w = curWeapon();
  if (M.reloadingWeapon != null || M.t < M.switchUntil) return;
  if (M.t - M.lastShot < w.interval) return;

  if (w.type === 'Melee') { M.lastShot = M.t; meleeAttack(w); return; }

  const a = M.ammo[w.id];
  if (a.mag <= 0) {
    if (a.reserve > 0) startReload(); else if (!w.auto || !M.emptyWarned) { toast('SEM MUNIÇÃO'); M.emptyWarned = true; }
    return;
  }
  M.lastShot = M.t;
  a.mag--;

  camera.updateMatrixWorld(true);
  const origin = camera.getWorldPosition(new THREE.Vector3());
  const base = camera.getWorldDirection(new THREE.Vector3());
  const muzzlePos = muzzle.getWorldPosition(new THREE.Vector3());
  let spread = w.spread;
  if (M.ads) spread *= w.scope ? 0 : (w.pellets > 1 ? 0.8 : 0.4);
  if (M.speedNow > 1) spread *= 1.5;
  if (!M.onGround) spread *= 2;

  const B = BALLISTICS[w.type];
  for (let i = 0; i < w.pellets; i++) {
    const dir = base.clone();
    if (spread > 0) {
      dir.x += (Math.random() - 0.5) * 2 * spread;
      dir.y += (Math.random() - 0.5) * 2 * spread;
      dir.z += (Math.random() - 0.5) * 2 * spread;
      dir.normalize();
    }
    fireBullet(origin.clone().addScaledVector(dir, 0.5), dir, w, B, i < 2 || w.pellets === 1);
  }
  audio.shot(w.type, null);

  // Clarão, coice e munição.
  muzzleFlash.visible = true;
  muzzleFlash.rotation.z = Math.random() * Math.PI;
  muzzleFlash.scale.setScalar(0.7 + Math.random() * 0.6);
  flashLight.intensity = 4;
  M.flashUntil = M.t + 0.05;
  M.recoil = Math.min(M.recoil + 1, 3);
  M.recoilPitch += w.kick * (M.ads ? 0.6 : 1);
  M.emptyWarned = false;
  updateAmmoHud();
  if (a.mag === 0 && a.reserve > 0 && !w.auto) startReload();
}

function onLampShot(lamp, point) {
  breakLamp(lamp, point);
}

function meleeAttack(w) {
  M.swing = 1;
  const fwd = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
  let best = null, bestD = w.range;
  for (const b of bots) {
    if (b.userData.team === 'blue') continue;
    const to = b.position.clone().sub(player.position).setY(0);
    const d = to.length();
    if (d < bestD && to.normalize().dot(fwd) > 0.5) { best = b; bestD = d; }
  }
  if (best) {
    const killed = damageBot(best, w.damage, false, { team: 'blue', name: profile.nick, isPlayer: true, weapon: w.name });
    showHitmarker(killed, false);
  }
}

function startReload() {
  if (!M || !M.alive || M.reloadingWeapon != null) return;
  const w = curWeapon();
  const a = M.ammo[w.id];
  if (w.type === 'Melee' || a.mag >= w.mag || a.reserve <= 0) return;
  M.reloadingWeapon = w.id;
  M.reloadUntil = M.t + w.reload;
  M.ads = false;
  updateAmmoHud();
}
function finishReload() {
  const w = weapons[M.reloadingWeapon];
  const a = M.ammo[w.id];
  const n = Math.min(w.mag - a.mag, a.reserve);
  a.mag += n; a.reserve -= n;
  M.reloadingWeapon = null;
  updateAmmoHud();
}

function switchSlot(slot) {
  if (!M.alive || slot === M.slot) return;
  M.slot = slot;
  M.reloadingWeapon = null;
  M.switchUntil = M.t + 0.35;
  M.ads = false;
  M.emptyWarned = false;
  equipViewModel();
  updateAmmoHud();
}

function toggleFlashlight(force) {
  M.flashlightOn = force ?? !M.flashlightOn;
  flashlight.intensity = M.flashlightOn ? 70 : 0;
  $('#flashHud').classList.toggle('on', M.flashlightOn);
}

/* ---------------- Cartas ---------------- */
function activateCard(slot) {
  const id = profile.equipped[slot];
  if (id == null) return toast('SLOT SEM CARTA');
  const c = cards[id];
  if ((M.activeUntil[id] || 0) > M.t) return toast(`${c.name.toUpperCase()} JÁ ESTÁ ATIVA`);
  if ((M.cooldownUntil[id] || 0) > M.t) return toast('HABILIDADE EM RECARGA');
  M.activeUntil[id] = M.t + c.duration;
  M.cooldownUntil[id] = M.t + c.duration + c.cooldown;
  toast(`${c.name.toUpperCase()} ATIVADA`);
}

/* ---------------- Efeitos visuais ---------------- */
function disposeFx(f) {
  scene.remove(f.obj);
  if (f.disposeGeometry) f.obj.geometry.dispose();
  if (!f.shared) f.obj.material.dispose();
}
function addFx(obj, life, disposeGeometry, vel = null, o = {}) {
  scene.add(obj);
  fx.push({ obj, until: M.t + life, life, disposeGeometry, vel, spin: o.spin || null, shared: !!o.shared, fade: o.fade !== false, rest: false });
  while (fx.length > 380) disposeFx(fx.shift());
}
function sparkBurst(point, vel) {
  const s = new THREE.Mesh(sharedGeo.spark, new THREE.MeshBasicMaterial({ color: 0xfff1c2, transparent: true }));
  s.position.copy(point);
  s.scale.setScalar(0.5 + Math.random() * 0.6);
  addFx(s, 0.5 + Math.random() * 0.5, false, vel);
}
function tracer(from, to, kind) {
  const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: TRACER_COLOR[kind], transparent: true, opacity: 0.85 }));
  addFx(line, 0.07, true);
}
function spark(point) {
  const s = new THREE.Mesh(sharedGeo.spark, new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true }));
  s.position.copy(point);
  addFx(s, 0.25, false);
}
// Cacos de vidro com giro, gravidade e quique; ficam no chão alguns segundos. kind 1 = lâmpada (com faíscas).
function shatter(p, n, kind) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(CG.shard, CM.glass);
    m.position.set(p.x + (Math.random() - 0.5) * 0.3, p.y + (Math.random() - 0.5) * 0.2, p.z + (Math.random() - 0.5) * 0.3);
    m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    m.scale.setScalar(0.7 + Math.random() * 1.3);
    const v = new THREE.Vector3((Math.random() - 0.5) * (kind ? 3 : 4), Math.random() * (kind ? 1.5 : 3), (Math.random() - 0.5) * (kind ? 3 : 4));
    addFx(m, 4 + Math.random() * 3, false, v, { spin: new THREE.Vector3(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6), shared: true, fade: false });
  }
  if (kind) for (let i = 0; i < 10; i++) sparkBurst(p, new THREE.Vector3((Math.random() - 0.5) * 5, Math.random() * 3, (Math.random() - 0.5) * 5));
  audio.glass(p);
}
function impactDecal(point, normal) {
  const d = new THREE.Mesh(CG.decal, CM.decal);
  d.position.copy(point).addScaledVector(normal, 0.012);
  d.lookAt(point.x + normal.x, point.y + normal.y, point.z + normal.z);
  addFx(d, 14, false, null, { shared: true, fade: false });
}
function removeCollider(mesh) {
  const i = colliderMeshes.indexOf(mesh);
  if (i >= 0) { colliderMeshes.splice(i, 1); colliderBoxes.splice(i, 1); }
}
function breakGlass(mesh, point) {
  removeCollider(mesh);
  scene.remove(mesh);
  mesh.geometry.dispose();
  shatter(point, 18, 0);
}
// Projétil com balística: perde velocidade (arrasto) e cai (gravidade); o dano cai com a distância e a velocidade.
function fireBullet(origin, dir, w, B, visible) {
  const b = { pos: origin.clone(), vel: dir.clone().multiplyScalar(B.speed), v0: B.speed, drag: B.drag, travelled: 0, w, mul: 1, mesh: null };
  if (visible) {
    b.mesh = new THREE.Mesh(CG.streak, CM.streak);
    b.mesh.position.copy(b.pos);
    scene.add(b.mesh);
  }
  bullets.push(b);
}
function dropBullet(i) {
  const b = bullets[i];
  if (b.mesh) scene.remove(b.mesh);
  bullets.splice(i, 1);
}
function handleBulletHit(b, hit, dir) {
  const info = hit.object.userData, w = b.w, dist = b.travelled + hit.distance;
  if (info.glass) {   // vidraça quebra e a bala atravessa mais fraca
    breakGlass(hit.object, hit.point);
    b.mul *= 0.75; b.vel.multiplyScalar(0.8);
    b.pos.copy(hit.point).addScaledVector(dir, 0.06);
    b.travelled = dist;
    return false;
  }
  if (info.lamp) { breakLamp(info.lamp, hit.point); return true; }
  if (info.bot) {
    if (info.bot.userData.team === 'blue') { spark(hit.point); return true; }
    const head = info.part === 'head';
    const falloff = dist <= w.falloff ? 1 : Math.max(0.5, 1 - ((dist - w.falloff) / (w.range - w.falloff)) * 0.5);
    const vk = THREE.MathUtils.lerp(0.65, 1, Math.min(1, b.vel.length() / b.v0));
    const killed = damageBot(info.bot, w.damage * (head ? w.head : 1) * falloff * vk * b.mul, head, { team: 'blue', name: profile.nick, isPlayer: true, weapon: w.name });
    showHitmarker(killed, head);
    return true;
  }
  const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
  impactDecal(hit.point, n);
  spark(hit.point);
  return true;
}
function updateBullets(dt) {
  if (!bullets.length) return;
  const targets = colliderMeshes.concat(bots.flatMap(b => b.userData.hitMeshes), lamps.filter(l => l.alive).map(l => l.bulb));
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.vel.y -= BULLET_G * dt;
    const step = b.vel.length() * dt;
    b.vel.multiplyScalar(Math.exp(-b.drag * step));
    const dir = b.vel.clone().normalize();
    _rc.set(b.pos, dir);
    _rc.far = step;
    const hit = _rc.intersectObjects(targets, false)[0];
    if (hit) {
      if (handleBulletHit(b, hit, dir)) { dropBullet(i); continue; }
    } else {
      b.pos.addScaledVector(dir, step);
      b.travelled += step;
    }
    if (b.pos.y < 0.02) { spark(b.pos); dropBullet(i); continue; }
    if (b.travelled > b.w.range * 1.3) { dropBullet(i); continue; }
    if (b.mesh) { b.mesh.position.copy(b.pos); b.mesh.lookAt(b.pos.x + b.vel.x, b.pos.y + b.vel.y, b.pos.z + b.vel.z); }
  }
}
function updateFx(dt) {
  fx = fx.filter(f => {
    if (f.vel && dt && !f.rest) {
      f.vel.y -= 9.8 * dt;
      f.obj.position.addScaledVector(f.vel, dt);
      if (f.spin) { f.obj.rotation.x += f.spin.x * dt; f.obj.rotation.y += f.spin.y * dt; f.obj.rotation.z += f.spin.z * dt; }
      if (f.obj.position.y < 0.03) {
        f.obj.position.y = 0.03;
        if (f.shared) f.rest = true;
        else { f.vel.y *= -0.3; f.vel.x *= 0.6; f.vel.z *= 0.6; }
      }
    }
    const left = f.until - M.t;
    if (left <= 0) { disposeFx(f); return false; }
    if (f.shared) { if (left < 0.6) f.obj.scale.setScalar(Math.max(0.01, left / 0.6)); }
    else if (f.fade) f.obj.material.opacity = Math.min(1, left / f.life);
    return true;
  });
}
function clearFx() {
  for (const f of fx) disposeFx(f);
  fx = [];
  for (const b of bullets) if (b.mesh) scene.remove(b.mesh);
  bullets.length = 0;
}

function updateViewModel(dt) {
  const w = curWeapon();
  const scoped = w.scope && M.ads && camera.fov < 30;
  const targetFov = M.ads ? (w.scope ? 22 : 55) : profile.settings.fov;
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 14));
    camera.updateProjectionMatrix();
  }
  $('#scope').classList.toggle('hidden', !scoped);
  $('#crosshair').classList.toggle('hidden', M.ads && !(w.type === 'Pistol' || w.type === 'Melee') || !M.alive);
  updateCrosshair();
  if (gunModel) gunModel.visible = !scoped;

  M.recoil = Math.max(0, M.recoil - dt * 12);
  M.recoilPitch = Math.max(0, M.recoilPitch - dt * 0.35);
  M.swing = Math.max(0, M.swing - dt * 5);
  camera.rotation.x = THREE.MathUtils.clamp(M.pitch + M.recoilPitch, -1.45, 1.45);

  const hip = w.type === 'Pistol' ? [0.2, -0.2, -0.42] : [0.26, -0.24, -0.5];
  const ads = [0, w.type === 'Pistol' ? -0.12 : -0.155, -0.4];
  const target = M.ads ? ads : hip;
  const bobX = Math.sin(M.bob) * 0.012, bobY = Math.abs(Math.cos(M.bob)) * 0.012;
  const reloadDip = M.reloadingWeapon != null ? 0.12 : 0;
  const switchDip = M.t < M.switchUntil ? (M.switchUntil - M.t) * 0.6 : 0;
  gunHolder.position.x = THREE.MathUtils.lerp(gunHolder.position.x, target[0] + bobX, Math.min(1, dt * 16));
  gunHolder.position.y = THREE.MathUtils.lerp(gunHolder.position.y, target[1] - bobY - reloadDip - switchDip, Math.min(1, dt * 16));
  gunHolder.position.z = target[2] + M.recoil * 0.025;
  gunHolder.rotation.x = M.recoil * 0.03 + (M.reloadingWeapon != null ? -0.5 : 0) + (w.type === 'Melee' ? 0.25 - M.swing * 1.2 : 0);
  gunHolder.rotation.y = w.type === 'Melee' ? M.swing * 0.6 : 0;

  if (M.t >= M.flashUntil) { if (muzzleFlash) muzzleFlash.visible = false; flashLight.intensity = 0; }
}

/* ---------------- HUD ---------------- */
function updateVitals() {
  $('#hpbar').style.width = (M.hp / MAX_HP) * 100 + '%';
  $('#shbar').style.width = (M.shield / MAX_SHIELD) * 100 + '%';
  $('#hptext').textContent = Math.ceil(M.hp);
  $('#shtext').textContent = Math.ceil(M.shield);
}
function updateAmmoHud() {
  const w = curWeapon();
  $('#weaponname').textContent = `${w.name} · ${SLOT_NAMES[M.slot]}`;
  const im = $('#weaponimg');
  if (im.dataset.id !== String(w.id)) { im.dataset.id = w.id; im.src = weaponIcon(w); }
  const a = M.ammo[w.id];
  $('#ammo').textContent = w.type === 'Melee' ? '∞' : `${a.mag} / ${a.reserve}`;
  $('#reload').textContent = M.reloadingWeapon != null ? 'RECARREGANDO...' : (w.type !== 'Melee' && a.mag === 0 ? (a.reserve > 0 ? 'PRESSIONE R' : 'SEM MUNIÇÃO') : '');
}
function updateScoreHud() {
  if (M.mode === 'tdm') $('#score').textContent = `${M.blue} — ${M.red}`;
  else $('#score').textContent = `${M.kills} ALVOS`;
  $('#money').textContent = `+${M.earned.toLocaleString('pt-BR')} LC`;
}
function buildCardsHud() {
  const root = $('#cardsHud');
  root.replaceChildren();
  for (let i = 0; i < 3; i++) {
    const id = profile.equipped[i];
    const slot = el('div', 'cardslot');
    slot.append(el('b', null, String(i + 1)), el('span', 'cardname', id == null ? 'VAZIO' : cards[id].name.toUpperCase()), el('em', 'cardstate', ''));
    root.append(slot);
  }
  M.cardHudCache = [];
}
function updateCardsHud() {
  const slots = $('#cardsHud').children;
  for (let i = 0; i < 3; i++) {
    const id = profile.equipped[i];
    let state = '', cls = 'cardslot';
    if (id != null) {
      const active = (M.activeUntil[id] || 0) - M.t, cd = (M.cooldownUntil[id] || 0) - M.t;
      if (active > 0) { state = `ATIVA ${Math.ceil(active)}s`; cls += ' active'; }
      else if (cd > 0) { state = `${Math.ceil(cd)}s`; cls += ' cooling'; }
      else { state = 'PRONTA'; cls += ' ready'; }
    } else cls += ' empty';
    const key = cls + state;
    if (M.cardHudCache[i] !== key) {
      M.cardHudCache[i] = key;
      slots[i].className = cls;
      slots[i].querySelector('.cardstate').textContent = state;
    }
  }
}
let lastClock = '', lastTimer = '';
function updateTimerHud() {
  const hh = Math.floor(M.tod), mm = Math.floor((M.tod - hh) * 60);
  const clock = `${ENV.dayK < 0.5 ? '☾' : '☀'} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  if (clock !== lastClock) { lastClock = clock; $('#clock').textContent = clock; }
  let txt = 'LIVRE';
  if (M.mode === 'tdm') {
    const s = Math.max(0, Math.ceil(M.timeLeft));
    txt = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }
  if (txt !== lastTimer) { lastTimer = txt; $('#timer').textContent = txt; }
}
let hitTimer = null;
function showHitmarker(kill, head) {
  const h = $('#hitmarker');
  h.className = kill ? 'kill' : head ? 'head' : '';
  h.style.display = 'block';
  clearTimeout(hitTimer);
  hitTimer = setTimeout(() => (h.style.display = 'none'), kill ? 220 : 110);
}
function showDamageDirection(fromPos) {
  player.updateMatrixWorld(true);
  const local = player.worldToLocal(fromPos.clone());
  const angle = Math.atan2(local.x, -local.z);
  const arrow = $('#dmgArrow');
  arrow.style.transform = `translate(-50%, -50%) rotate(${angle}rad)`;
  arrow.classList.remove('show'); void arrow.offsetWidth; arrow.classList.add('show');
  const v = $('#dmgVignette');
  v.classList.remove('show'); void v.offsetWidth; v.classList.add('show');
}
function killFeed(killer, victim, head, team, weapon) {
  const feed = $('#killfeed');
  const row = el('div', `feedrow ${team}`);
  row.append(el('b', null, killer), el('em', null, weapon || 'ARMA'), el('span', head ? 'hs' : null, head ? ' ⌖ ' : ' ✕ '), el('i', null, victim));
  feed.prepend(row);
  while (feed.children.length > 5) feed.lastChild.remove();
  setTimeout(() => row.remove(), 5000);
}
// Mira dinâmica: abre ao correr, pular e atirar.
function updateCrosshair() {
  const target = 4 + (M.speedNow > 1 ? 4 : 0) + (M.onGround ? 0 : 6) + M.recoil * 3;
  if (crossGap < 0) crossGap = target;
  crossGap += (target - crossGap) * 0.25;
  $('#crosshair').style.setProperty('--g', crossGap.toFixed(1) + 'px');
}
// Placar (TAB): abates e mortes de cada jogador.
function rosterInit() {
  roster.clear();
  if (M.mode !== 'tdm') return;
  const add = (name, team) => roster.set(name, { name, team, k: 0, d: 0 });
  add(profile.nick, 'blue');
  for (let i = 1; i <= 4; i++) add(`ALIADO-${i}`, 'blue');
  for (let i = 1; i <= 5; i++) add(`HOSTIL-${i}`, 'red');
}
function rosterAdd(name, what) {
  const r = roster.get(name);
  if (r) r[what]++;
}
function fillTeam(table, team) {
  table.replaceChildren();
  const head = document.createElement('tr');
  for (const t of ['JOGADOR', 'K', 'M']) head.append(el('th', null, t));
  table.append(head);
  [...roster.values()].filter(r => r.team === team).sort((a, b) => b.k - a.k).forEach(r => {
    const tr = document.createElement('tr');
    if (r.name === profile.nick) tr.className = 'me';
    for (const v of [r.name, r.k, r.d]) tr.append(el('td', null, String(v)));
    table.append(tr);
  });
}
function updateScoreboard(dt) {
  const show = !!keys.Tab && M.mode === 'tdm' && M.state === 'playing';
  $('#scoreboard').classList.toggle('hidden', !show);
  if (!show) return;
  sbT -= dt;
  if (sbT > 0) return;
  sbT = 0.25;
  fillTeam($('#sbBlue'), 'blue');
  fillTeam($('#sbRed'), 'red');
}
// Radar redondo girando com a visão; inimigos só aparecem com linha de visão.
let radarCtx = null;
function buildRadarBase() { radarCtx = $('#radar').getContext('2d'); }
function updateRadar(dt) {
  radarT -= dt;
  if (radarT > 0 || !radarCtx || !M) return;
  radarT = 0.05;
  const c = radarCtx, S = 340, C = S / 2, K = 4, y = player.rotation.y;
  const fx_ = -Math.sin(y), fz = -Math.cos(y), rx = Math.cos(y), rz = -Math.sin(y);
  const px = player.position.x, pz = player.position.z;
  const tr = (x, z) => { const dx = x - px, dz = z - pz; return [C + (dx * rx + dz * rz) * K, C - (dx * fx_ + dz * fz) * K]; };
  c.clearRect(0, 0, S, S);
  c.save();
  c.beginPath(); c.arc(C, C, C - 2, 0, Math.PI * 2); c.clip();
  c.fillStyle = 'rgba(8,16,28,0.78)'; c.fillRect(0, 0, S, S);
  c.fillStyle = 'rgba(120,150,180,0.35)';
  for (const [x0, x1, z0, z1] of BUILDINGS) {
    c.beginPath();
    [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].forEach(([x, z], i) => { const [a, b] = tr(x, z); i ? c.lineTo(a, b) : c.moveTo(a, b); });
    c.closePath(); c.fill();
  }
  const eyeP = player.position.clone().add(new THREE.Vector3(0, 1.5, 0));
  for (const cb of combatants()) {
    if (cb.isPlayer) continue;
    const ally = cb.team === 'blue';
    if (!ally && !(M.alive && hasLOS(eyeP, chestOf(cb)))) continue;
    const [a, b] = tr(cb.pos.x, cb.pos.z);
    c.fillStyle = ally ? '#3d8bff' : '#ff5268';
    c.beginPath(); c.arc(a, b, 7, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = '#ffffff';
  c.beginPath(); c.moveTo(C, C - 11); c.lineTo(C - 8, C + 8); c.lineTo(C + 8, C + 8); c.closePath(); c.fill();
  c.restore();
}

/* ============================================================
   FLUXO DA PARTIDA
   ============================================================ */
function newMatch(mode) {
  const d = Number($('#duration').value), dur = DURATIONS.includes(d) ? d : 5;
  const st = $('#startTime').value, tod0 = START_TIMES[st] !== undefined ? START_TIMES[st] : Math.random() * 24;
  return {
    mode, state: 'paused', t: 0, timeLeft: dur * 60, dur, scoreLimit: Math.round(SCORE_LIMIT * dur / 5), tod0, tod: tod0,
    blue: 0, red: 0, kills: 0, deaths: 0, headshots: 0, earned: 0,
    hp: MAX_HP, shield: MAX_SHIELD, alive: true, respawnAt: 0, protectUntil: 0, lastDamage: -99,
    vy: 0, onGround: true, speedNow: 0, bob: 0, pitch: 0, recoilPitch: 0, recoil: 0, swing: 0,
    sliding: false, slideUntil: 0, slideCd: 0, slideDir: new THREE.Vector3(),
    slot: 0, ammo: weapons.map(w => ({ mag: w.mag, reserve: w.reserve })), reloadingWeapon: null, reloadUntil: 0,
    lastShot: -99, switchUntil: 0, flashUntil: 0, emptyWarned: false, ads: false, mouseDown: false,
    activeUntil: {}, cooldownUntil: {}, pendingSpawns: [], cardHudCache: []
  };
}

function clearBots() {
  for (const b of bots) {
    scene.remove(b);
    for (const m of b.userData.mats) m.dispose();
  }
  bots = [];
  for (const c of corpses) removeCorpse(c);
  corpses.length = 0;
}

function start() {
  profile.nick = cleanNick($('#nickname').value);
  saveProfile();
  const mode = $('#mode').value;
  $('#menu').classList.add('hidden');
  $('#panel').classList.add('hidden');
  $('#game').classList.remove('hidden');
  $('#end').classList.add('hidden');
  $('#death').classList.add('hidden');
  $('#killfeed').replaceChildren();
  for (const k in keys) keys[k] = false;

  M = newMatch(mode);
  const dk = $('#difficulty').value;
  M.diff = DIFFS[dk] || DIFFS.intermediario;
  profile.settings.difficulty = dk;
  profile.settings.duration = M.dur;
  profile.settings.startTime = $('#startTime').value;
  ENV.cloudCover = 0.3 + Math.random() * 0.4;
  saveProfile();
  pendingMap = chooseMap();
  document.body.classList.add('ingame');
  if (TOUCH) { document.documentElement.requestFullscreen?.().catch(() => {}); screen.orientation?.lock?.('landscape').catch(() => {}); }
  if (!renderer) initWorld();
  loadMap(pendingMap);
  clearBots();
  clearFx();
  updateEnvironment(true);
  resetLamps();
  rosterInit();
  audio.init();
  toggleFlashlight(false);

  player.position.set(0, 0, 25);
  player.rotation.set(0, 0, 0);
  camera.rotation.set(0, 0, 0);
  camera.position.set(0, EYE_HEIGHT, 0);
  camera.fov = profile.settings.fov; camera.updateProjectionMatrix();
  gunHolder.visible = true;

  if (mode === 'tdm') {
    for (let i = 1; i <= 4; i++) spawnBot('blue', `ALIADO-${i}`);
    for (let i = 1; i <= 5; i++) spawnBot('red', `HOSTIL-${i}`);
  } else {
    for (let i = 1; i <= 7; i++) spawnBot('red', `ALVO-${i}`, true);
  }

  $('#matchlabel').textContent = mode === 'tdm' ? `TEAM DEATHMATCH · ${M.scoreLimit} PONTOS · ${M.dur} MIN · ${M.diff.label} · ${MAPS[currentMap].name}` : `TREINAMENTO · ${MAPS[currentMap].name}`;
  equipViewModel();
  buildCardsHud();
  updateVitals(); updateAmmoHud(); updateScoreHud(); updateTimerHud(); updateCardsHud();
  clock.getDelta();
  showPause('PRONTO PARA OPERAR', 'ENTRAR NA ARENA', mode === 'tdm' ? 'Sua equipe (azul) contra a equipe hostil (vermelha).' : 'Alvos de treino não revidam.');
  lockPointer();
}

function stop() {
  M = null;
  document.body.classList.remove('ingame');
  document.exitPointerLock?.();
  $('#game').classList.add('hidden');
  $('#pause').classList.add('hidden');
  $('#end').classList.add('hidden');
  $('#death').classList.add('hidden');
  $('#scope').classList.add('hidden');
  $('#menu').classList.remove('hidden');
  clearBots();
  clearFx();
  refreshCredits();
}

function checkScoreLimit() {
  if (M.mode === 'tdm' && M.state !== 'ended' && (M.blue >= M.scoreLimit || M.red >= M.scoreLimit)) finish();
}

function finish() {
  if (M.state === 'ended') return;
  M.state = 'ended';
  M.mouseDown = false;
  document.exitPointerLock?.();
  const won = M.blue > M.red;
  const draw = M.blue === M.red;
  profile.stats.matches++;
  if (won) { profile.stats.wins++; profile.credits += WIN_BONUS; M.earned += WIN_BONUS; }
  saveProfile();
  $('#endTitle').textContent = won ? 'VITÓRIA' : draw ? 'EMPATE' : 'DERROTA';
  $('#endStats').textContent =
    `Placar ${M.blue} — ${M.red} · Eliminações ${M.kills} · Mortes ${M.deaths} · Headshots ${M.headshots}` +
    ` · Créditos ganhos ${M.earned.toLocaleString('pt-BR')} LC${won ? ` (inclui bônus de vitória ${WIN_BONUS})` : ''}`;
  $('#pause').classList.add('hidden');
  $('#death').classList.add('hidden');
  $('#scope').classList.add('hidden');
  $('#end').classList.remove('hidden');
}

function showPause(title, button, msg = '') {
  $('#pauseTitle').textContent = title;
  $('#resume').textContent = button;
  $('#pauseMsg').textContent = msg;
  $('#pauseSettings').replaceChildren(buildSettings(true));
  $('#pause').classList.remove('hidden');
}
function pauseGame() {
  if (!M || M.state !== 'playing') return;
  M.state = 'paused';
  M.mouseDown = false; M.ads = false;
  for (const k in keys) keys[k] = false;
  showPause('OPERAÇÃO PAUSADA', 'CONTINUAR');
}
function lockPointer() {
  if (TOUCH) {   // sem captura de mouse no toque: entra direto na partida
    if (M && M.state === 'paused') { M.state = 'playing'; $('#pause').classList.add('hidden'); clock.getDelta(); }
    return;
  }
  try {
    const p = renderer.domElement.requestPointerLock();
    if (p && p.catch) p.catch(() => pointerLockFailed());
  } catch { pointerLockFailed(); }
}
function pointerLockFailed() {
  if (M && M.state === 'paused') $('#pauseMsg').textContent = 'Não foi possível capturar o mouse. Aguarde um instante e clique de novo.';
}

/* ---------------- Loop principal ---------------- */
function update(dt) {
  M.t += dt;
  M.tod = (M.tod0 + 24 * M.t / (M.dur * 60)) % 24;   // a partida inteira percorre as 24 h do dia
  updatePlayer(dt);
  applyAimAssist(dt);
  if (M.mouseDown && curWeapon().auto) tryShoot();
  if (M.reloadingWeapon != null && M.t >= M.reloadUntil) finishReload();

  for (const b of [...bots]) updateBot(b, dt);
  M.pendingSpawns = M.pendingSpawns.filter(s => {
    if (s.at > M.t) return true;
    spawnBot(s.team, s.name, s.dummy);
    return false;
  });

  if (M.alive && M.t - M.lastDamage > SHIELD_DELAY && M.shield < MAX_SHIELD) {
    M.shield = Math.min(MAX_SHIELD, M.shield + SHIELD_REGEN * dt);
    updateVitals();
  }
  if (!M.alive) {
    $('#deathTimer').textContent = `RETORNO EM ${Math.max(0, Math.ceil(M.respawnAt - M.t))}`;
    if (M.t >= M.respawnAt) respawnPlayer();
  }
  if (M.mode === 'tdm') {
    M.timeLeft -= dt;
    if (M.timeLeft <= 0) { M.timeLeft = 0; finish(); }
  }
  updateBullets(dt);
  updateCorpses(dt);
  updateLamps();
  for (const f of botFlashPool) if (M.t >= f.until) f.light.intensity = 0;
  updateViewModel(dt);
  updateTimerHud();
  updateCardsHud();
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!M) return;
  const running = M.state === 'playing';
  if (running) update(dt);
  updateFx(running ? dt : 0);
  updateDust(dt);
  updateEnvironment();
  updatePost(dt);
  if (TOUCH) $('#tAim').classList.toggle('on', !!M.ads);
  updateRadar(dt);
  updateScoreboard(dt);
  if (composer) composer.render(); else renderer.render(scene, camera);
}

function resize() {
  if (!renderer) return;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  if (composer) composer.setSize(innerWidth, innerHeight);
}

/* ---------------- Entrada ---------------- */
function bindGameInput() {
  const canvas = renderer.domElement;
  window.addEventListener('resize', resize);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('click', () => { if (M && M.state === 'paused') lockPointer(); });

  document.addEventListener('pointerlockchange', () => {
    if (!M) return;
    const locked = document.pointerLockElement === canvas;
    if (locked && M.state === 'paused') {
      M.state = 'playing';
      $('#pause').classList.add('hidden');
      clock.getDelta();
    } else if (!locked && M.state === 'playing') {
      pauseGame();
    }
  });
  document.addEventListener('pointerlockerror', pointerLockFailed);

  canvas.addEventListener('mousedown', e => {
    if (!M || M.state !== 'playing' || !M.alive) return;
    if (e.button === 0) { M.mouseDown = true; tryShoot(); }
    if (e.button === 2 && curWeapon().type !== 'Melee' && M.reloadingWeapon == null) M.ads = true;
  });
  document.addEventListener('mouseup', e => {
    if (!M) return;
    if (e.button === 0) M.mouseDown = false;
    if (e.button === 2) M.ads = false;
  });
  document.addEventListener('mousemove', e => {
    if (!M || M.state !== 'playing' || document.pointerLockElement !== canvas) return;
    const sens = 0.0022 * profile.settings.sensitivity * (camera.fov / profile.settings.fov);
    player.rotation.y -= e.movementX * sens;
    M.pitch = THREE.MathUtils.clamp(M.pitch - e.movementY * sens, -1.45, 1.45);
  });
  document.addEventListener('wheel', e => {
    if (!M || M.state !== 'playing') return;
    switchSlot((M.slot + (e.deltaY > 0 ? 1 : 2)) % 3);
  }, { passive: true });

  document.addEventListener('keydown', e => {
    if (!M || M.state !== 'playing') return;
    keys[e.code] = true;
    if (e.code === 'Space' || e.code === 'Tab') e.preventDefault();
    if (e.repeat) return;
    switch (e.code) {
      case 'KeyR': startReload(); break;
      case 'KeyC': trySlide(); break;
      case 'KeyQ': switchSlot((M.slot + 1) % 3); break;
      case 'Digit1': activateCard(0); break;
      case 'Digit2': activateCard(1); break;
      case 'Digit3': activateCard(2); break;
      case 'KeyP': document.exitPointerLock?.(); break;
      case 'KeyF': toggleFlashlight(); break;
    }
  });
  document.addEventListener('keyup', e => { keys[e.code] = false; });
  window.addEventListener('blur', () => { if (M && M.state === 'playing') document.exitPointerLock?.(); pauseGame(); });
  if (TOUCH) bindTouch();
}
// Controles de toque: manche virtual à esquerda, olhar arrastando à direita, botões de ação.
function bindTouch() {
  const cap = (e, id) => { try { e.setPointerCapture(id); } catch { /* ponteiro sintético */ } };
  const act = f => { if (M && M.state === 'playing' && M.alive) f(); };
  const hold = (id, down, up) => {
    const b = $(id);
    b.addEventListener('pointerdown', e => { e.preventDefault(); cap(b, e.pointerId); b.classList.add('on'); act(down); });
    const end = () => { b.classList.remove('on'); up(); };
    b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end);
  };
  hold('#tFire', () => { M.mouseDown = true; tryShoot(); }, () => { if (M) M.mouseDown = false; });
  hold('#tJump', () => { keys.Space = true; }, () => { keys.Space = false; });
  hold('#tTab', () => { keys.Tab = true; }, () => { keys.Tab = false; });
  const tap = (id, f) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); act(f); });
  tap('#tReload', startReload); tap('#tSlide', trySlide); tap('#tFlash', toggleFlashlight);
  tap('#tSwap', () => switchSlot((M.slot + 1) % 3));
  tap('#tAim', () => { if (M.ads) M.ads = false; else if (curWeapon().type !== 'Melee' && M.reloadingWeapon == null) M.ads = true; });
  $('#tPause').addEventListener('pointerdown', e => { e.preventDefault(); pauseGame(); });
  $('#cardsHud').addEventListener('pointerdown', e => {
    const slot = e.target.closest('.cardslot');
    if (slot) act(() => activateCard([...$('#cardsHud').children].indexOf(slot)));
  });

  const mv = $('#touchMove'), base = $('#joyBase'), knob = $('#joyKnob');
  let jid = null, ox = 0, oy = 0;
  const setKeys = (vx, vy) => {
    keys.KeyW = vy < -0.35; keys.KeyS = vy > 0.35; keys.KeyA = vx < -0.35; keys.KeyD = vx > 0.35;
    keys.ShiftLeft = Math.hypot(vx, vy) > 0.95 && vy < -0.35;   // empurrar até o fim = correr
  };
  mv.addEventListener('pointerdown', e => {
    if (jid !== null) return;
    e.preventDefault(); jid = e.pointerId; cap(mv, jid);
    ox = e.clientX; oy = e.clientY;
    base.style.display = 'block'; base.style.left = ox + 'px'; base.style.top = oy + 'px';
    knob.style.transform = 'translate(-50%,-50%)';
  });
  mv.addEventListener('pointermove', e => {
    if (e.pointerId !== jid) return;
    let dx = (e.clientX - ox) / 55, dy = (e.clientY - oy) / 55;
    const l = Math.hypot(dx, dy);
    if (l > 1) { dx /= l; dy /= l; }
    knob.style.transform = `translate(calc(-50% + ${dx * 55}px), calc(-50% + ${dy * 55}px))`;
    setKeys(dx, dy);
  });
  const jend = e => { if (e.pointerId !== jid) return; jid = null; base.style.display = 'none'; setKeys(0, 0); };
  mv.addEventListener('pointerup', jend); mv.addEventListener('pointercancel', jend);

  const lk = $('#touchLook');
  let lid = null, lx = 0, ly = 0;
  lk.addEventListener('pointerdown', e => { if (lid !== null) return; e.preventDefault(); lid = e.pointerId; cap(lk, lid); lx = e.clientX; ly = e.clientY; });
  lk.addEventListener('pointermove', e => {
    if (e.pointerId !== lid || !M || M.state !== 'playing') return;
    const sens = 0.0045 * profile.settings.sensitivity * (camera.fov / profile.settings.fov);
    player.rotation.y -= (e.clientX - lx) * sens;
    M.pitch = THREE.MathUtils.clamp(M.pitch - (e.clientY - ly) * sens, -1.45, 1.45);
    lx = e.clientX; ly = e.clientY;
  });
  const lend = e => { if (e.pointerId === lid) lid = null; };
  lk.addEventListener('pointerup', lend); lk.addEventListener('pointercancel', lend);
}

/* ---------------- Botões ---------------- */
$('#play').onclick = start;
$('#resume').onclick = () => { audio.init(); lockPointer(); };
$('#exit').onclick = stop;
$('#again').onclick = start;
$('#endMenu').onclick = stop;
