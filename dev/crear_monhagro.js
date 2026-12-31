// dev/crear_monhagro.js — arma las apps de MONHAGRO a partir de las de MONHACO (la misma app, con los datos en monhagro/).
//
// Por qué: MONHAGRO usa la misma Gerencia, Técnicos y Logística que MONHACO (pedido de Miguel, 2026-12-04), pero con sus
// propios datos (nodo monhagro/), sus propios números (MG-0001, LGMG-0001) y solo los módulos que pidió. En vez de copiar a mano
// y que las copias se desactualicen, este archivo dice EXACTAMENTE qué cambia respecto de MONHACO. Cada cambio cuenta cuántas
// veces aparece lo que reemplaza: si MONHACO cambió y ya no cuadra, NO arma nada y dice cuál regla revisar.
// Al final revisa que no quede ningún «monhaco» que no esté en la lista de los permitidos (los que hablan de MONHACO como la
// otra empresa: su personal, sus técnicos, etc.).
//
// Uso (desde la raíz del repo):
//   node dev/crear_monhagro.js            → escribe MONHAGRO_Gerencia.html, MONHAGRO_Tecnicos.html y MONHAGRO_Logistica.html (y sus manifiestos)
//   node dev/crear_monhagro.js --revisar  → solo revisa que los archivos de MONHAGRO sean lo que sale hoy de MONHACO
//   node dev/crear_monhagro.js --sobrantes → lista los «monhaco» que quedan en cada copia (para revisarlos a mano)
// Después de cambiar MONHACO_Gerencia.html, MONHACO_Tecnicos.html o MONHACO_Logistica.html (o la cápsula de Logística MT) hay que volver
// a correrlo (si no, --revisar avisa).
const fs = require('fs');

const RE_VER = /var APP_VERSION='[^']*';/;

// ── herramientas ─────────────────────────────────────────────────────────────────────────────────────────────────
function contar(s, viejo) { return viejo instanceof RegExp ? (s.match(new RegExp(viejo.source, viejo.flags.includes('g') ? viejo.flags : viejo.flags + 'g')) || []).length : s.split(viejo).length - 1; }
function aplicar(s, reglas, app) {
  for (const [viejo, nuevo, n, que] of reglas) {
    const c = contar(s, viejo);
    if (c !== n) throw new Error(app + ' · «' + que + '»: se esperaban ' + n + ' y hay ' + c + ' de ' + String(viejo).slice(0, 90));
    if (viejo instanceof RegExp) s = s.replace(new RegExp(viejo.source, viejo.flags.includes('g') ? viejo.flags : viejo.flags + 'g'), nuevo);
    else s = s.split(viejo).join(nuevo);
  }
  return s;
}
// Lo que se quita de las reglas generales (sigue hablando de MONHACO) se tapa antes y se destapa después
function tapar(s, lista) { lista.forEach((t, i) => { s = s.split(t).join('\u0000T' + i + '\u0000'); }); return s; }
function destapar(s, lista) { lista.forEach((t, i) => { s = s.split('\u0000T' + i + '\u0000').join(t); }); return s; }
// Revisión final: los «monhaco» que quedan son los revisados (G_SOBRAN). --sobrantes los muestra.
function sobrantes(s) {
  const out = [];
  s.split('\n').forEach((l, i) => { const n = (l.match(/monhaco/gi) || []).length; for (let k = 0; k < n; k++) out.push((i + 1) + ': ' + l.trim().slice(0, 220)); });
  return out;
}
function revisarSobrantes(s, esperados, app) {
  const l = sobrantes(s);
  if (process.argv.includes('--sobrantes')) console.log(l.join('\n'));
  if (l.length !== esperados) throw new Error(app + ': quedan ' + l.length + ' «monhaco» y se revisaron ' + esperados + ' → node dev/crear_monhagro.js --sobrantes');
}

// (17/12) NEXO Clientes es solo de MONHACO: su bloque no pasa a MONHAGRO
function sinClientes(s, app) {
  const i = s.indexOf('<script>\n// ══ NEXO CLIENTES · PARTE DEL PERSONAL'), j = s.indexOf('</script>\n', i); if (i < 0 || j < 0) throw new Error(app + ': no está el bloque de NEXO Clientes');
  return s.slice(0, i) + s.slice(j + 10);
}

