import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import * as R from './rules.js';
import { datosEjemplo } from './demo.js';

const { fmt, fmtPct, parseNum, vivos } = R;
const KEY = 'finanzas-plan-v1';
const KEY_INSTALL = 'finanzas-instalar-visto';
const native = Capacitor.isNativePlatform();
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const hoy = () => R.todayStr();
const mesHoy = () => R.monthOf(hoy());

let st = R.estadoInicial();
const ui = {
  tab: 'hoy', mes: mesHoy(), gseg: 'mov', gcuenta: '', cierreMes: mesHoy(),
  cierre: { modo: 'calculado', sobrante: '', origen: '', base: '', baseTocada: false },
  viv: { esc: '', anios: 5, hip: 80 }, real: false, installVisto: false,
};

/* ---------- almacenamiento en el dispositivo ---------- */
async function pget(key) { try { return (await Preferences.get({ key })).value; } catch (e) { return null; } }
async function pset(key, value) { await Preferences.set({ key, value }); }
let saving = Promise.resolve();
function guardar() {
  // la foto del mes en curso se actualiza sola con el último saldo
  const total = R.totalPatrimonio(st.saldos); const ym = mesHoy();
  const f = st.fotos.find(x => x.id === ym);
  if (total > 0 && (!f || f.del || Math.abs(f.total - total) > 0.004)) {
    const n = R.fotoDe(st, ym); if (st.ejemplo) n.mod = 0;
    if (f) Object.assign(f, n, { del: undefined }); else st.fotos.push(n);
  }
  const snapshot = JSON.stringify(st);
  saving = saving.catch(() => {}).then(() => pset(KEY, snapshot)).catch(() => toast('No se pudo guardar en el dispositivo.'));
  return saving;
}
async function cargar() {
  const raw = await pget(KEY);
  if (raw) { try { const s = R.sanear(JSON.parse(raw)); if (s) st = s; } catch (e) { /* copia dañada: empieza vacío */ } }
  ui.installVisto = (await pget(KEY_INSTALL)) === '1';
  apuntarFijos();
}
const tocar = o => { o.mod = st.ejemplo ? 0 : Date.now(); return o; };
const tocarAj = () => tocar(st.ajustes);
function apuntarFijos() { const n = R.fijosPendientes(st, hoy(), st.ejemplo ? 0 : Date.now()); if (n.length) { st.movimientos.push(...n); guardar(); } return n.length; }

/* ---------- iconos ---------- */
const ICONOS = {
  casa: '<path d="M4 11.5 12 4.5l8 7"/><path d="M6.5 10v9.5h11V10"/>',
  rayo: '<path d="M13 3 5.5 13.5H11L10 21l7.5-10.5H12z"/>',
  cesta: '<path d="M3.5 9.5h17l-1.7 8.6a1.8 1.8 0 0 1-1.8 1.4H7a1.8 1.8 0 0 1-1.8-1.4z"/><path d="M8.5 9.5 11 4.5M15.5 9.5 13 4.5"/>',
  ocio: '<path d="M12 3.8l2.5 5.1 5.6.8-4.1 3.9 1 5.6-5-2.7-5 2.7 1-5.6-4.1-3.9 5.6-.8z"/>',
  caja: '<path d="M4 8.5 12 4.5l8 4v7.5l-8 4-8-4z"/><path d="M4 8.5l8 4 8-4M12 12.5v7.5"/>',
  coche: '<path d="M5 17v-4l1.8-5h10.4L19 13v4z"/><path d="M5 13h14M7.5 17v1.5M16.5 17v1.5"/>',
  salud: '<path d="M12 19.5s-7.5-4.4-7.5-9.6A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7.5 1.9c0 5.2-7.5 9.6-7.5 9.6z"/>',
  regalo: '<path d="M5 11h14v8.5H5zM4 7.5h16V11H4zM12 7.5v12"/><path d="M12 7.5C10.5 4.5 7.5 4.5 7.5 6.2S10 7.5 12 7.5zM12 7.5c1.5-3 4.5-3 4.5-1.3S14 7.5 12 7.5z"/>',
  viaje: '<path d="M20.5 3.5 3.5 10.5l6.5 2.5 2.5 6.5z"/><path d="M10 13l4.5-4.5"/>',
  cafe: '<path d="M5 9h11v5.5a4.5 4.5 0 0 1-4.5 4.5h-2A4.5 4.5 0 0 1 5 14.5z"/><path d="M16 10.5h1.3a2.3 2.3 0 0 1 0 4.6H16M8.5 4v2M12 4v2"/>',
  ropa: '<path d="M8.5 4 4 7l2 3.5 2-1V20h8V9.5l2 1L20 7l-4.5-3a3.5 3.5 0 0 1-7 0z"/>',
  movil: '<rect x="6.5" y="3.5" width="11" height="17" rx="2"/><path d="M11 17.5h2"/>',
  libro: '<path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v15H7.5A2.5 2.5 0 0 0 5 20.5z"/><path d="M5 20.5A2.5 2.5 0 0 0 7.5 21H19v-3"/>',
  punto: '<circle cx="12" cy="12" r="3.5"/>',
};
const NOMBRE_ICONO = { casa: 'Casa', rayo: 'Recibos', cesta: 'Compra', ocio: 'Ocio', caja: 'Varios', coche: 'Coche', salud: 'Salud', regalo: 'Regalos', viaje: 'Viajes', cafe: 'Bares', ropa: 'Ropa', movil: 'Móvil', libro: 'Formación', punto: 'Otro' };
const svg = (inner, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true"${extra}>${inner}</svg>`;
const I = {
  mas: svg('<path d="M12 5v14M5 12h14"/>'), ok: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'), x: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  izq: svg('<path d="M14.5 5.5 8 12l6.5 6.5"/>'), der: svg('<path d="M9.5 5.5 16 12l-6.5 6.5"/>'),
};

/* ---------- utilidades de vista ---------- */
const cat = id => st.categorias.find(c => c.id === id) || { nombre: 'Sin categoría', icono: 'punto' };
const kIdx = id => { const i = st.categorias.findIndex(c => c.id === id); return i < 0 ? 5 : i % 6; };
const icoCat = id => `<span class="ico k${kIdx(id)}">${svg(ICONOS[cat(id).icono] || ICONOS.punto)}</span>`;
const saldo = id => st.saldos.find(s => s.id === id && !s.del);
const bolsa = id => st.bolsas.find(b => b.id === id && !b.del) || { id: '', nombre: 'Sin bolsa', color: 'grey', objetivo: 0 };
const COLOR = { teal: 'teal', amber: 'amber', blue: 'blue', violet: 'violet', lila: 'lila', grey: 'grey' };
const col = b => COLOR[b.color] || 'grey';
const persona = uso => uso === 'comun' ? 'Común' : uso === 'p1' ? st.ajustes.personas[0] : uso === 'p2' ? st.ajustes.personas[1] : '';
const cuentasDia = () => vivos(st.saldos).filter(s => s.uso).sort((a, b) => ['comun', 'p1', 'p2'].indexOf(a.uso) - ['comun', 'p1', 'p2'].indexOf(b.uso));
const pct = (a, b) => b > 0 ? Math.max(0, Math.min(100, a / b * 100)) : 0;
const numIn = (n, vacioSiCero) => (vacioSiCero && !(+n)) ? '' : fmt(+n || 0, { sinSimbolo: true });
const pctIn = n => String(Math.round((+n || 0) * 100) / 100).replace('.', ',');
const signo = n => (n >= 0 ? '+' : '') + fmt(n);
/** Cifra protagonista: número enorme y símbolo pequeño. */
const big = (n, opt) => { const t = fmt(n, { sinSimbolo: true, ...(opt || {}) }); return `<div class="big${t.length > 8 ? ' long' : ''}">${t}<small>&nbsp;€</small></div>`; };
const eurS = (n, opt) => `${fmt(n, { sinSimbolo: true, ...(opt || {}) })}<small>&nbsp;€</small>`;
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2600); }
const barra = (p, cls = '') => `<div class="track"><div class="fill ${cls}" style="width:${p.toFixed(1)}%"></div></div>`;
const opciones = (lista, sel, vacio) => (vacio != null ? `<option value="">${esc(vacio)}</option>` : '') + lista.map(o => `<option value="${esc(o.id)}"${o.id === sel ? ' selected' : ''}>${esc(o.txt)}</option>`).join('');
const optSaldos = (sel, vacio, filtro) => opciones(vivos(st.saldos).filter(filtro || (() => true)).map(s => ({ id: s.id, txt: R.nombreSaldo(st, s.id) })), sel, vacio);
const campo = (label, html) => `<label class="field-l"><span>${label}</span>${html}</label>`;
const navMes = (ym, act) => `<div class="monthnav"><button type="button" data-act="${act}" data-d="-1" aria-label="Mes anterior">${I.izq}</button><b>${esc(R.monthLabel(ym))}</b><button type="button" data-act="${act}" data-d="1" aria-label="Mes siguiente"${ym >= mesHoy() ? ' disabled' : ''}>${I.der}</button></div>`;

/* ---------- hoja modal ---------- */
let sheetSubmit = null; let sheetAct = null;
function abrir(titulo, html, onSubmit, onAct) {
  sheetSubmit = onSubmit || null; sheetAct = onAct || null;
  $('#sheet').innerHTML = `<div class="sheet-head"><h2 id="sheetTitle">${esc(titulo)}</h2><button type="button" data-close aria-label="Cerrar">${I.x}</button></div>${html}`;
  $('#modal').hidden = false; document.body.style.overflow = 'hidden';
  const af = $('#sheet [data-autofocus]'); if (af) { try { af.focus({ preventScroll: true }); } catch (e) { /* sin foco */ } }
}
function cerrar() { $('#modal').hidden = true; $('#sheet').innerHTML = ''; document.body.style.overflow = ''; sheetSubmit = sheetAct = null; }
$('#modal').addEventListener('click', e => {
  if (e.target === $('#modal') || e.target.closest('[data-close]')) { cerrar(); return; }
  const b = e.target.closest('[data-sact]'); if (b && sheetAct) sheetAct(b.dataset.sact, b);
});
$('#modal').addEventListener('submit', e => { e.preventDefault(); if (sheetSubmit) sheetSubmit(Object.fromEntries(new FormData(e.target)), e.target); });
function confirmar(titulo, texto, boton, onOk) {
  abrir(titulo, `<p class="muted">${esc(texto)}</p><div class="row-btns"><button type="button" class="btn" data-close>Cancelar</button><button type="button" class="btn danger" data-sact="ok">${esc(boton)}</button></div>`, null, a => { if (a === 'ok') { cerrar(); onOk(); } });
}

