// ══ MEDIDAS Y DATOS TÉCNICOS DEL EQUIPO (2026-12-30, Miguel) ══ «al momento de crear un equipo para MONHAGRO no me está pidiendo el
// formulario completo (llantas, altura, largo, ancho, capacidad, etc.)». El alta solo pedía los datos básicos: en MT y MONHACO las medidas
// venían de la flota de arranque, y MONHAGRO empezó sin ella. Además, sin ninguna medida la ficha escondía la sección y no se podían agregar.
//  · Formulario «Nuevo equipo»: pide las medidas (y precios) según el tipo. Todas opcionales.
//  · Ficha: «📐 Completar / Editar medidas» para los equipos ya creados, con el permiso de siempre (solo Gerencia).
//  · Ficha: «✏️ Cambiar número» (Miguel, el mismo día: «la opción de cambiarle el número de equipo en caso que la numeración esté mal»).
//    Las órdenes van ligadas por el id del equipo, no por su número: no se sueltan. Se corrige también el número escrito en sus solicitudes.
// Usa los MISMOS campos que ya muestran la ficha y la imagen para compartir. Lo cargan las tres Gerencias (30/12, Miguel: «sí, ponlo también
// en MT Rental y MONHACO»). Allí la lista de arranque solo rellena lo que la base no tiene, y solo si es el MISMO equipo (por id): antes la
// lista tapaba lo corregido y, buscando por número, podía poner las medidas de otro.
(function(){
  if(window._nxEqMed) return;
  var C = {
    capacidad: ['🏋️ Capacidad', 'Ej: 2,500 kg'], mastil: ['🏗 Mástil elevado', 'Ej: 4.80 m'], pesoBruto: ['⚖️ Peso bruto', 'Ej: 4,090 kg'],
    anchoEq: ['↔️ Ancho', 'Ej: 1.15 m'], largoEq: ['↕️ Largo', 'Ej: 3.80 m'], alturaEq: ['📏 Altura', 'Ej: 2.15 m'], torre: ['🔧 Torre', 'Ej: 3 etapas'],
    horquillas: ['🍴 Horquillas', 'Ej: 1.07 m'], llantas: ['🔵 Llantas/Rodos', 'Ej: Delantera 7.00-12 / Trasera 6.00-9'],
    alturaExtendida: ['⬆️ Altura extendida', 'Ej: 11.75 m'], alcanceHorizontal: ['↗️ Alcance horizontal', 'Ej: 6.10 m'],
    alturaReplegada: ['🔽 Altura replegada', 'Ej: 1.52 m'], cargaCanasta: ['👷 Carga en canasta', 'Ej: 250 kg'] };
  var P = { rentaHora: ['Renta por hora', 'Ej: 15'], rentaDia: ['Renta por día', 'Ej: 60'], rentaMes: ['Renta por mes', 'Ej: 850'], precioVenta: ['Precio de venta', 'Ej: 9500'] };
  function clase(tipo, codigo){ return /^E-/.test(String(codigo || '')) || /elevadora|plataforma/i.test(tipo || '') ? 'elev' : /tracto|cami[oó]n|tower/i.test(tipo || '') ? 'tractor' : 'mont'; }
  function campos(cl){ return cl === 'elev' ? ['capacidad', 'alturaExtendida', 'alcanceHorizontal', 'pesoBruto', 'anchoEq', 'largoEq', 'alturaReplegada', 'cargaCanasta', 'llantas']
    : cl === 'tractor' ? ['capacidad', 'pesoBruto', 'anchoEq', 'largoEq', 'alturaEq', 'llantas'] : ['capacidad', 'mastil', 'pesoBruto', 'anchoEq', 'largoEq', 'alturaEq', 'torre', 'horquillas', 'llantas']; }
  function esc(s){ return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }
  function html(pre, cl, e){
    var caja = function(k, t, ph, num){ return '<div class="form-group" style="margin:0;min-width:0' + (k === 'llantas' ? ';grid-column:1/-1' : '') + '"><label>' + t + '</label><input id="' + pre + k + '" autocomplete="off" placeholder="' + esc(ph) + '"' + (num ? ' inputmode="decimal"' : '') + ' value="' + esc(e && e[k]) + '" style="width:100%;box-sizing:border-box"></div>'; };
    var g = '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:12px">';
    return '<div style="font-weight:800;color:#1f3864;font-size:14px;margin:6px 0 8px">📐 Medidas y datos técnicos</div>' + g + campos(cl).map(function(k){ return caja(k, C[k][0], C[k][1]); }).join('') + '</div>'
      + '<div style="font-weight:800;color:#1f3864;font-size:14px;margin:6px 0 8px">💰 Precios en dólares (opcional)</div>' + g + Object.keys(P).map(function(k){ return caja(k, P[k][0], P[k][1], 1); }).join('') + '</div>'; }
  // lee lo escrito; null = algún precio no es un número
  function leer(pre, cl){ var o = {}, mal = '';
    campos(cl).forEach(function(k){ var x = document.getElementById(pre + k); if(x) o[k] = x.value.trim(); });
    Object.keys(P).forEach(function(k){ var x = document.getElementById(pre + k), t = x ? x.value.replace(/[$,\s]/g, '') : ''; if(!x) return; if(t && !/^\d+(\.\d+)?$/.test(t)) mal = mal || P[k][0]; o[k] = t ? Number(t) : ''; });
    if(mal){ alert('⚠️ «' + mal + '» debe ser solo un número. Ejemplo: 850'); return null; } return o; }
  // ── formulario «Nuevo equipo» ──
  var FORM = 'eqm-';
  function claseForm(){ var t = document.getElementById('eq-tipo'), c = document.getElementById('eq-codigo'); return clase(t && t.value, c && c.value.trim().toUpperCase()); }
  function pintarForm(){ var d = document.getElementById('eqm-form'), cl = claseForm(); if(!d || d.dataset.cl === cl) return; var v = {}; [].forEach.call(d.querySelectorAll('input'), function(x){ v[x.id.slice(FORM.length)] = x.value; }); d.dataset.cl = cl; d.innerHTML = html(FORM, cl, v); }
  (function(){ var f = document.getElementById('form-equipo'), t = document.getElementById('eq-tipo'), c = document.getElementById('eq-codigo'), b = f && f.querySelector('.btn-row'); if(!f || !t || !b) return;
    var d = document.createElement('div'); d.id = 'eqm-form'; f.insertBefore(d, b); pintarForm(); t.addEventListener('change', pintarForm); if(c) c.addEventListener('change', pintarForm); })();
  function delForm(){ var o = leer(FORM, claseForm()); if(!o) return null; Object.keys(o).forEach(function(k){ if(o[k] === '') delete o[k]; }); return o; }
  function limpiarForm(){ [].forEach.call(document.querySelectorAll('#eqm-form input'), function(x){ x.value = ''; }); }
  // ── ficha del equipo ──
  function aplica(e){ return !!e && !e.esVehiculo && !e.esEquipoCliente && !e.esGenerico && !e.esComponente; }
  // medidas que la ficha no pinta sola: la capacidad, y las de elevadora cuando su número no empieza con «E-»
  function sueltas(e, L){ var pinta = campos(/^E-/.test(String(e.codigo || '')) ? 'elev' : 'mont'); return L.filter(function(k){ return e[k] && (k === 'capacidad' || pinta.indexOf(k) < 0); }); }
  function enFicha(id){
    ['eqm-ficha', 'eqm-num'].forEach(function(k){ var x = document.getElementById(k); if(x) x.remove(); });
    var e = (DB.equipos || []).find(function(x){ return x && x.id === id; }), sec = document.getElementById('det-specs-section'), gr = document.getElementById('det-specs-grid'); if(!aplica(e) || !sec || !gr) return;
    var L = campos(clase(e.tipo, e.codigo)), faltan = L.filter(function(k){ return !e[k]; }); if(sec.style.display === 'none') gr.innerHTML = '';   // sin medidas, abrirModal deja las del equipo anterior escondidas
    sec.style.display = 'block';
    var d = document.createElement('div'); d.id = 'eqm-ficha'; d.style.cssText = 'margin:0 0 12px';
    d.innerHTML = sueltas(e, L).map(function(k){ return '<div style="font-size:13px;margin-bottom:8px">' + C[k][0] + ': <b>' + esc(e[k]) + '</b></div>'; }).join('')
      + (faltan.length ? '<div style="font-size:12px;color:#8a4800;margin-bottom:8px">Falta: ' + faltan.map(function(k){ return C[k][0].replace(/^\S+\s/, ''); }).join(', ') + '.</div>' : '')
      + '<button type="button" class="btn btn-sm" style="width:100%">' + (faltan.length ? '📐 Completar medidas' : '📐 Editar medidas') + '</button>';
    d.querySelector('button').onclick = function(){ editar(id); };
    sec.appendChild(d);
    // número del equipo, junto al título de la ficha
    var t = document.getElementById('det-codigo'), n = document.getElementById('eqm-num'); if(n) n.remove(); if(!t) return;
    n = document.createElement('div'); n.id = 'eqm-num'; n.style.cssText = 'margin-top:6px;font-size:12px';
    n.innerHTML = '<button type="button" style="border:1px solid rgba(255,255,255,.7);background:rgba(255,255,255,.18);color:inherit;border-radius:8px;padding:5px 10px;font:inherit;font-weight:700;cursor:pointer">✏️ Cambiar número</button>' + (e.codigoAnterior ? '<span style="opacity:.85;margin-left:8px">Antes: ' + esc(e.codigoAnterior) + '</span>' : '');
    n.querySelector('button').onclick = function(){ numero(id); }; t.parentNode.insertBefore(n, t.nextSibling); }
  function norm(x){ return String(x || '').trim().toUpperCase().replace(/\s+/g, ''); }
  // el número suelto dentro del texto: «MT-01», «MT-01 – marca» o «E-05 + MT-01»; no «MT-010», «MT-01.1» ni «XMT-01»
  function conNumero(txt, viejo, nuevo){ return String(txt).replace(new RegExp('(^|[^A-Z0-9.-])' + viejo.replace(/[^A-Z0-9]/gi, '\\$&') + '(?![A-Z0-9]|[.-][A-Z0-9])', 'gi'), function(m, a){ return a + nuevo; }); }
  function ponerNumero(o, viejo, nuevo){ ['equipoTxt', 'equipo'].forEach(function(k){ if(typeof o[k] !== 'string' || !o[k]) return; var t = conNumero(o[k], viejo, nuevo); if(t !== o[k]) o[k] = t; }); }
  // Las órdenes de este equipo (por su id) y, por el número de orden, su solicitud y su registro de cerradas: esos dos no siempre llevan el id
  function textosDeOrdenes(id, viejo, nuevo){ var suyas = {};
    ['solicitudes', 'logistica', 'preventivos', 'correctivos', 'revisiones', 'soldaduras'].forEach(function(c){ (DB[c] || []).forEach(function(o){ if(!o || (o.equipoId !== id && o.equipoId2 !== id)) return; if(o.id) suyas[o.id] = 1; if(o.correlativo) suyas[o.correlativo] = 1; ponerNumero(o, viejo, nuevo); }); });
    ['solicitudes', 'ordenesCerradas'].forEach(function(c){ (DB[c] || []).forEach(function(o){ if(o && (suyas[o.id] || suyas[o.correlativo] || o.equipoId === id)) ponerNumero(o, viejo, nuevo); }); }); }
  // MT le da servicio a equipos de MONHACO con una ficha ligada (equipoMH): su número también se pone al día
  function espejoMT(id, viejo, nuevo){ return window._fbDB.ref('montasa/equipos').once('value').then(function(s){ var t = []; s.forEach(function(c){ var x = c.val(); if(x && x.equipoMH && x.equipoMH.id === id && x.codigo === viejo + ' (MH)') t.push(window._fbDB.ref('montasa/equipos/' + c.key).update({ codigo: nuevo + ' (MH)', 'equipoMH/codigo': nuevo })); }); return Promise.all(t); }).catch(function(x){ console.warn('número en MT', x); }); }
  function numero(id){
    var e = (DB.equipos || []).find(function(x){ return x && x.id === id; }); if(!aplica(e)) return; var viejo = String(e.codigo || '');
    if(!window._fbDB || !window._fbReady || !window._equiposFBok || !navigator.onLine){ alert('⚠️ SIN CONEXIÓN\n\nPara cambiar el número se necesita señal.'); return; }
    var nuevo = prompt('✏️ Número correcto para ' + viejo + ':', viejo); if(nuevo === null) return; nuevo = norm(nuevo);
    if(!nuevo){ alert('Falta el número.'); return; } if(nuevo === viejo){ toast('Es el mismo número'); return; }
    if(!/^[A-Z0-9]+([.-][A-Z0-9]+)*$/.test(nuevo)){ alert('⚠️ Usa solo letras, números, guion o punto. Ejemplo: MT-39'); return; }
    if(!String(e.serie || '').trim() && (DB.vendidos || []).some(function(v){ return v && !String(v.serie || '').trim() && norm(v.codigo) === nuevo; })){ alert('⚠️ ' + nuevo + ' está en VENDIDOS y ninguno de los dos tiene número de serie: se confundirían.\n\nPrimero escribe la serie de este equipo.'); return; }
    var raiz = _eqRaizApp(), usado = function(L){ return (L || []).some(function(x){ return x && x.id !== id && !x.esEquipoCliente && norm(x.codigo) === nuevo; }); }, ya = function(){ alert('⚠️ ' + nuevo + ' ya existe en la flota. Usa otro número.'); };
    if(usado(DB.equipos)) return ya();
    window._fbDB.ref(raiz + '/equipos').once('value').then(function(s){ var v = s.val() || {}; if(usado(Array.isArray(v) ? v : Object.keys(v).map(function(k){ return v[k]; }))) return ya();
      solicitarPINAccion(function(){
        var q = (DB.equipos || []).find(function(x){ return x && x.id === id; }); if(!q || q.codigo !== viejo){ alert('⚠️ La ficha cambió mientras tanto. Ábrela de nuevo.'); return; }
        q.codigo = nuevo; q.codigoAnterior = viejo;
        textosDeOrdenes(id, viejo, nuevo); saveDB(); saveAllEquipos(); if(raiz === 'monhaco') espejoMT(id, viejo, nuevo);
        try{ var a = window._nxAcceso || {}, r = a.registro || {}; window._fbDB.ref(raiz + '/_regFicha/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)).set({ ts: Date.now(), equipo: nuevo, equipoId: id, cambios: { codigo: { antes: viejo, despues: nuevo } }, via: 'cambio de número',
          uid: a.uid || '', quien: ((r.nombre || '') + ' ' + (r.apellido || '')).trim(), rol: String(r.rol || '') }).catch(function(){}); }catch(x){}
        renderEquipos(); abrirModal(id); toast(viejo + ' ahora es ' + nuevo + ' ✓'); }, '✏️ Cambiar el número ' + viejo + ' por ' + nuevo, 'Ingresa tu PIN para cambiar el número');
    }).catch(function(){ alert('⚠️ No se pudo revisar la flota. Intenta de nuevo con señal.'); }); }
  function editar(id){
    var e = (DB.equipos || []).find(function(x){ return x && x.id === id; }); if(!e) return; var cl = clase(e.tipo, e.codigo), ov = document.createElement('div'); ov.id = 'eqm-ov';
    ov.style.cssText = 'position:fixed;inset:0;z-index:99000;background:rgba(15,23,42,.6);display:flex;align-items:center;justify-content:center;padding:12px';
    ov.innerHTML = '<div style="background:var(--surface,#fff);border-radius:14px;width:100%;max-width:560px;max-height:92vh;overflow:auto;padding:18px;box-sizing:border-box"><div style="font-weight:800;font-size:17px;color:#1f3864;margin-bottom:10px">' + esc(e.codigo) + ' · medidas</div>'
      + html('eqme-', cl, e) + '<div class="btn-row"><button type="button" class="btn btn-sm" data-x="no">Cancelar</button><button type="button" class="btn btn-primary btn-sm" data-x="si">Guardar</button></div></div>';
    document.body.appendChild(ov); ov.querySelector('[data-x="no"]').onclick = function(){ ov.remove(); };
    ov.querySelector('[data-x="si"]').onclick = function(){ var o = leer('eqme-', cl); if(!o) return; var q = (DB.equipos || []).find(function(x){ return x && x.id === id; }); if(!q){ ov.remove(); return; }   // la ficha pudo recargarse mientras se escribía
      solicitarPINAccion(function(){ Object.keys(o).forEach(function(k){ if(String(q[k] == null ? '' : q[k]) !== String(o[k])) q[k] = o[k]; }); saveDB(); saveAllEquipos(); ov.remove(); if(typeof abrirModal === 'function') abrirModal(id); toast('Medidas guardadas ✓'); }, '📐 Guardar las medidas de ' + e.codigo, 'Ingresa tu PIN para guardar las medidas'); }; }
  var abrir0 = window.abrirModal; if(typeof abrir0 === 'function') window.abrirModal = function(id){ var r = abrir0.apply(this, arguments); try{ enFicha(id); }catch(x){ console.warn('medidas', x); } return r; };
  window._nxEqMed = { delForm: delForm, limpiarForm: limpiarForm, campos: campos, clase: clase };
})();