// ══ GERENCIA ═════════════════════════════════════════════════════════════════════════════════════════════════════
// Quedan hablando de MONHACO (no se tocan): el directorio de personal compartido MT + MH, la plantilla de MONHACO que lee MT,
// los operadores de MT que publica MONHACO y la sección Personal (que en MONHAGRO no se usa: está escondida).
const G_TAPAR = [
  "'monhaco/rrhh/personalMT'", "'monhaco/rrhh/personalMH'", "if(raiz() === 'montasa') db.ref('monhaco/rrhh/plantilla')",
  "'monhaco/rrhh/plantillaMT'", "'monhaco/rrhh/' + "
];
// Antes de tapar (tocan una ruta tapada)
const G_ANTES = [
  // ── el personal que se elige: el de MT Rental + MONHACO + MONHAGRO (Miguel: «mismas consideraciones») ──
  ["    db.ref(RAIZ + '/rrhh/plantilla').on('value', function(s){\n      var v = s.val() || null;\n",
   "    var _pls = { montasa: null, monhaco: null, monhagro: null };   // (MONHAGRO) el personal de las tres empresas\n"
   + "    ['montasa', 'monhaco', 'monhagro'].forEach(function(_r){ db.ref(_r + '/rrhh/plantilla').on('value', function(s){\n"
   + "      _pls[_r] = s.val() || null; var v = {};\n"
   + "      ['monhagro', 'montasa', 'monhaco'].forEach(function(x){ var p = _pls[x] || {}; Object.keys(p).forEach(function(k){ if(p[k] && p[k].n) v[x + '_' + k] = Object.assign({}, p[k], { _emp: x }); }); });\n", 1, 'personal de las tres empresas'],
  ["      aplicar();\n    });\n    db.ref('monhaco/rrhh/plantillaMT')", "      aplicar();\n    }, function(){}); });\n    db.ref('monhaco/rrhh/plantillaMT')", 1, 'cierre del personal de las tres empresas'],
];
const G_REGLAS = [
  // ── los datos de MONHAGRO van en monhagro/ ──
  ["'monhaco/", "'monhagro/", 54, 'rutas de datos de la empresa'],   // (09/12) +1: ficha en las tomas semanales
  ["ref('monhaco')", "ref('monhagro')", 5, 'raíz de la empresa'],
  ["reservar('monhaco', 'CT'", "reservar('monhagro', 'CT'", 1, 'número de cortinas (sin uso: MONHAGRO no tiene cortinas)'],   // (2026-12-08)
  ['fotosOrden_monhaco', 'fotosOrden_monhagro', 8, 'fotos de las órdenes'],
  ["_Sync.iniciar('monhaco'", "_Sync.iniciar('monhagro'", 1, 'sincronizador'],
  ["const _RAIZ_APP = 'monhaco';", "const _RAIZ_APP = 'monhagro';", 1, '_RAIZ_APP'],
  ["var RAIZ = 'monhaco', CLAVE = 'nx_plantilla_' + RAIZ;", "var RAIZ = 'monhagro', CLAVE = 'nx_plantilla_' + RAIZ;", 1, 'personal de la app'],
  ["var RAIZ = 'monhaco', OTRA = RAIZ === 'montasa' ? 'monhaco' : 'montasa', GER = true;", "var RAIZ = 'monhagro', OTRA = 'montasa', GER = true;", 1, 'registro de vehículos'],
  ["var APP = 'MONHACO_Gerencia.html', EMPRESA = 'monhaco';", "var APP = 'MONHAGRO_Gerencia.html', EMPRESA = 'monhagro';", 1, 'acceso del teléfono'],
  ["var _SP_RAIZ = 'monhaco', _SP_APP_TEC = 'MONHACO_Tecnicos.html', _SP_EMPRESA = 'MONHACO';", "var _SP_RAIZ = 'monhagro', _SP_APP_TEC = 'MONHAGRO_Tecnicos.html', _SP_EMPRESA = 'MONHAGRO';", 1, 'soldaduras'],
  // la empresa por el nombre del archivo: MONHAGRO_… (con /MONHACO_/ caería en MT Rental)
  ["(window._NX_EMP === 'monhaco' || /MONHACO_/i.test(location.pathname)) ? 'monhaco' : 'montasa'", "'monhagro'", 2, 'empresa del directorio de personal'],
  ["/MONHACO_/i.test(location.pathname) ? 'monhaco' : 'montasa'", "'monhagro'", 6, 'empresa por el nombre del archivo'],
  ["/MONHACO_/i.test(location.pathname) ? 'LGMH' : 'LGMT'", "'LGMG'", 1, 'serie de logística'],
  ['/MONHACO_/i.test(location.pathname)', '/MONHAGRO_/i.test(location.pathname)', 2, 'transición de acceso con PIN (como MONHACO)'],
  // ── guardado en el teléfono: claves propias (en el mismo sitio que MONHACO) ──
  ['monhaco_ger_v1', 'monhagro_ger_v1', 3, 'copia local'],
  ['monhaco_log_cache', 'monhagro_log_cache', 7, 'copia local de logística'],
  // ── números: MG-0001 y LGMG-0001, con sus propios contadores ──
  ["(raiz === 'monhaco' ? 'LGMH' : 'LGMT')", "'LGMG'", 1, 'renumerar logística'],
  ['/^LG(?:MT|MH)?-/', '/^LG(?:MT|MH|MG)?-/', 2, 'serie LG'],
  ["{ p: 'MH', cols: ['preventivos', 'correctivos'] }", "{ p: 'MG', cols: ['preventivos', 'correctivos'] }", 1, 'renumerar mantenimiento'],
  ["function nextCorrelativo(prefijo='MH')", "function nextCorrelativo(prefijo='MG')", 1, 'número por omisión'],
  ["nextCorrelativo('MH')", "nextCorrelativo('MG')", 3, 'número de preventivo/correctivo'],   // (11/12) +1: orden preventiva desde el aviso
  ['(número MH nuevo)', '(número MG nuevo)', 1, 'texto de la orden preventiva desde el aviso'],
  ["_nxPrefLG():'MH')", "_nxPrefLG():'MG')", 2, 'número desde la solicitud'],
  ['lastCorrelativo_MH', 'lastCorrelativo_MG', 7, 'contador de mantenimiento'],
  // ── sin la flota de MONHACO de arranque (MONHAGRO empieza vacía; Miguel ingresa los equipos) ──
  [/const EQUIPOS_INICIALES = \[\{"id":"mh_000".*\];/, 'const EQUIPOS_INICIALES = [];   // MONHAGRO: sin flota de arranque (Miguel ingresa los equipos)', 1, 'flota de arranque'],
  // ── textos y enlaces ──
  ['<title>Nexo Gerencia MH</title>', '<title>Nexo Gerencia MG</title>', 1, 'título'],
  ['href="/app/manifest_monhaco_ger.json"', 'href="/app/manifest_monhagro_ger.json"', 1, 'manifiesto'],
  ['<meta name="apple-mobile-web-app-title" content="Nexo Ger. MH">', '<meta name="apple-mobile-web-app-title" content="Nexo Ger. MG">', 1, 'nombre del ícono en iPhone'],   // (2026-12-04) instalaba como «Nexo Ger. MH»
  ['https://montasa-hn.github.io/app/MONHACO_Logistica.html', 'https://montasa-hn.github.io/app/MONHAGRO_Logistica.html', 2, 'enlace a Logística'],
  ['https://montasa-hn.github.io/app/MONHACO_Tecnicos.html', 'https://montasa-hn.github.io/app/MONHAGRO_Tecnicos.html', 2, 'enlace a Técnicos'],
  [' - MONHACO*', ' - MONHAGRO*', 9, 'mensajes de WhatsApp'],   // (11/12) +1: orden preventiva desde el aviso
  ['Flota MONHACO</div>', 'Flota MONHAGRO</div>', 1, 'título de Flota'],
  ['TALLER MONHACO', 'TALLER MONHAGRO', 1, 'ejemplo de ubicación'],
  ["'MONHACO_Mantenimiento_'", "'MONHAGRO_Mantenimiento_'", 2, 'nombre del Excel'],
  ["por: 'Gerencia MONHACO'", "por: 'Gerencia MONHAGRO'", 1, 'retiro cancelado'],
  ["'MONHACO (USO INTERNO)'", "'MONHAGRO (USO INTERNO)'", 4, 'cliente interno'],
  ["monhaco: 'MONHAGRO (USO INTERNO)' }", "monhaco: 'MONHACO (USO INTERNO)', monhagro: 'MONHAGRO (USO INTERNO)' }", 1, 'cliente interno por empresa'],
  ["' · MONHACO</div></div>'", "' · MONHAGRO</div></div>'", 1, 'hoja de horómetros'],
  ['no se agrega a la flota MONHACO', 'no se agrega a la flota MONHAGRO', 1, 'equipos manuales'],
  ['Log\\u00edstica MONHACO.', 'Log\\u00edstica MONHAGRO.', 1, 'toma en curso'],
  ["var emp = RAIZ === 'monhaco' ? 'MONHACO' : 'MT Rental';", "var emp = 'MONHAGRO';", 1, 'empresa del técnico'],
  ["var EMPRESA = R === 'monhaco' ? 'MONHACO' : 'MONTASA';", "var EMPRESA = R === 'monhagro' ? 'MONHAGRO' : R === 'monhaco' ? 'MONHACO' : 'MONTASA';", 1, 'Personal'],
  ["var EMP = R === 'monhaco' ? 'MONHACO' : 'MT RENTAL';", "var EMP = R === 'monhagro' ? 'MONHAGRO' : R === 'monhaco' ? 'MONHACO' : 'MT RENTAL';", 2, 'nombre de la empresa'],
  // (2026-12-04) _eqNombreEmp ya trae MONHAGRO en la de MONHACO (traslado a las tres empresas): no hace falta regla
  // ── las vacaciones las publican Gerencia MT y MONHACO; aquí solo se leen ──
  // (2026-12-09, Miguel: «igual que MT y MH») las vacaciones ya no se apagan aquí: esta app también publica las de las tres empresas
  // ── selector de empresa: MONHAGRO activa ──
  [/<span style="display:inline-flex;align-items:center;color:#c0392b;background:#fbeae8;([^"]*)">MONHACO<\/span>\s*<a href="MTRENTAL_Gerencia\.html" style="([^"]*)">MT RENTAL<\/a>\s*<a href="MONHAGRO_Gerencia\.html" style="[^"]*">MONHAGRO<\/a><!-- \(2026-12-04\) MONHAGRO activa -->/,
   '<span style="display:inline-flex;align-items:center;color:#1e7a3c;background:#e3f4e8;$1;border-color:#1e7a3c">MONHAGRO</span>\n    <a href="MTRENTAL_Gerencia.html" style="$2">MT RENTAL</a>\n    <a href="MONHACO_Gerencia.html" style="$2">MONHACO</a>', 1, 'selector de empresa'],
  // ── copia fresca: solo borra lo de ESTA app (las claves viejas de MT y MONHACO son de sus apps) ──
  [" || k === '_sync_base_montasa' || k === '_sync_base_monhaco') quitar.push(k);", ") quitar.push(k);", 1, 'copia fresca'],
  // ── motoristas: los de las tres empresas + los técnicos de MONHACO (allá manejan los técnicos) ──
  ["mot: RAIZ === 'monhaco' ? function(p){ return es(p, 'mot') || es(p, 'tec') || es(p, 'jefe'); }",
   "mot: RAIZ === 'monhagro' ? function(p){ return es(p, 'mot') || (p._emp === 'monhaco' && (es(p, 'tec') || es(p, 'jefe'))); }   // MONHAGRO: + técnicos de MONHACO\n"
   + "      : RAIZ === 'monhaco' ? function(p){ return es(p, 'mot') || es(p, 'tec') || es(p, 'jefe'); }", 1, 'motoristas'],
  ["(RAIZ === 'monhaco' ? window._nxLista('op').concat(window._nxLista('mot'))", "(RAIZ === 'monhaco' || RAIZ === 'monhagro' ? window._nxLista('op').concat(window._nxLista('mot'))", 1, 'lista de logística'],
  // ── base nueva: MONHACO solo habilita escribir cuando la base trae equipos (una respuesta vacía puede ser falta de señal).
  //    MONHAGRO empieza sin equipos: su base lleva la marca monhagro/_creada (y _ts) y una respuesta CON esa marca es real. ──
  ['if(_toArr(remote.equipos).length){', 'if(_toArr(remote.equipos).length || remote._creada){   // MONHAGRO: base real con la marca _creada, aunque todavía no tenga equipos', 1, 'base nueva al abrir'],
  //    En vivo NO se reemplaza la lista local por una vacía (borraría el equipo recién agregado antes de que suba): solo se habilita.
  ['if(!window._fbReady && d.equipos){', "if(d._creada && !_toArr(d.equipos).length) window._equiposFBok = true;   // MONHAGRO: base nueva real, sin equipos todavía\n      if(!window._fbReady && (d.equipos || d._creada)){", 1, 'base nueva en vivo'],
  // ── toma de horómetros: todos los clientes de MONHAGRO (la lista de clientes es la de MONHACO) ──
  ["function _horClientePermitido(c){ return HOR_CLIENTES_TOMA.indexOf(String(c || '').toUpperCase().replace(/\\s+/g, ' ').trim()) >= 0; }",
   "function _horClientePermitido(c){ return !!String(c || '').trim(); }   // MONHAGRO: todos sus clientes", 1, 'clientes de la toma'],
  // ── sin «Reportes de cobro» ni cortinas (no los pidió) ──
  [/    \+ '<div class="carpeta-item" style="--carpeta-color:#8a4800;position:relative" onclick="_hcAbrir\(\\'rc\\'\)">'\n[^\n]*\n[^\n]*\n    \+ '<\/div>'\n/, '', 1, 'carpeta de reportes de cobro'],
  ['const _TAB_CORTINAS = true;', 'const _TAB_CORTINAS = false;   // MONHAGRO: sin cortinas', 1, 'cortinas'],
];
// «monhaco» que quedan en la copia: cada uno revisado a mano (node dev/crear_monhagro.js --sobrantes los lista). Si cambia, revisar de nuevo.
const G_SOBRAN = 180;   // (09/12) -2: comentarios de Administración escondida y de las vacaciones apagadas   // revisados a mano el 04/12 (+1: lista de las tres empresas en la productividad; +2: traslado de equipos a las tres; +4: lista de clientes de MONHACO)