/* ================= HOY ================= */
function vHoy() {
  const ym = mesHoy(); const g = R.gastosMes(st, ym, R.esComun(st)); const pres = R.presupuestoMes(st);
  const dim = R.daysInMonth(ym); const dia = +hoy().slice(8, 10);
  const queda = pres - g.total; const dias = dim - dia + 1; const ritmo = pres * dia / dim - g.total;
  const pasadas = vivos(st.categorias).filter(c => c.presupuesto > 0 && (g.porCat[c.id] || 0) > c.presupuesto);
  const ult = vivos(st.movimientos).filter(m => m.tipo !== 'entrada' && R.monthOf(m.fecha) === ym).sort((a, b) => a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : (b.mod || 0) - (a.mod || 0)).slice(0, 5);
  const prev = R.addMonths(ym, -1);
  const cierrePend = !st.cierres.some(c => c.id === prev && !c.del) && vivos(st.movimientos).some(m => R.monthOf(m.fecha) === prev);
  const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const mes = R.monthLabel(ym).split(' ')[0];
  let hero = `<p class="lead">Gastado en ${esc(mes)} desde la cuenta común</p>${big(g.total)}`;
  if (pres > 0) hero += `<div class="pace${queda < 0 ? ' over' : ''}" role="img" aria-label="${fmtPct(pct(g.total, pres), 0)} del presupuesto gastado"><div class="fill" style="width:${pct(g.total, pres).toFixed(1)}%"></div><i style="left:${(dia / dim * 100).toFixed(1)}%"></i></div>
    <div class="pace-cap"><span>de ${fmt(pres)} de presupuesto</span><span>${queda < 0 ? 'presupuesto superado' : ritmo >= 0 ? fmt(ritmo, { dec: false }) + ' por debajo del ritmo' : fmt(-ritmo, { dec: false }) + ' por encima del ritmo'}</span></div>
    <div class="stats"><div><b>${fmt(Math.abs(queda))}</b><span>${queda < 0 ? 'de más' : 'quedan'}</span></div><div><b>${fmt(Math.max(0, queda) / dias, { dec: false })}</b><span>al día</span></div><div><b>${dias}</b><span>${dias === 1 ? 'día de mes' : 'días de mes'}</span></div></div>`;
  else hero += `<p class="sub">Sin presupuesto definido. Ponlo en Gastos, en Presupuesto.</p>`;
  hero += `<button type="button" class="cta" data-act="gasto">${I.mas}Apuntar gasto</button>`;
  let h = '';
  if (R.estaVacio(st) && !st.ejemplo) h += `<section class="card"><h2>Empieza aquí</h2><p class="muted small">La app está vacía y todo se guarda solo en este móvil. Carga tu copia con los datos de tu plan o mira un ejemplo inventado.</p><div class="row-btns"><button type="button" class="btn primary" data-act="importar">Importar copia</button><button type="button" class="btn" data-act="ejemplo">Ver un ejemplo</button></div></section>`;
  if (pasadas.length) h += `<div class="note warn"><div>${pasadas.map(c => `<b>${esc(c.nombre)}</b> se ha pasado ${fmt((g.porCat[c.id] || 0) - c.presupuesto)}`).join('<br>')}</div></div>`;
  if (cierrePend) h += `<div class="note hold"><div><b>Cierre de ${esc(R.monthLabel(prev))} pendiente.</b> Reparte lo que sobró.</div><button type="button" class="btn" data-act="irCierre" data-mes="${prev}">Hacer el cierre</button></div>`;
  h += notaMes(ym, false);
  h += `<section class="card"><div class="card-head"><h2>Por categoría</h2><button type="button" class="link" data-act="irGastos" data-seg="pres">Presupuesto</button></div><div class="list">${filasCategorias(g, false)}</div></section>`;
  h += `<section class="card"><div class="card-head"><h2>Últimos gastos</h2><button type="button" class="link" data-act="irGastos" data-seg="mov">Ver todos</button></div>${ult.length ? `<div class="list">${ult.map(filaMov).join('')}</div>` : '<p class="empty">Aún no hay gastos este mes.</p>'}</section>`;
  if (!native && !standalone && !ui.installVisto) h += `<section class="card quiet"><h2>Instálala en el iPhone</h2><p class="muted small">En Safari, botón <b>Compartir</b> y luego <b>Añadir a pantalla de inicio</b>. Se abre como una app y funciona sin conexión.</p><button type="button" class="link" data-act="installOk" style="justify-self:start">Entendido</button></section>`;
  return { hero, body: h };
}
function filasCategorias(g, editable) {
  const cats = vivos(st.categorias);
  if (!cats.length) return '<p class="empty">No hay categorías.</p>';
  return cats.map(c => {
    const gasto = g.porCat[c.id] || 0; const over = c.presupuesto > 0 && gasto > c.presupuesto;
    const cuerpo = `${icoCat(c.id)}<div class="top"><b>${esc(c.nombre)}</b><span><span class="amt">${fmt(gasto)}</span>${c.presupuesto > 0 ? ' <span class="muted">de ' + fmt(c.presupuesto) + '</span>' : ''}</span></div>
      ${c.presupuesto > 0 ? `<div class="track k${kIdx(c.id)}"><div class="fill${over ? ' over' : ''}" style="width:${pct(gasto, c.presupuesto).toFixed(1)}%"></div></div>` : `<div class="nolimit">${editable ? 'Sin límite. Toca para ponerlo.' : 'Sin límite'}</div>`}${over ? `<div class="warn">Te has pasado ${fmt(gasto - c.presupuesto)}</div>` : ''}`;
    return editable ? `<button type="button" class="catrow" data-act="cat" data-id="${esc(c.id)}">${cuerpo}</button>` : `<div class="catrow">${cuerpo}</div>`;
  }).join('');
}
/** Nota libre del mes: sirve, por ejemplo, para recordar qué fechas cubren los datos apuntados. */
function notaMes(ym, editable) {
  const t = (st.ajustes.notasMes || {})[ym];
  if (!t) return editable ? `<button type="button" class="link" data-act="notaMes" style="justify-self:start">Añadir una nota a este mes</button>` : '';
  return `<div class="note"><div><b>Nota de ${esc(R.monthLabel(ym))}.</b> ${esc(t)}</div>${editable ? '<button type="button" class="link" data-act="notaMes">Editar nota</button>' : ''}</div>`;
}
function filaMov(m) {
  const c = cat(m.cat); const s = saldo(m.cuenta); const uso = s ? s.uso : '';
  if (m.tipo === 'entrada') return `<button type="button" class="item" data-act="gasto" data-id="${esc(m.id)}"><span class="ico in">${I.mas}</span><span class="body"><span class="t">${esc(m.nota || 'Entrada')}</span><span class="s">Entrada de dinero</span></span>
    <span class="v">+${fmt(m.importe)}<small><span class="tag ${uso === 'comun' ? '' : esc(uso)}">${esc(persona(uso) || 'Sin cuenta')}</span></small></span></button>`;
  return `<button type="button" class="item" data-act="gasto" data-id="${esc(m.id)}">${icoCat(m.cat)}<span class="body"><span class="t">${esc(m.nota || c.nombre)}</span><span class="s">${esc(c.nombre)}${m.fijo ? ', fijo' : ''}</span></span>
    <span class="v">${fmt(m.importe)}<small><span class="tag ${uso === 'comun' ? '' : esc(uso)}">${esc(persona(uso) || 'Sin cuenta')}</span></small></span></button>`;
}
function sheetGasto(id, tipo) {
  const m = id ? st.movimientos.find(x => x.id === id) : null;
  const ent = m ? m.tipo === 'entrada' : tipo === 'entrada';
  const cats = vivos(st.categorias); const ctas = cuentasDia();
  if (!cats.length || !ctas.length) { toast('Añade antes una categoría y una cuenta del día a día.'); return; }
  const selCat = m ? m.cat : (cats.find(c => c.id === ui.ultCat) || cats[0]).id;
  const selCta = m ? m.cuenta : ctas[0].id;
  abrir(ent ? (m ? 'Editar entrada' : 'Apuntar entrada') : (m ? 'Editar gasto' : 'Apuntar gasto'), `<form novalidate>
    <label class="amount"><input name="importe" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="Importe en euros" value="${m ? numIn(m.importe) : ''}" data-autofocus><span>€</span></label>
    ${ent ? '<p class="muted small">Dinero que entra: un cobro, una devolución o una transferencia recibida. Se apunta aparte y no resta de los gastos.</p>' : ''}
    <div class="chips" role="radiogroup" aria-label="Categoría"${ent ? ' hidden' : ''}>${cats.map(c => `<label class="chip k${kIdx(c.id)}"><input type="radio" name="cat" value="${esc(c.id)}"${c.id === selCat ? ' checked' : ''}>${svg(ICONOS[c.icono] || ICONOS.punto)}<span>${esc(c.nombre)}</span></label>`).join('')}</div>
    <div class="seg" role="radiogroup" aria-label="Cuenta">${ctas.map(s => `<label><input type="radio" name="cuenta" value="${esc(s.id)}"${s.id === selCta ? ' checked' : ''}>${esc(persona(s.uso))}</label>`).join('')}</div>
    <div class="grid2">${campo('Nota', `<input type="text" name="nota" maxlength="140" placeholder="Opcional" value="${esc(m ? m.nota : '')}">`)}${campo('Fecha', `<input type="date" name="fecha" value="${esc(m ? m.fecha : hoy())}" max="${R.addMonths(mesHoy(), 1)}-28">`)}</div>
    <button type="submit" class="btn primary block">Guardar</button>${m ? `<button type="button" class="btn danger block" data-sact="borrar">${ent ? 'Borrar entrada' : 'Borrar gasto'}</button>` : ''}</form>`,
  d => {
    const imp = parseNum(d.importe);
    if (imp == null || imp === 0) { toast('Escribe el importe.'); return; }
    const fecha = /^\d{4}-\d{2}-\d{2}$/.test(d.fecha) ? d.fecha : hoy();
    const datos = { fecha, importe: Math.round((ent ? Math.abs(imp) : imp) * 100) / 100, cat: ent ? '' : d.cat, cuenta: d.cuenta, nota: (d.nota || '').trim() };
    if (ent) datos.tipo = 'entrada';
    if (m) { Object.assign(m, datos); tocar(m); } else st.movimientos.push(tocar({ id: uid(), ...datos }));
    if (!ent) ui.ultCat = d.cat;
    guardar(); cerrar(); render();
    toast(ent ? 'Entrada apuntada: +' + fmt(datos.importe) : (m ? 'Guardado: ' : 'Apuntado: ') + fmt(datos.importe) + ' en ' + cat(d.cat).nombre);
  }, a => { if (a === 'borrar') { m.del = true; tocar(m); guardar(); cerrar(); render(); toast(ent ? 'Entrada borrada.' : 'Gasto borrado.'); } });
  const inp = $('#sheet [name=importe]'); const ancho = () => { inp.style.width = Math.max(1, inp.value.length) * 0.62 + 'em'; }; inp.addEventListener('input', ancho); ancho();
}

