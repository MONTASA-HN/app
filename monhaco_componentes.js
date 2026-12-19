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
  let datos = {}, catalogo, ref, carga = 'Cargando componentes…';
  const eq = id => (DB.equipos || []).find(e => e && e.id === id);
  const codigo = v => String(v || '').trim().toUpperCase();
  const etiqueta = e => e ? e.codigo + ' · ' + (e.desc || e.marca || '') : 'Sin equipo asignado';
  const activos = () => Object.values(datos).sort((a,b) => a.codigo.localeCompare(b.codigo,'es',{numeric:true}));
  const nombre = c => tipos[c.clase] || 'Componente';
  function modeloOrden(id){
    const c = datos[id];
    if(!c) return null;
    return Object.assign({}, c, { tipo: nombre(c), marca: nombre(c), desc: nombre(c) + (c.modelo ? ' · ' + c.modelo : ''), esComponente: true });
  }

  function ponerOpciones(select){
    if(!select || !['prev-equipo','corr-equipo','filt-hist-equipo'].includes(select.id)) return;
    const elegido = select.value;
    const previo = select.querySelector('optgroup[data-nx-componentes]');
    if(previo) previo.remove();
    if(!activos().length) return;
    const grupo = document.createElement('optgroup');
    grupo.label = 'Componentes';
    grupo.dataset.nxComponentes = '1';
    activos().forEach(c => grupo.append(new Option(c.codigo + ' · ' + nombre(c), c.id)));
    select.append(grupo);
    select.value = elegido;
  }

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

  function pintar(){
    if(!catalogo) return;
    catalogo.replaceChildren();
    if(carga || !activos().length){
      const p = document.createElement('p');
      p.textContent = carga || 'Todavía no hay componentes registrados.';
      catalogo.append(p);
      return;
    }
    activos().forEach(c => {
      const tarjeta = document.createElement('div');
      tarjeta.className = 'card';
      tarjeta.append(boton(c.codigo + ' · ' + nombre(c), () => ficha(c.id)));
      par(tarjeta, 'Equipo asignado', etiqueta(eq(c.equipoId)));
      catalogo.append(tarjeta);
    });
  }

  function ficha(id){
    const c = datos[id];
    if(!c) return;
    const d = ventana(c.codigo + ' · ' + nombre(c));
    campos[c.clase].forEach(([k,l]) => par(d,l,c[k]));
    par(d,'Equipo asignado',etiqueta(eq(c.equipoId)));
    const h = document.createElement('h3');
    h.textContent = 'Historial de mantenimiento';
    d.append(h);
    const porId = new Map();
    for(const col of ['ordenesCerradas','preventivos','correctivos']){
      Object.values(DB[col] || {}).forEach(o => {
        if(o && o.id && o.equipoId === id) porId.set(o.id,o);
      });
    }
    const ordenes = [...porId.values()].sort((a,b)=>String(b.fechaFin||b.fecha||'').localeCompare(String(a.fechaFin||a.fecha||'')));
    if(!ordenes.length) par(d,'Sin órdenes registradas','');
    ordenes.forEach(o => {
      const titulo = [o.correlativo, o.fechaFin || o.fechaCierre || o.fecha || '', o.completado ? 'Completado' : o.estado].filter(Boolean).join(' · ');
      par(d,titulo,o.servicio || o.falla || o.notas || '');
    });
    if(editar) d.append(boton('Editar componente',()=>{ d.close(); formulario(c); },true));
    d.append(boton('Cerrar',()=>d.close()));
  }

  function componentesEnFicha(contenedor,id){
    if(!contenedor) return;
    let caja = contenedor.querySelector('[data-nx-componentes-ficha]');
    if(caja) caja.remove();
    const lista = activos().filter(c=>c.equipoId===id);
    if(!lista.length) return;
    caja = document.createElement('div');
    caja.dataset.nxComponentesFicha = '1';
    caja.className = 'card';
    const h = document.createElement('h3');
    h.textContent = 'Componentes asignados';
    caja.append(h);
    lista.forEach(c => caja.append(boton(c.codigo + ' · ' + nombre(c),()=>ficha(c.id))));
    contenedor.prepend(caja);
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
      const seccion = document.createElement('details');
      seccion.className = 'card';
      const titulo = document.createElement('summary');
      titulo.textContent = 'Componentes';
      titulo.style.cssText = 'font-weight:700;padding:8px;cursor:pointer';
      catalogo = document.createElement('div');
      seccion.append(titulo,boton('Registrar componente',()=>formulario(),true),catalogo);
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
      if(typeof modalEquipoId !== 'undefined' && modalEquipoId) componentesEnFicha(document.getElementById('modal-body'),modalEquipoId);
    }, () => { carga = 'No se pudo consultar el catálogo.'; pintar(); });
    if(typeof _nxEsperarSesion === 'function') _nxEsperarSesion().then(escuchar); else escuchar();
  }

  window._nxComponentes = { modeloOrden, ponerOpciones, componentesEnFicha };
  document.addEventListener('DOMContentLoaded',iniciar,{once:true});
})();

