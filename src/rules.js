/* Reglas del plan: funciones puras, sin interfaz ni almacenamiento.
   Ninguna cifra personal vive aquí: todo llega desde los ajustes o desde la copia importada. */

export const APP_ID = 'finanzas-plan';
export const COLECCIONES = ['bolsas', 'saldos', 'categorias', 'movimientos', 'fijos', 'cierres', 'fotos'];

/* ---------- dinero y números ---------- */
export const cent = n => Math.round((+n || 0) * 100);
export const eur = c => c / 100;
const clamp = (n, a, b) => Math.min(b, Math.max(a, +n || 0));

function miles(entero) { return String(entero).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
/** 1234.5 → «1.234,50 €»; 1234 → «1.234 €». Siempre con punto de millares (también en 4 cifras). */
export function fmt(n, opt = {}) {
  const c = Math.round((+n || 0) * 100);
  const neg = c < 0; const a = Math.abs(c);
  const ent = Math.floor(a / 100); const dec = a % 100;
  const conDec = opt.dec === true || (opt.dec !== false && dec !== 0);
  const cuerpo = miles(conDec ? ent : Math.round(a / 100)) + (conDec ? ',' + String(dec).padStart(2, '0') : '');
  return (neg ? '−' : '') + cuerpo + (opt.sinSimbolo ? '' : ' €');
}
export function fmtPct(n, dec = 1) { return (Math.round((+n || 0) * 10 ** dec) / 10 ** dec).toFixed(dec).replace('.', ',').replace(/,0+$/, '') + ' %'; }
export function fmtCorto(n) { const a = Math.abs(n); return a >= 1000 ? (n / 1000).toFixed(a >= 100000 ? 0 : 1).replace('.', ',').replace(/,0$/, '') + 'k' : String(Math.round(n)); }
/** Acepta «1.234,56», «1234.56», «1234,5», «1.234». Devuelve número o null. */
export function parseNum(s) {
  if (typeof s === 'number') return isFinite(s) ? s : null;
  let t = String(s ?? '').replace(/[\s€ ]/g, '').replace('−', '-');
  if (!t) return null;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const n = Number(t);
  return isFinite(n) ? n : null;
}

/* ---------- fechas (siempre hora local) ---------- */
const p2 = n => String(n).padStart(2, '0');
export function todayStr(d = new Date()) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
export const monthOf = fecha => String(fecha).slice(0, 7);
export function addMonths(ym, n) { const [y, m] = ym.split('-').map(Number); const t = y * 12 + (m - 1) + n; return Math.floor(t / 12) + '-' + p2(t % 12 + 1); }
export function monthsBetween(a, b) { const [ya, ma] = a.split('-').map(Number); const [yb, mb] = b.split('-').map(Number); return (yb - ya) * 12 + (mb - ma); }
export function daysInMonth(ym) { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); }
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export function monthLabel(ym, corto) { const [y, m] = ym.split('-').map(Number); return corto ? MESES[m - 1].slice(0, 3) + ' ' + String(y).slice(2) : MESES[m - 1] + ' ' + y; }
export function dayLabel(fecha) { const [y, m, d] = fecha.split('-').map(Number); const dt = new Date(y, m - 1, d); return ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][dt.getDay()] + ' ' + d + ' de ' + MESES[m - 1]; }
export const esMes = s => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(s || ''));