/* ================= GASTOS ================= */
function vGastos() {
  const ym = ui.mes; const seg = ui.gseg;
  const todo = R.gastosMes(st, ym);
  const hero = navMes(ym, 'mes') + `<p class="lead">Gastado entre todas las cuentas</p>${big(todo.total)}
    <div class="seg" role="group" aria-label="Vista">${[['mov', 'Movimientos'], ['pres', 'Presupuesto'], ['fijos', 'Fijos']].map(([k, t]) => `<button type="button" data-act="gseg" data-k="${k}" aria-pressed="${seg === k}">${t}</button>`).join('')}</div>`;
  let h = notaMes(ym, true);
  if (seg === 'mov') {
    const ctas = cuentasDia();
    const orden = (a, b) => a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : (b.mod || 0) - (a.mod || 0);
    const ent = R.entradasMes(st, ym, m => !ui.gcuenta || m.cuenta === ui.gcuenta); ent.lista.sort(orden);
    const lista = vivos(st.movimientos).filter(m => m.tipo !== 'entrada' && R.monthOf(m.fecha) === ym && (!ui.gcuenta || m.cuenta === ui.gcuenta)).sort((a, b) => a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : (b.mod || 0) - (a.mod || 0));
    const total = lista.reduce((a, m) => a + R.cent(m.importe), 0) / 100;
    h += `<div class="chips"><button type="button" class="chip" data-act="gcuenta" data-id="" aria-pressed="${!ui.gcuenta}">Todas</button>${ctas.map(s => `<button type="button" class="chip" data-act="gcuenta" data-id="${esc(s.id)}" aria-pressed="${ui.gcuenta === s.id}">${esc(persona(s.uso))}</button>`).join('')}</div>`;
    h += `<section class="card"><div class="card-head"><h2>${lista.length} ${lista.length === 1 ? 'gasto' : 'gastos'}</h2><b class="amt">${fmt(total)}</b></div>`;
    if (!lista.length) h += '<p class="empty">No hay gastos en este mes.</p>';
    else { let dia = ''; h += '<div>'; for (const m of lista) { if (m.fecha !== dia) { dia = m.fecha; const td = lista.filter(x => x.fecha === dia).reduce((a, x) => a + R.cent(x.importe), 0) / 100; h += `<div class="daylabel"><span>${esc(R.dayLabel(dia))}</span><span class="num">${fmt(td)}</span></div>`; } h += filaMov(m); } h += '</div>'; }
    h += '</section>';
    if (ent.lista.length) h += `<section class="card"><div class="card-head"><h2>${ent.lista.length} ${ent.lista.length === 1 ? 'entrada' : 'entradas'}</h2><b class="amt">+${fmt(ent.total)}</b></div><div class="list">${ent.lista.map(filaMov).join('')}</div><p class="muted small">Las entradas se apuntan aparte: no restan de los gastos ni cuentan en el presupuesto.</p></section>`;
    h += `<div class="row-btns"><button type="button" class="btn primary" data-act="gasto">${I.mas}Apuntar gasto</button><button type="button" class="btn" data-act="entrada">${I.mas}Apuntar entrada</button></div>`;
  } else if (seg === 'pres') {
    const g = R.gastosMes(st, ym, R.esComun(st)); const pres = R.presupuestoMes(st);
    const sumaCat = vivos(st.categorias).reduce((a, c) => a + R.cent(c.presupuesto), 0) / 100;
    h += `<section class="card"><div class="card-head"><h2>Total desde la cuenta común</h2><button type="button" class="link" data-act="presTotal">Cambiar</button></div>
      <div class="grid2"><div class="box"><small>Gastado</small><strong>${fmt(g.total)}</strong></div><div class="box"><small>Presupuesto</small><strong>${pres > 0 ? fmt(pres) : 'Sin fijar'}</strong></div></div>
      ${pres > 0 ? barra(pct(g.total, pres), g.total > pres ? 'over' : '') : ''}${g.total > pres && pres > 0 ? `<div class="note warn"><div><b>Te has pasado ${fmt(g.total - pres)}</b> del presupuesto del mes.</div></div>` : ''}
      ${st.ajustes.presupuestoMensual > 0 && sumaCat > 0 && Math.abs(sumaCat - pres) > 0.004 ? `<p class="muted small">Los límites de las categorías suman ${fmt(sumaCat)}.</p>` : ''}</section>
      <section class="card"><div class="card-head"><h2>Categorías</h2><button type="button" class="link" data-act="cat">Añadir</button></div><div class="list">${filasCategorias(g, true)}</div>
      <p class="muted small">El presupuesto cuenta solo lo pagado desde la cuenta común.</p></section>`;
  } else {
    const f = vivos(st.fijos);
    h += `<section class="card"><div class="card-head"><h2>Gastos fijos</h2><button type="button" class="link" data-act="fijo">Añadir</button></div>
      ${f.length ? `<div class="list">${f.map(x => `<button type="button" class="item" data-act="fijo" data-id="${esc(x.id)}">${icoCat(x.cat)}<span class="body"><span class="t">${esc(x.nombre)}</span><span class="s">Día ${x.dia}, ${esc(persona((saldo(x.cuenta) || {}).uso) || 'sin cuenta')}${x.activo === false ? ', en pausa' : ''}</span></span><span class="v">${fmt(x.importe)}</span></button>`).join('')}</div>` : '<p class="empty">Alquiler, recibos, suscripciones…</p>'}
      <p class="muted small">Se apuntan solos cada mes al llegar su día. Suman ${fmt(f.filter(x => x.activo !== false).reduce((a, x) => a + R.cent(x.importe), 0) / 100)} al mes.</p></section>`;
  }
  return { hero, body: h };
}
function sheetCat(id) {
  const c = id ? st.categorias.find(x => x.id === id) : null; const sel = c ? c.icono : 'punto';
  abrir(c ? 'Categoría' : 'Nueva categoría', `<form novalidate>${campo('Nombre', `<input type="text" name="nombre" maxlength="30" value="${esc(c ? c.nombre : '')}" ${c ? '' : 'data-autofocus'}>`)}
    <div class="field-l"><span>Icono</span><div class="iconpick" role="radiogroup" aria-label="Icono">${Object.keys(ICONOS).map(k => `<label title="${NOMBRE_ICONO[k]}"><input type="radio" name="icono" value="${k}" aria-label="${NOMBRE_ICONO[k]}"${k === sel ? ' checked' : ''}>${svg(ICONOS[k])}</label>`).join('')}</div></div>
    ${campo('Límite al mes (€)', `<input type="text" name="presupuesto" inputmode="decimal" value="${c ? numIn(c.presupuesto, true) : ''}" placeholder="Sin límite">`)}
    <button type="submit" class="btn primary block">Guardar</button>${c ? '<button type="button" class="btn danger block" data-sact="borrar">Borrar categoría</button>' : ''}</form>`,
  d => {
    const nombre = (d.nombre || '').trim(); if (!nombre) { toast('Ponle un nombre.'); return; }
    const datos = { nombre, icono: ICONOS[d.icono] ? d.icono : 'punto', presupuesto: Math.max(0, parseNum(d.presupuesto) || 0) };
    if (c) { Object.assign(c, datos); tocar(c); } else st.categorias.push(tocar({ id: 'c-' + uid(), ...datos }));
    guardar(); cerrar(); render();
  }, a => {
    if (a !== 'borrar') return;
    if (vivos(st.categorias).length <= 1) { toast('Tiene que quedar al menos una categoría.'); return; }
    c.del = true; tocar(c); guardar(); cerrar(); render(); toast('Categoría borrada. Sus gastos se conservan.');
  });
}
function sheetFijo(id) {
  const f = id ? st.fijos.find(x => x.id === id) : null; const cats = vivos(st.categorias); const ctas = cuentasDia();
  abrir(f ? 'Gasto fijo' : 'Nuevo gasto fijo', `<form novalidate>${campo('Nombre', `<input type="text" name="nombre" maxlength="40" value="${esc(f ? f.nombre : '')}" ${f ? '' : 'data-autofocus'}>`)}
    <div class="grid2">${campo('Importe (€)', `<input type="text" name="importe" inputmode="decimal" value="${f ? numIn(f.importe) : ''}">`)}${campo('Día del mes', `<input type="text" name="dia" inputmode="numeric" value="${f ? f.dia : 1}">`)}</div>
    <div class="grid2">${campo('Categoría', `<select name="cat">${opciones(cats.map(c => ({ id: c.id, txt: c.nombre })), f ? f.cat : cats[0].id)}</select>`)}${campo('Cuenta', `<select name="cuenta">${opciones(ctas.map(s => ({ id: s.id, txt: persona(s.uso) })), f ? f.cuenta : ctas[0].id)}</select>`)}</div>
    ${f ? campo('Estado', `<select name="activo"><option value="1"${f.activo !== false ? ' selected' : ''}>Activo</option><option value="0"${f.activo === false ? ' selected' : ''}>En pausa</option></select>`) : ''}
    <button type="submit" class="btn primary block">Guardar</button>${f ? '<button type="button" class="btn danger block" data-sact="borrar">Borrar gasto fijo</button>' : ''}</form>`,
  d => {
    const nombre = (d.nombre || '').trim(); const imp = parseNum(d.importe);
    if (!nombre || !(imp > 0)) { toast('Falta el nombre o el importe.'); return; }
    const datos = { nombre, importe: Math.round(imp * 100) / 100, dia: Math.min(31, Math.max(1, Math.round(parseNum(d.dia) || 1))), cat: d.cat, cuenta: d.cuenta, activo: d.activo !== '0' };
    if (f) { Object.assign(f, datos); tocar(f); } else st.fijos.push(tocar({ id: uid(), desde: mesHoy(), ...datos }));
    const n = apuntarFijos(); guardar(); cerrar(); render(); if (n) toast('Apuntado el de este mes.');
  }, a => { if (a === 'borrar') { f.del = true; tocar(f); guardar(); cerrar(); render(); toast('Gasto fijo borrado. Lo ya apuntado se conserva.'); } });
}

