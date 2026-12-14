/* Radio Azote — cargador dinámico de episodios desde el RSS de Anchor.
   Los episodios se leen en el navegador en cada visita, así que los nuevos
   programas aparecen solos sin editar la web. */
(function () {
  'use strict';

  var FEED_URL = 'https://anchor.fm/s/11015e1c0/podcast/rss';
  var PROXY_URL = 'https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(FEED_URL);
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
               'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function textoPadre(el, tag) {
    var lista = el.getElementsByTagName(tag);
    return lista.length ? lista[0].textContent.trim() : '';
  }

  function attrPadre(el, tag, attr) {
    var lista = el.getElementsByTagName(tag);
    return lista.length ? lista[0].getAttribute(attr) : '';
  }

  function fechaEs(d) {
    if (isNaN(d.getTime())) return '';
    return d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear();
  }

  function duracion(minStr) {
    // formatos posibles: "00:58:00", "58:00", "3500" (segundos) o "0:58:12"
    if (!minStr) return '';
    var partes = minStr.split(':').map(parseFloat);
    var totalSeg = 0;
    if (partes.length === 3) totalSeg = partes[0] * 3600 + partes[1] * 60 + partes[2];
    else if (partes.length === 2) totalSeg = partes[0] * 60 + partes[1];
    else totalSeg = partes[0];
    var min = Math.round(totalSeg / 60);
    if (min >= 60) {
      var h = Math.floor(min / 60), m = min % 60;
      return m ? (h + ' h ' + m + ' min') : (h + ' h');
    }
    return min + ' min';
  }

  function limpiaDesc(html) {
    var txt = String(html).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    txt = txt.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#\d+;/g, '');
    if (txt.length > 190) txt = txt.slice(0, 187).replace(/\s\S*$/, '') + '…';
    return txt;
  }

  function parsearXml(xmlText) {
    var doc = new DOMParser().parseFromString(xmlText, 'text/xml');
    var items = doc.getElementsByTagName('item');
    var eps = [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var titulo = textoPadre(it, 'title');
      var desc = textoPadre(it, 'description');
      var link = textoPadre(it, 'link');
      var pub = textoPadre(it, 'pubDate');
      var dur = textoPadre(it, 'itunes:duration');
      var cover = attrPadre(it, 'itunes:image', 'href');
      var audio = attrPadre(it, 'enclosure', 'url');
      if (!titulo) continue;
      eps.push({
        titulo: titulo,
        desc: limpiaDesc(desc),
        link: link || 'https://open.spotify.com/show/5dIwLpUdkXYRwtLYkbFjW8',
        audio: audio,
        fecha: fechaEs(new Date(pub)),
        duracion: duracion(dur),
        portada: cover
      });
    }
    return eps;
  }

  function parsearJson(data) {
    var items = data.items || [];
    var eps = [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var dur = '';
      if (it.duration) {
        var partes = String(it.duration).split(':').map(parseFloat);
        var seg = 0;
        if (partes.length === 3) seg = partes[0] * 3600 + partes[1] * 60 + partes[2];
        else if (partes.length === 2) seg = partes[0] * 60 + partes[1];
        else seg = partes[0];
        var min = Math.round(seg / 60);
        dur = min >= 60 ? Math.floor(min / 60) + ' h ' + (min % 60 ? (min % 60) + ' min' : '') : min + ' min';
        dur = dur.trim();
      }
      eps.push({
        titulo: it.title || '',
        desc: limpiaDesc(it.description || ''),
        link: it.link || 'https://open.spotify.com/show/5dIwLpUdkXYRwtLYkbFjW8',
        audio: it.enclosureLink || '',
        fecha: fechaEs(new Date(it.pubDate)),
        duracion: dur,
        portada: it.thumbnail || ''
      });
    }
    return eps;
  }

  function tarjetaHtml(ep) {
    var img = ep.portada
      ? '<img src="' + esc(ep.portada) + '" alt="Portada de ' + esc(ep.titulo) + '" loading="lazy">'
      : '<div class="ep-sin-portada"><span class="icon-music"></span></div>';
    var meta = [ep.fecha, ep.duracion].filter(Boolean).join(' · ');
    return '<article class="ep-card">' +
      img +
      '<div class="ep-body">' +
      (meta ? '<p class="ep-meta">' + esc(meta) + '</p>' : '') +
      '<h3 class="ep-title"><a href="' + esc(ep.link) + '" target="_blank" rel="noopener">' + esc(ep.titulo) + '</a></h3>' +
      (ep.desc ? '<p class="ep-desc">' + esc(ep.desc) + '</p>' : '') +
      '<a class="ep-escuchar" href="' + esc(ep.audio || ep.link) + '" target="_blank" rel="noopener">' +
      '<span class="icon-play-circle-o"></span> Escuchar</a>' +
      '</div></article>';
  }

  function renderTarjetas(contId, eps) {
    var cont = document.getElementById(contId);
    if (!cont) return;
    var html = '';
    for (var i = 0; i < eps.length; i++) {
      html += '<div class="col-md-4 col-sm-12 mb-4">' + tarjetaHtml(eps[i]) + '</div>';
    }
    cont.innerHTML = html;
  }

  function renderFooter(contId, eps) {
    var cont = document.getElementById(contId);
    if (!cont) return;
    var html = '';
    for (var i = 0; i < Math.min(eps.length, 5); i++) {
      html += '<li><a href="' + esc(eps[i].link) + '" target="_blank" rel="noopener">' + esc(eps[i].titulo) + '</a></li>';
    }
    cont.innerHTML = html;
  }

  function aviso(contId, mensaje) {
    var cont = document.getElementById(contId);
    if (!cont) return;
    cont.innerHTML = '<div class="col-md-12"><div class="ep-aviso">' + mensaje + '</div></div>';
  }

  function cargar(callback, onError) {
    // 1º intento: feed directo de Anchor
    fetch(FEED_URL)
      .then(function (r) { if (!r.ok) throw new Error('feed ' + r.status); return r.text(); })
      .then(function (txt) { callback(parsearXml(txt)); })
      .catch(function () {
        // 2º intento: vía rss2json (evita bloqueos CORS)
        fetch(PROXY_URL)
          .then(function (r) { if (!r.ok) throw new Error('proxy ' + r.status); return r.json(); })
          .then(function (data) { callback(parsearJson(data)); })
          .catch(onError);
      });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var hayUltimos = document.getElementById('ep-ultimos');
    var hayTodos = document.getElementById('ep-todos');
    var hayFooter = document.getElementById('ep-footer');
    if (!hayUltimos && !hayTodos && !hayFooter) return;

    // estado de carga
    if (hayTodos) aviso('ep-todos', 'Cargando episodios…');
    if (hayUltimos) aviso('ep-ultimos', 'Cargando últimos episodios…');

    var mensajeError = 'No hemos podido cargar la lista en este momento. ' +
      '<a href="https://open.spotify.com/show/5dIwLpUdkXYRwtLYkbFjW8" target="_blank" rel="noopener">Escúchala directamente en Spotify</a>.';

    cargar(function (eps) {
      if (hayUltimos) renderTarjetas('ep-ultimos', eps.slice(0, 3));
      if (hayFooter) renderFooter('ep-footer', eps);
      if (hayTodos) renderTarjetas('ep-todos', eps);
      var n = document.getElementById('ep-contador');
      if (n) n.textContent = eps.length + ' episodios publicados';
    }, function () {
      aviso('ep-ultimos', mensajeError);
      aviso('ep-todos', mensajeError);
    });
  });
})();