/* ---------- estado inicial (vacío, sin datos de nadie) ---------- */
export function estadoInicial() {
  return {
    app: APP_ID, version: 1, ejemplo: false,
    ajustes: {
      mod: 0,
      personas: ['Persona 1', 'Persona 2'],
      presupuestoMensual: 0,
      pctVivienda: 50,                               // el resto va a bolsa
      destinos: { emergencia: '', vivienda: '', bolsa: [] }, // a qué cuenta va cada parte del reparto
      inflacion: 0,
      etapa: { nombre: 'Etapa actual', fin: '', ahorro: 0 },
      escenarios: [], escenarioBase: '',
      plan: { inicio: '', inicial: {} },             // punto de partida de la proyección
      notasMes: {},                                  // nota libre por mes (p. ej. qué fechas cubren los datos)
    },
    bolsas: [
      { id: 'emergencia', nombre: 'Emergencia', objetivo: 0, rent: 0, color: 'teal', mod: 0 },
      { id: 'vivienda', nombre: 'Vivienda y mudanza', objetivo: 0, rent: 0, color: 'amber', mod: 0 },
      { id: 'crecimiento', nombre: 'Crecimiento', objetivo: 0, rent: 0, color: 'blue', mod: 0 },
      { id: 'libre', nombre: 'Sin asignar', objetivo: 0, rent: 0, color: 'grey', mod: 0 },
    ],
    saldos: [
      { id: 's-comun', nombre: 'Cuenta común', entidad: '', bolsa: 'emergencia', tipo: 'efectivo', uso: 'comun', colchon: 0, saldo: 0, mod: 0 },
      { id: 's-p1', nombre: 'Cuenta personal 1', entidad: '', bolsa: 'emergencia', tipo: 'efectivo', uso: 'p1', colchon: 0, saldo: 0, mod: 0 },
      { id: 's-p2', nombre: 'Cuenta personal 2', entidad: '', bolsa: 'emergencia', tipo: 'efectivo', uso: 'p2', colchon: 0, saldo: 0, mod: 0 },
    ],
    categorias: [
      { id: 'c-vivienda', nombre: 'Vivienda', icono: 'casa', presupuesto: 0, mod: 0 },
      { id: 'c-recibos', nombre: 'Recibos', icono: 'rayo', presupuesto: 0, mod: 0 },
      { id: 'c-alimentacion', nombre: 'Alimentación', icono: 'cesta', presupuesto: 0, mod: 0 },
      { id: 'c-ocio', nombre: 'Ocio', icono: 'ocio', presupuesto: 0, mod: 0 },
      { id: 'c-otros', nombre: 'Otros', icono: 'caja', presupuesto: 0, mod: 0 },
    ],
    movimientos: [], fijos: [], cierres: [], fotos: [],
  };
}

/* ---------- consultas ---------- */
export const vivos = lista => (lista || []).filter(x => x && !x.del);
export const valorSaldo = s => s.tipo === 'inversion' ? (+s.valor || 0) : (+s.saldo || 0);
export function totalBolsa(saldos, bolsaId) { return eur(vivos(saldos).filter(s => s.bolsa === bolsaId).reduce((a, s) => a + cent(valorSaldo(s)), 0)); }
export function totalPatrimonio(saldos) { return eur(vivos(saldos).reduce((a, s) => a + cent(valorSaldo(s)), 0)); }
export function totalesPorBolsa(st) { const o = {}; for (const b of vivos(st.bolsas)) o[b.id] = totalBolsa(st.saldos, b.id); return o; }
export function nombreSaldo(st, id) { const s = (st.saldos || []).find(x => x.id === id); if (!s) return 'Cuenta sin definir'; return s.nombre + (s.entidad ? ' (' + s.entidad + ')' : ''); }

/** Gastos de un mes. filtro(mov) opcional. Devuelve { total, porCat } en euros. */
export function gastosMes(st, ym, filtro) {
  let total = 0; const porCat = {};
  for (const m of vivos(st.movimientos)) {
    if (m.tipo === 'entrada' || monthOf(m.fecha) !== ym || (filtro && !filtro(m))) continue;
    const c = cent(m.importe); total += c; porCat[m.cat] = (porCat[m.cat] || 0) + c;
  }
  for (const k in porCat) porCat[k] = eur(porCat[k]);
  return { total: eur(total), porCat };
}
/** Entradas de dinero de un mes (cobros, devoluciones, transferencias recibidas). Se apuntan aparte: no restan de los gastos ni cuentan en el presupuesto. */
export function entradasMes(st, ym, filtro) {
  const lista = vivos(st.movimientos).filter(m => m.tipo === 'entrada' && monthOf(m.fecha) === ym && (!filtro || filtro(m)));
  return { total: eur(lista.reduce((a, m) => a + cent(m.importe), 0)), lista };
}
export function usoDeCuenta(st, saldoId) { const s = (st.saldos || []).find(x => x.id === saldoId); return s ? s.uso || '' : ''; }
export const esComun = st => m => usoDeCuenta(st, m.cuenta) === 'comun';
export function presupuestoMes(st) {
  const tot = +st.ajustes.presupuestoMensual || 0;
  return tot > 0 ? tot : eur(vivos(st.categorias).reduce((a, c) => a + cent(c.presupuesto), 0));
}