/* ================= CIERRE ================= */
function planActual() {
  const c = ui.cierre;
  if (c.modo === 'manual') return R.planCierre(st, { modo: 'manual', sobrante: parseNum(c.sobrante) || 0, origenId: c.origen, emergenciaBase: c.baseTocada && parseNum(c.base) != null ? parseNum(c.base) : null });
  return R.planCierre(st, { modo: 'calculado' });
}
const cierreGuardado = () => st.cierres.find(x => x.id === ui.cierreMes && !x.del);
function filaTrans(t, cid) {
  const de = saldo(t.de); const a = saldo(t.a); const falta = !de || !a;
  return `<button type="button" class="tr" data-act="trans" data-c="${esc(cid)}" data-t="${esc(t.id)}" aria-pressed="${!!t.hecha}"><span class="chk">${I.ok}</span><span class="body"><span class="t">${fmt(t.importe)}</span>
    <span class="s">de <b>${esc(de ? R.nombreSaldo(st, de.id) : 'cuenta sin definir')}</b><br>a <b>${esc(a ? R.nombreSaldo(st, a.id) : 'destino sin definir')}</b>${falta ? '<br><span class="neg">Toca para elegir la cuenta</span>' : ''}</span></span></button>`;
}
function heroCierre() {
  const ym = ui.cierreMes; const c = cierreGuardado(); let h = navMes(ym, 'cmes');
  if (c) {
    const hechas = c.transferencias.filter(t => t.hecha).length; const n = c.transferencias.length;
    return h + `<p class="lead">Sobrante repartido</p>${big(c.sobrante)}${n ? `<div class="pace"><div class="fill" style="width:${pct(hechas, n)}%"></div></div><div class="pace-cap"><span>${hechas} de ${n} transferencias hechas</span></div>` : '<p class="sub">Sin transferencias: no había sobrante.</p>'}`;
  }
  const p = planActual();
  return h + `<p class="lead">Sobrante a repartir</p>${big(p.sobrante)}<p class="sub">${p.modo === 'calculado' ? (p.sobrante > 0 ? 'Lo que excede del colchón en las cuentas del día a día.' : p.falta > 0 ? 'Faltan ' + fmt(p.falta) + ' para cubrir los colchones. Este mes no hay reparto.' : 'Las cuentas están justo en su colchón.') : 'Importe indicado a mano.'}</p>`;
}
function vistaReparto(p) {
  const r = p.reparto; const S = p.sobrante; if (!(S > 0)) return '';
  const w = x => (x / S * 100).toFixed(1); const pv = st.ajustes.pctVivienda;
  return `<section class="card"><h2>Reparto</h2><div class="splitbar"><i class="c-teal" style="width:${w(r.emergencia)}%"></i><i class="c-amber" style="width:${w(r.vivienda)}%"></i><i class="c-blue" style="width:${w(r.bolsaTotal)}%"></i></div>
      <div><div class="kv"><span><i class="dot c-teal"></i>Reponer emergencia<small>Hay ${fmt(p.emergenciaBase)} de ${fmt(p.objetivo)} sin contar el sobrante</small></span><b>${fmt(r.emergencia)}</b></div>
      <div class="kv"><span><i class="dot c-amber"></i>Vivienda, ${fmtPct(pv, 0)}<small>del resto (${fmt(r.resto)})</small></span><b>${fmt(r.vivienda)}</b></div>
      <div class="kv"><span><i class="dot c-blue"></i>Bolsa, ${fmtPct(100 - pv, 0)}<small>${r.bolsa.map(b => fmtPct(b.pct, 0) + ' ' + esc((saldo(b.saldoId) || { nombre: 'sin destino' }).nombre)).join(' y ') || 'sin fondos de destino'}</small></span><b>${fmt(r.bolsaTotal)}</b></div></div></section>`;
}
function vCierre() {
  const ym = ui.cierreMes; const c = cierreGuardado(); let h = '';
  if (c) {
    const hechas = c.transferencias.filter(t => t.hecha).length; const n = c.transferencias.length;
    if (c.reparto) h += `<section class="card"><div class="stats"><div><b>${fmt(c.reparto.emergencia)}</b><span>emergencia</span></div><div><b>${fmt(c.reparto.vivienda)}</b><span>vivienda</span></div><div><b>${fmt(c.reparto.bolsaTotal)}</b><span>bolsa</span></div></div></section>`;
    if (n) h += `<section class="card"><h2>Transferencias</h2><div class="list">${c.transferencias.map(t => filaTrans(t, c.id)).join('')}</div><p class="muted small">Hazlas en la app de tu banco y márcalas aquí. Al marcarlas se mueven los saldos y se suman a cada bolsa.</p></section>`;
    if (n && hechas === n) h += `<div class="note ok"><div><b>Cierre completado.</b> La foto del mes queda guardada en Patrimonio.</div></div>`;
    h += `<button type="button" class="btn ${hechas ? '' : 'danger'} block" data-act="cierreBorrar" ${hechas ? 'disabled' : ''}>${hechas ? 'Desmarca las transferencias para rehacerlo' : 'Rehacer el cálculo'}</button>`;
    return { hero: heroCierre(), body: h };
  }
  const cc = ui.cierre; const g = R.gastosMes(st, ym, R.esComun(st)); const pres = R.presupuestoMes(st);
  h += `<div class="seg" role="group" aria-label="Cómo calcular el sobrante"><button type="button" data-act="cmodo" data-k="calculado" aria-pressed="${cc.modo === 'calculado'}">Calculado</button><button type="button" data-act="cmodo" data-k="manual" aria-pressed="${cc.modo === 'manual'}">Lo indico yo</button></div>`;
  if (cc.modo === 'calculado') {
    const p = R.planCierre(st, { modo: 'calculado' });
    h += `<section class="card"><h2>Saldos de hoy en el día a día</h2><div class="list">${p.filas.map(f => `<button type="button" class="item" data-act="saldoDia" data-id="${esc(f.id)}"><span class="body"><span class="t">${esc(f.nombre)}</span><span class="s">Colchón de ${fmt(f.colchon)}</span></span><span class="v">${fmt(f.saldo)}<small class="${f.dif < 0 ? 'neg' : 'pos'}">${signo(f.dif)}</small></span></button>`).join('')}</div>
      <p class="muted small">Toca cada cuenta y pon el saldo que ves en el banco. En ${esc(R.monthLabel(ym))} se gastaron ${fmt(g.total)} desde la común${pres > 0 ? ', con un presupuesto de ' + fmt(pres) : ''}.</p></section>`;
  } else {
    const p = planActual();
    h += `<section class="card">${campo('¿Cuánto ha sobrado? (€)', `<input type="text" inputmode="decimal" data-inp="csob" value="${esc(cc.sobrante)}" placeholder="0">`)}
      ${campo('¿En qué cuenta está?', `<select data-chg="corigen">${optSaldos(cc.origen || (cuentasDia()[0] || {}).id, null, s => s.tipo !== 'inversion')}</select>`)}
      ${campo('Emergencia ahora, sin contar ese sobrante (€)', `<input type="text" inputmode="decimal" data-inp="cbase" id="cbase" value="${esc(cc.baseTocada ? cc.base : numIn(p.emergenciaBase))}">`)}</section>`;
  }
  h += `<div id="cierreRes" style="display:grid;gap:14px">${resCierre()}</div>`;
  return { hero: heroCierre(), body: h };
}
function resCierre() {
  const p = planActual();
  let h = vistaReparto(p);
  if (p.transferencias.length) h += `<section class="card"><h2>Transferencias a hacer</h2><div>${p.transferencias.map(t => `<div class="kv"><span>${esc((saldo(t.de) || { nombre: 'Cuenta sin definir' }).nombre)} a <b>${esc(saldo(t.a) ? R.nombreSaldo(st, t.a) : 'destino sin definir')}</b><small>${esc(t.concepto)}</small></span><b>${fmt(t.importe)}</b></div>`).join('')}</div></section>`;
  h += `<button type="button" class="btn primary block" data-act="cierreGuardar">${p.transferencias.length ? 'Guardar cierre y empezar a transferir' : 'Guardar cierre sin reparto'}</button>`;
  return h;
}
function refrescaCierre() { $('#hero').innerHTML = heroCierre(); $('#cierreRes').innerHTML = resCierre(); }
function guardarPlan(id, p) {
  const rec = tocar({ id, modo: p.modo || 'inicial', sobrante: p.sobrante ?? p.disponible, reparto: p.reparto ? { emergencia: p.reparto.emergencia, vivienda: p.reparto.vivienda, bolsaTotal: p.reparto.bolsaTotal } : { emergencia: p.emergencia, vivienda: p.vivienda, bolsaTotal: p.bolsa },
    transferencias: p.transferencias.map(t => ({ id: uid(), ...t, hecha: false })) });
  const i = st.cierres.findIndex(x => x.id === id); if (i >= 0) st.cierres[i] = rec; else st.cierres.push(rec);
  guardar();
}
function alternarTrans(cid, tid) {
  const c = st.cierres.find(x => x.id === cid); const t = c && c.transferencias.find(x => x.id === tid); if (!t) return;
  if (!saldo(t.de) || !saldo(t.a)) {
    abrir('Elige las cuentas', `<form novalidate>${campo('Sale de', `<select name="de">${optSaldos(t.de, 'Elegir…')}</select>`)}${campo('Va a', `<select name="a">${optSaldos(t.a, 'Elegir…')}</select>`)}<p class="muted small">Para que no vuelva a pasar, fija los destinos en Ajustes, en Regla mensual.</p><button type="submit" class="btn primary block">Guardar</button></form>`,
      d => { if (!d.de || !d.a || d.de === d.a) { toast('Elige dos cuentas distintas.'); return; } t.de = d.de; t.a = d.a; tocar(c); guardar(); cerrar(); render(); });
    return;
  }
  if (!R.aplicarTransferencia(st, t, t.hecha ? -1 : 1, st.ejemplo ? 0 : Date.now())) return;
  t.hecha = !t.hecha; tocar(c); guardar(); render();
  toast(t.hecha ? fmt(t.importe) + ' sumados a ' + saldo(t.a).nombre : 'Transferencia desmarcada.');
}

