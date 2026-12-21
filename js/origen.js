/* Por dónde llegó el cliente (20/12/2026): Instagram, Facebook, Google, WhatsApp, un QR… Viaja con cada pedido y queda
   en la hoja, en «Origen» y «Origen detalle», para saber qué canal vende y no solo cuál trae visitas.
   - Vale el último canal conocido: una entrada directa no pisa al Instagram de hace unos días (tope: DIAS).
   - No identifica a nadie: guarda el canal, la campaña y la página de entrada.
   - Si no aceptó las cookies dura lo que la visita (sessionStorage); si aceptó, DIAS días (localStorage).
   Lo cargan index.html, galeria/, eventos/, e/, fotos/ y galeria/compartir/. En las páginas que saltan solas tiene que
   ir ANTES del salto: después, el navegador dice que la persona viene de nuestra propia página. */
(function () {
  'use strict';
  var CLAVE = 'tf_origen', DIAS = 30, DIA = 86400000;

  function leer(caja) {
    try {
      var o = JSON.parse(window[caja].getItem(CLAVE) || 'null');
      return o && o.canal && Date.now() - o.t < DIAS * DIA ? o : null;
    } catch (e) { return null; }
  }
  function guardar(caja, o) { try { window[caja].setItem(CLAVE, JSON.stringify(o)); } catch (e) { /* navegación privada */ } }
  function acepto() { try { return localStorage.getItem('tf_cookies') === 'ok'; } catch (e) { return false; } }
  function rechazo() { try { return localStorage.getItem('tf_cookies') === 'no'; } catch (e) { return false; } }

  var FUENTES = { instagram: 'Instagram', ig: 'Instagram', facebook: 'Facebook', fb: 'Facebook', whatsapp: 'WhatsApp', wa: 'WhatsApp',
    google: 'Google', qr: 'QR', 'recuerdo-escolar': 'Recuerdo Escolar' };

  function canalDeHost(h) {
    if (/(^|\.)instagram\.com$/.test(h)) return 'Instagram';
    if (/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/.test(h) || h === 'com.facebook.katana') return 'Facebook';
    if (/(^|\.)(whatsapp\.com|wa\.me)$/.test(h) || /^com\.whatsapp/.test(h)) return 'WhatsApp';
    if (/^(www\.)?google\.(com|[a-z]{2,3})(\.[a-z]{2})?$/.test(h) || /^com\.google\.android\.(googlequicksearchbox|gm)$/.test(h)) return 'Google';
    if (/(^|\.)(bing\.com|duckduckgo\.com|yahoo\.com|ecosia\.org|search\.brave\.com)$/.test(h)) return 'Otro buscador';
    if (/(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|claude\.ai|copilot\.microsoft\.com)$/.test(h)) return 'Asistente de IA';
    return 'Otra web';
  }

  /* Función pura (se prueba sola): recibe la dirección, el referrer y el navegador, y dice de dónde viene.
     null = se movió adentro de nuestra web. */
  function detectar(url, ref, ua) {
    var u = new URL(url), q = u.searchParams, r = null, canal = '', partes = [];
    try { r = ref ? new URL(ref) : null; } catch (e) { r = null; }
    var hostRef = r ? r.hostname.toLowerCase() : '';
    var interno = !!hostRef && hostRef.replace(/^www\./, '') === u.hostname.toLowerCase().replace(/^www\./, '');
    var enApp = /Instagram/.test(ua) ? 'Instagram' : /FBAN|FBAV|FB_IAB/.test(ua) ? 'Facebook' : '';
    var fuente = (q.get('utm_source') || '').toLowerCase().trim();
    if (fuente) {
      canal = FUENTES[fuente] || fuente;
      partes = [q.get('utm_medium'), q.get('utm_campaign'), q.get('utm_content')].filter(Boolean);
    } else if (q.get('gclid')) { canal = 'Google'; partes = ['anuncio']; }
    else if (r && !interno) {
      canal = canalDeHost(hostRef);
      if (canal === 'Otra web' || canal === 'Otro buscador' || canal === 'Asistente de IA') partes = [hostRef];
    } else if (enApp) canal = enApp;
    else if (q.get('fbclid')) canal = 'Facebook o Instagram';
    else if (interno) return null;
    else canal = 'Directo';
    return { canal: canal.slice(0, 40), detalle: partes.concat('entró por ' + u.pathname).join(' · ').slice(0, 150) };
  }

  function anotar() {
    var nuevo = detectar(location.href, document.referrer, navigator.userAgent || '');
    var enVisita = leer('sessionStorage');
    if (rechazo()) { try { localStorage.removeItem(CLAVE); } catch (e) { /* navegación privada */ } }
    var previo = enVisita || leer('localStorage');
    // Recargar la página, o volver con las mismas etiquetas, no es otra llegada.
    var mismo = !!(nuevo && enVisita && nuevo.canal === enVisita.canal);
    var pisa = nuevo && !mismo && (nuevo.canal !== 'Directo' || !previo);
    var queda = pisa ? { canal: nuevo.canal, detalle: nuevo.detalle, t: Date.now() } : previo;
    if (queda) guardar('sessionStorage', queda);
    if (queda && acepto()) guardar('localStorage', queda);
  }

  /* Lo que viaja en el pedido. «Sin dato» no es «Directo»: es que no pudimos saberlo. */
  window.origenDelPedido = function () {
    try {
      var o = leer('sessionStorage') || leer('localStorage') || enMemoria;
      if (!o) return { canal: 'Sin dato', detalle: '' };
      if (acepto()) guardar('localStorage', o);
      var dias = Math.floor((Date.now() - o.t) / DIA);
      return { canal: o.canal, detalle: o.detalle + (dias > 0 ? ' · hace ' + dias + (dias === 1 ? ' día' : ' días') : '') };
    } catch (e) { return { canal: 'Sin dato', detalle: '' }; }
  };
  window.detectarOrigen = detectar;

  // Si el navegador no deja guardar nada, al menos sirve para esta página.
  var enMemoria = null;
  try {
    var d = detectar(location.href, document.referrer, navigator.userAgent || '');
    if (d) enMemoria = { canal: d.canal, detalle: d.detalle, t: Date.now() };
    anotar();
  } catch (e) { /* el origen nunca puede romper la página */ }
})();