function crearGerencia() {
  let s = fs.readFileSync('MONHACO_Gerencia.html', 'utf8');
  // El catálogo y la etiqueta de mantenimiento interno de componentes son solo de MONHACO.
  // En su lugar va el formulario completo de equipos (30/12, Miguel): MONHAGRO no tiene flota de arranque con las medidas.
  if (contar(s, '<script src="monhaco_componentes.js"></script>') !== 1) throw new Error('MONHAGRO_Gerencia: no está el archivo de componentes (ahí va equipo_medidas.js)');
  s = s.replace('<script src="monhaco_componentes.js"></script>', '<script src="equipo_medidas.js"></script>').replace(/entry\.clienteOrden = entry\.clienteOrden \|\| 'MONHACO';/g, "entry.clienteOrden = entry.clienteOrden || 'MONHAGRO';");
  const crlf = s.includes('\r\n'); s = s.replace(/\r\n/g, '\n');
  s = sinClientes(s, 'MONHAGRO_Gerencia');
  s = aplicar(s, G_ANTES, 'MONHAGRO_Gerencia');
  s = tapar(s, G_TAPAR);
  s = aplicar(s, G_REGLAS.filter(r => r[2] > 0), 'MONHAGRO_Gerencia');
  s = destapar(s, G_TAPAR);
  // MONHAGRO: solo Dashboard (inicio), Flota, Mantenimiento, Solicitudes (para crear órdenes), Logística y Notificaciones (alertas).
  // Los botones escondidos llevan display:none en el propio botón: así tampoco salen en el menú ☰ (que copia los visibles).
  const NAV = ['reportes', 'mapa', 'combustible'].map(t => ['<button class="nav-btn" onclick="showTab(\'' + t + '\',this)">',
    '<button class="nav-btn" style="display:none" onclick="showTab(\'' + t + '\',this)">', 1, 'esconder ' + t]);
  // (2026-12-09, Miguel, NX-COM-0016) Administración SÍ se muestra en MONHAGRO: Personal (Empleados, Vacaciones y AP) y Caja chica, con los
  // datos de MONHAGRO (rrhh/<raíz>/… y finanzas/<raíz>/…). Sin «📱 Accesos» ni «🕒 Historial de entradas» (Miguel: «los accesos los otorgo
  // desde MT Rental»): sin esas pestañas y sin el aviso de accesos pendientes.
  NAV.push(['<button data-v="tel">📱 Accesos</button><button data-v="ent">🕒 Historial de entradas</button>', '', 1, 'Administración sin Accesos ni Historial de entradas']);
  NAV.push(["    var n = pendientesAcc().length;\n    var el = document.getElementById('acc-aviso');",
    "    var n = 0;   // MONHAGRO: los accesos se aprueban en Gerencia MT Rental (Miguel 09/12)\n    var el = document.getElementById('acc-aviso');", 1, 'sin aviso de accesos pendientes']);
  // AP de MONHAGRO (Miguel 09/12): se firman en el teléfono de Gerencia (jefe y colaborador ahí mismo; RRHH en NEXO RRHH), sin la firma
  // en el teléfono del colaborador que tienen MT y MH (NX-COM-0013).
  NAV.push(["  function flujoColab(emp, c){ if(MODO !== 'ger') return false;",
    "  function flujoColab(emp, c){ return false;   // MONHAGRO (Miguel 09/12): firman en el teléfono de Gerencia\n    if(MODO !== 'ger') return false;", 1, 'AP: firmas en el teléfono de Gerencia']);
  // (04/12, Miguel: «sí, muéstralo también en MONHAGRO») ya no se esconde «🔁 Trasladar» (antes un <style id="nx-monhagro"> lo tapaba):
  // desde MONHAGRO se traslada a MT Rental o MONHACO.
  // Solo los tipos que Miguel pidió (04/12): Mantenimiento = preventivo y correctivo; Logística = entrega, retiro y apoyo mantenimiento.
  // Se quitan de «Tipo de orden» en Solicitudes y de las carpetas de Mantenimiento y Logística (el resto del código queda, sin uso).
  [['          <option value="cortinas" data-depto="mantenimiento">🚪 Cortinas / Niveladoras</option>\n', 'tipo cortinas'],
   ['          <option value="soldadura" data-depto="mantenimiento">🔥 Soldadura / Pintura</option>\n', 'tipo soldadura'],
   ['          <option value="renta" data-depto="logistica" style="display:none">🚛 Renta</option>\n', 'tipo renta'],
   ['          <option value="renta_operador" data-depto="logistica" style="display:none">👷 Renta de Operador</option>\n', 'tipo renta de operador'],
   ['          <option value="atencion_compras" data-depto="logistica" style="display:none">🛒 Atención de Compras</option>\n', 'tipo atención de compras'],
   ["    {tipo:'CT', icon:'🚪', label:'Cortinas /\\nNiveladoras',    color:'#9B59B6'},\n", 'carpeta cortinas'],
   ["    {tipo:'SP', icon:'🔥', label:'Soldadura /\\nPintura',    color:'#7c3aed'},\n", 'carpeta soldadura'],
   ["    {tipo:'renta',              icon:'🚛', label:'Renta',              color:'#2E83C3'},\n", 'carpeta renta'],
   ["    {tipo:'renta_operador',     icon:'👷', label:'Renta de\\nOperador', color:'#0F766E'},\n", 'carpeta renta de operador'],
   ["    {tipo:'atencion_compras',   icon:'🛒', label:'Atención\\nde Compras',color:'#C9211E'},\n", 'carpeta atención de compras']
  ].forEach(x => NAV.push([x[0], '', 1, 'quitar ' + x[1]]));
  NAV.push(['<div class="fleet-hero-label">Flota Montasa Handling Co.</div>', '<div class="fleet-hero-label">Flota MONHAGRO</div>', 1, 'nombre en el encabezado de Flota']);
  // Tipos de equipo de MONHAGRO (Miguel 04/12: «solo montacargas y tractor por el momento»): en la ficha nueva, grupo Tractores en
  // Flota y los tractores también entran a la toma de horómetros (como los montacargas).
  NAV.push(['<select id="eq-tipo"><option>Montacargas</option><option>Plataforma aérea</option><option>Camión / Tracto</option><option>Otro</option></select>',
    '<select id="eq-tipo"><option>Montacargas</option><option>Tractor</option></select>', 1, 'tipos de equipo: montacargas y tractor']);
  // (2026-12-30, Miguel) el alta pide también medidas y precios (equipo_medidas.js pinta los campos en el formulario y en la ficha)
  NAV.push(["  DB.equipos.push({id:uid(),codigo,desc,tipo:document.getElementById('eq-tipo').value,",
    "  const _med = window._nxEqMed ? window._nxEqMed.delForm() : {}; if(!_med) return;   // MONHAGRO: medidas y precios\n  DB.equipos.push({..._med,id:uid(),codigo,desc,tipo:document.getElementById('eq-tipo').value,", 1, 'medidas en el equipo nuevo']);
  NAV.push(["renderEquipos(); toast('Equipo guardado');", "if(window._nxEqMed) window._nxEqMed.limpiarForm(); renderEquipos(); toast('Equipo guardado');", 1, 'limpiar las medidas del formulario']);
  NAV.push(["const HOR_TIPOS = ['MONTACARGAS','STACKER','ELECTRO TOWER','MULAS','ELEVADORA'];",
    "const HOR_TIPOS = ['MONTACARGAS','STACKER','ELECTRO TOWER','MULAS','ELEVADORA','TRACTOR'];   // MONHAGRO: también tractores", 1, 'tractores en la toma de horómetros']);
  NAV.push(["    if(tipo.includes('montacargas') || e.codigo.startsWith('MT-') || e.codigo.startsWith('MT ')){",
    "    if(tipo.includes('tractor') && !tipo.includes('tow tractor')){   // MONHAGRO: grupo Tractores\n"
    + "      const combT = (e.combustible||'').toUpperCase();\n"
    + "      return {grupo:'tractores', sub: ({ELECTRICO:'Eléctrico', GAS:'Gas', DIESEL:'Diesel', HIBRIDO:'Híbrido'})[combT] || 'Otro'};\n"
    + "    }\n"
    + "    if(tipo.includes('montacargas') || e.codigo.startsWith('MT-') || e.codigo.startsWith('MT ')){", 1, 'grupo Tractores (clasificar)']);
  NAV.push(["    clientes:    {label:'Equipos de cliente', icon:'<span style=\"font-size:20px\">👤</span>', subs:{}, order:3},",
    "    tractores:   {label:'Tractores', icon:'<span style=\"font-size:20px\">🚜</span>', subs:{}, order:1.5},   // MONHAGRO\n"
    + "    clientes:    {label:'Equipos de cliente', icon:'<span style=\"font-size:20px\">👤</span>', subs:{}, order:3},", 1, 'grupo Tractores (lista)']);
  // ── (04/12, Miguel: «el listado compartido que tenemos en MT y MH») la lista de clientes es la de MONHACO (la misma de MT Rental;
  //    monhagro/clientesLista no existe). ──
  NAV.push(["'monhagro/clientesLista'", "'monhaco/clientesLista'", 2, 'lista de clientes de MT y MONHACO (reportes)']);
  NAV.push(["  return window._fbDB.ref(_SP_RAIZ + '/clientesLista')",
    "  // MONHAGRO: la lista de clientes de las solicitudes es la de MT Rental y MONHACO (la misma)\n  return window._fbDB.ref('monhaco/clientesLista')", 1, 'lista de clientes de MT y MONHACO (solicitudes)']);
  NAV.push(["'nx_rc_cli'", "'nx_rc_cli_mg'", 4, 'copia de la lista de clientes en el teléfono (aparte de la de MONHACO)']);
  s = aplicar(s, NAV, 'MONHAGRO_Gerencia');
  s = s.replace(RE_VER, "var APP_VERSION='';");
  revisarSobrantes(s, G_SOBRAN, 'MONHAGRO_Gerencia');
  if (crlf) s = s.replace(/\n/g, '\r\n');
  return s;
}
// ══ TÉCNICOS ═════════════════════════════════════════════════════════════════════════════════════════════════════
// Copia de MONHACO_Tecnicos.html (con su cápsula MT Rental | MONHACO | MONHAGRO al inicio: el bloque es igual en las tres).
// Los técnicos son los de MT Rental y MONHACO (Miguel: «mismas consideraciones»): ven las órdenes MG en «📌 Mis Órdenes».
// Solo preventivos y correctivos (sin cortinas, soldadura, combustible ni cobros).
const T_TAPAR = ["'monhaco/rrhh/personalMT'", "'monhaco/rrhh/personalMH'", "if(raiz() === 'montasa') db.ref('monhaco/rrhh/plantilla')", "'monhaco/rrhh/plantillaMT'"];
const T_ANTES = G_ANTES;   // el personal que se elige: MT Rental + MONHACO + MONHAGRO (mismo bloque que en Gerencia)
const T_REGLAS = [
  ["'monhaco/", "'monhagro/", 23, 'rutas de datos de la empresa'],
  ["ref('monhaco')", "ref('monhagro')", 4, 'raíz de la empresa'],
  ['fotosOrden_monhaco', 'fotosOrden_monhagro', 7, 'fotos de las órdenes'],
  ["_Sync.iniciar('monhaco'", "_Sync.iniciar('monhagro'", 1, 'sincronizador'],
  ["_nxReservarNum('monhaco'", "_nxReservarNum('monhagro'", 1, 'número de cortinas (sin uso)'],
  ["var RAIZ = 'monhaco', CLAVE = 'nx_plantilla_' + RAIZ;", "var RAIZ = 'monhagro', CLAVE = 'nx_plantilla_' + RAIZ;", 1, 'personal de la app'],
  ["var RAIZ = 'monhaco', OTRA = RAIZ === 'montasa' ? 'monhaco' : 'montasa', GER = false;", "var RAIZ = 'monhagro', OTRA = 'montasa', GER = false;", 1, 'registro de vehículos (sin uso)'],
  ["var APP = 'MONHACO_Tecnicos.html', EMPRESA = 'monhaco';", "var APP = 'MONHAGRO_Tecnicos.html', EMPRESA = 'monhagro';", 1, 'acceso del teléfono'],
  ["var RAIZ = 'monhaco', CONCHA = window.parent.__nxTecConcha, CL_P = 'nx_tec_persona';", "var RAIZ = 'monhagro', CONCHA = window.parent.__nxTecConcha, CL_P = 'nx_tec_persona';", 1, 'Mis Órdenes'],
  ["var RAIZ = 'monhaco', hecho = false;", "var RAIZ = 'monhagro', hecho = false;", 1, 'seguimiento'],
  // la empresa por el nombre del archivo
  ["(window._NX_EMP === 'monhaco' || /MONHACO_/i.test(location.pathname)) ? 'monhaco' : 'montasa'", "'monhagro'", 1, 'empresa del directorio de personal'],
  ["/MONHACO_/i.test(location.pathname) ? 'monhaco' : 'montasa'", "'monhagro'", 2, 'empresa por el nombre del archivo'],
  ["/MONHACO_Tecnicos/i.test(location.pathname) ? 'monhaco' : 'montasa'", "'monhagro'", 1, 'cierre con candado'],
  ['MH = /MONHACO_/i.test(location.pathname)', 'MH = /MONHAGRO_/i.test(location.pathname)', 1, 'transición de acceso con PIN (como MONHACO)'],
  // guardado en el teléfono
  ['monhaco_tec_v1', 'monhagro_tec_v1', 3, 'copia local'],
  [" || k === '_sync_base_montasa' || k === '_sync_base_monhaco') quitar.push(k);", ") quitar.push(k);", 1, 'copia fresca'],
  // números
  ["(raiz === 'monhaco' ? 'LGMH' : 'LGMT')", "'LGMG'", 1, 'renumerar logística'],
  ["{ p: 'MH', cols: ['preventivos', 'correctivos'] }", "{ p: 'MG', cols: ['preventivos', 'correctivos'] }", 1, 'renumerar mantenimiento'],
  ['lastCorrelativo_MH', 'lastCorrelativo_MG', 1, 'contador de mantenimiento'],
  // sin la flota de MONHACO de arranque
  [/const EQUIPOS_INICIALES = \[\{"id":"mh_000".*\];/, 'const EQUIPOS_INICIALES = [];   // MONHAGRO: sin flota de arranque (los equipos vienen de la base)', 1, 'flota de arranque'],
  // personal (motoristas y logística como en Gerencia MONHAGRO)
  ["mot: RAIZ === 'monhaco' ? function(p){ return es(p, 'mot') || es(p, 'tec') || es(p, 'jefe'); }",
   "mot: RAIZ === 'monhagro' ? function(p){ return es(p, 'mot') || (p._emp === 'monhaco' && (es(p, 'tec') || es(p, 'jefe'))); }   // MONHAGRO: + técnicos de MONHACO\n"
   + "      : RAIZ === 'monhaco' ? function(p){ return es(p, 'mot') || es(p, 'tec') || es(p, 'jefe'); }", 1, 'motoristas'],
  ["(RAIZ === 'monhaco' ? window._nxLista('op').concat(window._nxLista('mot'))", "(RAIZ === 'monhaco' || RAIZ === 'monhagro' ? window._nxLista('op').concat(window._nxLista('mot'))", 1, 'lista de logística'],
  ["var emp = RAIZ === 'monhaco' ? 'MONHACO' : 'MT Rental';", "var emp = 'MONHAGRO';", 1, 'empresa del técnico'],
  // (2026-12-09, Miguel: «igual que MT y MH») las vacaciones ya no se apagan aquí: esta app también publica las de las tres empresas
  // textos
  ['<title>Técnicos — MONHACO</title>', '<title>Técnicos — MONHAGRO</title>', 1, 'título'],
  ['href="/app/manifest_monhaco_tec.json"', 'href="/app/manifest_monhagro_tec.json"', 1, 'manifiesto'],
  ['>MONHACO Técnicos</div>', '>MONHAGRO Técnicos</div>', 1, 'encabezado'],
  ['<label>Equipo MONHACO</label>', '<label>Equipo MONHAGRO</label>', 2, 'equipo de la orden'],
  // solo preventivos y correctivos: sin tarjetas de cortinas y soldadura, sin combustible ni cobros
  ["    ${typeCard('🚪','Cortinas / Niveladoras','#9B59B6','#f3e8f8',cort,'cortinas')}\n    ${typeCard('🔥','Soldadura / Pintura','#7c3aed','#f3e8ff',sold,'soldadura')}\n", '', 1, 'tarjetas de cortinas y soldadura'],
  ['<button class="nav-btn" onclick="showTab(\'combustible\',this)">', '<button class="nav-btn" onclick="showTab(\'combustible\',this)" style="display:none" data-oculto="1">', 1, 'sin combustible'],
  ['<button class="nav-btn" id="btn-cobros" onclick="tecAbrirCobros(this)">', '<button class="nav-btn" id="btn-cobros" onclick="tecAbrirCobros(this)" style="display:none" data-oculto="1">', 1, 'sin cobros'],
  ['        <div class="dash-legend-item"><span class="dash-legend-dot" style="background:${COLORS_MES[2]}"></span>Cort. (${nCort})</div>\n        <div class="dash-legend-item"><span class="dash-legend-dot" style="background:${COLORS_MES[3]}"></span>Sold./Pint. (${nSold})</div>\n', '', 1, 'resumen del mes sin cortinas ni soldadura'],
  // ── (04/12, Miguel: «el listado compartido que tenemos en MT y MH») la lista de clientes es la de MONHACO (la misma de MT Rental;
  //    monhagro/clientesLista no existe). ──
  ["'monhagro/clientesLista'", "'monhaco/clientesLista'", 1, 'lista de clientes de MT y MONHACO'],
  ["'nx_rc_cli'", "'nx_rc_cli_mg'", 2, 'copia de la lista de clientes en el teléfono (aparte de la de MONHACO)'],
  ["CLI = ['MONHACO (USO INTERNO)']", "CLI = ['MONHAGRO (USO INTERNO)']", 1, 'cliente interno (cobros, escondido)'],
];
const T_SOBRAN = 102;   // (09/12) -1: comentario de las vacaciones apagadas   // revisados a mano el 04/12 (node dev/crear_monhagro.js --sobrantes; +1 lista de clientes de MONHACO, -1 cliente interno de cobros)
function crearTecnicos() {
  let s = fs.readFileSync('MONHACO_Tecnicos.html', 'utf8');
  // El catálogo y la etiqueta de mantenimiento interno de componentes son solo de MONHACO.
  s = s.replace(/<script src="monhaco_componentes\.js"><\/script>\r?\n/, '').replace(/entry\.clienteOrden = entry\.clienteOrden \|\| 'MONHACO';/g, "entry.clienteOrden = entry.clienteOrden || 'MONHAGRO';");
  const crlf = s.includes('\r\n'); s = s.replace(/\r\n/g, '\n');
  s = sinClientes(s, 'MONHAGRO_Tecnicos');
  s = aplicar(s, T_ANTES, 'MONHAGRO_Tecnicos');
  s = tapar(s, T_TAPAR);
  s = aplicar(s, T_REGLAS, 'MONHAGRO_Tecnicos');
  s = destapar(s, T_TAPAR);
  s = s.replace(RE_VER, "var APP_VERSION='';");
  revisarSobrantes(s, T_SOBRAN, 'MONHAGRO_Tecnicos');
  if (crlf) s = s.replace(/\n/g, '\r\n');
  return s;
}
// ══ LOGÍSTICA ═════════════════════════════════════════════════════════════════════════════════════════════════
// Copia de MONHACO_Logistica.html («horómetros como MONHACO», Miguel 04/12): Horómetros (toma mensual, parcial, firmas, PDF) y,
// en la cápsula, «Órdenes» = el módulo de órdenes compartido MONTASA_Logistica.html?empresa=monhagro (entrega, retiro, apoyo
// mantenimiento; serie LGMG). Sin Cobros ni Combustible (no los pidió). El personal es el de MT Rental y MONHACO.
// La cápsula del inicio es IGUAL en las tres Logísticas: se copia tal cual (aquí se revisa que MT y MONHACO la tengan igual).
const L_INICIO_CAPSULA = '<script>\n// ══ NEXO LOGÍSTICA · CÁPSULA';
function capsulaDe(s, app) {
  const i = s.indexOf(L_INICIO_CAPSULA), f = i < 0 ? -1 : s.indexOf('</script>', i);
  if (i < 0 || f < 0) throw new Error(app + ': no encuentro la cápsula');
  return s.slice(i, f + 9);
}
const L_REGLAS = [
  // ── (2026-12-10, NX-COM-0020, Miguel: «Solo MONHACO») el Reporte de daño (GM-FO-28) no va en MONHAGRO: se quita el bloque entero (va primero: trae rutas monhaco/) ──
  [/<!-- REPORTE DE DAÑO \(solo MONHACO\) -->[\s\S]*?<!-- \/REPORTE DE DAÑO -->\n?/, '', 1, 'sin reporte de daño (solo MONHACO)'],
  // ── los datos de MONHAGRO van en monhagro/ ──
  ["'monhaco/", "'monhagro/", 38, 'rutas de datos de la empresa'],   // (09/12) +1: ficha en las tomas semanales
  ['fotosOrden_monhaco', 'fotosOrden_monhagro', 4, 'fotos de los reportes de cobro (sin uso)'],
  ["var APP = 'MONHACO_Logistica.html', EMPRESA = 'monhaco';", "var APP = 'MONHAGRO_Logistica.html', EMPRESA = 'monhagro';", 1, 'acceso del teléfono'],
  ["var RAIZ = 'monhaco', OTRA = RAIZ === 'montasa' ? 'monhaco' : 'montasa', GER = false;", "var RAIZ = 'monhagro', OTRA = 'montasa', GER = false;", 1, 'registro de vehículos (sin uso)'],
  ["var RAIZ = /MONHACO_/i.test(location.pathname) ? 'monhaco' : 'montasa';", "var RAIZ = 'monhagro';", 1, 'cumpleaños'],
  ['MH = /MONHACO_/i.test(location.pathname)', 'MH = /MONHAGRO_/i.test(location.pathname)', 1, 'transición de acceso con PIN (como MONHACO)'],
  // ── «Órdenes»: el módulo compartido con las órdenes de MONHAGRO ──
  ["MONTASA_Logistica.html?empresa=monhaco'", "MONTASA_Logistica.html?empresa=monhagro'", 2, 'módulo de órdenes de MONHAGRO'],
  ["'Órdenes MONHACO'", "'Órdenes MONHAGRO'", 2, 'nombre del módulo de órdenes'],
  // ── toma de horómetros: todos los clientes de MONHAGRO; montacargas y tractores (como Gerencia MONHAGRO) ──
  ["function _horClientePermitido(c){ return HOR_CLIENTES_TOMA.indexOf(String(c || '').toUpperCase().replace(/\\s+/g, ' ').trim()) >= 0; }",
   "function _horClientePermitido(c){ return !!String(c || '').trim(); }   // MONHAGRO: todos sus clientes", 1, 'clientes de la toma'],
  ["const HOR_TIPOS = ['MONTACARGAS','STACKER','ELECTRO TOWER','MULAS','ELEVADORA'];",
   "const HOR_TIPOS = ['MONTACARGAS','STACKER','ELECTRO TOWER','MULAS','ELEVADORA','TRACTOR'];   // MONHAGRO: también tractores", 1, 'tractores en la toma de horómetros'],
  // ── sin Cobros ni Combustible (el código queda, sin botón) ──
  ['<button id="seg-rc" class="nav-btn" onclick="lgVista(\'rc\')">', '<button id="seg-rc" class="nav-btn" onclick="lgVista(\'rc\')" style="display:none" data-oculto="1">', 1, 'sin cobros'],
  ['<button id="seg-comb" class="nav-btn" onclick="lgVista(\'comb\')">', '<button id="seg-comb" class="nav-btn" onclick="lgVista(\'comb\')" style="display:none" data-oculto="1">', 1, 'sin combustible'],
  // ── guardado en el teléfono: claves propias (en el mismo sitio que MONHACO) ──
  ["'nx_rc_cli'", "'nx_rc_cli_mg'", 4, 'clientes del reporte de cobro'],
  ["'nx_rc_tec'", "'nx_rc_tec_mg'", 2, 'técnicos del reporte de cobro'],
  // ── las vacaciones las publican Gerencia MT y MONHACO ──
  // (2026-12-09, Miguel: «igual que MT y MH») las vacaciones ya no se apagan aquí: esta app también publica las de las tres empresas
  // ── textos ──
  ['<title>Nexo Logística MH</title>', '<title>Nexo Logística MG</title>', 1, 'título'],
  ['<link rel="manifest" href="/app/manifest_monhaco_log.json">', '<link rel="manifest" href="/app/manifest_monhagro_log.json">', 1, 'manifiesto'],
  ['>MONHACO · Logística</div>', '>MONHAGRO · Logística</div>', 1, 'encabezado'],
  ["' · MONHACO</div></div>'", "' · MONHAGRO</div></div>'", 1, 'hoja de horómetros'],
  ['no se agrega a la flota MONHACO', 'no se agrega a la flota MONHAGRO', 1, 'equipos manuales'],
  ['Log\\u00edstica MONHACO.', 'Log\\u00edstica MONHAGRO.', 1, 'toma en curso'],
  ["'MONHACO (USO INTERNO)'", "'MONHAGRO (USO INTERNO)'", 3, 'cliente interno'],
  // ── (04/12, Miguel: «el listado compartido que tenemos en MT y MH») la lista de clientes es la de MONHACO (la misma de MT Rental;
  //    monhagro/clientesLista no existe). ──
  ["'monhagro/clientesLista'", "'monhaco/clientesLista'", 2, 'lista de clientes de MT y MONHACO'],
];
const L_SOBRAN = 50;   // (09/12) -1: comentario de las vacaciones apagadas   // fuera de la cápsula, revisados a mano el 04/12: comentarios, clientes por omisión del RC (sin uso), RRHH de MT y MONHACO y (+2) la lista de clientes de MONHACO
function crearLogistica() {
  let s = fs.readFileSync('MONHACO_Logistica.html', 'utf8');
  const crlf = s.includes('\r\n'); s = s.replace(/\r\n/g, '\n');
  const cap = capsulaDe(s, 'MONHACO_Logistica');
  if (cap !== capsulaDe(fs.readFileSync('MONTASA_Logistica.html', 'utf8').replace(/\r\n/g, '\n'), 'MONTASA_Logistica'))
    throw new Error('La cápsula de Logística no es igual en MONTASA_Logistica.html y MONHACO_Logistica.html: igualarlas antes de armar MONHAGRO');
  s = tapar(s, [cap]);
  s = aplicar(s, L_REGLAS, 'MONHAGRO_Logistica');
  s = destapar(s, [cap]);
  s = s.replace(RE_VER, "var APP_VERSION='';");
  revisarSobrantes(s, L_SOBRAN + sobrantes(cap).length, 'MONHAGRO_Logistica');
  if (crlf) s = s.replace(/\n/g, '\r\n');
  return s;
}
const MANIF_LOG = {
  id: '/app/MONHAGRO_Logistica.html', name: 'Nexo Logística MG', short_name: 'Nexo Log. MG', description: 'Toma de horómetros y órdenes de logística MONHAGRO — Montasa Handling Co.',
  start_url: '/app/MONHAGRO_Logistica.html', display: 'standalone', background_color: '#ffffff', theme_color: '#173a5c', orientation: 'portrait',
  scope: '/app/MONHAGRO_Logistica.html',
  icons: [{ src: 'icons/nexo-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' }, { src: 'icons/nexo-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }]
};
const MANIF_TEC = {
  id: '/app/MONHAGRO_Tecnicos.html', name: 'Nexo Técnicos MG', short_name: 'Nexo Téc. MG', description: 'Control de mantenimiento MONHAGRO — Montasa Handling Co.',
  start_url: '/app/MONHAGRO_Tecnicos.html', display: 'standalone', background_color: '#ffffff', theme_color: '#1f3864', orientation: 'portrait',
  scope: '/app/MONHAGRO_Tecnicos.html',
  icons: [{ src: 'icons/nexo-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' }, { src: 'icons/nexo-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }]
};
const MANIF_GER = {
  id: '/app/MONHAGRO_Gerencia.html', name: 'Nexo Gerencia MG', short_name: 'Nexo Ger. MG', description: 'Control de mantenimiento MONHAGRO',
  start_url: '/app/MONHAGRO_Gerencia.html', display: 'standalone', background_color: '#ffffff', theme_color: '#1f3864', orientation: 'portrait',
  scope: '/app/MONHAGRO_Gerencia.html',
  icons: [{ src: 'icons/nexo-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' }, { src: 'icons/nexo-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }]
};

// ── principal ────────────────────────────────────────────────────────────────────────────────────────────────────
const SALIDAS = [
  { archivo: 'MONHAGRO_Gerencia.html', hacer: crearGerencia },
  { archivo: 'manifest_monhagro_ger.json', hacer: () => JSON.stringify(MANIF_GER, null, 2) + '\n' },
  { archivo: 'MONHAGRO_Tecnicos.html', hacer: crearTecnicos },
  { archivo: 'manifest_monhagro_tec.json', hacer: () => JSON.stringify(MANIF_TEC, null, 2) + '\n' },
  { archivo: 'MONHAGRO_Logistica.html', hacer: crearLogistica },
  { archivo: 'manifest_monhagro_log.json', hacer: () => JSON.stringify(MANIF_LOG, null, 2) + '\n' }
];
const sinVersion = t => t.replace(/\r/g, '').replace(RE_VER, "var APP_VERSION='';");
const REVISAR = process.argv.includes('--revisar');
let mal = 0;
for (const x of SALIDAS) {
  const nuevo = x.hacer();
  if (REVISAR) {
    const hoy = fs.existsSync(x.archivo) ? fs.readFileSync(x.archivo, 'utf8') : '';
    if (sinVersion(hoy) !== sinVersion(nuevo)) { console.log('✗ ' + x.archivo + ': no es lo que sale hoy de MONHACO → node dev/crear_monhagro.js'); mal++; }
    else console.log('✓ ' + x.archivo);
    continue;
  }
  const viejo = fs.existsSync(x.archivo) ? fs.readFileSync(x.archivo, 'utf8') : '';
  const conVer = viejo && RE_VER.test(viejo) && RE_VER.test(nuevo) ? nuevo.replace(RE_VER, viejo.match(RE_VER)[0]) : nuevo;
  fs.writeFileSync(x.archivo, conVer);
  console.log('escrito ' + x.archivo + ' (' + Math.round(nuevo.length / 1024) + ' KB)');
}
if (REVISAR && mal) process.exit(1);