/* ================= PATRIMONIO ================= */
function seriesEvolucion() {
  const aj = st.ajustes; const fotos = vivos(st.fotos).filter(f => f.total > 0).sort((a, b) => a.id < b.id ? -1 : 1);
  const base = R.esMes(aj.plan.inicio) ? aj.plan.inicio : (fotos[0] ? fotos[0].id : mesHoy());
  const infl = (+aj.inflacion || 0) / 100; const defl = ym => ui.real ? Math.pow(1 + infl, R.monthsBetween(base, ym) / 12) : 1;
  const real = fotos.map(f => ({ ym: f.id, v: f.total / defl(f.id) }));
  let plan = [];
  const inicial = aj.plan.inicial || {};
  if (R.esMes(aj.plan.inicio) && Object.values(inicial).some(v => v > 0)) {
    const fin = R.addMonths(mesHoy() > aj.plan.inicio ? mesHoy() : aj.plan.inicio, 12);
    const meses = Math.min(480, Math.max(12, R.monthsBetween(aj.plan.inicio, fin)));
    plan = R.proyectar(st, { inicio: aj.plan.inicio, meses, inicial, escenario: aj.escenarios.find(e => e.id === aj.escenarioBase) || null, base }).map(p => ({ ym: p.ym, v: ui.real ? p.total / p.defl : p.total }));
  }
  return { real, plan, base };
}
function grafico(real, plan) {
  const todos = [...real, ...plan]; if (!todos.length) return '<p class="empty">Aún no hay fotos mensuales.</p>';
  const W = 340; const H = 180; const L = 4; const Rr = 40; const T = 12; const B = 24;
  let x0 = todos[0].ym; let x1 = todos[0].ym; let lo = Infinity; let hi = -Infinity;
  for (const p of todos) { if (p.ym < x0) x0 = p.ym; if (p.ym > x1) x1 = p.ym; lo = Math.min(lo, p.v); hi = Math.max(hi, p.v); }
  const n = Math.max(1, R.monthsBetween(x0, x1)); const m = (hi - lo) * 0.15 || hi * 0.05 || 1; lo = Math.max(0, lo - m); hi += m;
  const X = ym => L + (W - L - Rr) * R.monthsBetween(x0, ym) / n; const Y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
  const path = s => s.map((p, i) => (i ? 'L' : 'M') + X(p.ym).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join(' ');
  let h = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolución del patrimonio frente a la proyección del plan">`;
  for (let i = 0; i <= 2; i++) { const v = lo + (hi - lo) * i / 2; h += `<line class="g" x1="${L}" x2="${W - Rr + 6}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text x="${W}" y="${(Y(v) + 3.5).toFixed(1)}" text-anchor="end">${esc(R.fmtCorto(v))}</text>`; }
  const mid = R.addMonths(x0, Math.round(n / 2));
  h += `<text x="${L}" y="${H - 6}">${esc(R.monthLabel(x0, true))}</text>${n > 3 ? `<text x="${X(mid).toFixed(1)}" y="${H - 6}" text-anchor="middle">${esc(R.monthLabel(mid, true))}</text>` : ''}<text x="${W - Rr}" y="${H - 6}" text-anchor="end">${esc(R.monthLabel(x1, true))}</text>`;
  if (real.length > 1) h += `<path class="area" d="${path(real)} L${X(real[real.length - 1].ym).toFixed(1)} ${H - B} L${X(real[0].ym).toFixed(1)} ${H - B} Z"/>`;
  if (plan.length > 1) h += `<path class="plan" d="${path(plan)}"/>`;
  if (real.length > 1) h += `<path class="real" d="${path(real)}"/>`;
  const u = real[real.length - 1];
  if (u) h += `<circle cx="${X(u.ym).toFixed(1)}" cy="${Y(u.v).toFixed(1)}" r="5"/>`;
  return h + '</svg>';
}
function vPatrimonio() {
  const tot = R.totalPatrimonio(st.saldos); const por = R.totalesPorBolsa(st); const bolsas = vivos(st.bolsas);
  const saldos = vivos(st.saldos); const inv = saldos.filter(s => s.tipo === 'inversion');
  const libre = por.libre || 0; const ini = st.cierres.find(c => c.id === 'inicial' && !c.del);
  const hero = `<p class="lead">Entre todas las cuentas, cada saldo en una sola bolsa</p>${big(tot, { dec: false })}
    <div class="stack" role="img" aria-label="Reparto por bolsas">${bolsas.filter(b => (por[b.id] || 0) > 0).map(b => `<i class="c-${col(b)}" style="width:${pct(por[b.id], tot).toFixed(1)}%" title="${esc(b.nombre)}"></i>`).join('')}</div>`;
  const potes = bolsas.filter(b => b.id !== 'libre');
  let h = `<section class="tiles">${potes.map((b, i) => {
    const v = por[b.id] || 0; const falta = b.objetivo - v;
    return `<div class="tile c-${col(b)}${potes.length % 2 && i === potes.length - 1 ? ' wide' : ''}"><span class="n">${esc(b.nombre)}</span><b class="a${fmt(v, { dec: false }).length > 9 ? ' long' : ''}">${eurS(v, { dec: false })}</b>${b.objetivo > 0 ? `<div class="tbar"><i style="width:${pct(v, b.objetivo).toFixed(1)}%"></i></div><span class="g">${falta > 0.004 ? `Faltan ${fmt(falta, { dec: false })} de ${fmt(b.objetivo)}` : `Objetivo de ${fmt(b.objetivo)} cubierto`}</span>` : '<span class="g">Sin objetivo</span>'}</div>`;
  }).join('')}${libre > 0 ? `<div class="tile wide open"><span class="n">Sin asignar</span><b class="a">${eurS(libre, { dec: false })}</b><span class="g">Todavía no pertenece a ninguna bolsa.</span>${ini && ini.transferencias.length ? '' : '<button type="button" class="btn primary" data-act="iniProponer">Proponer reparto</button>'}</div>` : ''}</section>`;
  if (ini && ini.transferencias.length) {
    const hechas = ini.transferencias.filter(t => t.hecha).length;
    h += `<section class="card"><div class="card-head"><h2>Reparto inicial, ${hechas} de ${ini.transferencias.length}</h2>${hechas ? '' : '<button type="button" class="link" data-act="iniBorrar">Quitar</button>'}</div><div class="list">${ini.transferencias.map(t => filaTrans(t, 'inicial')).join('')}</div><p class="muted small">Marca cada una cuando la hagas en el banco.</p></section>`;
  }
  const ents = [...new Set(saldos.map(s => s.entidad || ''))].sort((a, b) => (a === '') - (b === '') || a.localeCompare(b, 'es'));
  h += `<section class="card"><div class="card-head"><h2>Cuentas</h2><button type="button" class="link" data-act="saldo">Añadir</button></div><div>${ents.map(en => {
    const l = saldos.filter(s => (s.entidad || '') === en); const t = l.reduce((a, s) => a + R.cent(R.valorSaldo(s)), 0) / 100;
    return `<div class="daylabel"><span>${esc(en || 'Sin entidad')}</span><span class="num">${fmt(t)}</span></div><div class="list">${l.map(s => `<button type="button" class="item" data-act="saldo" data-id="${esc(s.id)}"><i class="pip c-${col(bolsa(s.bolsa))}"></i><span class="body"><span class="t">${esc(s.nombre)}</span><span class="s">${esc(bolsa(s.bolsa).nombre)}${s.uso ? ', día a día' : ''}${s.tipo === 'inversion' ? ', inversión' : ''}</span></span><span class="v">${fmt(R.valorSaldo(s))}</span></button>`).join('')}</div>`;
  }).join('')}</div><button type="button" class="btn block" data-act="mover">Mover dinero entre cuentas</button></section>`;
  if (inv.length) {
    const ap = inv.reduce((a, s) => a + R.cent(s.aportado), 0) / 100; const va = inv.reduce((a, s) => a + R.cent(s.valor), 0) / 100; const gt = va - ap;
    h += `<section class="card"><div class="card-head"><h2>Inversiones</h2><span class="small muted">Toca para actualizar el valor</span></div>
      <div class="grid2"><div class="box"><small>Aportado</small><strong>${fmt(ap, { dec: false })}</strong></div><div class="box"><small>Valor actual</small><strong>${fmt(va, { dec: false })}</strong><small class="${gt < 0 ? 'neg' : 'pos'}">${signo(gt)}${ap > 0 ? ', ' + (gt >= 0 ? '+' : '') + fmtPct(gt / ap * 100) : ''}</small></div></div>
      <div class="list">${inv.map(s => { const g = s.valor - s.aportado; return `<button type="button" class="item" data-act="valor" data-id="${esc(s.id)}"><i class="pip c-${col(bolsa(s.bolsa))}"></i><span class="body"><span class="t">${esc(s.nombre)}</span><span class="s">Aportado ${fmt(s.aportado)}</span></span><span class="v">${fmt(s.valor)}<small class="${g < 0 ? 'neg' : 'pos'}">${signo(g)}${s.aportado > 0 ? ', ' + (g >= 0 ? '+' : '') + fmtPct(g / s.aportado * 100) : ''}</small></span></button>`; }).join('')}</div></section>`;
  }
  const s = seriesEvolucion(); const ult = s.real[s.real.length - 1]; const pl = ult && s.plan.find(p => p.ym === ult.ym);
  h += `<section class="card"><div class="card-head"><h2>Evolución</h2><button type="button" class="link" data-act="real">${ui.real ? 'Ver en euros corrientes' : 'Descontar inflación'}</button></div>
    ${pl ? `<div class="grid2"><div class="box"><small>${esc(R.monthLabel(ult.ym))}</small><strong>${fmt(ult.v, { dec: false })}</strong></div><div class="box"><small>Según el plan</small><strong>${fmt(pl.v, { dec: false })}</strong><small class="${ult.v - pl.v < 0 ? 'neg' : 'pos'}">${signo(Math.round(ult.v - pl.v))}</small></div></div>` : ''}
    ${grafico(s.real, s.plan)}
    <div class="keys"><span><i></i>Foto de cada mes</span>${s.plan.length ? '<span><i class="dash"></i>Proyección del plan</span>' : ''}${ui.real ? `<span>En euros de ${esc(s.base.slice(0, 4))}</span>` : ''}</div>
    <p class="small muted">La foto se guarda sola con el último total de cada mes.${s.plan.length ? '' : ' Define el punto de partida del plan en Ajustes para ver la proyección.'}</p></section>`;
  return { hero, body: h };
}
function sheetSaldo(id) {
  const s = id ? st.saldos.find(x => x.id === id) : null; const inv = s && s.tipo === 'inversion';
  const bs = vivos(st.bolsas).map(b => ({ id: b.id, txt: b.nombre }));
  const usos = [{ id: '', txt: 'No (ahorro o inversión)' }, { id: 'comun', txt: 'Sí: cuenta común' }, { id: 'p1', txt: 'Sí: personal de ' + st.ajustes.personas[0] }, { id: 'p2', txt: 'Sí: personal de ' + st.ajustes.personas[1] }];
  abrir(s ? 'Cuenta' : 'Nueva cuenta', `<form novalidate><div class="grid2">${campo('Nombre', `<input type="text" name="nombre" maxlength="40" value="${esc(s ? s.nombre : '')}" ${s ? '' : 'data-autofocus'}>`)}${campo('Entidad', `<input type="text" name="entidad" maxlength="40" value="${esc(s ? s.entidad : '')}" placeholder="Banco o bróker">`)}</div>
    <div class="grid2">${campo('Bolsa', `<select name="bolsa">${opciones(bs, s ? s.bolsa : 'libre')}</select>`)}${campo('Tipo', `<select name="tipo"><option value="efectivo"${inv ? '' : ' selected'}>Efectivo</option><option value="inversion"${inv ? ' selected' : ''}>Inversión</option></select>`)}</div>
    <div id="fEfe" ${inv ? 'hidden' : ''}>${campo('Saldo (€)', `<input type="text" name="saldo" inputmode="decimal" value="${s && !inv ? numIn(s.saldo) : ''}">`)}</div>
    <div id="fInv" class="grid2" ${inv ? '' : 'hidden'}>${campo('Aportado (€)', `<input type="text" name="aportado" inputmode="decimal" value="${inv ? numIn(s.aportado) : ''}">`)}${campo('Valor actual (€)', `<input type="text" name="valor" inputmode="decimal" value="${inv ? numIn(s.valor) : ''}">`)}</div>
    <div class="grid2">${campo('¿Es del día a día?', `<select name="uso">${opciones(usos, s ? s.uso : '')}</select>`)}${campo('Colchón (€)', `<input type="text" name="colchon" inputmode="decimal" value="${s ? numIn(s.colchon, true) : ''}" placeholder="0">`)}</div>
    <p class="muted small">Cada cuenta pertenece a una sola bolsa. El colchón es lo que debe quedar en las cuentas del día a día; lo que lo supera es el sobrante del cierre.</p>
    <button type="submit" class="btn primary block">Guardar</button>${s ? '<button type="button" class="btn danger block" data-sact="borrar">Borrar cuenta</button>' : ''}</form>`,
  d => {
    const nombre = (d.nombre || '').trim(); if (!nombre) { toast('Ponle un nombre.'); return; }
    if (d.uso && d.tipo === 'inversion') { toast('Una cuenta del día a día tiene que ser de efectivo.'); return; }
    if (d.uso) { const otra = vivos(st.saldos).find(x => x.uso === d.uso && (!s || x.id !== s.id)); if (otra) { otra.uso = ''; tocar(otra); } }
    const datos = { nombre, entidad: (d.entidad || '').trim(), bolsa: d.bolsa, tipo: d.tipo === 'inversion' ? 'inversion' : 'efectivo', uso: d.uso || '', colchon: Math.max(0, parseNum(d.colchon) || 0), saldo: d.tipo === 'inversion' ? 0 : (parseNum(d.saldo) || 0), aportado: d.tipo === 'inversion' ? (parseNum(d.aportado) || 0) : 0, valor: d.tipo === 'inversion' ? (parseNum(d.valor) ?? parseNum(d.aportado) ?? 0) : 0 };
    if (s) { Object.assign(s, datos); tocar(s); } else st.saldos.push(tocar({ id: 's-' + uid(), ...datos }));
    guardar(); cerrar(); render();
  }, a => {
    if (a !== 'borrar') return;
    if (Math.abs(R.valorSaldo(s)) > 0.004) { toast('Antes pon su saldo a 0 o mueve el dinero a otra cuenta.'); return; }
    s.del = true; tocar(s); guardar(); cerrar(); render(); toast('Cuenta borrada.');
  });
  $('#sheet [name=tipo]').addEventListener('change', e => { const i = e.target.value === 'inversion'; $('#fEfe').hidden = i; $('#fInv').hidden = !i; });
}
function sheetValor(id) {
  const s = saldo(id); if (!s) return;
  abrir(s.nombre, `<form novalidate>${campo('Valor actual (€)', `<input type="text" name="valor" inputmode="decimal" value="${numIn(s.valor)}" data-autofocus>`)}${campo('Total aportado (€)', `<input type="text" name="aportado" inputmode="decimal" value="${numIn(s.aportado)}">`)}
    <p class="muted small">Mira el valor en tu bróker y escríbelo aquí. Las aportaciones del cierre se suman solas.</p><button type="submit" class="btn primary block">Guardar</button><button type="button" class="btn block" data-sact="editar">Editar la cuenta</button></form>`,
  d => { const v = parseNum(d.valor); const a = parseNum(d.aportado); if (v == null || a == null) { toast('Revisa los importes.'); return; } s.valor = v; s.aportado = a; tocar(s); guardar(); cerrar(); render(); }, a => { if (a === 'editar') sheetSaldo(id); });
}
function sheetSaldoDia(id) {
  const s = saldo(id); if (!s) return;
  abrir(s.nombre, `<form novalidate>${campo('Saldo de hoy (€)', `<input type="text" name="saldo" inputmode="decimal" value="${numIn(s.saldo)}" data-autofocus>`)}${campo('Colchón que debe quedar (€)', `<input type="text" name="colchon" inputmode="decimal" value="${numIn(s.colchon)}">`)}<button type="submit" class="btn primary block">Guardar</button></form>`,
    d => { const v = parseNum(d.saldo); if (v == null) { toast('Escribe el saldo.'); return; } s.saldo = v; s.colchon = Math.max(0, parseNum(d.colchon) || 0); tocar(s); guardar(); cerrar(); render(); });
}
function sheetMover() {
  abrir('Mover dinero', `<form novalidate>${campo('Sale de', `<select name="de">${optSaldos('', 'Elegir…')}</select>`)}${campo('Va a', `<select name="a">${optSaldos('', 'Elegir…')}</select>`)}${campo('Importe (€)', `<input type="text" name="importe" inputmode="decimal">`)}
    <p class="muted small">Apunta aquí un traspaso que ya hayas hecho en el banco. Si va a una inversión, cuenta como aportación.</p><button type="submit" class="btn primary block">Mover</button></form>`,
  d => {
    const imp = parseNum(d.importe); if (!d.de || !d.a || d.de === d.a || !(imp > 0)) { toast('Elige dos cuentas distintas y un importe.'); return; }
    R.aplicarTransferencia(st, { de: d.de, a: d.a, importe: imp }, 1, st.ejemplo ? 0 : Date.now()); guardar(); cerrar(); render(); toast(fmt(imp) + ' movidos a ' + saldo(d.a).nombre);
  });
}

/* ================= VIVIENDA ================= */
function datosViv() {
  const aj = st.ajustes; const e = aj.escenarios.find(x => x.id === ui.viv.esc) || aj.escenarios[0];
  const inicio = mesHoy(); const base = R.esMes(aj.plan.inicio) ? aj.plan.inicio : inicio;
  const meses = ui.viv.anios * 12; const pr = R.proyectar(st, { inicio, meses, inicial: R.totalesPorBolsa(st), escenario: e, base });
  const u = pr[meses]; const need = R.necesidadVivienda(e, ui.viv.hip);
  return { aj, e, inicio, base, anioBase: base.slice(0, 4), meses, need, hoyNominal: pr[0].vivienda, llevamos: pr[0].vivienda / pr[0].defl, reserva: u.vivienda / u.defl, total: u.total / u.defl };
}
function vVivienda() {
  const aj = st.ajustes; const escs = aj.escenarios;
  if (!escs.length) return { hero: '<p class="lead">Compara lo ahorrado con la entrada y los gastos de compra.</p>', body: `<section class="card"><h2>Añade un escenario</h2><p class="muted">Una ciudad, el precio de la vivienda y los gastos de compra. Con eso la app calcula cuánto lleváis y cuánto falta.</p><button type="button" class="btn primary" data-act="irAjustes">Ir a Ajustes</button></section>` };
  if (!escs.some(e => e.id === ui.viv.esc)) ui.viv.esc = (escs.find(e => e.id === aj.escenarioBase) || escs[0]).id;
  const d = datosViv(); const falta = d.need - d.llevamos; const anio = +mesHoy().slice(0, 4);
  const hero = `<p class="lead">${falta > 0 ? 'Falta para la entrada y los gastos' : 'Entrada y gastos'} en ${esc(d.e.nombre)}</p>${falta > 0 ? big(falta, { dec: false }) : '<div class="big word">Cubierto</div>'}
    <div class="pace ocre"><div class="fill" style="width:${pct(d.llevamos, d.need).toFixed(1)}%"></div></div>
    <div class="pace-cap"><span>Lleváis ${fmt(d.llevamos, { dec: false })} de ${fmt(d.need, { dec: false })}</span><span>${fmtPct(pct(d.llevamos, d.need), 0)}</span></div>`;
  const body = `<section class="card"><div class="chips">${escs.map(e => `<button type="button" class="chip" data-act="vesc" data-id="${esc(e.id)}" aria-pressed="${e.id === ui.viv.esc}">${esc(e.nombre)}</button>`).join('')}</div>
      <div class="seg" role="group" aria-label="Financiación"><button type="button" data-act="vhip" data-k="80" aria-pressed="${ui.viv.hip === 80}">Hipoteca del 80 %</button><button type="button" data-act="vhip" data-k="100" aria-pressed="${ui.viv.hip === 100}">Hipoteca del 100 %</button></div>
      <div class="grid2"><div class="box"><small>Vivienda</small><strong>${fmt(d.e.precio, { dec: false })}</strong><small>${ui.viv.hip === 100 ? 'sin entrada' : 'entrada del 20 %'}, gastos del ${fmtPct(d.e.gastosPct)}</small></div><div class="box"><small>Entrada y gastos</small><strong>${fmt(d.need, { dec: false })}</strong><small>en euros de ${esc(d.anioBase)}</small></div></div>
      ${Math.abs(d.hoyNominal - d.llevamos) >= 1 ? `<p class="small muted">La reserva de hoy, ${fmt(d.hoyNominal, { dec: false })}, equivale a ${fmt(d.llevamos, { dec: false })} en euros de ${esc(d.anioBase)}.</p>` : ''}</section>
    <section class="card"><label class="field-l"><span style="display:flex;justify-content:space-between;align-items:baseline"><span>¿Y si compramos en…?</span><b id="vAnio" style="font:800 1.6rem/1 var(--display)">${anio + ui.viv.anios}</b></span><input type="range" min="1" max="12" step="1" value="${ui.viv.anios}" data-inp="vanios" aria-label="Años hasta la compra"></label>
      <div id="vivRes" style="display:grid;gap:14px">${resVivienda()}</div></section>
    <section class="card"><h2>Todos los escenarios, hoy</h2><div>${aj.escenarios.map(x => { const n80 = R.necesidadVivienda(x, 80); const n100 = R.necesidadVivienda(x, 100); const f = n => n - d.llevamos <= 0 ? '<span class="pos">cubierto</span>' : 'faltan ' + fmt(n - d.llevamos, { dec: false }); return `<div class="kv"><span>${esc(x.nombre)}<small>Al 80 %: ${fmt(n80, { dec: false })}, ${f(n80)}</small><small>Al 100 %: ${fmt(n100, { dec: false })}, ${f(n100)}</small></span><b>${fmtPct(pct(d.llevamos, n80), 0)}</b></div>`; }).join('')}</div></section>
    <details><summary>Qué supone este cálculo</summary><div>Importes en euros de ${esc(d.anioBase)}, descontando una inflación del ${fmtPct(aj.inflacion)} anual. Se supone que la vivienda sube al mismo ritmo, así que su precio real no cambia. Cada bolsa crece a la rentabilidad fijada en Ajustes y parte de vuestros saldos de hoy. No incluye impuestos sobre ganancias, reformas, mudanza ni la aprobación de la hipoteca. Financiar el 100 % no está garantizado: depende de ayudas, banco, tasación e ingresos. Es una hoja de ruta, no una predicción.</div></details>`;
  return { hero, body };
}
function resVivienda() {
  const d = datosViv(); const aj = d.aj; const e = d.e; const dif = d.reserva - d.need;
  const enPrevia = R.enEtapaPrevia(R.addMonths(d.inicio, d.meses), aj, e, d.inicio);
  const et = aj.etapa; const fases = [];
  if (R.esMes(et.fin) && et.fin > d.inicio) fases.push(`${esc(et.nombre)} hasta ${esc(R.monthLabel(et.fin))}, ${fmt(et.ahorro)} al mes`);
  if (e.previa) fases.push(`${esc(e.previa.nombre)} durante ${e.previa.meses} meses, ${fmt(e.previa.ahorro)} al mes`);
  fases.push(`después ${esc(e.nombre)}, ${fmt(e.ahorro)} al mes`);
  return `<div class="grid2"><div class="box"><small>Reserva de vivienda</small><strong>${fmt(d.reserva, { dec: false })}</strong></div><div class="box"><small>Patrimonio total</small><strong>${fmt(d.total, { dec: false })}</strong></div></div>
    <div class="track c-amber"><div class="fill" style="width:${pct(d.reserva, d.need).toFixed(1)}%"></div></div>
    <div class="note ${enPrevia ? '' : dif >= 0 ? 'ok' : 'hold'}"><div>${enPrevia ? `En esa fecha el escenario os sitúa todavía en «${esc(e.previa.nombre)}». Elige un año posterior para valorar la compra.` : dif >= 0 ? `<b>La reserva cubriría la entrada y los gastos</b>, con un margen de ${fmt(dif, { dec: false })}.` : `<b>Aún faltarían ${fmt(-dif, { dec: false })}</b> de reserva, sin tocar emergencia ni bolsa.`}</div></div>
    <p class="small muted">En euros de ${esc(d.anioBase)}. Ahorro supuesto: ${fases.join('; ')}. De ese ahorro, el ${fmtPct(aj.pctVivienda, 0)} va a vivienda.</p>`;
}

/* ================= AJUSTES ================= */
function vAjustes() {
  const aj = st.ajustes; const bolsas = vivos(st.bolsas);
  const fila = (label, input, sub) => `<label class="setrow${/^<select|type="month"/.test(input) ? ' wide' : ''}"><span>${label}${sub ? `<small>${sub}</small>` : ''}</span>${input}</label>`;
  const inNum = (path, val, p) => `<input type="text" inputmode="decimal" data-set="${path}" data-t="num"${p ? ' data-pct="1"' : ''} value="${p ? pctIn(val) : numIn(val)}">`;
  const body = `<section class="card"><h2>Quiénes somos</h2><div>${fila('Persona 1', `<input type="text" maxlength="30" data-set="personas.0" data-t="txt" value="${esc(aj.personas[0])}">`)}${fila('Persona 2', `<input type="text" maxlength="30" data-set="personas.1" data-t="txt" value="${esc(aj.personas[1])}">`)}</div></section>
  <section class="card"><h2>Regla mensual</h2><div>
    ${fila('Objetivo de emergencia (€)', `<input type="text" inputmode="decimal" data-bolsa="emergencia" data-k="objetivo" value="${numIn(bolsa('emergencia').objetivo)}">`, 'Se repone antes de repartir')}
    ${fila('% a vivienda', inNum('pctVivienda', aj.pctVivienda, true), `El resto, <b id="pctBolsa">${fmtPct(100 - aj.pctVivienda, 0)}</b>, va a bolsa`)}
    ${fila('La emergencia va a', `<select data-set="destinos.emergencia" data-t="txt">${optSaldos(aj.destinos.emergencia, 'Elegir cuenta…')}</select>`)}
    ${fila('La vivienda va a', `<select data-set="destinos.vivienda" data-t="txt">${optSaldos(aj.destinos.vivienda, 'Elegir cuenta…')}</select>`)}</div>
    <div><div class="card-head"><span class="small muted">La bolsa va a estos fondos, con su %</span><button type="button" class="link" data-act="destAdd">Añadir</button></div>
    ${aj.destinos.bolsa.map((d, i) => `<div class="minirow"><select data-dest="${i}" data-k="saldoId" aria-label="Fondo">${optSaldos(d.saldoId, 'Elegir…')}</select><input type="text" inputmode="decimal" data-dest="${i}" data-k="pct" value="${pctIn(d.pct)}" aria-label="Porcentaje"><button type="button" class="x" data-act="destDel" data-i="${i}" aria-label="Quitar">${I.x}</button></div>`).join('') || '<p class="empty">Sin fondos de destino.</p>'}</div></section>
  <section class="card"><h2>Presupuesto</h2><div>${fila('Total al mes (€)', inNum('presupuestoMensual', aj.presupuestoMensual), 'Gastos pagados desde la cuenta común')}</div><div class="row-btns"><button type="button" class="btn" data-act="irGastos" data-seg="pres">Categorías y límites</button><button type="button" class="btn" data-act="irGastos" data-seg="fijos">Gastos fijos</button></div></section>
  <section class="card"><div class="card-head"><h2>Bolsas</h2><button type="button" class="link" data-act="bolsaAdd">Añadir</button></div><div>
    ${bolsas.map((b, i) => `<div class="bolsarow">${campo(i ? '<span hidden>Nombre</span>' : 'Nombre', `<span class="dotwrap"><i class="dot c-${col(b)}"></i><input type="text" maxlength="40" data-bolsa="${esc(b.id)}" data-k="nombre" value="${esc(b.nombre)}" aria-label="Nombre de la bolsa"></span>`)}${campo(i ? '<span hidden>Objetivo</span>' : 'Objetivo €', `<input type="text" inputmode="decimal" data-bolsa="${esc(b.id)}" data-k="objetivo" value="${numIn(b.objetivo)}" aria-label="Objetivo">`)}${campo(i ? '<span hidden>Rentabilidad</span>' : 'Rent. %', `<input type="text" inputmode="decimal" data-bolsa="${esc(b.id)}" data-k="rent" value="${pctIn(b.rent)}" aria-label="Rentabilidad anual supuesta">`)}</div>`).join('')}</div>
    <p class="muted small">Rentabilidad anual supuesta de cada bolsa, antes de inflación. Solo se usa en las proyecciones.</p></section>
  <section class="card"><h2>Supuestos</h2><div>
    ${fila('Inflación anual (%)', inNum('inflacion', aj.inflacion, true))}
    ${fila('Etapa actual', `<input type="text" maxlength="40" data-set="etapa.nombre" data-t="txt" value="${esc(aj.etapa.nombre)}">`)}
    ${fila('Termina en', `<input type="month" data-set="etapa.fin" data-t="mes" value="${esc(aj.etapa.fin)}">`, 'Después empieza el escenario elegido')}
    ${fila('Ahorro al mes ahora (€)', inNum('etapa.ahorro', aj.etapa.ahorro))}</div></section>
  <section class="card"><div class="card-head"><h2>Escenarios de vivienda</h2><button type="button" class="link" data-act="esc">Añadir</button></div>
    ${aj.escenarios.length ? `<div class="list">${aj.escenarios.map(e => `<button type="button" class="item" data-act="esc" data-id="${esc(e.id)}"><span class="body"><span class="t">${esc(e.nombre)}</span><span class="s">Gastos del ${fmtPct(e.gastosPct)}, ahorro de ${fmt(e.ahorro)} al mes</span></span><span class="v">${fmt(e.precio)}</span></button>`).join('')}</div>` : '<p class="empty">Una ciudad, un precio y unos gastos de compra.</p>'}</section>
  <section class="card"><h2>Proyección del plan</h2><div>
    ${fila('El plan empieza en', `<input type="month" data-set="plan.inicio" data-t="mes" value="${esc(aj.plan.inicio)}">`, 'Año base de los euros constantes')}
    ${bolsas.filter(b => b.id !== 'libre').map(b => fila(esc(b.nombre) + ' al empezar (€)', `<input type="text" inputmode="decimal" data-plan="${esc(b.id)}" value="${numIn((aj.plan.inicial || {})[b.id])}">`)).join('')}
    ${fila('Escenario de la gráfica', `<select data-set="escenarioBase" data-t="txt">${opciones(aj.escenarios.map(e => ({ id: e.id, txt: e.nombre })), aj.escenarioBase, 'Solo etapa actual')}</select>`)}</div></section>
  <section class="card"><h2>Copia y datos</h2>
    <button type="button" class="btn primary block" data-act="exportar">Exportar copia (.json)</button>
    <div class="row-btns"><button type="button" class="btn" data-act="importar">Importar copia</button><button type="button" class="btn" data-act="csv">Movimientos en CSV</button></div>
    <p class="muted small">Para usarla en dos móviles: exporta la copia en uno, envíala por AirDrop o mensajería e impórtala en el otro eligiendo «Fusionar». No se duplica nada y gana el cambio más reciente.</p>
    ${st.ejemplo ? '<button type="button" class="btn block" data-act="ejemploOff">Borrar el ejemplo</button>' : '<button type="button" class="btn block" data-act="ejemplo">Cargar un ejemplo inventado</button>'}
    <button type="button" class="btn danger block" data-act="borrarTodo">Borrar todos los datos</button></section>
  <p class="foot">La app no se conecta a ningún banco ni envía datos a ningún servidor.</p>`;
  return { hero: '<p class="lead">Todo se guarda solo en este dispositivo.</p>', body };
}
function sheetEsc(id) {
  const aj = st.ajustes; const e = id ? aj.escenarios.find(x => x.id === id) : null; const p = e && e.previa;
  abrir(e ? 'Escenario' : 'Nuevo escenario', `<form novalidate>${campo('Nombre', `<input type="text" name="nombre" maxlength="40" value="${esc(e ? e.nombre : '')}" placeholder="Ciudad" ${e ? '' : 'data-autofocus'}>`)}
    <div class="grid2">${campo('Precio de la vivienda (€)', `<input type="text" name="precio" inputmode="decimal" value="${e ? numIn(e.precio) : ''}">`)}${campo('Gastos de compra (%)', `<input type="text" name="gastosPct" inputmode="decimal" value="${e ? pctIn(e.gastosPct) : ''}">`)}</div>
    ${campo('Ahorro al mes viviendo allí (€)', `<input type="text" name="ahorro" inputmode="decimal" value="${e ? numIn(e.ahorro) : ''}">`)}
    <details ${p ? 'open' : ''}><summary>Etapa previa (opcional)</summary><div style="display:grid;gap:14px">Por ejemplo, unos años trabajando en otro sitio antes de comprar aquí.
      ${campo('Nombre de la etapa', `<input type="text" name="pNombre" maxlength="40" value="${esc(p ? p.nombre : '')}">`)}
      <div class="grid2">${campo('Duración (meses)', `<input type="text" name="pMeses" inputmode="numeric" value="${p ? p.meses : ''}">`)}${campo('Ahorro al mes (€)', `<input type="text" name="pAhorro" inputmode="decimal" value="${p ? numIn(p.ahorro) : ''}">`)}</div></div></details>
    <button type="submit" class="btn primary block">Guardar</button>${e ? '<button type="button" class="btn danger block" data-sact="borrar">Borrar escenario</button>' : ''}</form>`,
  d => {
    const nombre = (d.nombre || '').trim(); const precio = parseNum(d.precio); if (!nombre || !(precio > 0)) { toast('Falta el nombre o el precio.'); return; }
    const pm = Math.round(parseNum(d.pMeses) || 0);
    const datos = { nombre, precio, gastosPct: Math.max(0, parseNum(d.gastosPct) || 0), ahorro: Math.max(0, parseNum(d.ahorro) || 0), previa: pm > 0 ? { nombre: (d.pNombre || '').trim() || 'Etapa previa', meses: pm, ahorro: Math.max(0, parseNum(d.pAhorro) || 0) } : null };
    if (e) Object.assign(e, datos); else aj.escenarios.push({ id: 'e-' + uid(), ...datos });
    tocarAj(); guardar(); cerrar(); render();
  }, a => { if (a === 'borrar') { aj.escenarios = aj.escenarios.filter(x => x.id !== id); tocarAj(); guardar(); cerrar(); render(); } });
}
function setPath(obj, path, val) { const ks = path.split('.'); let o = obj; for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]]; o[ks[ks.length - 1]] = val; }
function cambioAjuste(el) {
  const aj = st.ajustes; const v = el.value;
  if (el.dataset.set) {
    const t = el.dataset.t; let val;
    if (t === 'num') { val = parseNum(v); if (val == null) val = 0; if (el.dataset.set === 'pctVivienda') { val = Math.min(100, Math.max(0, val)); $('#pctBolsa').textContent = fmtPct(100 - val, 0); } else if (el.dataset.set !== 'inflacion') val = Math.max(0, val); el.value = el.dataset.pct ? pctIn(val) : numIn(val); }
    else if (t === 'mes') val = R.esMes(v) ? v : '';
    else { val = v.trim(); if (el.dataset.set.startsWith('personas.') && !val) { val = 'Persona ' + (+el.dataset.set.slice(-1) + 1); el.value = val; } }
    setPath(aj, el.dataset.set, val); tocarAj();
  } else if (el.dataset.bolsa) {
    const b = st.bolsas.find(x => x.id === el.dataset.bolsa); const k = el.dataset.k;
    if (k === 'nombre') { b.nombre = v.trim() || b.nombre; el.value = b.nombre; } else { let n = parseNum(v) || 0; if (k === 'objetivo') n = Math.max(0, n); b[k] = n; const t = k === 'rent' ? pctIn(n) : numIn(n); document.querySelectorAll(`[data-bolsa="${b.id}"][data-k="${k}"]`).forEach(x => { x.value = t; }); }
    tocar(b);
  } else if (el.dataset.dest != null) {
    const d = aj.destinos.bolsa[+el.dataset.dest]; if (!d) return;
    if (el.dataset.k === 'pct') { d.pct = Math.min(100, Math.max(0, parseNum(v) || 0)); el.value = pctIn(d.pct); } else d.saldoId = v;
    tocarAj();
  } else if (el.dataset.plan) {
    aj.plan.inicial = { ...(aj.plan.inicial || {}), [el.dataset.plan]: Math.max(0, parseNum(v) || 0) }; el.value = numIn(aj.plan.inicial[el.dataset.plan]); tocarAj();
  } else return;
  guardar();
}

