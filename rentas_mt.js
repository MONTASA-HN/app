// ══ RENTAS POR VENCER DE MT: LA COPIA SE RENUEVA SIN ABRIR GERENCIA (2026-12-29, Miguel) ══
// «no me gusta que mientras yo no abro Gerencia, Comercial no puede ver las rentas por vencerse». Comercial MT lee montasa/rentasPorVencer
// (NX-COM-0038) y antes solo Gerencia la escribía. Este archivo lo usan Logística MT y Supervisión MT, que ya tienen bajadas las órdenes: quien
// cierra o crea una entrega, renta o retiro renueva la lista en ese momento. No descarga nada más (mismas rutas que la app ya escucha),
// no cambia ninguna pantalla y escribe solo si la lista cambió. La regla es la MISMA de _dashRentasPorVencer(true) en Gerencia MT: si cambia
// allá, cambiarla aquí. Escribe filas y act por separado porque así lo permiten las reglas a Logística (rol sin permiso sobre la rama completa).
(function(){
  if((window._NX_EMP || 'montasa') !== 'montasa' || window._rentasMT) return;   // solo la empresa MT
  var RUTA = 'montasa/rentasPorVencer', base, sLog = null, sEq = null, mio = null, cuando = 0, tm = null, sinPermiso = false;
  function fl(s){ var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; }
  function iso(d){ return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function num(c){ return parseInt(String(c || '').split('-').pop(), 10); }
  function canon(F){ return JSON.stringify((F || []).filter(Boolean).map(function(f){ return JSON.stringify([f.eq, f.cli, f.ord, f.dr, f.tipo, f.vence, f.retP || '', !!f.rc]); }).sort()); }
  // solo los campos que hacen falta (sin copiar fotos ni firmas de cada orden)
  function leer(snap, campos){ var out = []; snap.forEach(function(h){ var o = {}; campos.forEach(function(c){ o[c] = h.child(c).val(); }); out.push(o); }); return out; }
  function filas(L, E){
    var out = [];
    L.forEach(function(o){
      if(['entrega', 'renta'].indexOf(o.tipoLogistica) < 0 || !o.cerrado || o.estado === 'Cancelado') return;
      var dias = parseInt(o.diasRenta) || 0, ini = fl(o.inicioRenta); if(!dias || !ini) return;
      var v = new Date(ini); v.setDate(v.getDate() + dias);
      var n = num(o.correlativo);
      var despues = L.filter(function(r){ return r.equipoId && r.equipoId === o.equipoId && r.estado !== 'Cancelado' && !isNaN(n) && num(r.correlativo) > n; });
      if(despues.some(function(r){ return r.tipoLogistica === 'retiro' && (r.cerrado || r.estado === 'Completado'); })) return;
      if(despues.some(function(r){ return r.tipoLogistica === 'entrega' || r.tipoLogistica === 'renta'; })) return;
      var retP = despues.find(function(r){ return r.tipoLogistica === 'retiro'; }), eq = E.find(function(e){ return e.id && e.id === o.equipoId; });
      out.push({ v: v, f: { eq: String(eq ? eq.codigo : (o.equipoTxt || '—')), cli: String(o.cliente || o.clienteOrden || o.clienteNombre || (eq && (eq.cliente || eq.ubicacion)) || '—'),
        ord: String(o.correlativo || ''), dr: dias, tipo: o.tipoLogistica === 'renta' ? 'renta' : 'entrega', vence: iso(v), retP: retP ? String(retP.correlativo || '') : '', rc: !!o.retiroCancelado } });
    });
    return out.sort(function(a, b){ return a.v - b.v; }).map(function(x){ return x.f; });
  }
  function publicar(){
    clearTimeout(tm); tm = null;
    if(sinPermiso || base === undefined || !sLog || !sEq || !sLog.exists() || !sEq.exists()) return;
    var F, k; try{ F = filas(leer(sLog, ['tipoLogistica', 'cerrado', 'estado', 'correlativo', 'diasRenta', 'inicioRenta', 'equipoId', 'equipoTxt', 'cliente', 'clienteOrden', 'clienteNombre', 'retiroCancelado']),
      leer(sEq, ['id', 'codigo', 'cliente', 'ubicacion'])); k = canon(F); }catch(e){ return; }
    if(k === base || (k === mio && Date.now() - cuando < 600000)) return;   // ya está igual, o ya la mandé hace poco
    mio = k; cuando = Date.now();
    window._fbDB.ref(RUTA).update({ filas: F.length ? F : { vacio: false }, act: Date.now() }).catch(function(e){
      if(/permission/i.test(String(e && (e.code || e.message)))) sinPermiso = true; else mio = null; });
  }
  // cada teléfono espera un rato distinto: el primero la renueva y los demás ya la encuentran al día
  function pronto(){ clearTimeout(tm); tm = setTimeout(publicar, 1200 + Math.random() * 3000); }
  window._rentasMT = { filas: filas, canon: canon, publicar: publicar };
  (function arrancar(){
    if(!window._fbDB || !window._fbReady || window._equiposFBok === false){ setTimeout(arrancar, 1500); return; }
    setTimeout(function(){   // cuando la app ya escucha estas mismas rutas: se reutiliza lo que ya bajó
      var nada = function(){};
      window._fbDB.ref('montasa/logistica').on('value', function(s){ sLog = s; pronto(); }, nada);
      window._fbDB.ref('montasa/equipos').on('value', function(s){ sEq = s; pronto(); }, nada);
      window._fbDB.ref(RUTA).on('value', function(s){ var v = s.val(), F = v && v.filas; base = v ? canon(Array.isArray(F) ? F : Object.keys(F || {}).map(function(k){ return F[k]; })) : null; pronto(); }, nada);
    }, 4000);
  })();
  document.addEventListener('visibilitychange', function(){ if(document.hidden && tm) publicar(); });   // si cierran la app justo después de cerrar la orden
})();
