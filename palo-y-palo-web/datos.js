/* Palo & Palo: lee el contenido de la hoja de Google y lo prepara para cada página.
   La hoja tiene que estar compartida como "Cualquier persona con el enlace: lector". */
(function () {
  var HOJA = '1Z_tgsG3-QAZlJvc4650Pv5DgHG26Y5FY7lctHCXZgU0';
  var COPIA = 'pyp-contenido-' + HOJA;
  var DURACION_MIN = 60; // si la materia no indica cuánto dura la clase
  var DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  var DIAS_LARGOS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var COLOR = { VIDEO: ['#1D3623', '#F2E9D8'], PDF: ['#EAD5BE', '#111'], PPT: ['#D9E2C8', '#111'], DOC: ['#D9E2C8', '#111'], LINK: ['#E3D6B8', '#111'] };

  // Columnas que la web necesita en cada pestaña (sin tildes ni mayúsculas).
  // Son opcionales: "duracion (min)" en Materias y "contenidos" en Clases.
  var PESTANAS = {
    Materias: ['codigo', 'materia', 'descripcion', 'docente', 'dias y hora', 'total de clases', 'link en vivo'],
    Clases: ['codigo', 'clase', 'fecha', 'hora', 'tema', 'link en vivo'],
    Materiales: ['codigo', 'clase', 'tipo', 'nombre', 'link'],
    Docentes: ['nombre', 'especialidad', 'presentacion', 'horario de consultas', 'whatsapp', 'link de la foto'],
    Entregas: ['codigo', 'clase', 'entrega', 'fecha limite', 'link'],
    Feriados: ['fecha', 'motivo']
  };

  function simple(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' '); }

  // ---------- Lectura de la hoja ----------
  function leerPestana(nombre) {
    return new Promise(function (ok, mal) {
      var fn = 'pyp_' + nombre + '_' + Math.random().toString(36).slice(2);
      var s = document.createElement('script');
      var fin = function (error, valor) {
        clearTimeout(reloj); s.remove();
        window[fn] = function () {}; // por si la respuesta llega tarde
        error ? mal(error) : ok(valor);
      };
      var reloj = setTimeout(function () { fin(new Error('La hoja no respondió: ' + nombre)); }, 15000);
      window[fn] = function (r) {
        try { fin(null, filas(nombre, r)); } catch (e) { fin(e); }
      };
      s.onerror = function () { fin(new Error('No se pudo abrir la hoja: ' + nombre)); };
      s.src = 'https://docs.google.com/spreadsheets/d/' + HOJA + '/gviz/tq?headers=1&sheet=' + encodeURIComponent(nombre) +
        '&tqx=' + encodeURIComponent('out:json;responseHandler:' + fn) + '&_=' + Date.now();
      document.head.appendChild(s);
    });
  }

  function filas(nombre, r) {
    if (!r || r.status === 'error' || !r.table) throw new Error('Google no devolvió la pestaña ' + nombre);
    var titulos = r.table.cols.map(function (c) { return simple(c.label); });
    // Si la pestaña no existe, Google devuelve la primera sin avisar. Por eso se revisan los títulos.
    PESTANAS[nombre].forEach(function (t) {
      if (titulos.indexOf(t) < 0) throw new Error('En la pestaña ' + nombre + ' falta la columna "' + t + '"');
    });
    return r.table.rows.map(function (f) {
      var o = {};
      titulos.forEach(function (t, i) {
        var c = f.c && f.c[i], v = c ? c.v : null;
        if (typeof v === 'string' && /^Date\(/.test(v)) {
          var p = v.slice(5, -1).split(',').map(Number);
          v = t === 'hora' ? p[3] + ':' + ('0' + (p[4] || 0)).slice(-2) : p[2] + '/' + (p[1] + 1) + '/' + p[0];
        } else if (Array.isArray(v)) v = v[0] + ':' + ('0' + v[1]).slice(-2);
        o[t] = v == null ? '' : String(v).trim();
      });
      return o;
    }).filter(function (o) { return PESTANAS[nombre].some(function (t) { return o[t]; }); });
  }

  // ---------- Valores ----------
  function fecha(s, hora) {
    var m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2}|\d{4})$/.exec(s || '');
    if (!m) return null;
    var h = /^(\d{1,2})[:.](\d{2})/.exec(hora || '');
    var a = +m[3] < 100 ? 2000 + +m[3] : +m[3];
    var d = new Date(a, m[2] - 1, +m[1], h ? +h[1] : 0, h ? +h[2] : 0);
    return d.getMonth() === m[2] - 1 && d.getDate() === +m[1] ? d : null;
  }
  function link(s) {
    if (!s) return '';
    if (!/^[a-z][a-z0-9+.\-]*:/i.test(s) && /^[^\s\/]+\.[^\s]+$/.test(s)) s = 'https://' + s;
    return /^https?:\/\//i.test(s) ? s : '';
  }
  function foto(s) {
    s = link(s);
    var d = /drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?.*?id=)([\w\-]+)/.exec(s);
    return d ? 'https://drive.google.com/thumbnail?id=' + d[1] + '&sz=w400' : s;
  }
  function dia(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function mismoDia(a, b) { return +dia(a) === +dia(b); }
  function corta(d) { return d.getDate() + ' ' + MESES[d.getMonth()].slice(0, 3); }
  function conDia(d) { return DIAS[d.getDay()] + ' ' + corta(d); }
  function hhmm(d) { return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function cuantos(n, uno, varios) { return n + ' ' + (n === 1 ? uno : varios); }
  function donde(url) {
    if (!url) return 'Link pendiente';
    if (/youtu\.?be/.test(url)) return 'YouTube';
    if (/forms\.(google|gle)|docs\.google\.com\/forms/.test(url)) return 'Google Forms';
    if (/(drive|docs)\.google\.com/.test(url)) return 'Google Drive';
    return url.replace(/^https?:\/\/(www\.)?/i, '').split('/')[0];
  }

  // ---------- Armado del contenido ----------
  function armar(h, ahora) {
    var porCodigo = {};
    var materias = h.Materias.filter(function (m) { return m.codigo; }).map(function (m) {
      var o = {
        codigo: m.codigo, sigla: m.codigo, nombre: m.materia || m.codigo, descripcion: m.descripcion, docente: m.docente,
        dias: m['dias y hora'] || 'Horario por confirmar', duracion: parseInt(m['duracion (min)'], 10) || DURACION_MIN, total: parseInt(m['total de clases'], 10) || 0, vivo: link(m['link en vivo']),
        href: 'materia.html?m=' + encodeURIComponent(m.codigo), clases: []
      };
      porCodigo[simple(m.codigo)] = o;
      return o;
    });

    h.Clases.forEach(function (c) {
      var m = porCodigo[simple(c.codigo)];
      if (!m || !c.clase) return;
      var d = fecha(c.fecha, c.hora), conHora = /^\d{1,2}[:.]\d{2}/.test(c.hora);
      m.clases.push({
        n: c.clase, tema: c.tema || 'Tema por confirmar', contenidos: c.contenidos || '', cuando: d, hora: d && conHora ? hhmm(d) : '',
        fin: d ? (conHora ? new Date(+d + m.duracion * 60000) : new Date(+dia(d) + 864e5)) : null,
        vivo: link(c['link en vivo']) || m.vivo, materia: m, materiales: []
      });
    });

    var nuevos = [];
    h.Materiales.forEach(function (x) {
      var m = porCodigo[simple(x.codigo)];
      if (!m) return;
      var k = m.clases.filter(function (c) { return simple(c.n) === simple(x.clase); })[0];
      if (!k) return;
      var tipo = x.tipo.toUpperCase() || 'LINK', col = COLOR[tipo] || COLOR.LINK, url = link(x.link);
      var mat = { tipo: tipo, nombre: x.nombre || 'Material', donde: donde(url), url: url, conLink: !!url, sinLink: !url, bg: col[0], fg: col[1] };
      k.materiales.push(mat);
      if (url) nuevos.push({ tipo: tipo, nombre: mat.nombre, donde: m.nombre + ' · Clase ' + k.n, href: m.href + '&c=' + encodeURIComponent(k.n) + '#materiales' });
    });

    var todas = [];
    materias.forEach(function (m) {
      m.clases.sort(function (a, b) { return a.cuando && b.cuando ? a.cuando - b.cuando : (parseFloat(a.n) || 0) - (parseFloat(b.n) || 0); });
      var dadas = 0, mats = 0, prox = null;
      m.clases.forEach(function (c) {
        c.pasada = !!(c.fin && c.fin <= ahora);
        c.grabada = c.materiales.some(function (x) { return x.tipo === 'VIDEO' && x.conLink; });
        if (c.pasada) dadas++; else if (!prox && c.cuando) prox = c;
        c.listos = c.materiales.filter(function (x) { return x.conLink; }).length;
        mats += c.listos;
        todas.push(c);
      });
      m.proxima = prox;
      if (prox) prox.proxima = true;
      m.total = Math.max(m.total, m.clases.length);
      m.dadas = dadas;
      m.pct = m.total ? Math.round(dadas / m.total * 100) + '%' : '0%';
      m.avance = dadas + ' de ' + cuantos(m.total, 'clase', 'clases');
      m.disponibles = mats;
      m.materiales = cuantos(mats, 'material', 'materiales');
    });

    var entregas = h.Entregas.map(function (e) {
      var m = porCodigo[simple(e.codigo)], d = fecha(e['fecha limite']);
      if (!m || !d || dia(d) < dia(ahora)) return null;
      var url = link(e.link);
      return { cuando: d, nombre: e.entrega || 'Entrega', materia: m.nombre + (e.clase ? ' · Clase ' + e.clase : ''), clase: e.clase, corto: m.nombre, fecha: conDia(d), url: url, conLink: !!url };
    }).filter(Boolean).sort(function (a, b) { return a.cuando - b.cuando; });

    var feriados = h.Feriados.map(function (f) { return { cuando: fecha(f.fecha), motivo: f.motivo || 'Feriado' }; }).filter(function (f) { return f.cuando; });

    var proximas = todas.filter(function (c) { return c.cuando && !c.pasada; }).sort(function (a, b) { return a.cuando - b.cuando; });

    // Lo que pasa desde hoy y durante los 6 días siguientes
    var hoy = dia(ahora), limite = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 7), semana = [];
    var entra = function (d) { return d >= hoy && d < limite; };
    var item = function (d, titulo, detalle, estado, bg) { semana.push({ cuando: d, dia: DIAS[d.getDay()], num: d.getDate(), titulo: titulo, detalle: detalle, estado: estado, bg: bg }); };
    proximas.forEach(function (c) { if (entra(c.cuando)) item(c.cuando, c.materia.nombre + ' · Clase ' + c.n, c.hora ? 'En vivo a las ' + c.hora : 'Hora por confirmar', 'En vivo', '#809D71'); });
    entregas.forEach(function (e) { if (entra(e.cuando)) item(e.cuando, e.corto + ' · ' + e.nombre, e.clase ? 'Entrega de la clase ' + e.clase : 'Fecha límite', 'Entrega', '#E3D6B8'); });
    feriados.forEach(function (f) { if (entra(f.cuando)) item(f.cuando, 'Sin clases', f.motivo, 'Libre', '#E8DFCC'); });
    semana.sort(function (a, b) { return a.cuando - b.cuando; });

    var docentes = h.Docentes.filter(function (d) { return d.nombre; }).map(function (d) {
      var suyas = materias.filter(function (m) { return simple(m.docente) === simple(d.nombre); });
      var tel = d.whatsapp.replace(/\D/g, ''), img = foto(d['link de la foto']);
      return {
        nombre: d.nombre, especialidad: d.especialidad, presentacion: d.presentacion, consultas: d['horario de consultas'] || 'Por confirmar',
        materias: suyas, dias: suyas.map(function (m) { return m.dias; }).join(' / ') || 'Horario por confirmar',
        href: suyas.length ? suyas[0].href : 'index.html', whatsapp: tel ? 'https://wa.me/' + tel : '', conWhatsapp: !!tel,
        foto: img, conFoto: !!img, sinFoto: !img
      };
    });

    return { materias: materias, porCodigo: porCodigo, proxima: proximas[0] || null, semana: semana, nuevos: nuevos.slice(-4).reverse(), entregas: entregas, feriados: feriados, docentes: docentes };
  }

  // ---------- Lo que usan las páginas ----------
  var P = window.PYP = {
    hoja: 'https://docs.google.com/spreadsheets/d/' + HOJA + '/edit',
    MESES: MESES, corta: corta, conDia: conDia, mismoDia: mismoDia, cuantos: cuantos,
    ahora: function () { return new Date(); },
    hoyLargo: function () { var d = P.ahora(); return DIAS_LARGOS[d.getDay()] + ' ' + d.getDate() + ' de ' + MESES[d.getMonth()]; },
    // "Hoy · 18:00", "Mañana · 18:00" o "Mar 22 dic · 18:00"
    cuando: function (c) {
      var a = P.ahora(), man = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 1);
      return (mismoDia(c.cuando, a) ? 'Hoy' : mismoDia(c.cuando, man) ? 'Mañana' : conDia(c.cuando)) + (c.hora ? ' · ' + c.hora : '');
    },
    /* Une una página con la hoja: muestra al instante la última copia guardada y la cambia cuando llega la nueva.
       Deja en el estado: datos, cargando, error. */
    conectar: function (comp) {
      var guardada = null;
      try { guardada = JSON.parse(localStorage.getItem(COPIA)); } catch (e) {}
      var preparar = function (h) { try { return h ? armar(h, P.ahora()) : null; } catch (e) { return null; } };
      comp.state.datos = preparar(guardada);
      comp.state.cargando = !comp.state.datos;
      comp.state.error = false;
      var nombres = Object.keys(PESTANAS);
      Promise.all(nombres.map(leerPestana)).then(function (r) {
        var h = {};
        nombres.forEach(function (n, i) { h[n] = r[i]; });
        var datos = armar(h, P.ahora()), primera = !comp.state.datos;
        try { localStorage.setItem(COPIA, JSON.stringify(h)); } catch (e) {}
        if (!primera && JSON.stringify(guardada) === JSON.stringify(h)) return;
        comp.setState({ datos: datos, cargando: false, error: false });
        if (primera && location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
      }).catch(function (e) {
        console.error('Palo & Palo:', e.message);
        if (!comp.state.datos) comp.setState({ cargando: false, error: true });
      });
    },
    // Valores comunes a todas las páginas
    base: function (comp) { var s = comp.state; return { listo: !!s.datos, cargando: s.cargando, error: s.error }; }
  };
})();