/* ---------- copia de seguridad ---------- */
async function compartir(data, filename, mime, titulo) {
  try {
    if (native) {
      const r = await Filesystem.writeFile({ path: filename, data, directory: Directory.Cache, encoding: Encoding.UTF8 });
      await Share.share({ title: titulo, files: [r.uri] });
    } else {
      const file = new File([data], filename, { type: mime });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: titulo }); return; }
      const url = URL.createObjectURL(new Blob([data], { type: mime }));
      const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }
  } catch (e) { if (!(e && (e.name === 'AbortError' || /cancel/i.test(String(e.message))))) toast('No se pudo exportar.'); }
}
function aplicarImport(nuevo, modo) {
  if (modo === 'fusionar') { const r = R.fusionar(st, nuevo); st = r.estado; toast(`Copia fusionada: ${r.nuevos} ${r.nuevos === 1 ? 'dato nuevo' : 'datos nuevos'} y ${r.actualizados} ${r.actualizados === 1 ? 'actualizado' : 'actualizados'}.`); }
  else { st = nuevo; st.ejemplo = false; toast(`Copia cargada: ${vivos(st.saldos).length} cuentas y ${vivos(st.movimientos).length} movimientos.`); }
  apuntarFijos(); guardar(); render();
}
function importarTexto(txt) {
  let o; try { o = JSON.parse(txt); } catch (e) { toast('El archivo no es una copia válida.'); return; }
  const nuevo = R.sanear(o); if (!nuevo) { toast('El archivo no es una copia de esta app.'); return; }
  if (nuevo.ejemplo) nuevo.ejemplo = false;
  if (st.ejemplo || R.estaVacio(st)) { aplicarImport(nuevo, 'sustituir'); return; }
  abrir('Importar copia', `<p class="muted">Ya hay datos en este móvil. La copia trae ${vivos(nuevo.movimientos).length} movimientos y ${vivos(nuevo.saldos).length} cuentas.</p>
    <button type="button" class="btn primary block" data-sact="fusionar">Fusionar (recomendado)</button><p class="muted small">Junta los datos de los dos móviles. En cada dato gana el cambio más reciente.</p>
    <button type="button" class="btn danger block" data-sact="sustituir">Sustituir todo por la copia</button>`, null, a => { cerrar(); aplicarImport(nuevo, a); });
}
$('#importFile').addEventListener('change', e => {
  const f = e.target.files && e.target.files[0]; if (!f) return;
  const r = new FileReader(); r.onload = () => importarTexto(String(r.result)); r.onerror = () => toast('No se pudo leer el archivo.'); r.readAsText(f); e.target.value = '';
});