/* ---------- gastos fijos: se apuntan solos ---------- */
/** Devuelve los movimientos que faltan por crear hasta hoy. El id es fijo+mes, así dos móviles generan el mismo y no se duplica al fusionar. */
export function fijosPendientes(st, hoy = todayStr(), ahora = Date.now()) {
  const mesHoy = monthOf(hoy); const diaHoy = +hoy.slice(8, 10);
  const existentes = new Set((st.movimientos || []).map(m => m.id)); // incluye los borrados: no se recrean
  const nuevos = [];
  for (const f of vivos(st.fijos)) {
    if (f.activo === false || !esMes(f.desde) || !(+f.importe > 0)) continue;
    for (let ym = f.desde; ym <= mesHoy; ym = addMonths(ym, 1)) {
      const dia = Math.min(Math.max(1, +f.dia || 1), daysInMonth(ym));
      if (ym === mesHoy && diaHoy < dia) continue;
      const id = 'f-' + f.id + '-' + ym;
      if (existentes.has(id)) continue;
      nuevos.push({ id, fecha: ym + '-' + p2(dia), importe: +f.importe, cat: f.cat, cuenta: f.cuenta, nota: f.nombre, fijo: f.id, mod: ahora });
    }
  }
  return nuevos;
}

/* ---------- regla de reparto ---------- */
/** Primero se repone la emergencia hasta su objetivo; el resto, % a vivienda y el resto a bolsa (repartida entre sus destinos). */
export function repartir(sobrante, o) {
  const S = Math.max(0, cent(sobrante));
  const deficit = Math.max(0, cent(o.objetivoEmergencia) - cent(o.emergenciaBase));
  const emergencia = Math.min(S, deficit);
  const resto = S - emergencia;
  const vivienda = Math.round(resto * clamp(o.pctVivienda, 0, 100) / 100);
  const bolsaTot = resto - vivienda;
  const dest = (o.bolsaDestinos || []).filter(d => +d.pct > 0);
  const suma = dest.reduce((a, d) => a + +d.pct, 0);
  const bolsa = []; let acum = 0;
  dest.forEach((d, i) => {
    const imp = i === dest.length - 1 ? bolsaTot - acum : Math.round(bolsaTot * d.pct / suma);
    acum += imp; bolsa.push({ saldoId: d.saldoId, pct: d.pct / suma * 100, importe: eur(imp) });
  });
  if (!dest.length && bolsaTot > 0) bolsa.push({ saldoId: '', pct: 100, importe: eur(bolsaTot) });
  return { sobrante: eur(S), deficit: eur(deficit), emergencia: eur(emergencia), resto: eur(resto), vivienda: eur(vivienda), bolsaTotal: eur(bolsaTot), bolsa };
}

/** Plan de cierre: calcula el sobrante y la lista exacta de transferencias.
    opt.modo 'calculado': sobrante = lo que excede de su colchón en las cuentas del día a día (primero se repone la común).
    opt.modo 'manual': opt.sobrante, opt.origenId y, opcional, opt.emergenciaBase. */
