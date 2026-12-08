/* Ejemplo INVENTADO para enseñar la app. No corresponde a ninguna persona, entidad ni cifra real. */
import { estadoInicial, todayStr, monthOf, addMonths, daysInMonth } from './rules.js';

export function datosEjemplo() {
  const st = estadoInicial(); st.ejemplo = true;
  const hoy = todayStr(); const ym = monthOf(hoy); const dia = +hoy.slice(8, 10);
  const A = st.ajustes;
  A.personas = ['Persona A', 'Persona B']; A.presupuestoMensual = 1700; A.pctVivienda = 70; A.inflacion = 2.5;
  A.etapa = { nombre: 'Etapa actual', fin: addMonths(ym, 18), ahorro: 700 };
  A.escenarios = [
    { id: 'ej-grande', nombre: 'Ciudad grande', precio: 300000, gastosPct: 9, ahorro: 900, previa: null },
    { id: 'ej-pequena', nombre: 'Ciudad pequeña', precio: 180000, gastosPct: 9, ahorro: 1200, previa: null },
    { id: 'ej-fuera', nombre: 'Fuera → Ciudad pequeña', precio: 180000, gastosPct: 9, ahorro: 1200, previa: { nombre: 'Trabajo fuera', meses: 30, ahorro: 2500 } },
  ];
  A.escenarioBase = 'ej-pequena';
  A.plan = { inicio: addMonths(ym, -5), inicial: { emergencia: 5000, vivienda: 7000, crecimiento: 9500 } };
  const b = id => st.bolsas.find(x => x.id === id);
  Object.assign(b('emergencia'), { objetivo: 6000, rent: 1 });
  Object.assign(b('vivienda'), { objetivo: 12000, rent: 2.5 });
  Object.assign(b('crecimiento'), { objetivo: 16000, rent: 5 });
  const s = id => st.saldos.find(x => x.id === id);
  Object.assign(s('s-comun'), { entidad: 'Banco Ejemplo', saldo: 1930, colchon: 1500 });
  Object.assign(s('s-p1'), { nombre: 'Cuenta de Persona A', entidad: 'Banco Ejemplo', saldo: 640, colchon: 500 });
  Object.assign(s('s-p2'), { nombre: 'Cuenta de Persona B', entidad: 'Otro Banco Ejemplo', saldo: 520, colchon: 500 });
  st.saldos.push(
    { id: 'ej-aho', nombre: 'Cuenta de ahorro', entidad: 'Banco Ejemplo', bolsa: 'emergencia', tipo: 'efectivo', uso: '', colchon: 0, saldo: 3250, mod: 0 },
    { id: 'ej-mon', nombre: 'Fondo monetario', entidad: 'Bróker Ejemplo', bolsa: 'vivienda', tipo: 'inversion', uso: '', colchon: 0, aportado: 8200, valor: 8315, mod: 0 },
    { id: 'ej-glo', nombre: 'Fondo global', entidad: 'Bróker Ejemplo', bolsa: 'crecimiento', tipo: 'inversion', uso: '', colchon: 0, aportado: 8000, valor: 8730, mod: 0 },
    { id: 'ej-eme', nombre: 'Fondo emergentes', entidad: 'Bróker Ejemplo', bolsa: 'crecimiento', tipo: 'inversion', uso: '', colchon: 0, aportado: 2000, valor: 1940, mod: 0 },
    { id: 'ej-lib', nombre: 'Cuenta antigua', entidad: 'Otro Banco Ejemplo', bolsa: 'libre', tipo: 'efectivo', uso: '', colchon: 0, saldo: 1500, mod: 0 },
  );
  A.destinos = { emergencia: 'ej-aho', vivienda: 'ej-mon', bolsa: [{ saldoId: 'ej-glo', pct: 80 }, { saldoId: 'ej-eme', pct: 20 }] };
  const pres = { 'c-vivienda': 750, 'c-recibos': 150, 'c-alimentacion': 450, 'c-ocio': 200, 'c-otros': 150 };
  st.categorias.forEach(c => { c.presupuesto = pres[c.id] || 0; });
  st.fijos.push(
    { id: 'ej-alq', nombre: 'Alquiler', importe: 750, cat: 'c-vivienda', cuenta: 's-comun', dia: 1, desde: ym, activo: true, mod: 0 },
    { id: 'ej-luz', nombre: 'Luz e internet', importe: 95, cat: 'c-recibos', cuenta: 's-comun', dia: 5, desde: ym, activo: true, mod: 0 },
  );
  const fecha = d => ym + '-' + String(Math.min(Math.max(1, d), daysInMonth(ym))).padStart(2, '0');
  const mov = (i, d, importe, cat, cuenta, nota) => ({ id: 'ej-m' + i, fecha: fecha(d), importe, cat, cuenta, nota, mod: 0 });
  st.movimientos.push(
    mov(1, dia, 23.4, 'c-alimentacion', 's-comun', 'Frutería'),
    mov(2, dia - 1, 61.85, 'c-alimentacion', 's-comun', 'Compra semanal'),
    mov(3, dia - 1, 18, 'c-ocio', 's-p1', 'Cine'),
    mov(4, dia - 2, 236, 'c-ocio', 's-comun', 'Escapada de fin de semana'),
    mov(5, dia - 3, 44.9, 'c-otros', 's-comun', 'Farmacia'),
    mov(6, dia - 4, 12.5, 'c-ocio', 's-p2', 'Café con amigas'),
    mov(7, dia - 5, 72.3, 'c-alimentacion', 's-comun', 'Compra semanal'),
  );
  const tot = [20400, 21150, 21900, 22300, 23650];
  tot.forEach((t, i) => st.fotos.push({ id: addMonths(ym, i - 5), total: t, porBolsa: {}, mod: 0 }));
  return st;
}
