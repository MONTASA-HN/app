/* Catálogo de cargadores y baterías adicionales de MONHACO. */
(function(){
  'use strict';
  if(!/\/MONHACO_(Gerencia|Supervision|Tecnicos)\.html$/i.test(location.pathname)) return;
  const editar = /Gerencia\.html$/i.test(location.pathname);
  const tipos = { cargador: 'Cargador', bateria: 'Batería adicional' };
  const campos = {
    cargador: [['modelo','Modelo'], ['serie','Serie'], ['entrada','Voltaje de entrada (V)'], ['salida','Voltaje de salida (V)'], ['alimentacion','Tipo de alimentación']],
    bateria: [['voltaje','Voltaje nominal (V)'], ['capacidad','Capacidad (Ah)'], ['celdas','Cantidad de celdas'], ['voltajeCelda','Voltaje por celda (V)']]
  };
  let datos = {}, catalogo, contador, ref, carga = 'Cargando componentes…';
  const eq = id => (DB.equipos || []).find(e => e && e.id === id);
  const codigo = v => String(v || '').trim().toUpperCase();
  const etiqueta = e => e ? e.codigo + ' · ' + (e.desc || e.marca || '') : 'Sin equipo asignado';
  const activos = () => Object.values(datos).sort((a,b) => a.codigo.localeCompare(b.codigo,'es',{numeric:true}));
  const nombre = c => tipos[c.clase] || 'Componente';
  // (2026-12-19, NX-COM-0033) segunda línea de la tarjeta, como la marca en la tarjeta de un equipo
  const detalle = c => c.clase === 'bateria'
    ? [nombre(c), c.voltaje ? c.voltaje + ' V' : '', c.capacidad ? c.capacidad + ' Ah' : ''].filter(Boolean).join(' · ')
    : nombre(c) + (c.modelo ? ' · ' + c.modelo : '');
  // (2026-12-19, Miguel) el componente va con el equipo al que está asignado, y ese equipo con su cliente: el cliente del componente
  // es el de su equipo. Con la MISMA regla de «Equipos de la solicitud según el cliente» (2026-10-19): el equipo es del cliente
  // cuando está EN RENTA o DEMO/PRÉSTAMO con él; si no está rentado (o el componente no está asignado) es propio → '' (se elige a mano)
  const RENTA = ['EN RENTA', 'DEMO/PRESTAMO'];
  const clienteDe = c => { const e = c && eq(c.equipoId); return e && RENTA.includes(e.estado || 'DISPONIBLE') ? String(e.cliente || '').trim() : ''; };
  // para ese filtro, un componente cuenta como su equipo; sin equipo asignado, como uno propio disponible
  const equipoDeEtiqueta = v => { const c = porEtiqueta(v); if(!c) return undefined; return eq(c.equipoId) || { codigo: c.codigo, estado: 'DISPONIBLE', cliente: '' }; };
  function modeloOrden(id){
    const c = datos[id];
    if(!c) return null;
    const e = eq(c.equipoId);
    return Object.assign({}, c, { tipo: nombre(c), marca: nombre(c), desc: nombre(c) + (c.modelo ? ' · ' + c.modelo : ''), esComponente: true,
      equipoAsignado: e ? e.codigo : '', clienteEquipo: clienteDe(c) });
  }

  // (2026-12-19, NX-COM-0032) «Nueva solicitud» (Supervisión y Gerencia): esa lista guarda el TEXTO del equipo, no su id, y la orden se arma
  // buscando ese texto en la flota. Para un componente el texto es «C-01 · Cargador»: no choca con ningún código de la flota y se lee bien
  // en el mensaje de WhatsApp y en la bandeja. Solo para preventivo y correctivo (los componentes no se rentan ni se entregan).
  const etiquetaSol = c => c.codigo + ' · ' + nombre(c);
  const porEtiqueta = txt => activos().find(c => etiquetaSol(c) === String(txt || '').trim());
  const TIPOS_MANT = ['preventivo','correctivo'];

  function ponerOpciones(select, preferido){
    if(!select) return;
    const esSol = select.id === 'sol-equipo';
    if(!esSol && !['prev-equipo','corr-equipo','filt-hist-equipo'].includes(select.id)) return;
    const elegido = preferido != null ? preferido : select.value;
    const previo = select.querySelector('optgroup[data-nx-componentes]');
    if(previo) previo.remove();
    let poner = activos().length > 0;
    if(esSol){
      const tipo = (document.getElementById('sol-tipo') || {}).value || '';
      const depto = (document.getElementById('sol-depto') || {}).value || 'mantenimiento';
      if(depto !== 'mantenimiento' || !TIPOS_MANT.includes(tipo)) poner = false;
    }
    if(poner){
      const grupo = document.createElement('optgroup');
      grupo.label = 'Componentes';
      grupo.dataset.nxComponentes = '1';
      activos().forEach(c => grupo.append(esSol ? new Option(etiquetaSol(c), etiquetaSol(c)) : new Option(c.codigo + ' · ' + nombre(c), c.id)));
      select.append(grupo);
    }
    select.value = elegido;
    if(select.value !== elegido) select.value = '';
  }

  // (2026-12-19, NX-COM-0032) Cada vez que se arma la lista de equipos de la solicitud se agrega «Componentes» (sin perder lo elegido),
  // ANTES del filtro por cliente (las apps lo corren justo después de llenar la lista): así el filtro los trata como a su equipo y,
  // al cambiar de cliente, la lista completa se recupera bien (el filtro guarda una copia de la lista completa).
  let preferido = null;
  function prepararSol(){
    const sel = document.getElementById('sol-equipo');
    if(!sel || (sel._nxFiltrada && sel.innerHTML === sel._nxFiltrada)) return;   // ya filtrada: el filtro restaura su copia completa (con los componentes)
    ponerOpciones(sel, preferido != null ? preferido : undefined);
  }
  if(typeof window._solFiltrarEquipos === 'function'){
    const origFiltro = window._solFiltrarEquipos;
    window._solFiltrarEquipos = function(){
      const elSel = document.getElementById('sol-equipo'), antes = elSel ? elSel.value : '';
      try{ prepararSol(); }catch(e){}
      const r = origFiltro.apply(this, arguments);
      try{   // el filtro rehace la lista y se perdía el componente elegido (el cliente se llena DESPUÉS de elegirlo): si sigue en la lista, queda elegido
        if(elSel && antes && elSel.value !== antes && porEtiqueta(antes) && Array.prototype.some.call(elSel.options, o => o.value === antes)) elSel.value = antes;
      }catch(e){}
      try{   // si el filtro dejó «Componentes» sin ninguno, se quita el título vacío
        const sel = document.getElementById('sol-equipo'), g = sel && sel.querySelector('optgroup[data-nx-componentes]');
        if(g && !g.children.length && sel._nxFiltrada === sel.innerHTML){ g.remove(); sel._nxFiltrada = sel.innerHTML; }
      }catch(e){}
      return r;
    };
  }
  if(typeof window.solTipoChange === 'function'){
    const origTipo = window.solTipoChange;
    window.solTipoChange = function(){
      const sel = document.getElementById('sol-equipo');
      preferido = sel ? sel.value : null;
      try{
        const r = origTipo.apply(this, arguments);
        prepararSol();   // por si no corrió el filtro
        return r;
      }finally{ preferido = null; }
    };
  }
  // catálogo nuevo o cambiado: se arma de nuevo la lista completa con los componentes y se vuelve a filtrar
  function refrescarSol(){
    const sel = document.getElementById('sol-equipo');
    if(!sel) return;
    const v = sel.value;
    if(sel._nxCompleta && sel._nxFiltrada && sel.innerHTML === sel._nxFiltrada){ sel.innerHTML = sel._nxCompleta; sel._nxFiltrada = null; }
    ponerOpciones(sel, v);
    if(typeof window._solFiltrarEquipos === 'function') window._solFiltrarEquipos();
  }
  // (2026-12-19, NX-COM-0032) La solicitud busca el texto en la flota y, al no encontrarlo, la orden quedaba como «equipo de cliente».
  // Aquí, justo antes de guardarla, se liga a la ficha del componente, igual que una orden directa de Gerencia: su id y sus datos; el
  // cliente es el elegido en el formulario (se llena solo con el de su equipo). No cambia el estado de ningún equipo de la flota.
  if(typeof window._solCliPush === 'function'){
    const origPush = window._solCliPush;
    window._solCliPush = function(arr, o){
      try{
        const c = o && o.equipoId === '__cliente__' && porEtiqueta(o.clienteNombre);
        if(c && (arr === DB.preventivos || arr === DB.correctivos)){
          const r = origPush.apply(this, arguments);   // pone el cliente elegido en el formulario, si hay uno
          o.equipoId = c.id;
          o.clienteNombre = '';
          o.estadoEquipoAnterior = '';
          o.componente = modeloOrden(c.id);
          o.clienteOrden = o.clienteOrden || clienteDe(c) || 'MONHACO';
          setTimeout(() => {   // la solicitud de la bandeja también queda con la ficha del componente
            try{
              const s = (DB.solicitudes || []).find(x => x && x.id === o.id);
              if(s && s.equipoId !== c.id){ s.equipoId = c.id; if(typeof saveDB === 'function') saveDB(); }
            }catch(e){}
          }, 0);
          return r;
        }
      }catch(e){}
      return origPush.apply(this, arguments);
    };
  }

  // (2026-12-19, NX-COM-0033) la sección de Componentes se vuelve a pintar junto con la lista de Equipos (así «asignado» sale bien
  // aunque el catálogo llegue antes que los equipos)
  if(editar && typeof window.renderEquipos === 'function'){
    const origRender = window.renderEquipos;
    window.renderEquipos = function(){
      const r = origRender.apply(this, arguments);
      try{ pintar(); }catch(e){}
      return r;
    };
  }

  // (2026-12-19, Miguel) al elegir un componente asignado, el campo Cliente se llena con el cliente de su equipo
  document.addEventListener('change', ev => {
    const t = ev.target;
    if(!t || !['sol-equipo','prev-equipo','corr-equipo'].includes(t.id)) return;
    const c = t.id === 'sol-equipo' ? porEtiqueta(t.value) : datos[t.value];
    const cli = clienteDe(c);
    if(!cli) return;
    try{
      if(t.id === 'sol-equipo'){
        const ins = Array.prototype.slice.call(document.querySelectorAll('.sol-cli-input'));
        const inp = ins.find(i => i.offsetParent) || ins[0];
        if(!inp) return;
        const poner = () => { inp.value = (typeof _solCliExacto === 'function' && _solCliExacto(cli)) || cli; if(typeof _solCliMarca === 'function') _solCliMarca(inp); };
        poner();
        // sin la lista de clientes cargada todavía, se carga y se vuelve a poner (así queda «elegido de la lista», sin el aviso)
        if(typeof _SOL_CLI !== 'undefined' && !_SOL_CLI && typeof _solCliCargar === 'function') Promise.resolve(_solCliCargar()).then(() => { if(String(inp.value).trim() === cli) poner(); }, () => {});
      }else{
        const inp = document.getElementById(t.id.replace('-equipo', '-cliente-orden'));
        if(inp) inp.value = cli;
      }
    }catch(e){}
  });

  function boton(texto, accion, principal){
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-sm' + (principal ? ' btn-primary' : '');
    b.textContent = texto;
    b.addEventListener('click',accion);
    return b;
  }
  function par(contenedor, titulo, valor){
    const fila = document.createElement('p');
    const negrita = document.createElement('strong');
    negrita.textContent = titulo + ' ';
    fila.append(negrita, document.createTextNode(valor == null || valor === '' ? '—' : String(valor)));
    contenedor.append(fila);
  }
  function ventana(titulo){
    const d = document.createElement('dialog');
    d.style.cssText = 'position:fixed;inset:0;margin:auto;max-height:85vh;overflow:auto;width:min(92vw,520px);padding:18px;border:1px solid #a6b5c9;border-radius:12px;z-index:5000;color:#172b45;background:#fff';
    const h = document.createElement('h2');
    h.textContent = titulo;
    d.append(h);
    d.addEventListener('close',()=>d.remove(),{once:true});
    document.body.append(d);
    d.showModal();
    return d;
  }

  // ── (2026-12-19, NX-COM-0033) Mismo diseño que las tarjetas y la ficha de Equipos de Gerencia MONHACO ──────────────────
  function caja(css, texto){ const d = document.createElement('div'); if(css) d.style.cssText = css; if(texto != null) d.textContent = texto; return d; }
  function trozo(texto, css){ const s = document.createElement('span'); s.textContent = texto; if(css) s.style.cssText = css; return s; }
  function insignia(texto, fondo, color){ const s = trozo(texto, 'background:' + fondo + ';color:' + color + ';font-size:13px;padding:5px 11px'); s.className = 'badge'; return s; }
  const insigniaEquipo = c => eq(c.equipoId) ? insignia('Asignado', '#dbe7f7', '#1f3864') : insignia('Sin asignar', '#eceff3', '#4a5668');
  function tocable(el, accion){
    el.style.cursor = 'pointer';
    el.setAttribute('role','button');
    el.tabIndex = 0;
    el.addEventListener('click', accion);
    el.addEventListener('keydown', ev => { if(ev.key === 'Enter' || ev.key === ' '){ ev.preventDefault(); accion(); } });
    return el;
  }
  // tarjeta de la lista: como la de un equipo (código grande, segunda línea, insignia a la derecha y «›»); se toca toda para abrir la ficha
  function tarjeta(c){
    const t = caja('padding:14px 16px;margin-top:8px');
    t.className = 'card';
    t.dataset.nxComponente = c.id;
    const fila = caja('display:flex;justify-content:space-between;align-items:center;gap:8px');
    const izq = caja('min-width:0');
    izq.append(caja('font-weight:600;font-size:18px;line-height:1.2', c.codigo), caja('font-size:14px;color:var(--text2);margin-top:4px', detalle(c)),
      caja('font-size:13px;color:var(--text3);margin-top:3px', eq(c.equipoId) ? 'Equipo: ' + etiqueta(eq(c.equipoId)) : 'Sin equipo asignado'));
    const der = caja('display:flex;align-items:center;gap:6px;flex-shrink:0');
    der.append(insigniaEquipo(c), trozo('›', 'color:var(--text3);font-size:22px'));
    fila.append(izq, der);
    t.append(fila);
    return tocable(t, () => ficha(c.id));
  }
  const fechaBonita = f => /^\d{4}-\d{2}-\d{2}/.test(String(f)) ? f.slice(8,10) + '/' + f.slice(5,7) + '/' + f.slice(0,4) : String(f || '');   // 2026-12-19 → 19/12/2026
  const abiertos = new Set();   // subgrupos abiertos (como en Equipos, cerrados al abrir la app)
  function pintar(){
    if(!catalogo) return;
    catalogo.replaceChildren();
    const lista = activos();
    if(contador) contador.textContent = carga ? '' : lista.length + (lista.length === 1 ? ' componente' : ' componentes');
    if(carga || !lista.length){
      catalogo.append(caja('font-size:14px;color:var(--text3);padding:10px 4px', carga || 'Todavía no hay componentes registrados.'));
      return;
    }
    [['cargador','Cargadores'],['bateria','Baterías adicionales']].forEach(([clase, titulo]) => {
      const items = lista.filter(c => c.clase === clase);
      if(!items.length) return;
      const asign = items.filter(c => eq(c.equipoId)).length;
      const sub = caja('margin:8px 0 4px');
      const barra = caja('display:flex;align-items:center;gap:8px;padding:11px 14px;background:var(--surface2);border-radius:var(--radius-sm);border:0.5px solid var(--border)');
      const der = caja('margin-left:auto;display:flex;gap:5px;align-items:center');
      if(asign) der.append(trozo(asign + ' asign.', 'background:#dbe7f7;color:#1f3864;padding:4px 10px;border-radius:10px;font-size:12px;font-weight:500'));
      if(items.length - asign) der.append(trozo((items.length - asign) + ' sin asignar', 'background:#eceff3;color:#4a5668;padding:4px 10px;border-radius:10px;font-size:12px;font-weight:500'));
      const flecha = trozo('▼', 'color:var(--text3);font-size:14px;transition:transform 0.2s');
      der.append(flecha);
      barra.append(trozo(titulo, 'font-size:16px;font-weight:600;color:var(--text)'), trozo(items.length + ' comp.', 'font-size:13px;color:var(--text3)'), der);
      const cuerpo = caja('');
      const mostrar = () => { const si = abiertos.has(clase); cuerpo.style.display = si ? 'block' : 'none'; flecha.style.transform = si ? 'rotate(180deg)' : ''; };
      tocable(barra, () => { if(abiertos.has(clase)) abiertos.delete(clase); else abiertos.add(clase); mostrar(); });
      items.forEach(c => cuerpo.append(tarjeta(c)));
      mostrar();
      sub.append(barra, cuerpo);
      catalogo.append(sub);
    });
  }

  // ficha: hoja que sube desde abajo, con encabezado de color, «✕» y secciones, como la ficha de un equipo
  function ficha(id){
    const c = datos[id];
    if(!c) return;
    const fondo = caja('position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:5000;display:flex;align-items:flex-end;justify-content:center');
    fondo.dataset.nxFichaComponente = c.id;
    const hoja = caja('background:var(--surface,#fff);width:100%;max-width:480px;border-radius:18px 18px 0 0;max-height:90vh;overflow-y:auto;padding-bottom:calc(20px + env(safe-area-inset-bottom))');
    const cerrar = () => { document.removeEventListener('keydown', alTeclado); fondo.remove(); };
    const alTeclado = ev => { if(ev.key === 'Escape') cerrar(); };
    const cab = caja('border-radius:18px 18px 0 0;padding:18px 18px 14px;color:white;background:#1f3864');
    const filaCab = caja('display:flex;justify-content:space-between;align-items:flex-start;gap:10px');
    const textos = caja('');
    textos.append(caja('font-size:20px;font-weight:600;letter-spacing:-0.3px', c.codigo), caja('font-size:13px;opacity:0.85;margin-top:3px', detalle(c)));
    if(c.serie) textos.append(caja("font-size:11px;opacity:0.65;margin-top:4px;font-family:'DM Mono',monospace", 'Serie ' + c.serie));
    const x = document.createElement('button');
    x.type = 'button';
    x.textContent = '✕';
    x.setAttribute('aria-label','Cerrar');
    x.style.cssText = 'background:rgba(255,255,255,0.2);border:none;color:white;width:32px;height:32px;border-radius:50%;font-size:18px;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;line-height:1';
    x.addEventListener('click', cerrar);
    filaCab.append(textos, x);
    cab.append(filaCab);
    const cuerpo = caja('padding:16px 18px');
    const seccion = t => { const s = caja('', t); s.className = 'modal-section-title'; cuerpo.append(s); };
    const renglon = (l, v) => { const r = caja(''); r.className = 'detail-row'; r.append(trozo(l, 'color:var(--text2)'), trozo(v == null || v === '' ? '—' : String(v), 'font-weight:500;text-align:right')); cuerpo.append(r); };
    seccion('Datos del componente');
    renglon('Tipo', nombre(c));
    campos[c.clase].forEach(([k,l]) => renglon(l, c[k]));
    seccion('Equipo asignado');
    const e = eq(c.equipoId);
    renglon('Equipo', etiqueta(e));
    if(e) renglon('Cliente', clienteDe(c));
    if(e && typeof window.abrirModal === 'function' && document.getElementById('modal-overlay')){
      const ver = boton('Ver ficha del equipo ›', () => { cerrar(); window.abrirModal(e.id); });
      ver.style.marginTop = '8px';
      cuerpo.append(ver);
    }
    seccion('Historial de mantenimiento');
    const porId = new Map();
    for(const col of ['ordenesCerradas','preventivos','correctivos']){
      Object.values(DB[col] || {}).forEach(o => {
        if(o && o.id && o.equipoId === id) porId.set(o.id,o);
      });
    }
    const ordenes = [...porId.values()].sort((a,b)=>String(b.fechaFin||b.fecha||'').localeCompare(String(a.fechaFin||a.fecha||'')));
    if(!ordenes.length) cuerpo.append(caja('font-size:14px;color:var(--text3);padding:4px 0', 'Sin órdenes registradas'));
    ordenes.forEach(o => {
      const t = caja('padding:10px 12px;margin:0 0 8px');
      t.className = 'card';
      const arriba = caja('display:flex;justify-content:space-between;align-items:center;gap:8px');
      const est = o.completado ? 'Completado' : (o.estado || 'Pendiente');
      arriba.append(trozo(o.correlativo || 'Orden', 'font-weight:600;font-size:15px'),
        est === 'Completado' ? insignia('Completado', '#c8edcc', '#1a5c1a') : insignia(est, '#fde5c0', '#8a4800'));
      t.append(arriba, caja('font-size:13px;color:var(--text2);margin-top:4px', [fechaBonita(o.fechaFin || o.fechaCierre || o.fecha || ''), o.servicio || o.falla || o.notas || ''].filter(Boolean).join(' · ') || '—'));
      cuerpo.append(t);
    });
    const pie = caja('display:flex;gap:8px;flex-wrap:wrap;margin-top:14px');
    if(editar) pie.append(boton('✏️ Editar componente', () => { cerrar(); formulario(c); }, true));
    pie.append(boton('Cerrar', cerrar));
    cuerpo.append(pie);
    hoja.append(cab, cuerpo);
    fondo.append(hoja);
    fondo.addEventListener('click', ev => { if(ev.target === fondo) cerrar(); });
    document.addEventListener('keydown', alTeclado);
    document.body.append(fondo);
  }

  // en la ficha del equipo: sus componentes como tarjetas pequeñas, bajo un título de sección como los de la ficha
  function componentesEnFicha(contenedor,id){
    if(!contenedor) return;
    let bloque = contenedor.querySelector('[data-nx-componentes-ficha]');
    if(bloque) bloque.remove();
    const lista = activos().filter(c=>c.equipoId===id);
    if(!lista.length) return;
    bloque = caja('');
    bloque.dataset.nxComponentesFicha = '1';
    const titulo = caja('', 'Componentes asignados');
    titulo.className = 'modal-section-title';
    bloque.append(titulo);
    lista.forEach(c => {
      const t = caja('padding:10px 14px;margin:0 0 8px');
      t.className = 'card';
      const fila = caja('display:flex;justify-content:space-between;align-items:center;gap:8px');
      const izq = caja('min-width:0');
      izq.append(caja('font-weight:600;font-size:16px;line-height:1.2', c.codigo), caja('font-size:13px;color:var(--text2);margin-top:3px', detalle(c)));
      fila.append(izq, trozo('›', 'color:var(--text3);font-size:22px'));
      t.append(fila);
      bloque.append(tocable(t, () => ficha(c.id)));
    });
    // (2026-12-19, NX-COM-0033) como sección propia, justo antes de «Estado del equipo» (debajo de «Órdenes asignadas» y «Compartir tarjeta»)
    const antesDe = contenedor.querySelector(':scope > .modal-section-title');
    if(antesDe) antesDe.before(bloque); else contenedor.prepend(bloque);
  }

  function configuracionValida(todos, valor){
    return !Object.values(todos || {}).some(c => c.id !== valor.id && (
      codigo(c.codigo) === valor.codigo ||
      (valor.clase === 'cargador' && c.clase === 'cargador' && valor.equipoId && c.equipoId === valor.equipoId)
    ));
  }

  function formulario(c){
    if(!editar || !ref || carga){ toast('Espera a que se carguen los componentes',true); return; }
    const d = ventana(c ? 'Editar ' + c.codigo : 'Registrar componente');
    const f = document.createElement('form');
    const datosTecnicos = document.createElement('div');
    const msg = document.createElement('p');
    msg.setAttribute('role','alert');
    function campo(p,n,l,control){
      const w = document.createElement('label');
      w.className = 'form-group';
      w.style.display = 'block';
      w.textContent = l;
      control.name = n;
      w.append(control); p.append(w);
      return control;
    }
    function entrada(p,n,l,v,numero){
      const e = document.createElement('input');
      e.value = v == null ? '' : v;
      e.required = true;
      if(numero){ e.type = 'number'; e.min = n === 'celdas' ? '1' : '0.001'; e.step = n === 'celdas' ? '1' : 'any'; }
      return campo(p,n,l,e);
    }
    function selector(p,n,l,op,v){
      const s = document.createElement('select');
      op.forEach(([k,t]) => s.add(new Option(t,k)));
      if(v != null) s.value = v;
      return campo(p,n,l,s);
    }
    const clase = selector(f,'clase','Tipo',Object.entries(tipos),c && c.clase);
    if(c) clase.disabled = true;
    entrada(f,'codigo','Código',c && c.codigo).placeholder = 'C-01 o B-03';
    f.append(datosTecnicos);
    function pintarCampos(){
      datosTecnicos.replaceChildren();
      campos[clase.value].forEach(([k,l]) => {
        if(k === 'alimentacion'){
          selector(datosTecnicos,k,l,[['','Seleccionar'],['Monofásico','Monofásico'],['Trifásico','Trifásico']],c && c[k]).required = true;
        }else{
          entrada(datosTecnicos,k,l,c && c[k],clase.value === 'bateria');
        }
      });
    }
    clase.addEventListener('change',pintarCampos);
    pintarCampos();
    selector(f,'equipoId','Equipo asignado',[['','Sin asignar'],...(DB.equipos || []).filter(e=>e && !e.esGenerico && !e.esVehiculo && e.codigo).sort((a,b)=>a.codigo.localeCompare(b.codigo)).map(e=>[e.id,etiqueta(e)])], c && c.equipoId);
    const guardar = boton('Guardar componente',()=>{},true);
    guardar.type = 'submit';
    f.append(msg,guardar,boton('Cancelar',()=>d.close()));
    d.append(f);
    f.addEventListener('submit',async event => {
      event.preventDefault();
      const valor = { id: c ? c.id : 'cmp_' + ref.push().key, clase: clase.value, codigo: codigo(f.elements.codigo.value), equipoId: f.elements.equipoId.value };
      if(!valor.codigo){ msg.textContent = 'Escribe el código del componente.'; return; }
      for(const [key] of campos[valor.clase]){
        const v = f.elements[key].value.trim();
        if(!v){ msg.textContent = 'Completa los datos del componente.'; return; }
        valor[key] = valor.clase === 'bateria' ? Number(v) : v;
      }
      if(valor.equipoId && !eq(valor.equipoId)){ msg.textContent = 'Vuelve a seleccionar el equipo.'; return; }
      guardar.disabled = true;
      try{
        const r = await ref.transaction(actual => {
          const todos = actual || {};
          if(c && (!todos[c.id] || Object.keys(c).some(k => todos[c.id][k] !== c[k]))) return;
          if(!configuracionValida(todos,valor)) return;
          return Object.assign({},todos,{[valor.id]:valor});
        },undefined,false);
        if(!r.committed){ msg.textContent = 'El código ya existe, el equipo ya tiene un cargador o la ficha cambió. Revisa los datos y vuelve a abrirla si hace falta.'; return; }
        d.close();
        toast('Componente guardado');
      }catch(e){
        msg.textContent = 'No se pudo guardar. Revisa tu conexión o permisos e inténtalo de nuevo.';
      }finally{
        guardar.disabled = false;
      }
    });
  }

  function iniciar(){
    const listaEquipos = document.getElementById('equipos-list');
    if(editar && listaEquipos){
      // (2026-12-19, NX-COM-0033) encabezado de grupo como los de Equipos (ícono, nombre en mayúsculas, cuenta y línea de color)
      const seccion = caja('margin-bottom:6px');
      seccion.dataset.nxComponentesSeccion = '1';
      const cab = caja('display:flex;align-items:center;gap:8px;padding:14px 4px 8px;border-bottom:2px solid var(--accent)');
      contador = trozo('', 'font-size:14px;color:var(--text3);margin-left:auto');
      cab.append(trozo('🔋', 'font-size:20px;display:flex;align-items:center'), trozo('Componentes', 'font-weight:700;font-size:18px;color:var(--accent);text-transform:uppercase;letter-spacing:0.5px'), contador);
      const acciones = caja('display:flex;justify-content:flex-end;margin:8px 0 0');
      acciones.append(boton('+ Registrar componente',()=>formulario(),true));
      catalogo = caja('');
      seccion.append(cab,acciones,catalogo);
      listaEquipos.before(seccion);
      pintar();
    }
    if(!window._fbDB){ carga = 'Catálogo sin conexión.'; pintar(); return; }
    ref = window._fbDB.ref('monhaco/componentes');
    const escuchar = () => ref.on('value',s => {
      datos = s.val() || {};
      carga = '';
      pintar();
      for(const id of ['prev-equipo','corr-equipo','filt-hist-equipo']) ponerOpciones(document.getElementById(id));
      try{ refrescarSol(); }catch(e){}
      if(typeof modalEquipoId !== 'undefined' && modalEquipoId) componentesEnFicha(document.getElementById('modal-body'),modalEquipoId);
    }, () => { carga = 'No se pudo consultar el catálogo.'; pintar(); });
    if(typeof _nxEsperarSesion === 'function') _nxEsperarSesion().then(escuchar); else escuchar();
  }

  window._nxComponentes = { modeloOrden, ponerOpciones, componentesEnFicha, ficha, equipoDeEtiqueta, clienteDe: id => clienteDe(datos[id]) };
  document.addEventListener('DOMContentLoaded',iniciar,{once:true});
})();