/* ---------- acciones ---------- */
function irA(tab) { ui.tab = tab; render(); window.scrollTo(0, 0); }
const ACC = {
  gasto: d => sheetGasto(d.id), entrada: () => sheetGasto(null, 'entrada'), cat: d => sheetCat(d.id),
  notaMes: () => { const ym = ui.mes; abrir('Nota de ' + R.monthLabel(ym), `<form novalidate>${campo('Nota', `<textarea name="t" rows="4" maxlength="300" placeholder="Por ejemplo, qué fechas cubren los datos apuntados" data-autofocus>${esc((st.ajustes.notasMes || {})[ym] || '')}</textarea>`)}<button type="submit" class="btn primary block">Guardar</button></form>`, d => { const t = (d.t || '').trim(); st.ajustes.notasMes = { ...(st.ajustes.notasMes || {}) }; if (t) st.ajustes.notasMes[ym] = t.slice(0, 300); else delete st.ajustes.notasMes[ym]; tocarAj(); guardar(); cerrar(); render(); }); }, fijo: d => sheetFijo(d.id), saldo: d => sheetSaldo(d.id), valor: d => sheetValor(d.id), saldoDia: d => sheetSaldoDia(d.id), mover: () => sheetMover(), esc: d => sheetEsc(d.id),
  irGastos: d => { ui.gseg = d.seg || 'mov'; ui.mes = mesHoy(); irA('gastos'); }, irCierre: d => { ui.cierreMes = d.mes || mesHoy(); irA('cierre'); }, irAjustes: () => irA('ajustes'),
  installOk: () => { ui.installVisto = true; pset(KEY_INSTALL, '1').catch(() => {}); render(); },
  mes: d => { const n = R.addMonths(ui.mes, +d.d); if (n <= mesHoy()) { ui.mes = n; render(); } },
  cmes: d => { const n = R.addMonths(ui.cierreMes, +d.d); if (n <= mesHoy()) { ui.cierreMes = n; render(); } },
  gseg: d => { ui.gseg = d.k; render(); }, gcuenta: d => { ui.gcuenta = d.id; render(); },
  presTotal: () => abrir('Presupuesto del mes', `<form novalidate>${campo('Total al mes desde la cuenta común (€)', `<input type="text" name="v" inputmode="decimal" value="${numIn(st.ajustes.presupuestoMensual, true)}" placeholder="Suma de las categorías" data-autofocus>`)}<p class="muted small">Si lo dejas vacío se usa la suma de los límites de las categorías.</p><button type="submit" class="btn primary block">Guardar</button></form>`, d => { st.ajustes.presupuestoMensual = Math.max(0, parseNum(d.v) || 0); tocarAj(); guardar(); cerrar(); render(); }),
  cmodo: d => { ui.cierre.modo = d.k; render(); },
  cierreGuardar: () => { guardarPlan(ui.cierreMes, planActual()); ui.cierre.sobrante = ''; ui.cierre.base = ''; ui.cierre.baseTocada = false; render(); window.scrollTo(0, 0); toast('Cierre guardado.'); },
  cierreBorrar: () => { const c = st.cierres.find(x => x.id === ui.cierreMes); if (!c || c.transferencias.some(t => t.hecha)) return; c.del = true; tocar(c); guardar(); render(); },
  trans: d => alternarTrans(d.c, d.t),
  iniProponer: () => { const p = R.planInicial(st); if (!p.transferencias.length) { toast('Fija antes los objetivos de las bolsas y los destinos en Ajustes.'); return; } guardarPlan('inicial', p); render(); },
  iniBorrar: () => { const c = st.cierres.find(x => x.id === 'inicial'); if (c && !c.transferencias.some(t => t.hecha)) { c.del = true; tocar(c); guardar(); render(); } },
  real: () => { ui.real = !ui.real; render(); },
  vesc: d => { ui.viv.esc = d.id; render(); }, vhip: d => { ui.viv.hip = +d.k; render(); },
  destAdd: () => { st.ajustes.destinos.bolsa.push({ saldoId: '', pct: st.ajustes.destinos.bolsa.length ? 0 : 100 }); tocarAj(); guardar(); render(); },
  destDel: d => { st.ajustes.destinos.bolsa.splice(+d.i, 1); tocarAj(); guardar(); render(); },
  bolsaAdd: () => abrir('Nueva bolsa', `<form novalidate>${campo('Nombre', '<input type="text" name="nombre" maxlength="40" data-autofocus>')}${campo('Color', `<select name="color">${opciones([{ id: 'lila', txt: 'Violeta' }, { id: 'violet', txt: 'Coral' }, { id: 'blue', txt: 'Magenta' }, { id: 'amber', txt: 'Azul' }, { id: 'teal', txt: 'Amarillo' }, { id: 'grey', txt: 'Gris' }], 'lila')}</select>`)}<button type="submit" class="btn primary block">Crear</button></form>`, d => { const n = (d.nombre || '').trim(); if (!n) { toast('Ponle un nombre.'); return; } st.bolsas.splice(Math.max(0, st.bolsas.findIndex(b => b.id === 'libre')), 0, tocar({ id: 'b-' + uid(), nombre: n, objetivo: 0, rent: 0, color: d.color })); guardar(); cerrar(); render(); }),
  exportar: () => compartir(JSON.stringify(R.exportar(st), null, 1), 'finanzas-copia-' + hoy() + '.json', 'application/json', 'Copia de Finanzas'),
  csv: () => compartir(R.movimientosCSV(st), 'finanzas-movimientos-' + hoy() + '.csv', 'text/csv', 'Movimientos de Finanzas'),
  importar: () => $('#importFile').click(),
  ejemplo: () => { const f = () => { st = datosEjemplo(); apuntarFijos(); guardar(); ui.tab = 'hoy'; render(); window.scrollTo(0, 0); }; if (R.estaVacio(st)) f(); else confirmar('Cargar el ejemplo', 'Se sustituirán tus datos por un ejemplo inventado. Exporta antes una copia si quieres conservarlos.', 'Sustituir por el ejemplo', f); },
  ejemploOff: () => { st = R.estadoInicial(); guardar(); render(); toast('Ejemplo borrado. La app está vacía.'); },
  borrarTodo: () => confirmar('Borrar todos los datos', 'Se borrará todo lo guardado en este dispositivo. No se puede deshacer.', 'Borrar todo', () => { st = R.estadoInicial(); guardar(); ui.tab = 'hoy'; render(); toast('Datos borrados.'); }),
};
$('#app').addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el && ACC[el.dataset.act] && !el.disabled) ACC[el.dataset.act](el.dataset, el); });
$('#app').addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.chg === 'corigen') { ui.cierre.origen = el.value; if (!ui.cierre.baseTocada) refrescaBase(); refrescaCierre(); }
  else if (ui.tab === 'ajustes') cambioAjuste(el);
});
function refrescaBase() { const p = R.planCierre(st, { modo: 'manual', sobrante: parseNum(ui.cierre.sobrante) || 0, origenId: ui.cierre.origen }); const i = $('#cbase'); if (i) i.value = numIn(p.emergenciaBase); }
$('#app').addEventListener('input', e => {
  const el = e.target; const k = el.dataset.inp; if (!k) return;
  if (k === 'vanios') { ui.viv.anios = +el.value; $('#vAnio').textContent = +mesHoy().slice(0, 4) + ui.viv.anios; $('#vivRes').innerHTML = resVivienda(); }
  else if (k === 'csob') { ui.cierre.sobrante = el.value; if (!ui.cierre.baseTocada) refrescaBase(); refrescaCierre(); }
  else if (k === 'cbase') { ui.cierre.base = el.value; ui.cierre.baseTocada = el.value.trim() !== ''; refrescaCierre(); }
});
document.querySelector('.tabbar').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) irA(b.dataset.tab); });
$('#gear').addEventListener('click', () => irA(ui.tab === 'ajustes' ? 'hoy' : 'ajustes'));
$('#demoOff').addEventListener('click', () => ACC.ejemploOff());

