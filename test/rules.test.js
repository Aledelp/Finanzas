// Pruebas con cifras inventadas (no corresponden a nadie).
import test from 'node:test';
import assert from 'node:assert/strict';
import { gastosMes, entradasMes, fmt, parseNum, repartir, planCierre, planInicial, aplicarTransferencia, estadoInicial, fusionar, fijosPendientes, proyectar, necesidadVivienda, sanear, exportar, totalBolsa, addMonths, monthsBetween, estaVacio, movimientosCSV } from '../src/rules.js';

function base() {
  const st = estadoInicial();
  st.bolsas.find(b => b.id === 'emergencia').objetivo = 5000;
  st.ajustes.pctVivienda = 70;
  st.saldos.push(
    { id: 'aho', nombre: 'Ahorro', entidad: 'Banco Ejemplo', bolsa: 'emergencia', tipo: 'efectivo', uso: '', saldo: 2000, mod: 1 },
    { id: 'mon', nombre: 'Monetario', entidad: 'Bróker Ejemplo', bolsa: 'vivienda', tipo: 'inversion', uso: '', aportado: 4050, valor: 4100, mod: 1 },
    { id: 'glo', nombre: 'Fondo global', entidad: 'Bróker Ejemplo', bolsa: 'crecimiento', tipo: 'inversion', uso: '', aportado: 0, valor: 0, mod: 1 },
    { id: 'eme', nombre: 'Fondo emergentes', entidad: 'Bróker Ejemplo', bolsa: 'crecimiento', tipo: 'inversion', uso: '', aportado: 0, valor: 0, mod: 1 },
  );
  st.ajustes.destinos = { emergencia: 'aho', vivienda: 'mon', bolsa: [{ saldoId: 'glo', pct: 80 }, { saldoId: 'eme', pct: 20 }] };
  const set = (id, saldo, colchon) => Object.assign(st.saldos.find(s => s.id === id), { saldo, colchon });
  set('s-comun', 1500, 1500); set('s-p1', 500, 500); set('s-p2', 500, 500);
  return { st, set };
}