export function planCierre(st, opt = {}) {
  const saldos = vivos(st.saldos); const aj = st.ajustes;
  const dd = saldos.filter(s => s.uso);
  const objetivo = +(vivos(st.bolsas).find(b => b.id === 'emergencia') || {}).objetivo || 0;
  const eAhora = cent(totalBolsa(saldos, 'emergencia'));
  const filas = dd.map(s => ({ id: s.id, nombre: s.nombre, uso: s.uso, bolsa: s.bolsa, saldo: +s.saldo || 0, colchon: +s.colchon || 0, dif: eur(cent(s.saldo) - cent(s.colchon)) }));
  const trans = []; let fuentes = []; let S = 0; let base = 0; let falta = 0;
  const mover = (de, a, c, concepto, tipo) => { if (c > 0 && de !== a) trans.push({ de, a, importe: eur(c), concepto, tipo }); };

  if (opt.modo === 'manual') {
    S = Math.max(0, cent(opt.sobrante));
    const origen = saldos.find(s => s.id === opt.origenId) || dd.find(s => s.uso === 'comun') || dd[0];
    base = opt.emergenciaBase != null ? cent(opt.emergenciaBase) : Math.max(0, eAhora - (origen && origen.bolsa === 'emergencia' ? S : 0));
    fuentes = [{ id: origen ? origen.id : '', disp: S }];
  } else {
    const disp = {}; filas.forEach(f => { disp[f.id] = Math.max(0, cent(f.dif)); });
    const neto = filas.reduce((a, f) => a + cent(f.dif), 0);
    let eSim = eAhora;
    // 1) reponer la cuenta común con lo que sobra en las personales
    for (const c of filas.filter(f => f.uso === 'comun' && f.dif < 0)) {
      let need = -cent(c.dif);
      for (const f of filas.filter(x => x.uso !== 'comun')) {
        const x = Math.min(need, disp[f.id]); if (x <= 0) continue;
        disp[f.id] -= x; need -= x; mover(f.id, c.id, x, 'Reponer la cuenta común', 'nivelar');
        if (f.bolsa === 'emergencia' && c.bolsa !== 'emergencia') eSim -= x;
        if (f.bolsa !== 'emergencia' && c.bolsa === 'emergencia') eSim += x;
      }
    }
    S = Math.max(0, neto); falta = Math.max(0, -neto);
    // 2) el sobrante sale primero de la común y luego de las personales con más exceso
    const orden = filas.slice().sort((a, b) => (a.uso === 'comun' ? -1 : 0) - (b.uso === 'comun' ? -1 : 0) || disp[b.id] - disp[a.id]);
    let queda = S; let sEnEmerg = 0;
    for (const f of orden) { const x = Math.min(queda, disp[f.id]); if (x <= 0) continue; fuentes.push({ id: f.id, disp: x }); queda -= x; if (f.bolsa === 'emergencia') sEnEmerg += x; }
    base = Math.max(0, eSim - sEnEmerg);
  }

  const r = repartir(eur(S), { objetivoEmergencia: objetivo, emergenciaBase: eur(base), pctVivienda: aj.pctVivienda, bolsaDestinos: aj.destinos.bolsa });
  const sumideros = [
    { a: aj.destinos.emergencia, c: cent(r.emergencia), concepto: 'Reponer el fondo de emergencia', tipo: 'emergencia' },
    { a: aj.destinos.vivienda, c: cent(r.vivienda), concepto: 'Reserva de vivienda', tipo: 'vivienda' },
    ...r.bolsa.map(b => ({ a: b.saldoId, c: cent(b.importe), concepto: 'Aportación a bolsa', tipo: 'bolsa' })),
  ];
  for (const s of sumideros) {
    let need = s.c;
    for (const f of fuentes) { const x = Math.min(need, f.disp); if (x <= 0) continue; f.disp -= x; need -= x; mover(f.id, s.a || '', x, s.concepto, s.tipo); }
  }
  return { modo: opt.modo === 'manual' ? 'manual' : 'calculado', filas, sobrante: eur(S), falta: eur(falta), objetivo, emergenciaBase: eur(base), reparto: r, transferencias: trans };
}

/** Reparto del dinero «sin asignar» hasta completar los objetivos de cada bolsa, por orden: emergencia, vivienda y bolsa. */
export function planInicial(st) {
  const saldos = vivos(st.saldos); const aj = st.ajustes;
  const fuentes = saldos.filter(s => s.bolsa === 'libre' && s.tipo !== 'inversion' && cent(s.saldo) > 0).map(s => ({ id: s.id, disp: cent(s.saldo) }));
  const obj = id => cent((vivos(st.bolsas).find(b => b.id === id) || {}).objetivo);
  const falta = id => Math.max(0, obj(id) - cent(totalBolsa(saldos, id)));
  const dest = (aj.destinos.bolsa || []).filter(d => +d.pct > 0); const suma = dest.reduce((a, d) => a + +d.pct, 0);
  const bolsasDest = [...new Set(dest.map(d => (saldos.find(s => s.id === d.saldoId) || {}).bolsa).filter(Boolean))];
  const faltaBolsa = bolsasDest.reduce((a, id) => a + falta(id), 0);
  const total = fuentes.reduce((a, f) => a + f.disp, 0);
  let libre = total;
  const toma = c => { const x = Math.min(libre, c); libre -= x; return x; };
  const e = toma(falta('emergencia')); const v = toma(falta('vivienda')); const b = toma(faltaBolsa);
  const sumideros = [
    { a: aj.destinos.emergencia, c: e, concepto: 'Completar el fondo de emergencia', tipo: 'emergencia' },
    { a: aj.destinos.vivienda, c: v, concepto: 'Completar la reserva de vivienda', tipo: 'vivienda' },
  ];
  let acum = 0;
  dest.forEach((d, i) => { const imp = i === dest.length - 1 ? b - acum : Math.round(b * d.pct / suma); acum += imp; sumideros.push({ a: d.saldoId, c: imp, concepto: 'Inversión inicial', tipo: 'bolsa' }); });
  const trans = [];
  for (const s of sumideros) {
    let need = s.c;
    for (const f of fuentes) { const x = Math.min(need, f.disp); if (x <= 0) continue; f.disp -= x; need -= x; if (f.id !== s.a) trans.push({ de: f.id, a: s.a || '', importe: eur(x), concepto: s.concepto, tipo: s.tipo }); }
  }
  return { disponible: eur(total), emergencia: eur(e), vivienda: eur(v), bolsa: eur(b), sinDestino: eur(libre), transferencias: trans };
}