/* ---------- pintar ---------- */
const TITULOS = { hoy: 'Hoy', gastos: 'Gastos', cierre: 'Cierre del mes', patrimonio: 'Patrimonio', vivienda: 'Vivienda', ajustes: 'Ajustes' };
const VISTAS = { hoy: vHoy, gastos: vGastos, cierre: vCierre, patrimonio: vPatrimonio, vivienda: vVivienda, ajustes: vAjustes };
function render() {
  const v = VISTAS[ui.tab]();
  $('#tabTitle').textContent = TITULOS[ui.tab];
  $('#demoBanner').hidden = !st.ejemplo;
  $('#gear').setAttribute('aria-pressed', ui.tab === 'ajustes');
  $('#field').className = 'field t-' + ui.tab;
  document.querySelectorAll('.tabbar [data-tab]').forEach(b => { if (b.dataset.tab === ui.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  $('#hero').innerHTML = v.hero; $('#view').innerHTML = v.body;
}

let ultimoDia = hoy();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const cambio = hoy() !== ultimoDia; ultimoDia = hoy();
  if (apuntarFijos() || cambio) { if (cambio) { ui.mes = mesHoy(); ui.cierreMes = mesHoy(); } if ($('#modal').hidden) render(); }
});

/* ---------- app web: sin conexión e instalación ---------- */
if (!native) {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}

(async function start() {
  render();
  await cargar();
  render();
})();