test('formato en euros español', () => {
  assert.equal(fmt(1234), '1.234 €');
  assert.equal(fmt(1234.5), '1.234,50 €');
  assert.equal(fmt(-1234567.891), '−1.234.567,89 €');
  assert.equal(fmt(999.999), '1.000 €');
  assert.equal(fmt(0), '0 €');
});
test('lectura de importes', () => {
  assert.equal(parseNum('1.234,56'), 1234.56);
  assert.equal(parseNum('1234.56'), 1234.56);
  assert.equal(parseNum('12,5'), 12.5);
  assert.equal(parseNum('1.234'), 1234);
  assert.equal(parseNum('12.5'), 12.5);
  assert.equal(parseNum(''), null);
  assert.equal(parseNum('abc'), null);
});
test('reparto: primero emergencia, luego vivienda y bolsa', () => {
  const r = repartir(1000, { objetivoEmergencia: 5000, emergenciaBase: 4800, pctVivienda: 70, bolsaDestinos: [{ saldoId: 'a', pct: 80 }, { saldoId: 'b', pct: 20 }] });
  assert.equal(r.emergencia, 200); assert.equal(r.vivienda, 560); assert.equal(r.bolsaTotal, 240);
  assert.deepEqual(r.bolsa.map(b => b.importe), [192, 48]);
});
test('reparto: los céntimos siempre cuadran', () => {
  for (const s of [0.01, 33.33, 100.01, 999.99, 1234.57]) {
    const r = repartir(s, { objetivoEmergencia: 10, emergenciaBase: 5.55, pctVivienda: 61, bolsaDestinos: [{ saldoId: 'a', pct: 1 }, { saldoId: 'b', pct: 1 }, { saldoId: 'c', pct: 1 }] });
    const suma = Math.round((r.emergencia + r.vivienda + r.bolsa.reduce((a, b) => a + b.importe, 0)) * 100);
    assert.equal(suma, Math.round(s * 100));
  }
});
test('reparto: si el sobrante no cubre la emergencia, todo va a emergencia', () => {
  const r = repartir(300, { objetivoEmergencia: 5000, emergenciaBase: 1000, pctVivienda: 70, bolsaDestinos: [] });
  assert.equal(r.emergencia, 300); assert.equal(r.vivienda, 0); assert.equal(r.bolsaTotal, 0);
});
test('cierre calculado: sobrante por encima de los colchones', () => {
  const { st, set } = base();
  set('s-comun', 2300, 1500); // sobran 800 en la común; emergencia fuera del sobrante = 4.500 de 5.000
  const p = planCierre(st, { modo: 'calculado' });
  assert.equal(p.sobrante, 800); assert.equal(p.emergenciaBase, 4500);
  assert.equal(p.reparto.emergencia, 500); assert.equal(p.reparto.vivienda, 210); assert.equal(p.reparto.bolsaTotal, 90);
  assert.deepEqual(p.transferencias.map(t => [t.de, t.a, t.importe]), [['s-comun', 'aho', 500], ['s-comun', 'mon', 210], ['s-comun', 'glo', 72], ['s-comun', 'eme', 18]]);
  // al marcarlas como hechas, se suman a cada bolsa
  p.transferencias.forEach(t => assert.ok(aplicarTransferencia(st, t, 1)));
  assert.equal(totalBolsa(st.saldos, 'emergencia'), 5000);
  assert.equal(totalBolsa(st.saldos, 'vivienda'), 4310);
  assert.equal(totalBolsa(st.saldos, 'crecimiento'), 90);
  assert.equal(st.saldos.find(s => s.id === 'mon').aportado, 4260);
  // y al desmarcarlas vuelve todo a su sitio
  p.transferencias.forEach(t => aplicarTransferencia(st, t, -1));
  assert.equal(totalBolsa(st.saldos, 'emergencia'), 5300); assert.equal(totalBolsa(st.saldos, 'crecimiento'), 0);
});
test('cierre calculado: antes se repone la cuenta común desde las personales', () => {
  const { st, set } = base();
  set('s-comun', 500, 1500); set('s-p2', 2100, 500); set('s-p1', 400, 500); // falta 1.000 en común, sobran 1.600 en p2, faltan 100 en p1
  st.saldos.find(s => s.id === 'aho').saldo = 2500; // emergencia completa: 1.500+500+500+2.500
  const p = planCierre(st, { modo: 'calculado' });
  assert.equal(p.sobrante, 500);
  assert.deepEqual(p.transferencias[0], { de: 's-p2', a: 's-comun', importe: 1000, concepto: 'Reponer la cuenta común', tipo: 'nivelar' });
  assert.equal(p.reparto.emergencia, 0); assert.equal(p.reparto.vivienda, 350); assert.equal(p.reparto.bolsaTotal, 150);
  assert.ok(p.transferencias.slice(1).every(t => t.de === 's-p2'));
});
test('cierre calculado: sin sobrante no hay reparto', () => {
  const { st, set } = base();
  set('s-comun', 900, 1500);
  const p = planCierre(st, { modo: 'calculado' });
  assert.equal(p.sobrante, 0); assert.equal(p.falta, 600); assert.equal(p.transferencias.length, 0);
});
test('cierre a mano', () => {
  const { st } = base();
  const p = planCierre(st, { modo: 'manual', sobrante: 1000, origenId: 's-comun', emergenciaBase: 5000 });
  assert.equal(p.reparto.emergencia, 0); assert.equal(p.reparto.vivienda, 700);
  assert.deepEqual(p.transferencias.map(t => t.importe), [700, 240, 60]);
});
test('reparto inicial del dinero sin asignar', () => {
  const { st } = base();
  st.bolsas.find(b => b.id === 'vivienda').objetivo = 5000; st.bolsas.find(b => b.id === 'crecimiento').objetivo = 10000;
  st.saldos.push({ id: 'lib', nombre: 'Cuenta de ahorro', entidad: 'Banco Ejemplo', bolsa: 'libre', tipo: 'efectivo', uso: '', saldo: 6000, mod: 1 });
  const p = planInicial(st); // faltan 500 de emergencia, 900 de vivienda y 10.000 de bolsa; hay 6.000
  assert.equal(p.emergencia, 500); assert.equal(p.vivienda, 900); assert.equal(p.bolsa, 4600);
  assert.deepEqual(p.transferencias.map(t => [t.a, t.importe]), [['aho', 500], ['mon', 900], ['glo', 3680], ['eme', 920]]);
});
test('gastos fijos: se apuntan una vez por mes y no se recrean si se borran', () => {
  const st = estadoInicial();
  st.fijos.push({ id: 'alq', nombre: 'Alquiler', importe: 700, cat: 'c-vivienda', cuenta: 's-comun', dia: 31, desde: '2030-01', activo: true, mod: 1 });
  let n = fijosPendientes(st, '2030-02-27');
  assert.deepEqual(n.map(m => m.fecha), ['2030-01-31']);
  n = fijosPendientes(st, '2030-02-28'); // día 31 → último día del mes
  assert.deepEqual(n.map(m => m.fecha), ['2030-01-31', '2030-02-28']);
  st.movimientos.push(...n); st.movimientos[0].del = true;
  assert.equal(fijosPendientes(st, '2030-02-28').length, 0);
});
test('fusión: no duplica, gana el más reciente y respeta los borrados', () => {
  const a = estadoInicial(); const b = estadoInicial();
  a.movimientos.push({ id: 'm1', fecha: '2030-01-02', importe: 10, cat: 'c-ocio', cuenta: 's-comun', nota: 'a', mod: 5 }, { id: 'm2', fecha: '2030-01-03', importe: 20, cat: 'c-ocio', cuenta: 's-comun', nota: '', mod: 5 });
  b.movimientos.push({ id: 'm1', fecha: '2030-01-02', importe: 12, cat: 'c-ocio', cuenta: 's-comun', nota: 'b', mod: 9 }, { id: 'm2', fecha: '2030-01-03', importe: 20, cat: 'c-ocio', cuenta: 's-comun', nota: '', mod: 7, del: true }, { id: 'm3', fecha: '2030-01-04', importe: 30, cat: 'c-ocio', cuenta: 's-p2', nota: '', mod: 3 });
  const r = fusionar(a, b);
  assert.equal(r.estado.movimientos.length, 3); assert.equal(r.nuevos, 1); assert.equal(r.actualizados, 2);
  assert.equal(r.estado.movimientos.find(m => m.id === 'm1').importe, 12);
  assert.equal(r.estado.movimientos.find(m => m.id === 'm2').del, true);
  const otra = fusionar(r.estado, b); assert.equal(otra.nuevos + otra.actualizados, 0);
});
test('copia: exportar y volver a cargar conserva los datos', () => {
  const { st } = base();
  st.movimientos.push({ id: 'm1', fecha: '2030-01-02', importe: 10.5, cat: 'c-ocio', cuenta: 's-comun', nota: 'Cine', mod: 5 });
  const s = sanear(JSON.parse(JSON.stringify(exportar(st))));
  assert.deepEqual(s.movimientos, st.movimientos); assert.equal(s.saldos.length, st.saldos.length);
  assert.equal(sanear({ app: 'otra' }), null); assert.equal(estaVacio(estadoInicial()), true); assert.equal(estaVacio(st), false);
  assert.match(movimientosCSV(st), /2030-01-02;10,50;"Ocio";"Cuenta común";"Cine";no/);
});
test('proyección y vivienda', () => {
  assert.equal(addMonths('2030-11', 3), '2031-02'); assert.equal(monthsBetween('2030-11', '2032-01'), 14);
  const st = estadoInicial();
  st.bolsas.find(b => b.id === 'vivienda').rent = 0; st.ajustes.pctVivienda = 70; st.ajustes.etapa = { nombre: 'x', fin: '2031-01', ahorro: 100 };
  const esc = { id: 'e', nombre: 'Ciudad', precio: 200000, gastosPct: 9, ahorro: 1000, previa: { nombre: 'Fuera', meses: 2, ahorro: 2200 } };
  const p = proyectar(st, { inicio: '2030-11', meses: 6, inicial: { vivienda: 1000 }, escenario: esc });
  // 2 meses a 100, 2 meses a 2.200, 2 meses a 1.000 → 6.600 × 70 % = 4.620 a vivienda
  assert.equal(Math.round(p[6].vivienda), 1000 + 4620); assert.equal(Math.round(p[6].total), 1000 + 6600);
  assert.equal(Math.round(necesidadVivienda(esc, 80)), 58000); assert.equal(Math.round(necesidadVivienda(esc, 100)), 18000);
});
test('entradas de dinero: aparte, sin restar de los gastos ni del presupuesto', () => {
  const st = estadoInicial();
  st.movimientos.push({ id: 'g1', fecha: '2030-03-02', importe: 40, cat: 'c-ocio', cuenta: 's-comun', nota: 'Cena', mod: 1 },
    { id: 'e1', fecha: '2030-03-05', importe: 25.5, cat: '', cuenta: 's-comun', nota: 'Devolución', tipo: 'entrada', mod: 1 },
    { id: 'e2', fecha: '2030-03-09', importe: 10, cat: '', cuenta: 's-p1', nota: 'Cobro', tipo: 'entrada', mod: 1 });
  st.ajustes.notasMes = { '2030-03': '  Datos parciales del 1 al 9.  ', 'mal': 'x', '2030-04': '' }; st.ajustes.mod = 1;
  assert.equal(gastosMes(st, '2030-03').total, 40);
  const e = entradasMes(st, '2030-03'); assert.equal(e.total, 35.5); assert.equal(e.lista.length, 2);
  assert.equal(entradasMes(st, '2030-03', m => m.cuenta === 's-p1').total, 10);
  const s = sanear(JSON.parse(JSON.stringify(exportar(st))));
  assert.equal(s.movimientos.find(m => m.id === 'e1').tipo, 'entrada'); assert.equal(s.movimientos.find(m => m.id === 'g1').tipo, undefined);
  assert.deepEqual(s.ajustes.notasMes, { '2030-03': 'Datos parciales del 1 al 9.' });
  assert.match(movimientosCSV(st), /2030-03-05;25,50;"";"Cuenta común";"Devolución";no;entrada/);
});