/** Aplica (signo +1) o deshace (−1) una transferencia sobre los saldos. Devuelve false si falta alguna cuenta. */
export function aplicarTransferencia(st, t, signo = 1, ahora = Date.now()) {
  const de = st.saldos.find(s => s.id === t.de && !s.del); const a = st.saldos.find(s => s.id === t.a && !s.del);
  if (!de || !a) return false;
  const c = cent(t.importe) * signo;
  const suma = (s, x) => {
    if (s.tipo === 'inversion') { s.valor = eur(cent(s.valor) + x); s.aportado = eur(cent(s.aportado) + x); }
    else s.saldo = eur(cent(s.saldo) + x);
    s.mod = ahora;
  };
  suma(de, -c); suma(a, c);
  return true;
}

/* ---------- proyección ---------- */
export function ahorroEnMes(ym, aj, esc, inicio) {
  const et = aj.etapa || {};
  if (esMes(et.fin) && ym < et.fin) return +et.ahorro || 0;
  if (!esc) return +et.ahorro || 0;
  const k = monthsBetween(esMes(et.fin) ? et.fin : inicio, ym);
  if (esc.previa && +esc.previa.meses > 0 && k < +esc.previa.meses) return +esc.previa.ahorro || 0;
  return +esc.ahorro || 0;
}
/** ¿Sigue en la etapa previa (p. ej. trabajando fuera) en ese mes? */
export function enEtapaPrevia(ym, aj, esc, inicio) {
  if (!esc || !esc.previa || !(+esc.previa.meses > 0)) return false;
  const et = aj.etapa || {}; const ref = esMes(et.fin) ? et.fin : inicio;
  const k = monthsBetween(ref, ym);
  return k < +esc.previa.meses;
}
/** Mes a mes: cada bolsa crece a su rentabilidad y el ahorro del mes se reparte entre vivienda y bolsa.
    Devuelve puntos con importes nominales y el deflactor para pasarlos a euros del año base. */
export function proyectar(st, { inicio, meses, inicial, escenario, base }) {
  const aj = st.ajustes; const bolsas = vivos(st.bolsas);
  const val = {}; bolsas.forEach(b => { val[b.id] = +(inicial || {})[b.id] || 0; });
  const primer = (aj.destinos.bolsa || []).map(d => (vivos(st.saldos).find(s => s.id === d.saldoId) || {}).bolsa).find(Boolean);
  const bolsaRV = primer && val[primer] !== undefined ? primer : (val.crecimiento !== undefined ? 'crecimiento' : null);
  const pv = clamp(aj.pctVivienda, 0, 100) / 100; const infl = (+aj.inflacion || 0) / 100;
  const baseMes = esMes(base) ? base : inicio; const off = monthsBetween(baseMes, inicio);
  const punto = i => { const total = Object.values(val).reduce((a, x) => a + x, 0); return { ym: addMonths(inicio, i), total, vivienda: val.vivienda || 0, porBolsa: { ...val }, defl: Math.pow(1 + infl, (off + i) / 12) }; };
  const out = [punto(0)];
  for (let i = 0; i < meses; i++) {
    for (const b of bolsas) val[b.id] *= Math.pow(1 + (+b.rent || 0) / 100, 1 / 12);
    const dep = ahorroEnMes(addMonths(inicio, i), aj, escenario, inicio);
    if (val.vivienda !== undefined) val.vivienda += dep * pv; else if (bolsaRV) val[bolsaRV] += dep * pv;
    if (bolsaRV) val[bolsaRV] += dep * (1 - pv); else if (val.vivienda !== undefined) val.vivienda += dep * (1 - pv);
    out.push(punto(i + 1));
  }
  return out;
}
/** Entrada + gastos de compra para una hipoteca del % indicado. */
export function necesidadVivienda(esc, hipotecaPct) { return (+esc.precio || 0) * (1 - hipotecaPct / 100 + (+esc.gastosPct || 0) / 100); }

/* ---------- foto mensual ---------- */
export function fotoDe(st, ym, ahora = Date.now()) { return { id: ym, total: totalPatrimonio(st.saldos), porBolsa: totalesPorBolsa(st), mod: ahora }; }

/* ---------- copia: exportar, sanear y fusionar ---------- */
export function exportar(st, ahora = new Date()) {
  const o = { app: APP_ID, version: 1, exportado: ahora.toISOString(), ejemplo: !!st.ejemplo, ajustes: st.ajustes };
  for (const c of COLECCIONES) o[c] = st[c];
  return o;
}
const txt = (s, n = 80) => typeof s === 'string' ? s.slice(0, n) : '';
const num = n => { const x = +n; return isFinite(x) ? x : 0; };
/** Convierte un objeto cualquiera en un estado válido (o null si no es una copia de esta app). */
export function sanear(o) {
  if (!o || typeof o !== 'object' || o.app !== APP_ID) return null;
  const ini = estadoInicial(); const a = o.ajustes || {};
  const st = { app: APP_ID, version: 1, ejemplo: !!o.ejemplo };
  st.ajustes = {
    mod: num(a.mod),
    personas: [txt((a.personas || [])[0], 30) || ini.ajustes.personas[0], txt((a.personas || [])[1], 30) || ini.ajustes.personas[1]],
    presupuestoMensual: Math.max(0, num(a.presupuestoMensual)),
    pctVivienda: clamp(a.pctVivienda ?? 50, 0, 100),
    destinos: {
      emergencia: txt((a.destinos || {}).emergencia), vivienda: txt((a.destinos || {}).vivienda),
      bolsa: Array.isArray((a.destinos || {}).bolsa) ? a.destinos.bolsa.slice(0, 8).map(d => ({ saldoId: txt(d && d.saldoId), pct: clamp(d && d.pct, 0, 100) })) : [],
    },
    inflacion: clamp(a.inflacion, -5, 30),
    etapa: { nombre: txt((a.etapa || {}).nombre, 40) || 'Etapa actual', fin: esMes((a.etapa || {}).fin) ? a.etapa.fin : '', ahorro: Math.max(0, num((a.etapa || {}).ahorro)) },
    escenarios: Array.isArray(a.escenarios) ? a.escenarios.slice(0, 12).filter(e => e && e.id).map(e => ({
      id: txt(e.id), nombre: txt(e.nombre, 40), precio: Math.max(0, num(e.precio)), gastosPct: clamp(e.gastosPct, 0, 50), ahorro: Math.max(0, num(e.ahorro)),
      previa: e.previa && +e.previa.meses > 0 ? { nombre: txt(e.previa.nombre, 40), meses: Math.round(clamp(e.previa.meses, 0, 600)), ahorro: Math.max(0, num(e.previa.ahorro)) } : null,
    })) : [],
    escenarioBase: txt(a.escenarioBase),
    plan: { inicio: esMes((a.plan || {}).inicio) ? a.plan.inicio : '', inicial: Object.fromEntries(Object.entries((a.plan || {}).inicial || {}).slice(0, 20).map(([k, v]) => [txt(k), Math.max(0, num(v))])) },
    notasMes: Object.fromEntries(Object.entries(a.notasMes || {}).filter(([k, v]) => esMes(k) && typeof v === 'string' && v.trim()).slice(0, 120).map(([k, v]) => [k, v.trim().slice(0, 300)])),
  };
  const lista = (c, f) => (Array.isArray(o[c]) ? o[c] : []).filter(x => x && typeof x.id === 'string' && x.id).map(x => ({ ...f(x), id: txt(x.id), mod: num(x.mod), ...(x.del ? { del: true } : {}) }));
  st.bolsas = lista('bolsas', b => ({ nombre: txt(b.nombre, 40), objetivo: Math.max(0, num(b.objetivo)), rent: clamp(b.rent, -50, 50), color: txt(b.color, 12) || 'grey' }));
  for (const b of ini.bolsas) if (!st.bolsas.some(x => x.id === b.id)) st.bolsas.push(b);
  st.saldos = lista('saldos', s => ({ nombre: txt(s.nombre, 40), entidad: txt(s.entidad, 40), bolsa: txt(s.bolsa), tipo: s.tipo === 'inversion' ? 'inversion' : 'efectivo', uso: ['comun', 'p1', 'p2'].includes(s.uso) ? s.uso : '', colchon: Math.max(0, num(s.colchon)), saldo: num(s.saldo), aportado: num(s.aportado), valor: num(s.valor) }));
  const icoBase = Object.fromEntries(ini.categorias.map(c => [c.id, c.icono]));
  st.categorias = lista('categorias', c => ({ nombre: txt(c.nombre, 30), icono: txt(c.icono, 12) || icoBase[c.id] || 'punto', presupuesto: Math.max(0, num(c.presupuesto)) }));
  st.movimientos = lista('movimientos', m => ({ fecha: /^\d{4}-\d{2}-\d{2}$/.test(m.fecha) ? m.fecha : todayStr(), importe: num(m.importe), cat: txt(m.cat), cuenta: txt(m.cuenta), nota: txt(m.nota, 140), ...(m.fijo ? { fijo: txt(m.fijo) } : {}), ...(m.tipo === 'entrada' ? { tipo: 'entrada' } : {}) }));
  st.fijos = lista('fijos', f => ({ nombre: txt(f.nombre, 40), importe: Math.max(0, num(f.importe)), cat: txt(f.cat), cuenta: txt(f.cuenta), dia: Math.round(clamp(f.dia || 1, 1, 31)), desde: esMes(f.desde) ? f.desde : monthOf(todayStr()), activo: f.activo !== false }));
  st.cierres = lista('cierres', c => ({ modo: txt(c.modo, 12), sobrante: num(c.sobrante), reparto: c.reparto && typeof c.reparto === 'object' ? { emergencia: num(c.reparto.emergencia), vivienda: num(c.reparto.vivienda), bolsaTotal: num(c.reparto.bolsaTotal) } : null,
    transferencias: (Array.isArray(c.transferencias) ? c.transferencias : []).slice(0, 40).map(t => ({ id: txt(t.id), de: txt(t.de), a: txt(t.a), importe: num(t.importe), concepto: txt(t.concepto, 60), tipo: txt(t.tipo, 12), hecha: !!t.hecha })) }));
  st.fotos = lista('fotos', f => ({ total: num(f.total), porBolsa: Object.fromEntries(Object.entries(f.porBolsa || {}).slice(0, 20).map(([k, v]) => [txt(k), num(v)])) })).filter(f => esMes(f.id));
  return st;
}
/** ¿El estado no tiene nada escrito por el usuario? */
export function estaVacio(st) { return !(st.ajustes.mod > 0) && COLECCIONES.every(c => (st[c] || []).every(x => !(x.mod > 0))); }
/** Fusiona dos copias registro a registro: gana el modificado más tarde. No duplica ni borra lo del otro móvil. */
export function fusionar(local, entrante) {
  const out = { ...local, ejemplo: false }; let nuevos = 0; let actualizados = 0;
  for (const c of COLECCIONES) {
    const m = new Map((local[c] || []).map(x => [x.id, x]));
    for (const y of entrante[c] || []) {
      const x = m.get(y.id);
      if (!x) { m.set(y.id, y); if (!y.del) nuevos++; }
      else if ((y.mod || 0) > (x.mod || 0)) { m.set(y.id, y); actualizados++; }
    }
    out[c] = [...m.values()];
  }
  out.ajustes = (entrante.ajustes.mod || 0) > (local.ajustes.mod || 0) ? entrante.ajustes : local.ajustes;
  return { estado: out, nuevos, actualizados };
}

/** Movimientos a CSV (separador ; y coma decimal, para Excel en español). */
export function movimientosCSV(st) {
  const cat = Object.fromEntries((st.categorias || []).map(c => [c.id, c.nombre]));
  const q = s => '"' + String(s ?? '').replace(/"/g, '""') + '"';
  const filas = vivos(st.movimientos).slice().sort((a, b) => a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0)
    .map(m => [m.fecha, (+m.importe).toFixed(2).replace('.', ','), q(cat[m.cat] || ''), q(nombreSaldo(st, m.cuenta)), q(m.nota), m.fijo ? 'sí' : 'no', m.tipo === 'entrada' ? 'entrada' : 'gasto'].join(';'));
  return '﻿' + ['fecha;importe;categoría;cuenta;nota;fijo;tipo', ...filas].join('\r\n') + '\r\n';
}
