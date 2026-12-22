/* =========================================================
   SCRIPT DE LA TIENDA (trelewflash.com.ar)
   Hasta el 09/12/2026 iba dentro de index.html. Va aparte y con `defer` para que
   el navegador dibuje la portada antes de leer estas ~8.000 líneas (en el celular
   el cartel grande tardaba ~4 s en verse aunque la imagen ya hubiera llegado).
   Corre cuando terminó de leerse todo el HTML, antes de DOMContentLoaded.
   SI SE TOCA ESTE ARCHIVO, SUBIR EL ?v= DE SU <script> EN index.html: si no, los
   navegadores pueden seguir con el anterior hasta 10 minutos.
   ========================================================= */
/* =========================================================
   1) MODELO DE DATOS  (fácil de portar a Python/Streamlit)
   ========================================================= */
const TELEFONO_WA = "5492804696961";

/* ⚙️ DATOS PARA TRANSFERIR — PUNTO ÚNICO DE CONFIGURACIÓN
   Se muestran en el cartel que aparece al terminar el pedido. Si alguna vez
   cambia la cuenta, se edita SOLO acá: el cartel se arma solo. */
const DATOS_TRANSFERENCIA = [
    { etiqueta: "Alias",   valor: "trelewflash" },
    { etiqueta: "Titular", valor: "Roberto Fabricio Gacitua", sinCopiar: true },
    { etiqueta: "CBU",     valor: "3840200500000040430508" }
];
/* ⚙️ DÓNDE ESTAMOS — PUNTO ÚNICO DE CONFIGURACIÓN
   Alimenta toda la pantalla "Dónde estamos y envíos": el texto, el mapa
   incrustado y el botón "Cómo llegar". Si el local se muda, se edita SOLO acá.

   ⚠️ mapaBusqueda es lo que Google Maps va a buscar. Lo más exacto es pegar
   las coordenadas del local ("-43.248,-65.305"): la dirección escrita a veces
   cae media cuadra corrida. Para sacarlas: en Google Maps, clic derecho sobre
   el local → el primer renglón del menú son las coordenadas, se copian solas. */
const LOCAL = {
    direccion:    "Belgrano 386",
    ciudad:       "U9100 Trelew, Chubut",
    horarios:     "De lunes a sábados de 8 a 20:30 h",
    mapaBusqueda: "PMWV+W5 Trelew, Chubut",
    zoom:         17,
    /* Las mismas coordenadas del plus code de arriba, para el pin del local en
       el mapa de cobertura (ese mapa no entiende de códigos, solo de números). */
    lat: -43.2527, lng: -65.3071
};

/* ⚙️ A DÓNDE ENVIAMOS — PUNTO ÚNICO DE CONFIGURACIÓN
   De acá salen LAS DOS cosas: la lista de abajo y los pines verdes del mapa.
   Para sumar un pueblo se agrega al arreglo `pueblos` de su zona y listo:
   aparece en el texto Y en el mapa, que reencuadra solo para que entre.

   Las coordenadas están tomadas del buscador de OpenStreetMap. Para un pueblo
   nuevo: entrá a openstreetmap.org, buscalo, clic derecho sobre él →
   "Mostrar dirección"; los dos números que aparecen son lat y lng.

   ⚠️ FALTA COMPLETAR: empresa / dias / costo de cada pueblo (hoy están en "").
   Mientras estén vacíos, el desplegable de ese pueblo dice "a confirmar:
   escribinos por WhatsApp" en vez de mostrar un dato inventado.

   Cómo se completan, para escribir lo menos posible: lo que se pone en la ZONA
   vale para TODOS sus pueblos; en el pueblo se escribe solo lo que sea
   distinto. Ejemplo: si a todo el Valle va la misma empresa los mismos días y
   Gaiman es más barato, la empresa y los días van una vez en la zona y en
   Gaiman va únicamente su costo. */
const ZONAS_ENVIO = [
    { ic: "🏬", zona: "Retiro en el local",
      detalle: "Belgrano 386, Trelew. Sin costo: te avisamos por WhatsApp apenas está listo." },
    { ic: "🚐", zona: "Valle",
      empresa: "", dias: "", costo: "",
      pueblos: [
          { n: "Gaiman",      lat: -43.2915, lng: -65.4983, empresa: "", dias: "", costo: "" },
          { n: "Dolavon",     lat: -43.3081, lng: -65.7106, empresa: "", dias: "", costo: "" },
          { n: "28 de Julio", lat: -43.3907, lng: -65.8405, empresa: "", dias: "", costo: "" }
      ] },
    { ic: "🛣️", zona: "Meseta",
      empresa: "", dias: "", costo: "",
      pueblos: [
          { n: "Las Chapas",     lat: -43.6081, lng: -66.5352, empresa: "", dias: "", costo: "" },
          { n: "Las Plumas",     lat: -43.7217, lng: -67.2841, empresa: "", dias: "", costo: "" },
          { n: "Los Altares",    lat: -43.8829, lng: -68.4113, empresa: "", dias: "", costo: "" },
          { n: "Paso de Indios", lat: -43.8644, lng: -69.0466, empresa: "", dias: "", costo: "" }
      ] },
    { ic: "🌊", zona: "Costa y norte",
      empresa: "", dias: "", costo: "",
      pueblos: [
          { n: "Camarones",     lat: -44.7985, lng: -65.7104, empresa: "", dias: "", costo: "" },
          { n: "Sierra Grande", lat: -41.6054, lng: -65.3569, empresa: "", dias: "", costo: "" }
      ] }
];
/* ⚙️ PACKS DE FOTOS CON DESCUENTO — PUNTO ÚNICO DE CONFIGURACIÓN
   El descuento es por pagar con transferencia. Los precios NO se escriben acá:
   se calculan con el precio unitario que ya tiene el catálogo, así que si en la
   hoja sube el revelado, los packs suben solos y nunca quedan desfasados.

   `grupo` y `sku` son los del catálogo (grupo "medianos" del revelado). El
   nombre se usa de respaldo por si algún día se renombra un SKU en la hoja. */
const PACKS_FOTOS = {
    grupo: "medianos",
    medidas: [
        { sku: "REV-10X15-EST", nombre: "10x15 cm" },
        { sku: "REV-13X18-EST", nombre: "13x18 cm" },
        { sku: "REV-15X21-EST", nombre: "15x21 cm" }
    ],
    packs: [
        { cantidad: 20, off: 0.08 },
        { cantidad: 40, off: 0.15 }
    ]
};
/* Precio de una copia suelta, tal como está hoy en el catálogo. */
function precioUnitarioPack(med) {
    const grupo = CATALOGO_FOTOS[PACKS_FOTOS.grupo];
    const items = (grupo && grupo.items) || [];
    const item = items.find(i => i.sku === med.sku) || items.find(i => i.nombre === med.nombre);
    return item && item.precio ? item.precio : null;
}
/* Redondeo a $100 SIEMPRE PARA ABAJO: un pack no se ofrece en "$ 27.416", y
   redondeando hacia arriba el cartel diría "-8%" mientras se cobra un 7,9%.
   Para abajo, el descuento real nunca es menor que el que se promete. */
function precioPack(unitario, pack) {
    return Math.floor(unitario * pack.cantidad * (1 - pack.off) / 100) * 100;
}
let packElegido = null;
function renderPacks() {
    const cont = document.getElementById("packs-grid");
    if (!cont) return;
    cont.innerHTML = "";
    let algunPrecio = false;
    PACKS_FOTOS.medidas.forEach(med => {
        const unitario = precioUnitarioPack(med);
        if (!unitario) return;                 // esa medida no está publicada hoy
        algunPrecio = true;
        const bloque = document.createElement("div"); bloque.className = "pack-medida";
        const tit = document.createElement("div"); tit.className = "pack-titulo";
        tit.innerHTML = escHtml(med.nombre) +
            '<span class="pack-unit">' + formatear(unitario) + " c/u sueltas</span>";
        bloque.appendChild(tit);
        const par = document.createElement("div"); par.className = "pack-par";
        PACKS_FOTOS.packs.forEach(pack => {
            const lleno = unitario * pack.cantidad;
            const conDto = precioPack(unitario, pack);
            const btn = document.createElement("button");
            btn.type = "button"; btn.className = "btn-pack";
            btn.innerHTML =
                '<span class="pack-off">-' + Math.round(pack.off * 100) + '%</span>' +
                '<span class="pack-cant">' + pack.cantidad + ' fotos</span>' +
                '<span class="pack-antes">' + formatear(lleno) + '</span>' +
                '<span class="pack-precio">' + formatear(conDto) + '</span>';
            btn.setAttribute("aria-label",
                "Pack de " + pack.cantidad + " fotos de " + med.nombre + ", " + formatear(conDto));
            btn.onclick = () => elegirPack(med, pack, unitario, btn);
            par.appendChild(btn);
        });
        bloque.appendChild(par);
        cont.appendChild(bloque);
    });
    /* Sin catálogo cargado todavía no hay precios que mostrar: mejor un aviso
       breve que una grilla de botones vacíos. */
    if (!algunPrecio) cont.innerHTML = '<p style="margin:0;">Estamos actualizando los precios de los packs. Consultanos por WhatsApp.</p>';
    const det = document.getElementById("pack-detalle");
    if (det) { det.classList.add("oculto"); det.innerHTML = ""; }
    packElegido = null;
}
/* Si la hoja llega mientras alguien está mirando los packs, se redibujan con
   los precios nuevos en vez de dejar los del catálogo embebido. */
function refrescarPacksAbierto() {
    const p = document.getElementById("p-donde");
    if (p && !p.classList.contains("oculto")) renderPacks();
}
function elegirPack(med, pack, unitario, btn) {
    document.querySelectorAll(".btn-pack").forEach(b => b.classList.remove("activo"));
    btn.classList.add("activo");
    const lleno = unitario * pack.cantidad;
    const conDto = precioPack(unitario, pack);
    packElegido = { medida: med.nombre, cantidad: pack.cantidad, precio: conDto };

    const det = document.getElementById("pack-detalle");
    if (!det) return;
    det.innerHTML = "";
    const h = document.createElement("h4");
    h.textContent = "Pack de " + pack.cantidad + " fotos de " + med.nombre + " · " + formatear(conDto);
    const ahorro = document.createElement("p"); ahorro.className = "pack-ahorro";
    ahorro.textContent = "Ahorrás " + formatear(lleno - conDto) + " pagando por transferencia";
    det.appendChild(h); det.appendChild(ahorro);

    /* Los datos para transferir son los mismos del final del pedido: se arman
       con la misma función, así nunca dicen un CBU distinto. */
    const transf = document.createElement("div"); transf.className = "pack-transf";
    const tit = document.createElement("p"); tit.className = "pack-transf-tit";
    tit.textContent = "Datos para transferir";
    const filas = document.createElement("div"); filas.id = "pack-transf-filas";
    transf.appendChild(tit); transf.appendChild(filas);
    det.appendChild(transf);
    llenarDatosTransferencia("pack-transf-filas");

    const msg = "¡Hola! Quiero el pack de " + pack.cantidad + " fotos de " + med.nombre +
        " (" + formatear(conDto) + ", pagando por transferencia).";
    const wa = document.createElement("a");
    wa.className = "btn-agregar";
    wa.style.marginTop = "12px";
    wa.href = "https://wa.me/" + TELEFONO_WA + "?text=" + encodeURIComponent(msg);
    wa.target = "_blank"; wa.rel = "noopener noreferrer";
    wa.textContent = "🟢 Pedir este pack por WhatsApp";
    wa.onclick = () => medir("pack_pedido_wa", {
        medida: med.nombre, cantidad: pack.cantidad, value: conDto, currency: "ARS"
    });
    det.appendChild(wa);

    const aclara = document.createElement("p"); aclara.className = "pack-aclara";
    aclara.textContent = "El descuento del pack aplica pagando por transferencia. " +
        "Las fotos las coordinamos por WhatsApp: podés mandarlas ahí mismo o traerlas al local.";
    det.appendChild(aclara);

    det.classList.remove("oculto");
    det.scrollIntoView({ behavior: "smooth", block: "nearest" });
    medir("pack_elegido", { medida: med.nombre, cantidad: pack.cantidad, value: conDto, currency: "ARS" });
}

/* ⚙️ PROMO DE 30 FOTOS — PUNTO ÚNICO DE CONFIGURACIÓN
   Es la promo del flyer que circula por WhatsApp e Instagram, acá para tocar
   (pantalla p-promos). A diferencia de PACKS_FOTOS, los precios NO se calculan
   desde el catálogo: son los que están impresos en la pieza y tienen que decir
   exactamente lo mismo. Si sale un flyer nuevo, se cambian estos números (y el
   banner del carrusel, assets/promo-30fotos.webp).

   Cada opción: n (el numerito), medida, sku (con el que entra a la pestaña
   Items de la hoja), grupo (con cuál del simulador se ve el tamaño real), img
   (assets/promo-N.webp, el pilón de fotos recortado del flyer), cant, antes,
   ahora y color. El porcentaje de descuento y el precio
   por foto se calculan solos: no hay que tocarlos. */
const PROMOS = {
    /* Vacío = sin fecha de corte a la vista. Si la promo vence, poner acá el
       texto tal cual se quiere leer: "Válida hasta el 30 de septiembre". */
    vigencia: "",
    opciones: [
        { n: 1, medida: "Polaroid",  sku: "PROMO30-POL",   grupo: "polaroid", img: "promo-1", cant: 30, antes: 39000, ahora: 27000, color: "#e8497f" },
        { n: 2, medida: "10x15 cm",  sku: "PROMO30-10X15", grupo: "medianos", img: "promo-2", cant: 30, antes: 45000, ahora: 33000, color: "#0696a1" },
        { n: 3, medida: "13x18 cm",  sku: "PROMO30-13X18", grupo: "medianos", img: "promo-3", cant: 30, antes: 49000, ahora: 40000, color: "#fa7c0b" },
        { n: 4, medida: "15x21 cm",  sku: "PROMO30-15X21", grupo: "medianos", img: "promo-4", cant: 30, antes: 57000, ahora: 48000, color: "#733888" }
    ]
};
/* Redondeado hacia abajo, por lo mismo que los packs: el cartel nunca puede
   prometer un descuento más grande que el que se hace de verdad. */
function promoOff(op) { return Math.floor((op.antes - op.ahora) / op.antes * 100); }
function promoPorFoto(op) { return Math.round(op.ahora / op.cant); }

let promoIdx = null, promoCant = 1;
/* Las fotos que el cliente sube desde la promo. Se vacía recién cuando el ítem
   entra al carrito: si mira otra opción o se va a ver una medida, las suyas
   siguen ahí. */
let adjuntosPromo = [];
/* ── Copias por foto ──
   La promo se vende por COPIAS, no por fotos distintas: 30 copias pueden ser
   30 fotos una vez cada una, o 10 fotos tres veces cada una. Cada adjunto lleva
   su `copias` (1 de entrada) y la suma no puede pasarse del total comprado. */
function topeCopiasPromo() {
    const op = PROMOS.opciones[promoIdx];
    return op ? op.cant * promoCant : MAX_FOTOS_ITEM;
}
function copiasPromo() { return adjuntosPromo.reduce((s, f) => s + (f.copias || 1), 0); }
function copiasLibresPromo() { return topeCopiasPromo() - copiasPromo(); }
/* Cada foto nueva ocupa una copia: se pueden sumar tantas como copias queden. */
function topeFotosPromo() { return adjuntosPromo.length + Math.max(0, copiasLibresPromo()); }

/* Una copia más de esta foto. Sin lugar vuelve a 1: es la forma de bajarla sin
   meter un segundo botón en una miniatura de 54px. */
function masCopiasPromo(i) {
    const f = adjuntosPromo[i];
    if (!f) return;
    f.copias = copiasLibresPromo() > 0 ? (f.copias || 1) + 1 : 1;
    renderThumbs("thumbs-promo", adjuntosPromo, "promo");
    actualizarPromo();
}

/* Al bajar la cantidad de promos entran menos copias: se las saca a las fotos
   que más tienen, que es donde menos se nota. Si aun así sobran (más fotos que
   copias), lo avisa actualizarPromo() y agregarPromoAlCarrito() no deja seguir:
   sacar fotos del cliente por nuestra cuenta sería peor. */
function ajustarCopiasPromo() {
    let sobran = copiasPromo() - topeCopiasPromo();
    while (sobran > 0) {
        const f = adjuntosPromo.reduce((a, b) => ((b.copias || 1) > (a.copias || 1) ? b : a),
                                       adjuntosPromo[0]);
        if (!f || (f.copias || 1) <= 1) break;
        f.copias--; sobran--;
    }
}

/* Las tarjetas se arman una sola vez por visita a la pantalla. La elección no
   se conserva al salir: es una promo, no un pedido a medio hacer. */
function renderPromos() {
    const cont = document.getElementById("promo-grilla");
    if (!cont) return;
    cont.innerHTML = "";
    PROMOS.opciones.forEach((op, i) => {
        const b = document.createElement("button");
        b.type = "button"; b.className = "promo-op";
        b.style.setProperty("--pc", op.color);
        b.setAttribute("aria-pressed", "false");
        b.setAttribute("aria-label",
            op.cant + " fotos " + op.medida + ", " + formatear(op.ahora) +
            " en vez de " + formatear(op.antes));
        b.innerHTML =
            '<span class="op-num" aria-hidden="true">' + op.n + '</span>' +
            '<span class="op-off">-' + promoOff(op) + '%</span>' +
            '<span class="op-cant">' + op.cant + '</span>' +
            '<span class="op-fotos">FOTOS</span>' +
            '<span class="op-medida">' + escHtml(op.medida) + '</span>' +
            '<img class="op-img" src="assets/' + op.img + '.webp" alt="" loading="lazy" ' +
                 'onerror="this.onerror=null;this.src=\'assets/' + op.img + '.jpg\';">' +
            '<span class="op-antes"><b>Antes</b>' + formatear(op.antes) + '</span>' +
            '<span class="op-ahora">' + formatear(op.ahora) + '</span>' +
            '<span class="op-elegida">✓ Elegida</span>';
        b.onclick = () => elegirPromo(i);
        cont.appendChild(b);
    });
    promoIdx = null; promoCant = 1;
    const det = document.getElementById("promo-detalle");
    if (det) { det.classList.add("oculto"); det.innerHTML = ""; }
}

function elegirPromo(i) {
    const op = PROMOS.opciones[i];
    if (!op) return;
    promoIdx = i; promoCant = 1;
    document.querySelectorAll("#promo-grilla .promo-op").forEach((b, j) => {
        b.classList.toggle("activa", j === i);
        b.setAttribute("aria-pressed", j === i ? "true" : "false");
    });

    const det = document.getElementById("promo-detalle");
    if (!det) return;
    det.style.setProperty("--pc", op.color);
    det.innerHTML =
        '<h4>' + op.cant + ' fotos ' + escHtml(op.medida) + '</h4>' +
        '<p class="promo-ahorro">Ahorrás ' + formatear(op.antes - op.ahora) +
            ' (' + promoOff(op) + '% menos)</p>' +
        '<p class="promo-unit">Te queda a ' + formatear(promoPorFoto(op)) + ' cada foto, ' +
            'contra ' + formatear(Math.round(op.antes / op.cant)) + ' de antes.</p>' +
        '<div class="promo-pasos">' +
            '<span class="pasos-txt">¿Cuántas promos?</span>' +
            '<span class="pasos-ctrl">' +
                '<button type="button" id="promo-menos" onclick="cambiarCantPromo(-1)" aria-label="Una menos">−</button>' +
                '<span class="pasos-n" id="promo-n" aria-live="polite">1</span>' +
                '<button type="button" onclick="cambiarCantPromo(1)" aria-label="Una más">+</button>' +
            '</span>' +
        '</div>' +
        '<p class="promo-total">Total: <b id="promo-total">' + formatear(op.ahora) + '</b> ' +
            '<span id="promo-total-fotos">(' + op.cant + ' fotos)</span></p>' +
        '<div class="promo-fotos">' +
            '<p class="pf-tit">📷 Subí tus fotos ahora <span class="pf-cuenta" id="promo-fotos-cuenta"></span></p>' +
            '<label class="btn-tool">📷 Elegir fotos' +
                '<input type="file" accept="image/*" multiple style="display:none" onchange="adjuntarPromo(event)">' +
            '</label>' +
            '<div id="thumbs-promo" class="thumbs"></div>' +
            '<p class="pf-aviso oculto" id="promo-fotos-aviso"></p>' +
            '<p class="pf-nota">¿Querés dos o tres copias de la misma foto? Tocá el ' +
                '<b>×1</b> de la miniatura y va sumando (al llegar al tope vuelve a 1).<br>' +
                'Viajan con el pedido a nuestro Drive, no hace falta que las mandes por chat: ' +
                'subí las que tengas ahora y el resto lo coordinamos por WhatsApp.</p>' +
        '</div>' +
        '<button type="button" class="btn-agregar" id="promo-agregar" onclick="agregarPromoAlCarrito()">🛒 Agregar al carrito</button>' +
        '<a class="btn-tool promo-wa" id="promo-wa" href="#" target="_blank" rel="noopener noreferrer">🟢 Prefiero pedirla por WhatsApp</a>' +
        '<button type="button" class="btn-tool" onclick="verMedidaPromo()">📱 Ver cómo queda esta medida</button>' +
        '<p class="promo-aclara">Las ' + op.cant + ' copias son de la misma medida. ' +
            escHtml(PROMOS.vigencia) + '</p>';
    det.classList.remove("oculto");
    /* El panel se rehace entero al cambiar de opción: las fotos ya subidas
       siguen en adjuntosPromo, hay que volver a pintarlas. */
    renderThumbs("thumbs-promo", adjuntosPromo, "promo");
    actualizarPromo();
    det.scrollIntoView({ behavior: "smooth", block: "nearest" });
    medir("promo_elegida", {
        medida: op.medida, cantidad: op.cant, value: op.ahora, currency: "ARS"
    });
}

function cambiarCantPromo(delta) {
    /* Hasta 10: más que eso ya no es una promo suelta, conviene que lo hablen
       por WhatsApp. */
    promoCant = Math.min(10, Math.max(1, promoCant + delta));
    ajustarCopiasPromo();
    renderThumbs("thumbs-promo", adjuntosPromo, "promo");
    actualizarPromo();
}

/* Todo lo que depende de la cantidad, en un solo lugar: el número, el total,
   cuántas fotos son y el mensaje que se va a mandar. */
function actualizarPromo() {
    const op = PROMOS.opciones[promoIdx];
    if (!op) return;
    const total = op.ahora * promoCant, fotos = op.cant * promoCant;
    const n = document.getElementById("promo-n");
    if (n) n.textContent = promoCant;
    const menos = document.getElementById("promo-menos");
    if (menos) menos.disabled = promoCant <= 1;
    const t = document.getElementById("promo-total");
    if (t) t.textContent = formatear(total);
    const tf = document.getElementById("promo-total-fotos");
    if (tf) tf.textContent = "(" + fotos + " fotos)";

    /* El contador cuenta COPIAS, que es lo que se vende: "8 fotos · 30 de 30
       copias" le dice al cliente que ya completó la promo sin haber subido 30
       archivos distintos. */
    const nFotos = adjuntosPromo.length, copias = copiasPromo(), topeC = topeCopiasPromo();
    const cuenta = document.getElementById("promo-fotos-cuenta");
    if (cuenta) cuenta.textContent = nFotos
        ? "(" + nFotos + " foto" + (nFotos > 1 ? "s" : "") + " · " + copias + " de " + topeC + " copias)"
        : "(0 de " + topeC + " copias)";

    const aviso = document.getElementById("promo-fotos-aviso");
    if (aviso) {
        const sobran = copias - topeC;
        aviso.textContent = sobran > 0
            ? "⚠️ Te pasaste por " + sobran + " copia" + (sobran > 1 ? "s" : "") +
              ": sacá alguna foto o sumá otra promo."
            : "";
        aviso.classList.toggle("oculto", sobran <= 0);
    }

    /* El botón dice con cuántas fotos se va a agregar: es la única señal de que
       lo que subió está enganchado al ítem que entra al carrito. */
    const agregar = document.getElementById("promo-agregar");
    if (agregar) agregar.textContent = nFotos
        ? "🛒 Agregar al carrito con mis " + nFotos + " foto" + (nFotos > 1 ? "s" : "") +
          (copias !== nFotos ? " (" + copias + " copias)" : "")
        : "🛒 Agregar al carrito";

    const wa = document.getElementById("promo-wa");
    if (!wa) return;
    let msg = "¡Hola! Quiero la promo de " + op.cant + " fotos " + op.medida +
        " a " + formatear(op.ahora);
    if (promoCant > 1) msg += " × " + promoCant + " (total " + formatear(total) + ")";
    wa.href = "https://wa.me/" + TELEFONO_WA + "?text=" + encodeURIComponent(msg + ".");
    wa.onclick = () => medir("promo_pedida_wa", {
        medida: op.medida, cantidad: promoCant, fotos: fotos, value: total, currency: "ARS"
    });
}

/* La promo entra al carrito como un ítem más, y ahí está la gracia: el pedido
   se registra en la hoja y sus fotos se suben solas a la carpeta de Drive, sin
   que nadie tenga que pedírselas por chat después. Lo hace enviarPedido(). */
async function agregarPromoAlCarrito() {
    const op = PROMOS.opciones[promoIdx];
    if (!op) return;
    if (adjuntosPendientes()) return;
    flujo = "pedido";
    if (!conDatosCliente(agregarPromoAlCarrito)) return;

    const btn = document.getElementById("promo-agregar");
    const txt = btn ? btn.textContent : "";
    if (btn) { btn.disabled = true; btn.textContent = "⏳ Preparando tus fotos…"; }
    try {
        /* Primero la resolución que pide la medida impresa, después el recorte
           para que el pedido entre en el POST. En ese orden: no tiene sentido
           agrandar lo que enseguida hay que achicar, pero una foto que ya venía
           chica sí hay que subirla de resolución antes de medir el peso. */
        await asegurarResolucion(adjuntosPromo, ladoParaMedida(op.medida), "thumbs-promo", "promo");
        await ajustarFotosAlTope(adjuntosPromo, TOPE_FOTOS_PEDIDO - pesoFotosCarrito(),
                                 "thumbs-promo", "promo");
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = txt; }
    }

    if (copiasPromo() > topeCopiasPromo()) {
        alert("Asignaste más copias de las que entran en la promo.\n\n" +
              "Sacá alguna foto o sumá otra promo.");
        return;
    }

    /* El nombre lleva las copias adelante ("x3-verano.jpg"): así el taller lo ve
       en la carpeta de Drive sin tener que cruzar nada con la hoja. Se arma acá,
       sobre una copia del objeto, para no ensuciar el adjunto que el cliente
       sigue viendo en pantalla. */
    const fotos = adjuntosPromo.map(f => Object.assign({}, f, {
        name: ((f.copias || 1) > 1 ? "x" + f.copias + "-" : "") + (f.name || "foto.jpg")
    }));
    const copias = copiasPromo();
    carrito.push({
        id: Date.now() + Math.random(),
        tipo: "Promo",
        sku: op.sku || "", producto: "Promo " + op.cant + " fotos", variante: op.medida,
        cant: promoCant, precioUnit: op.ahora, mods: [],
        desc: "Promo " + op.cant + " fotos " + op.medida + " × " + promoCant,
        /* Sin la cantidad de copias adentro: eso ya lo dice `desc` ("× 2"), y
           acá quedaría viejo apenas el cliente cambie la cantidad en el
           carrito, que no rehace el detalle de este tipo de ítem. */
        /* Redactado en neutro: este mismo texto se lee en el carrito y, tal
           cual, adentro del mensaje que el cliente nos manda por WhatsApp. */
        detalle: fotos.length
            ? fotos.length + " foto(s) adjuntas · " + copias + " copia(s)"
            : "fotos a coordinar por WhatsApp",
        subtotal: op.ahora * promoCant,
        aCotizar: false,
        fotos: fotos
    });
    medir("agregar_al_carrito", {
        producto: "Promo " + op.cant + " fotos", variante: op.medida, cantidad: promoCant,
        /* value y currency, no "valor"/"moneda": son los nombres que GA4
           reconoce. Con los otros el importe llegaba como un dato suelto y
           este evento quedaba fuera del total de "agregar al carrito". */
        fotos_adjuntas: fotos.length, copias: copias, value: totalCarrito(), currency: "ARS"
    });

    /* Las fotos ya son del ítem: si el cliente agrega otra promo, arranca de
       cero en vez de mandar las mismas dos veces. */
    adjuntosPromo = [];
    renderThumbs("thumbs-promo", adjuntosPromo, "promo");
    actualizarPromo();
    actualizarBadges();
    avisoAgregado();
}

/* "¿Y de qué tamaño es?" se contesta mejor mirándolo: manda al simulador, que
   ya sabe mostrar la medida real contra la pared o contra el celular. */
function verMedidaPromo() {
    const op = PROMOS.opciones[promoIdx];
    if (!op) return;
    flujo = "pedido";
    medir("promo_ver_medida", { medida: op.medida });
    /* Los tamaños salen de la hoja: si todavía no llegó, se cae a la pantalla
       donde se eligen, que sabe esperar. */
    if (op.grupo && CATALOGO_FOTOS[op.grupo]) cargarSimulador(op.grupo);
    else mostrar("p-categorias");
}

function abrirPromos() {
    renderPromos();
    mostrar("p-promos");
}

/* El desplegable de un pueblo: empresa, días y costo. Cada dato se busca
   primero en el pueblo y, si ahí no está, se hereda de la zona. */
function datoEnvio(zona, pueblo, campo) {
    return (pueblo[campo] || zona[campo] || "").trim();
}
function desplegablePueblo(zona, pueblo) {
    const det = document.createElement("details");
    det.className = "pueblo";

    const res = document.createElement("summary");
    const punto = document.createElement("span"); punto.className = "pin-dot";
    const chev = document.createElement("span"); chev.className = "chevron";
    chev.textContent = "▶"; chev.setAttribute("aria-hidden", "true");
    res.appendChild(punto);
    res.appendChild(document.createTextNode(pueblo.n));
    res.appendChild(chev);
    det.appendChild(res);

    const cuerpo = document.createElement("div"); cuerpo.className = "pueblo-datos";
    [["🚚", "Empresa", "empresa"], ["📅", "Días", "dias"], ["💵", "Costo", "costo"]]
    .forEach(([emoji, etiqueta, campo]) => {
        const valor = datoEnvio(zona, pueblo, campo);
        const fila = document.createElement("div");
        /* Sin el dato cargado no se inventa nada: se dice que falta confirmarlo.
           Es preferible a que el cliente lea un precio que no es. */
        fila.className = "pueblo-dato" + (valor ? "" : " pendiente");
        const ic = document.createElement("span"); ic.className = "ic"; ic.textContent = emoji;
        const txt = document.createElement("span");
        const etq = document.createElement("b"); etq.textContent = etiqueta + ": ";
        txt.appendChild(etq);
        txt.appendChild(document.createTextNode(valor || "a confirmar, escribinos por WhatsApp"));
        fila.appendChild(ic); fila.appendChild(txt);
        cuerpo.appendChild(fila);
    });
    if (pueblo.nota) {
        const fila = document.createElement("div"); fila.className = "pueblo-dato";
        const ic = document.createElement("span"); ic.className = "ic"; ic.textContent = "ℹ️";
        const txt = document.createElement("span"); txt.textContent = pueblo.nota;
        fila.appendChild(ic); fila.appendChild(txt);
        cuerpo.appendChild(fila);
    }
    det.appendChild(cuerpo);

    /* Qué pueblo abre la gente dice a qué zona conviene mirarle los precios. */
    det.addEventListener("toggle", () => {
        if (det.open) medir("envio_pueblo_abierto", { pueblo: pueblo.n, zona: zona.zona });
    });
    return det;
}

/* "Gaiman, Dolavon y 28 de Julio" — como lo diría una persona, no "A, B, C". */
function listaLegible(nombres) {
    if (nombres.length <= 1) return nombres.join("");
    return nombres.slice(0, -1).join(", ") + " y " + nombres[nombres.length - 1];
}

/* Recuerdo escolar: el contenido es fijo en el HTML; acá se arma el enlace de
   WhatsApp con el mensaje ya escrito y se inserta el video.
   El iframe entra recién al abrir la pantalla (y una sola vez), igual que el
   mapa: YouTube no se carga en la visita de alguien que nunca llega acá. Va por
   youtube-nocookie, que no deja cookies hasta que se le da play. */
const VIDEO_RECUERDO = "B18_26Qs1g4";
/* Primaria o jardín: el panel lleva la clase del nivel y el CSS muestra lo que
   corresponde. El mensaje de WhatsApp ya dice el nivel. */
const NIVELES_RECUERDO = {
    primaria: "Hola! Quería consultar por el Recuerdo Escolar para una escuela primaria.",
    jardin:   "Hola! Quería consultar por el Recuerdo Escolar para un jardín."
};
function ponerWhatsappRecuerdo(texto) {
    const href = "https://wa.me/" + TELEFONO_WA + "?text=" + encodeURIComponent(texto);
    ["recuerdo-wa", "recuerdo-wa-flota"].forEach(id => {
        const a = document.getElementById(id);
        if (a) a.href = href;
    });
}
/* Primaria y jardín tienen su parte cada uno: el botón del nivel lleva a la
   suya. El mensaje de WhatsApp sigue al nivel que se está mirando (las
   tarjetas de cada parte llevan data-nivel, ver hsActivar). */
function marcarNivelRecuerdo(nivel) {
    if (!NIVELES_RECUERDO[nivel]) return;
    document.querySelectorAll("#p-recuerdo .hs-nivel").forEach(b => b.classList.toggle("activo", b.dataset.nivel === nivel));
    ponerWhatsappRecuerdo(NIVELES_RECUERDO[nivel]);
}
function elegirNivelRecuerdo(nivel) {
    if (!NIVELES_RECUERDO[nivel]) return;
    marcarNivelRecuerdo(nivel);
    medir("recuerdo_escolar_nivel", { nivel: nivel });
    setTimeout(() => hsIrA(document.getElementById("rec-" + nivel)), 350);
}
function abrirRecuerdoEscolar() {
    const wa = document.getElementById("recuerdo-wa");
    if (wa && wa.getAttribute("href") === "#")
        ponerWhatsappRecuerdo("Hola! Quería consultar por el Recuerdo Escolar para un colegio.");
    const caja = document.getElementById("recuerdo-video");
    if (caja && !caja.querySelector("iframe")) {
        const marco = document.createElement("iframe");
        marco.src = "https://www.youtube-nocookie.com/embed/" + VIDEO_RECUERDO + "?rel=0&playsinline=1";
        marco.title = "Así quedan las carpetas del Recuerdo Escolar";
        marco.allow = "accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen";
        marco.allowFullscreen = true;
        marco.loading = "lazy";
        marco.referrerPolicy = "strict-origin-when-cross-origin";
        caja.innerHTML = "";
        caja.appendChild(marco);
    }
    mostrar("p-recuerdo");
    hsIniciar();
}
/* =========================================================
   RECUERDO ESCOLAR EN TARJETAS
   Cada <section class="hs-card"> ocupa la pantalla. Un IntersectionObserver
   marca la tarjeta a la vista (.activa: la foto se acerca; .visto: entra el
   texto, una sola vez) y el scroll pone --p (-1 arriba … 1 abajo) para el
   paralaje y --o para que el texto se apague al irse. Las maquetas .hs-flip
   se dan vuelta solas cada tanto hasta que el cliente las toca.
   ========================================================= */
const HS = { cards: [], activa: -1, cuadro: 0 };
const hsQuieto = window.matchMedia("(prefers-reduced-motion: reduce)");
function hsIniciar() {
    const panel = document.getElementById("p-recuerdo");
    if (!panel) return;
    if (!HS.cards.length) {
        HS.cards = [...panel.querySelectorAll(".hs-card")];
        HS.cards.forEach(c => c.querySelectorAll(".hs-a").forEach((el, i) => el.style.setProperty("--i", i)));
        const nav = panel.querySelector(".hs-puntos");
        HS.cards.forEach((c, i) => {
            const b = document.createElement("button");
            b.type = "button";
            b.setAttribute("aria-label", "Ir a: " + (c.dataset.nombre || i + 1));
            b.onclick = () => hsIrA(i);
            nav.appendChild(b);
        });
        /* Cintas: la lista va dos veces para que el corrimiento no tenga salto. */
        panel.querySelectorAll(".hs-cinta ul").forEach(ul => {
            [...ul.children].forEach(li => {
                const copia = li.cloneNode(true);
                copia.setAttribute("aria-hidden", "true");
                ul.appendChild(copia);
            });
        });
        panel.querySelectorAll(".hs-flip").forEach(f => {
            const girar = () => { f.dataset.tocado = "1"; f.classList.toggle("girado"); };
            f.addEventListener("click", girar);
            f.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); girar(); } });
        });
        const obs = new IntersectionObserver(entradas => {
            entradas.forEach(e => {
                if (e.isIntersecting && e.intersectionRatio >= 0.5) hsActivar(HS.cards.indexOf(e.target));
                else if (!e.isIntersecting) e.target.classList.remove("activa");
            });
        }, { threshold: [0, 0.5] });
        HS.cards.forEach(c => obs.observe(c));
        window.addEventListener("scroll", hsPedirCuadro, { passive: true });
        window.addEventListener("resize", hsPedirCuadro);
        setInterval(hsGirarSolas, 3600);
    }
    hsPedirCuadro();
}
function hsActivar(i) {
    if (i < 0) return;
    const c = HS.cards[i];
    c.classList.add("activa");
    if (!c.classList.contains("visto")) {
        c.classList.add("visto");
        c.querySelectorAll("[data-valor]").forEach(hsContar);
    }
    HS.activa = i;
    if (c.dataset.nivel) marcarNivelRecuerdo(c.dataset.nivel);
    document.querySelectorAll(".hs-puntos button").forEach((b, j) => b.classList.toggle("activo", j === i));
    const flota = document.getElementById("recuerdo-wa-flota");
    if (flota) {
        const ver = i > 0 && i < HS.cards.length - 1;
        flota.classList.toggle("ver", ver);
        flota.tabIndex = ver ? 0 : -1;
    }
}
function hsIrA(i) {
    const c = typeof i === "number" ? HS.cards[i] : i;
    if (c) c.scrollIntoView({ behavior: hsQuieto.matches ? "auto" : "smooth", block: "start" });
}
function hsPedirCuadro() {
    if (HS.cuadro) return;
    HS.cuadro = requestAnimationFrame(() => {
        HS.cuadro = 0;
        const panel = document.getElementById("p-recuerdo");
        if (!panel || panel.classList.contains("oculto") || hsQuieto.matches) return;
        const alto = window.innerHeight;
        HS.cards.forEach(c => {
            const r = c.getBoundingClientRect();
            if (r.bottom < -50 || r.top > alto + 50) return;
            const p = Math.max(-1, Math.min(1, r.top / alto));
            c.style.setProperty("--p", p.toFixed(3));
            /* El texto se apaga recién cuando la tarjeta ya se está yendo para arriba. */
            const o = p < 0 ? Math.max(0, 1 + p * 1.6) : 1;
            c.querySelector(".hs-cont").style.setProperty("--o", o.toFixed(3));
        });
    });
}
function hsGirarSolas() {
    if (hsQuieto.matches || document.hidden) return;
    const c = HS.cards[HS.activa];
    if (!c || document.getElementById("p-recuerdo").classList.contains("oculto")) return;
    c.querySelectorAll(".hs-flip:not([data-tocado])").forEach(f => f.classList.toggle("girado"));
}
/* Los precios y el 20 % cuentan desde cero la primera vez que se ven. */
function hsContar(el) {
    const fin = Number(el.dataset.valor);
    if (!fin || hsQuieto.matches) return;
    const nodo = el.firstChild;
    if (!nodo || nodo.nodeType !== 3) return;
    const sufijo = el.dataset.sufijo || "";
    const pre = sufijo ? "" : "$ ";
    const t0 = performance.now(), dura = 1100;
    const paso = ahora => {
        const k = Math.min(1, (ahora - t0) / dura);
        const v = Math.round(fin * (1 - Math.pow(1 - k, 3)));
        nodo.nodeValue = pre + v.toLocaleString("es-AR") + sufijo;
        if (k < 1) requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
}
function abrirServicios() { mostrar("p-servicios"); }
function abrirSociales() {
    const wa = document.getElementById("sociales-wa");
    if (wa && wa.getAttribute("href") === "#") wa.href = "https://wa.me/" + TELEFONO_WA + "?text=" +
        encodeURIComponent("Hola! Quería consultar por el servicio de fotografía para un evento.");
    mostrar("p-sociales");
}

/* ── ¿Imprimir o revelar? (a donde llega el anuncio) ──
   Las medidas que se muestran, en orden. El precio sale del catálogo: si
   cambia en la hoja, cambia acá solo. Una medida que no está a la venta en la
   web no aparece. */
const MEDIDAS_REVELAR = [
    { grupo: "medianos", medida: "10x15", nota: "La clásica", destacada: true },
    { grupo: "medianos", medida: "13x18", nota: "Un poco más grande" },
    { grupo: "medianos", medida: "15x21", nota: "Para portarretrato" },
    { grupo: "grandes",  medida: "20x30", nota: "Para cuadro" }
];
function itemRevelar(grupo, medida) {
    const g = CATALOGO_FOTOS[grupo];
    if (!g || !medida) return null;
    return g.items.find(i => !i.especial && medidasCm(i.nombre).w + "x" + medidasCm(i.nombre).h === medida) || null;
}
function renderRevelar() {
    const cont = document.getElementById("rv-medidas");
    if (!cont) return;
    cont.innerHTML = MEDIDAS_REVELAR.map(m => {
        const it = itemRevelar(m.grupo, m.medida);
        if (!it) return "";
        const precio = precioDe(it);
        return '<button type="button" class="rv-medida' + (m.destacada ? " destacada" : "") +
            '" onclick="elegirMedidaRevelar(\'' + m.grupo + '\',\'' + m.medida + '\')">' +
            '<b>' + escHtml(m.medida) + ' cm</b>' +
            '<span class="rv-precio">' + (precio != null ? formatear(precio) : "A cotizar") + '</span>' +
            '<small>' + escHtml(m.nota) + '</small></button>';
    }).join("");
}
function abrirRevelar() {
    ["rv-wa", "rv-wa-arriba"].forEach(id => {
        const wa = document.getElementById(id);
        if (wa && wa.getAttribute("href") === "#") wa.href = "https://wa.me/" + TELEFONO_WA + "?text=" +
            encodeURIComponent("Hola! Vi lo de revelar fotos y quería consultar.");
    });
    renderRevelar();
    mostrar("p-revelar");
}
/* Abre el simulador de ese grupo con la medida ya elegida (sin medida, la
   primera del grupo). */
function elegirMedidaRevelar(grupo, medida) {
    if (!CATALOGO_FOTOS[grupo]) { mostrar("p-categorias"); return; }
    medir("landing_revelar", { accion: "medida", medida: medida || "sin elegir" });
    cargarSimulador(grupo);
    const it = itemRevelar(grupo, medida);
    if (!it) return;
    const i = CATALOGO_FOTOS[grupo].items.indexOf(it);
    const btn = document.querySelectorAll("#botones-medida .btn-medida")[i];
    elegirMedida(it, btn || null);
}
/* Arma la pantalla con lo de arriba. El mapa se inserta recién acá (y una sola
   vez) para no cargar Google en la visita de alguien que nunca entra a verlo. */
function abrirDonde() {
    const dir = document.getElementById("donde-direccion");
    if (dir) dir.innerHTML = "<b>" + escHtml(LOCAL.direccion) + "</b><br>" + escHtml(LOCAL.ciudad);
    const hor = document.getElementById("donde-horarios");
    if (hor) hor.textContent = LOCAL.horarios;
    const tel = document.getElementById("donde-tel");
    if (tel) tel.innerHTML = "WhatsApp <b>" + escHtml(telefonoLegible(TELEFONO_WA)) + "</b>";

    const q = encodeURIComponent(LOCAL.mapaBusqueda);
    const comoLlegar = document.getElementById("donde-comollegar");
    if (comoLlegar) comoLlegar.href = "https://www.google.com/maps/dir/?api=1&destination=" + q;
    const wa = document.getElementById("donde-wa");
    if (wa) wa.href = "https://wa.me/" + TELEFONO_WA + "?text=" +
        encodeURIComponent("¡Hola! Quería consultar por el local y los envíos.");

    const lista = document.getElementById("donde-zonas");
    if (lista) {
        lista.innerHTML = "";
        /* La PRIMERA zona con pueblos arranca abierta: si estuvieran todas
           cerradas, la parte de envíos se vería como una lista de títulos y
           nadie sabría que adentro están los precios. Se busca por contenido y
           no por posición: atado al índice, agregar una zona arriba de "Valle"
           abría la equivocada. */
        const primeraConPueblos = ZONAS_ENVIO.findIndex(z => z.pueblos && z.pueblos.length);
        ZONAS_ENVIO.forEach((z, i) => {
            /* Las zonas con pueblos son desplegables; "Retiro en el local" no
               tiene nada adentro, así que queda como un renglón común. */
            const conPueblos = !!(z.pueblos && z.pueblos.length);
            const sec = document.createElement(conPueblos ? "details" : "div");
            sec.className = "zona-sec";
            if (conPueblos && i === primeraConPueblos) sec.open = true;
            const cab = document.createElement(conPueblos ? "summary" : "div");
            cab.className = "zona-cab";
            const ic = document.createElement("span"); ic.className = "zona-ic"; ic.textContent = z.ic;
            const txt = document.createElement("span");
            const nom = document.createElement("b");
            nom.textContent = z.pueblos
                ? z.zona + ": " + listaLegible(z.pueblos.map(p => p.n))
                : z.zona;
            txt.appendChild(nom);
            txt.appendChild(document.createTextNode(
                z.detalle || "Tocá cada pueblo para ver empresa, días y costo."));
            cab.appendChild(ic); cab.appendChild(txt);
            if (conPueblos) {
                const chev = document.createElement("span"); chev.className = "chevron";
                chev.textContent = "▶"; chev.setAttribute("aria-hidden", "true");
                cab.appendChild(chev);
            }
            sec.appendChild(cab);
            (z.pueblos || []).forEach(p => sec.appendChild(desplegablePueblo(z, p)));
            lista.appendChild(sec);
        });
    }

    /* Primero se muestra la pantalla y recién después se arman los mapas: el
       mapa de cobertura mide su contenedor al nacer, y si todavía estuviera
       oculto (display:none) mediría cero y saldría en blanco. */
    renderPacks();

    mostrar("p-donde");
    cargarMapa();
    cargarMapaEnvios();
}
let mapaCargado = false;
function cargarMapa() {
    if (mapaCargado) return;
    const caja = document.getElementById("donde-mapa");
    if (!caja) return;
    mapaCargado = true;
    const marco = document.createElement("iframe");
    /* output=embed es el mapa incrustado sin clave de API: no hay nada que
       renovar ni que pagar, y funciona igual en el celular. */
    marco.src = "https://www.google.com/maps?q=" + encodeURIComponent(LOCAL.mapaBusqueda) +
                "&z=" + LOCAL.zoom + "&hl=es&output=embed";
    marco.title = "Mapa: dónde estamos";
    marco.loading = "lazy";
    marco.referrerPolicy = "no-referrer-when-downgrade";
    marco.allowFullscreen = true;
    caja.appendChild(marco);
}
/* ── Mapa de cobertura (los pines verdes) ──
   Va con Leaflet + OpenStreetMap, no con Google: el mapa incrustado de Google
   acepta UNA sola búsqueda y no deja poner marcadores propios ni elegirles el
   color. Esto no necesita clave de API ni cuenta, y los pines son nuestros.

   Leaflet se baja de un CDN recién cuando alguien abre esta pantalla, y con
   integrity: si el archivo que llega no es exactamente el de Leaflet 1.9.4,
   el navegador lo rechaza. Si el CDN no responde, el mapa se reemplaza por un
   enlace y el resto de la pantalla sigue funcionando igual. */
const LEAFLET = {
    css: { url: "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
           sri: "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" },
    js:  { url: "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js",
           sri: "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" }
};
let leafletPedido = null;
function cargarLeaflet() {
    if (leafletPedido) return leafletPedido;
    leafletPedido = new Promise((listo, falló) => {
        if (window.L) { listo(window.L); return; }
        const css = document.createElement("link");
        css.rel = "stylesheet"; css.href = LEAFLET.css.url;
        css.integrity = LEAFLET.css.sri; css.crossOrigin = "anonymous";
        document.head.appendChild(css);
        const js = document.createElement("script");
        js.src = LEAFLET.js.url;
        js.integrity = LEAFLET.js.sri; js.crossOrigin = "anonymous";
        js.onload  = () => window.L ? listo(window.L) : falló(new Error("Leaflet no quedó disponible"));
        js.onerror = () => falló(new Error("no se pudo bajar Leaflet"));
        document.head.appendChild(js);
    });
    return leafletPedido;
}
/* Pin en forma de gota, dibujado acá mismo: así el color se elige desde el
   código y no hay que subir ninguna imagen. */
function pinSvg(relleno, borde) {
    return '<svg width="26" height="34" viewBox="0 0 26 34" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<path d="M13 1.5C7.2 1.5 2.5 6.2 2.5 12c0 7.9 10.5 20.5 10.5 20.5S23.5 19.9 23.5 12c0-5.8-4.7-10.5-10.5-10.5z"' +
        ' fill="' + relleno + '" stroke="' + borde + '" stroke-width="2"/>' +
        '<circle cx="13" cy="12" r="4" fill="#fff"/></svg>';
}
let mapaEnviosCargado = false;
function cargarMapaEnvios() {
    if (mapaEnviosCargado) return;
    const caja = document.getElementById("mapa-envios");
    if (!caja) return;
    mapaEnviosCargado = true;
    cargarLeaflet().then(L => {
        caja.innerHTML = "";
        /* En el celular el mapa queda quieto: si se pudiera arrastrar con un
           dedo, el cliente que baja la página se quedaría trabado adentro del
           mapa. En la compu sí se puede mover y hacer zoom con los botones. */
        const movil = L.Browser.mobile;
        const mapa = L.map(caja, {
            scrollWheelZoom: false,
            dragging: !movil, touchZoom: !movil, zoomControl: !movil,
            keyboard: !movil
        });
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 17,
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
        }).addTo(mapa);

        const icono = (relleno, borde) => L.divIcon({
            className: "pin-envio", html: pinSvg(relleno, borde),
            iconSize: [26, 34], iconAnchor: [13, 34], tooltipAnchor: [0, -30]
        });
        const puntos = [];
        L.marker([LOCAL.lat, LOCAL.lng], { icon: icono("#FCFC14", "#4a4a00"), title: "Nuestro local" })
            .addTo(mapa)
            .bindTooltip("<b>Estamos acá</b><br>" + escHtml(LOCAL.direccion) + ", Trelew");
        puntos.push([LOCAL.lat, LOCAL.lng]);
        const verde = icono("#25D366", "#0e6b40");
        ZONAS_ENVIO.forEach(z => (z.pueblos || []).forEach(p => {
            L.marker([p.lat, p.lng], { icon: verde, title: p.n }).addTo(mapa)
                .bindTooltip("<b>" + escHtml(p.n) + "</b><br>Enviamos acá");
            puntos.push([p.lat, p.lng]);
        }));
        /* El encuadre lo decide la lista, no un zoom fijo: si mañana se suma un
           pueblo más lejos, el mapa se abre solo para que entre. */
        /* Más aire arriba que abajo: el pin cuelga hacia arriba de su punto
           (la punta es la que marca el lugar), así que el de más al norte se
           comería el borde superior con un padding parejo. */
        mapa.fitBounds(L.latLngBounds(puntos), {
            paddingTopLeft: [30, 44], paddingBottomRight: [30, 14]
        });
        medir("mapa_envios_visto", { pueblos: puntos.length - 1 });
    }).catch(() => {
        mapaEnviosCargado = false;              // que pueda reintentar en la próxima visita
        caja.innerHTML = '<div class="mapa-espera">🗺️ No se pudo cargar el mapa.' +
            '<br><a href="https://www.google.com/maps/search/?api=1&query=' +
            encodeURIComponent(LOCAL.mapaBusqueda) + '" target="_blank" rel="noopener noreferrer">Verlo en Google Maps</a></div>';
    });
}

/* "5492804696961" -> "2804 69-6961" (como lo escribiría un vecino). */
function telefonoLegible(wa) {
    const s = String(wa).replace(/\D/g, "").replace(/^549?/, "");
    return s.length === 10 ? s.slice(0, 4) + " " + s.slice(4, 6) + "-" + s.slice(6) : s;
}

/* Dibuja las filas del cartel, cada una con su botón de copiar (en el celular
   nadie quiere transcribir 22 dígitos a mano).
   El contenedor se puede elegir: el cartel del final del pedido usa el suyo y
   el panel de packs el propio, pero los datos salen de la misma lista. */
function llenarDatosTransferencia(idContenedor) {
    const cont = document.getElementById(idContenedor || "transf-filas");
    if (!cont) return;
    cont.innerHTML = "";
    DATOS_TRANSFERENCIA.forEach(d => {
        const fila = document.createElement("div"); fila.className = "transf-fila";
        const etq = document.createElement("span"); etq.className = "transf-etq"; etq.textContent = d.etiqueta;
        const val = document.createElement("span"); val.className = "transf-val"; val.textContent = d.valor;
        fila.appendChild(etq); fila.appendChild(val);
        if (!d.sinCopiar) {
            const btn = document.createElement("button");
            btn.type = "button"; btn.className = "transf-copiar";
            btn.textContent = "Copiar";
            btn.setAttribute("aria-label", "Copiar " + d.etiqueta);
            btn.onclick = () => copiarDatoTransferencia(d.etiqueta, d.valor);
            fila.appendChild(btn);
        }
        cont.appendChild(fila);
    });
}
async function copiarDatoTransferencia(etiqueta, valor) {
    try {
        await navigator.clipboard.writeText(valor);
        avisoToast("📋 " + etiqueta + " copiado");
    } catch (e) {
        /* Sin permiso de portapapeles (o navegador viejo): al menos se lo
           dejamos seleccionado para copiar a mano. */
        window.prompt("Copiá el " + etiqueta + ":", valor);
    }
}
llenarDatosTransferencia();

// ⚙️ BACKEND — PUNTO ÚNICO DE CONFIGURACIÓN
// Pegá acá la URL del Web App de Google Apps Script publicado con la cuenta Google
// de la EMPRESA (ver guía "CONECTAR-HOJA.md" y "README-despliegue-v4_3.md").
// Mientras esté vacía (""), el demo funciona en modo local: usa el catálogo embebido
// y el pedido se envía por WhatsApp, sin registrar en la hoja ni subir imágenes a Drive.
/* PEDIDOS_URL está en index.html, en el bloque que carga este archivo. */
const APP_VERSION = "4.3";

/* ── Pedido de reseñas ──
   Cuatro días después de un pedido registrado (de la tienda o de la galería, que
   marcan tf_resena en este navegador), la portada muestra un cartel que invita a
   dejar una opinión. Sale como mucho 2 veces, con un día entre una y otra, y no
   vuelve si el cliente tocó un botón de reseña. Un link vacío no muestra su botón.
   Google: el link directo al formulario de opinión (desde el 26/11/2026; antes abría la ficha). */
const RESENAS = {
    google: "https://g.page/r/Cc3HUxaq50q2EAI/review",
    // Facebook se sacó el 10/11/2026 (decisión de Marcelo): la página no muestra la pestaña Opiniones.
    facebook: ""
};
const RESENA_LS = "tf_resena", RESENA_DIAS = 4, RESENA_VECES = 2, DIA_MS = 864e5;
function leerResena() {
    try { return JSON.parse(localStorage.getItem(RESENA_LS) || "null") || {}; } catch (e) { return {}; }
}
function guardarResena(r) { try { localStorage.setItem(RESENA_LS, JSON.stringify(r)); } catch (e) {} }
function marcarPedidoParaResena() {
    const r = leerResena();
    r.pedido = Date.now();
    guardarResena(r);
}
function invitarAResena() {
    const caja = document.getElementById("resena");
    if (!caja) return;
    const r = leerResena(), ahora = Date.now();
    const botones = [["google", "⭐ Opinar en Google"], ["facebook", "👍 Opinar en Facebook"]].filter(b => RESENAS[b[0]]);
    if (!r.pedido || r.listo || !botones.length || (r.veces || 0) >= RESENA_VECES) return;
    if (ahora - r.pedido < RESENA_DIAS * DIA_MS || (r.ultima && ahora - r.ultima < DIA_MS)) return;
    r.veces = (r.veces || 0) + 1; r.ultima = ahora;
    guardarResena(r);
    caja.innerHTML = "<p><b>¿Cómo te quedaron las fotos?</b> Si te gustó cómo te atendimos, " +
        "dejanos tu opinión: a otros les sirve para animarse.</p><div class=\"resena-btns\">" +
        botones.map(b => "<a href=\"" + RESENAS[b[0]] + "\" target=\"_blank\" rel=\"noopener\" data-red=\"" + b[0] + "\">" + b[1] + "</a>").join("") +
        "<button type=\"button\" data-cerrar=\"1\">Ahora no</button></div>";
    caja.hidden = false;
    caja.onclick = e => {
        const a = e.target.closest("a[data-red]");
        if (a) {
            const x = leerResena(); x.listo = true; guardarResena(x);
            try { if (window.dataLayer) dataLayer.push({ event: "resena_click", red: a.dataset.red }); } catch (err) {}
        }
        if (a || e.target.dataset.cerrar) caja.hidden = true;
    };
}
invitarAResena();

/* =========================================================
   MEDICIÓN (GA4 directo + capa de datos)
   La tienda es UNA sola página: las pantallas son <div> que se muestran y
   ocultan, así que sin esto se contaría una única visita por cliente.
   (Desde el 09/12/2026 la página ya no carga Google Tag Manager: Clarity va
   directo en el <head>. El push a la capa de datos queda por si vuelve.)
   Estos eventos son los que permiten ver el embudo: cuántos entran, cuántos
   agregan al carrito y cuántos terminan abriendo WhatsApp.

   Cada evento va por dos caminos: derecho a GA4 con gtag (que es lo que hace
   que se vean en los informes) y además a la capa de datos, por si algún día
   se quiere enganchar otra herramienta desde GTM: Activador → "Evento
   personalizado" → nombre del evento (por ej. purchase), y los datos
   extra quedan disponibles como variables de capa de datos.

   No se envía NINGÚN dato personal: ni nombre, ni teléfono, ni email, ni fotos.
   ========================================================= */
function medir(evento, datos) {
    try {
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push(Object.assign({ event: evento }, datos || {}));
        /* Y además, directo a GA4. El push de arriba es formato GTM y gtag no
           lo lee; como el contenedor no tiene ninguna etiqueta escuchando estos
           eventos, sin esta parte no llegaban a ningún lado.
           "items" en GA4 es un nombre reservado del comercio electrónico y espera
           la lista de productos. Cuando de verdad viene una lista (el purchase)
           pasa tal cual; cuando es un número suelto se renombra, porque mandado
           así GA4 lo descarta en silencio. */
        if (typeof gtag === 'function') {
            var p = Object.assign({}, datos || {});
            if ('items' in p && !Array.isArray(p.items)) {
                p.cantidad_items = p.items;
                delete p.items;
            }
            gtag('event', evento, p);
        }
        /* Y a Meta, solo los pasos de la compra y con sus nombres estándar:
           son los que usan los anuncios para optimizar y contar ventas. */
        if (typeof fbq === 'function' && EVENTOS_META[evento]) {
            var d = datos || {}, m = {};
            if (typeof d.value === 'number') { m.value = d.value; m.currency = d.currency || "ARS"; }
            if (Array.isArray(d.items)) {
                m.contents = d.items.map(function (it) { return { id: String(it.item_id), quantity: it.quantity }; });
                m.content_type = "product";
                m.num_items = d.items.reduce(function (s, it) { return s + (it.quantity || 1); }, 0);
            } else if (typeof d.items === 'number') {
                m.num_items = d.items;
            }
            /* eventID con el número de pedido: si la misma compra llega dos
               veces (por ejemplo, el cliente recarga), Meta la cuenta una. */
            fbq('track', EVENTOS_META[evento], m, d.transaction_id ? { eventID: String(d.transaction_id) } : undefined);
        }
    } catch (e) { /* la medición nunca debe romper la tienda */ }
}
/* Nuestro nombre de evento → el evento estándar de Meta. */
var EVENTOS_META = {
    agregar_al_carrito: "AddToCart",
    iniciar_checkout:   "InitiateCheckout",
    purchase:           "Purchase",
    clic_whatsapp:      "Contact"
};

/* Nombres legibles para los informes (en vez de "p-menu", "p-carrito"). */
const NOMBRE_PANTALLA = {
    "p-bienvenida":  "Inicio",
    "p-menu":        "Qué querés pedir",
    "p-categorias":  "Elegir el tamaño",
    "p-simulador":   "Armar revelado",
    "p-souvenirs":   "Souvenirs",
    "p-souv-modelo": "Elegir souvenir",
    "p-taza":        "Armar taza",
    "p-calendario":  "Armar almanaque",
    "p-catalogo-menu": "Catálogo completo",
    "p-catalogo":    "Catálogo de cuadros",
    "p-albumes":     "Álbumes",
    "p-stickers":    "Stickers DTF",
    "p-ficha":       "Ficha de producto",
    "p-cliente":     "Datos del cliente",
    "p-eventos":     "Fotos de eventos",
    "p-evento-ver":  "Un evento",
    "p-eventos-consulta": "Consultar por un evento",
    "p-evento-form": "Consulta de evento",
    "p-carrito":     "Carrito",
    "p-promos":      "Promos",
    "p-donde":       "Dónde estamos y envíos",
    "p-servicios":   "Servicios",
    "p-sociales":    "Fotografía de eventos sociales",
    "p-recuerdo":    "Recuerdo escolar",
    "p-revelar":     "Imprimir o revelar"
};

/* =========================================================
   CATÁLOGO ÚNICO v2 (v4.3)
   - Misma estructura que catalogo_precios_v2.json (fuente única).
   - Al iniciar, la app intenta refrescarlo desde la hoja vía
     PEDIDOS_URL?accion=catalogo; si falla, usa este embebido.
   - Regla: variante = combinación con SKU y precio propio;
     modificador = ajuste fijo/porcentual con ámbito.
   ========================================================= */
const CATALOGO_V2 = {
  "meta": {
    "version": "2.0",
    "moneda": "ARS",
    "fecha": "2026-07-08",
    "vigencia_confirmada": false,
    "fuente": "Consolidación de catalogo_precios.json v1 + constantes de foto-trelew-flash v4.2",
    "nota": "FUENTE ÚNICA de precios. La app (v4.3+), el catálogo B2B y el backend leen de acá o de su espejo en la pestaña 'Catalogo' de la hoja de pedidos. VERIFICAR contra la cartilla PDF vigente antes de publicar.",
    "decisiones": [
      "Modelo: producto → variante (SKU + precio propio) → modificador (fijo o porcentaje, con ámbito).",
      "Imán se modela como VARIANTE (producto foto_iman), no como recargo: su precio depende de la medida.",
      "Se incorporó IMAN-9X13 a $3.400: existía en la app (polaroid + imán) pero faltaba en el catálogo v1.",
      "Foto extra de collage confirmada en $300 y texto impreso en $300/foto (valores que la app v4.2 ya cobraba; el v1 los tenía en null o ausentes).",
      "Retoque: ámbito por_foto (una vez por foto adjunta; mínimo 1 por ítem). En collage se aplica por_diseno (una vez por diseño, como en v4.2). ANTES en revelado se cobraba por copia: solo cambia el caso sin fotos adjuntas con cantidad > 1, a favor del cliente. Para revertir, cambiar 'ambito' del modificador retoque a 'por_copia'.",
      "Pines pasan a estar visibles en la web (estaban en el catálogo pero no en la app).",
      "Polaroid disponible en 5x7, 7x10, 9x13 y 10x15 (según la app; el v1 solo listaba 7x10 y 9x13)."
    ],
    "pendientes": [
      "Cantimplora: sin precio en la fuente (variante inactiva, a cotizar).",
      "Presentes combos: sin precio en la fuente (variantes inactivas, a cotizar).",
      "Costos: campo 'costo' creado en todas las variantes, en null. Completarlo destraba márgenes, tabla de descuentos B2B (regla: descuento máximo <= 60% del margen bruto) y CAC objetivo (debilidad D8).",
      "Reproducción (+30%): existe como modificador pero la app aún no tiene flujo de UI para ofrecerlo."
    ]
  },
  "modificadores": [
    {
      "id": "retoque",
      "nombre": "Retoque digital",
      "tipo": "fijo",
      "ambito": "por_foto",
      "valor": 11500,
      "nota": "Una vez por foto adjunta (mín. 1 por ítem). En collage se aplica por_diseno (override en el producto)."
    },
    {
      "id": "texto_impreso",
      "nombre": "Texto impreso",
      "tipo": "fijo",
      "ambito": "por_foto",
      "valor": 300
    },
    {
      "id": "reproduccion",
      "nombre": "Reproducción (cliente trae foto en papel y se escanea)",
      "tipo": "porcentaje",
      "ambito": "por_copia",
      "valor": 30
    },
    {
      "id": "armado_collage",
      "nombre": "Armado de collage (diseño único)",
      "tipo": "fijo",
      "ambito": "por_diseno",
      "valor": 11500
    },
    {
      "id": "foto_extra_collage",
      "nombre": "Foto extra de collage",
      "tipo": "fijo",
      "ambito": "por_unidad_sobre_incluidas",
      "valor": 300,
      "incluidas": 5
    }
  ],
  "ui": {
    "grupos_fotos": {
      "chicos": {
        "titulo": "Tamaños chicos",
        "escena": "celular"
      },
      "medianos": {
        "titulo": "Tamaños medianos",
        "escena": "escritorio"
      },
      "grandes": {
        "titulo": "Tamaños grandes",
        "escena": "living"
      },
      "polaroid": {
        "titulo": "Estilo Polaroid",
        "escena": "celular",
        "esPolaroid": true
      },
      "collage": {
        "titulo": "Foto collage",
        "escena": "living",
        "esCollage": true
      }
    }
  },
  "productos": [
    {
      "id": "revelado",
      "nombre": "Revelado de fotos",
      "categoria": "impresion",
      "modificadores": [
        "retoque",
        "texto_impreso",
        "reproduccion"
      ],
      "variantes": [
        {
          "sku": "REV-5X7-EST",
          "nombre": "5x7 cm",
          "atributos": {
            "medida": "5x7",
            "estilo": "estandar"
          },
          "precio": 1200,
          "costo": null,
          "activo": true,
          "render": {
            "grupo": "chicos",
            "w": 50,
            "h": 70
          }
        },
        {
          "sku": "REV-7X10-EST",
          "nombre": "7x10 cm",
          "atributos": {
            "medida": "7x10",
            "estilo": "estandar"
          },
          "precio": 1200,
          "costo": null,
          "activo": true,
          "render": {
            "grupo": "chicos",
            "w": 63,
            "h": 90
          }
        },
        {
          "sku": "REV-9X13-EST",
          "nombre": "9x13 cm",
          "atributos": {
            "medida": "9x13",
            "estilo": "estandar"
          },
          "precio": 1400,
          "costo": null,
          "activo": true,
          "render": {
            "grupo": "chicos",
            "w": 72,
            "h": 104
          }
        },
        {
          "sku": "REV-10X15-EST",
          "nombre": "10x15 cm",
          "atributos": {
            "medida": "10x15",
            "estilo": "estandar"
          },
          "precio": 1600,
          "costo": null,
          "activo": true,
          "render": {
            "grupo": "medianos",
            "w": 80,
            "h": 120
          }
        },
        {
          "sku": "REV-13X18-EST",
          "nombre": "13x18 cm",
          "atributos": {
            "medida": "13x18",
            "estilo": "estandar"
          },
          "precio": 1700,
          "costo": null,
          "activo": true,
          "render": {
            "grupo": "medianos",
            "w": 91,
            "h": 126
          }
        },
        {
          "sku": "REV-15X21-EST",
          "nombre": "15x21 cm",
          "atributos": {
            "medida": "15x21",
            "estilo": "estandar"
          },
          "precio": 2000,
          "costo": null,
          "activo": true,
          "render": {
            "grupo": "medianos",
            "w": 98,
            "h": 137
          }
        },
        {
          "sku": "REV-20X30-EST",
          "nombre": "20x30 cm",
          "atributos": {
            "medida": "20x30",
            "estilo": "estandar"
          },
          "precio": 7000,
          "costo": null,
          "activo": true,
          "render": {
            "grupo": "grandes",
            "w": 120,
            "h": 180
          }
        },
        {
          "sku": "REV-30X40-EST",
          "nombre": "30x40 cm",
          "atributos": {
            "medida": "30x40",
            "estilo": "estandar"
          },
          "precio": 14500,
          "costo": null,
          "activo": true,
          "render": {
            "grupo": "grandes",
            "w": 150,
            "h": 200
          }
        },
        {
          "sku": "REV-5X7-POL",
          "nombre": "5x7 cm",
          "atributos": {
            "medida": "5x7",
            "estilo": "polaroid"
          },
          "precio": 1200,
          "costo": null,
          "activo": true,
          "render": {
            "grupo": "polaroid",
            "w": 50,
            "h": 70
          }
        },
        {
          "sku": "REV-7X10-POL",
          "nombre": "7x10 cm",
          "atributos": {
            "medida": "7x10",
            "estilo": "polaroid"
          },
          "precio": 1200,
          "costo": null,
          "activo": true,
          "render": {
            "grupo": "polaroid",
            "w": 63,
            "h": 90
          }
        },
        {
          "sku": "REV-9X13-POL",
          "nombre": "9x13 cm",
          "atributos": {
            "medida": "9x13",
            "estilo": "polaroid"
          },
          "precio": 1400,
          "costo": null,
          "activo": true,
          "render": {
            "grupo": "polaroid",
            "w": 72,
            "h": 104
          }
        },
        {
          "sku": "REV-10X15-POL",
          "nombre": "10x15 cm",
          "atributos": {
            "medida": "10x15",
            "estilo": "polaroid"
          },
          "precio": 1600,
          "costo": null,
          "activo": true,
          "render": {
            "grupo": "polaroid",
            "w": 80,
            "h": 120
          }
        }
      ]
    },
    {
      "id": "collage",
      "nombre": "Foto collage",
      "categoria": "impresion",
      "nota": "El precio de la variante es SOLO impresión por copia. El armado, las fotos extra y el retoque se cobran una vez por diseño (modificadores).",
      "modificadores": [
        "armado_collage",
        "foto_extra_collage",
        {
          "id": "retoque",
          "ambito": "por_diseno"
        },
        "texto_impreso"
      ],
      "variantes": [
        {
          "sku": "COLL-10X15",
          "nombre": "10x15 cm",
          "atributos": {
            "medida": "10x15"
          },
          "precio": 1600,
          "costo": null,
          "activo": true,
          "render": {
            "grupo": "collage",
            "w": 80,
            "h": 120
          }
        },
        {
          "sku": "COLL-13X18",
          "nombre": "13x18 cm",
          "atributos": {
            "medida": "13x18"
          },
          "precio": 1700,
          "costo": null,
          "activo": true,
          "render": {
            "grupo": "collage",
            "w": 91,
            "h": 126
          }
        },
        {
          "sku": "COLL-15X21",
          "nombre": "15x21 cm",
          "atributos": {
            "medida": "15x21"
          },
          "precio": 2000,
          "costo": null,
          "activo": true,
          "render": {
            "grupo": "collage",
            "w": 98,
            "h": 137
          }
        },
        {
          "sku": "COLL-20X30",
          "nombre": "20x30 cm",
          "atributos": {
            "medida": "20x30"
          },
          "precio": 7000,
          "costo": null,
          "activo": true,
          "render": {
            "grupo": "collage",
            "w": 120,
            "h": 180
          }
        },
        {
          "sku": "COLL-30X40",
          "nombre": "30x40 cm",
          "atributos": {
            "medida": "30x40"
          },
          "precio": 14500,
          "costo": null,
          "activo": true,
          "render": {
            "grupo": "collage",
            "w": 150,
            "h": 200
          }
        },
        {
          "sku": "COLL-ESP",
          "nombre": "Medida especial",
          "atributos": {},
          "precio": null,
          "costo": null,
          "activo": true,
          "a_cotizar": true,
          "especial": true,
          "render": {
            "grupo": "collage"
          }
        }
      ]
    },
    {
      "id": "foto_iman",
      "nombre": "Foto imán",
      "categoria": "souvenir",
      "nota": "Variante propia, NO es 'foto tarjeta + recargo': el precio del imán depende de la medida. Desde el simulador (polaroid + imán) resuelve al mismo SKU.",
      "modificadores": [],
      "variantes": [
        {
          "sku": "IMAN-5X7",
          "nombre": "5x7 cm",
          "atributos": {
            "medida": "5x7"
          },
          "precio": 2900,
          "costo": null,
          "activo": true
        },
        {
          "sku": "IMAN-7X10",
          "nombre": "7x10 cm",
          "atributos": {
            "medida": "7x10"
          },
          "precio": 2900,
          "costo": null,
          "activo": true
        },
        {
          "sku": "IMAN-9X13",
          "nombre": "9x13 cm",
          "atributos": {
            "medida": "9x13"
          },
          "precio": 3400,
          "costo": null,
          "activo": true
        },
        {
          "sku": "IMAN-10X15",
          "nombre": "10x15 cm",
          "atributos": {
            "medida": "10x15"
          },
          "precio": 4000,
          "costo": null,
          "activo": true
        },
        {
          "sku": "IMAN-13X18",
          "nombre": "13x18 cm",
          "atributos": {
            "medida": "13x18"
          },
          "precio": 5500,
          "costo": null,
          "activo": true
        },
        {
          "sku": "IMAN-15X21",
          "nombre": "15x21 cm",
          "atributos": {
            "medida": "15x21"
          },
          "precio": 6500,
          "costo": null,
          "activo": true
        }
      ]
    },
    {
      "id": "foto_tarjeta",
      "nombre": "Foto tarjeta",
      "categoria": "souvenir",
      "modificadores": [],
      "variantes": [
        {
          "sku": "TARJ-5X7",
          "nombre": "5x7 cm",
          "atributos": {
            "medida": "5x7"
          },
          "precio": 1500,
          "costo": null,
          "activo": true
        },
        {
          "sku": "TARJ-7X10",
          "nombre": "7x10 cm",
          "atributos": {
            "medida": "7x10"
          },
          "precio": 1500,
          "costo": null,
          "activo": true
        },
        {
          "sku": "TARJ-10X15",
          "nombre": "10x15 cm",
          "atributos": {
            "medida": "10x15"
          },
          "precio": 2000,
          "costo": null,
          "activo": true
        },
        {
          "sku": "TARJ-13X18",
          "nombre": "13x18 cm",
          "atributos": {
            "medida": "13x18"
          },
          "precio": 2900,
          "costo": null,
          "activo": true
        },
        {
          "sku": "TARJ-15X21",
          "nombre": "15x21 cm",
          "atributos": {
            "medida": "15x21"
          },
          "precio": 3500,
          "costo": null,
          "activo": true
        }
      ]
    },
    {
      "id": "llaveros",
      "nombre": "Llaveros",
      "categoria": "souvenir",
      "modificadores": [],
      "variantes": [
        {
          "sku": "LLAV-ACR-RECT",
          "nombre": "Acrílico rectangular",
          "atributos": {
            "modelo": "acrilico_rectangular"
          },
          "precio": 3000,
          "costo": null,
          "activo": true
        },
        {
          "sku": "LLAV-ACR-RED",
          "nombre": "Acrílico redondo",
          "atributos": {
            "modelo": "acrilico_redondo"
          },
          "precio": 2700,
          "costo": null,
          "activo": true
        },
        {
          "sku": "LLAV-RED",
          "nombre": "Redondo",
          "atributos": {
            "modelo": "redondo"
          },
          "precio": 3400,
          "costo": null,
          "activo": true
        },
        {
          "sku": "LLAV-IMAN",
          "nombre": "Con imán",
          "atributos": {
            "modelo": "iman"
          },
          "precio": 3400,
          "costo": null,
          "activo": true
        },
        {
          "sku": "LLAV-DEST",
          "nombre": "Destapador",
          "atributos": {
            "modelo": "destapador"
          },
          "precio": 3600,
          "costo": null,
          "activo": true
        }
      ]
    },
    {
      "id": "pines",
      "nombre": "Pines",
      "categoria": "souvenir",
      "modificadores": [],
      "variantes": [
        {
          "sku": "PIN-GDE",
          "nombre": "Redondo grande",
          "atributos": {
            "tamano": "grande"
          },
          "precio": 2300,
          "costo": null,
          "activo": true
        },
        {
          "sku": "PIN-CHI",
          "nombre": "Redondo chico",
          "atributos": {
            "tamano": "chico"
          },
          "precio": 1800,
          "costo": null,
          "activo": true
        }
      ]
    },
    {
      "id": "tazas",
      "nombre": "Taza sublimada",
      "categoria": "sublimado",
      "modificadores": [],
      "variantes": [
        {
          "sku": "TAZA-MAG",
          "nombre": "Mágica",
          "atributos": {
            "tipo": "magica"
          },
          "precio": 21000,
          "costo": null,
          "activo": true
        },
        {
          "sku": "TAZA-CER",
          "nombre": "Cerámica",
          "atributos": {
            "tipo": "ceramica"
          },
          "precio": 17000,
          "costo": null,
          "activo": true
        },
        {
          "sku": "TAZA-POL",
          "nombre": "Polietileno",
          "atributos": {
            "tipo": "polietileno"
          },
          "precio": 9500,
          "costo": null,
          "activo": true
        }
      ]
    },
    {
      "id": "copa_polimero",
      "nombre": "Copa de polímero",
      "categoria": "sublimado",
      "visible_web": false,
      "modificadores": [],
      "variantes": [
        {
          "sku": "COPA-POL",
          "nombre": "Copa de polímero",
          "atributos": {},
          "precio": 12000,
          "costo": null,
          "activo": true
        }
      ]
    },
    {
      "id": "kit_escolar",
      "nombre": "Kit escolar sublimado",
      "categoria": "sublimado",
      "visible_web": false,
      "modificadores": [],
      "variantes": [
        {
          "sku": "KIT-TAZA-CHI",
          "nombre": "Taza de polímero chica",
          "atributos": {},
          "precio": 9500,
          "costo": null,
          "activo": true
        },
        {
          "sku": "KIT-SET-TELA",
          "nombre": "Set de tela (toalla, servilleta, mantel)",
          "atributos": {},
          "precio": 20000,
          "costo": null,
          "activo": true
        },
        {
          "sku": "KIT-PLATO",
          "nombre": "Plato",
          "atributos": {},
          "precio": 12000,
          "costo": null,
          "activo": true
        },
        {
          "sku": "KIT-MOCHILA",
          "nombre": "Mochila",
          "atributos": {},
          "precio": 38000,
          "costo": null,
          "activo": true
        },
        {
          "sku": "KIT-CUCHARA",
          "nombre": "Cuchara",
          "atributos": {},
          "precio": 2900,
          "costo": null,
          "activo": true
        }
      ]
    },
    {
      "id": "cantimplora",
      "nombre": "Cantimplora sublimada",
      "categoria": "sublimado",
      "visible_web": false,
      "modificadores": [],
      "variantes": [
        {
          "sku": "CANT-STD",
          "nombre": "Cantimplora",
          "atributos": {},
          "precio": null,
          "costo": null,
          "activo": false,
          "a_cotizar": true
        }
      ]
    },
    {
      "id": "fotos_profesionales",
      "nombre": "Fotos profesionales",
      "categoria": "servicio",
      "visible_web": false,
      "modificadores": [],
      "variantes": [
        {
          "sku": "PROF-PAPEL-15X21",
          "nombre": "En papel 15x21",
          "atributos": {
            "formato": "papel",
            "medida": "15x21"
          },
          "precio": 4000,
          "costo": null,
          "activo": true
        },
        {
          "sku": "PROF-DIG",
          "nombre": "Digital",
          "atributos": {
            "formato": "digital"
          },
          "precio": 3500,
          "costo": null,
          "activo": true
        }
      ]
    },
    {
      "id": "restauracion",
      "nombre": "Restauración de fotos",
      "categoria": "servicio",
      "visible_web": false,
      "modificadores": [],
      "variantes": [
        {
          "sku": "SERV-REST",
          "nombre": "Restauración",
          "atributos": {},
          "precio": 14000,
          "costo": null,
          "activo": true
        }
      ]
    },
    {
      "id": "presentes_combos",
      "nombre": "Presentes y combos",
      "categoria": "combo",
      "visible_web": false,
      "modificadores": [],
      "variantes": [
        {
          "sku": "COMBO-CUADRO-FOTO",
          "nombre": "Cuadro + foto con diseño personalizado",
          "atributos": {},
          "precio": null,
          "costo": null,
          "activo": false,
          "a_cotizar": true
        },
        {
          "sku": "COMBO-CUADRO-FOTO-LLAV",
          "nombre": "Cuadro + foto + llavero",
          "atributos": {},
          "precio": null,
          "costo": null,
          "activo": false,
          "a_cotizar": true
        }
      ]
    }
  ]
};

let CAT = CATALOGO_V2; // catálogo activo (embebido o remoto)

/* --- Acceso al catálogo --- */
function producto(id) { return (CAT.productos || []).find(p => p.id === id) || null; }
function mod(id) { return (CAT.modificadores || []).find(m => m.id === id) || null; }
function modValor(id) { const m = mod(id); return m ? m.valor : 0; }
function modDeProducto(prodId, modId) {
    const base = mod(modId);
    if (!base) return null;
    const p = producto(prodId);
    let override = null;
    if (p && Array.isArray(p.modificadores)) {
        override = p.modificadores.find(x => (typeof x === "object" ? x.id : x) === modId) || null;
    }
    const ambito = (override && typeof override === "object" && override.ambito) ? override.ambito : base.ambito;
    return { id: base.id, nombre: base.nombre, tipo: base.tipo, ambito: ambito, valor: base.valor, incluidas: base.incluidas };
}
function varianteIman(medida) {
    const p = producto("foto_iman");
    if (!p) return null;
    return p.variantes.find(v => v.activo !== false && v.atributos && v.atributos.medida === medida) || null;
}
function montoMods(mods) { return (mods || []).reduce((s, m) => s + (m.monto || 0), 0); }

/* Montos espejo (se sincronizan desde el catálogo; no editar acá) */
let COSTO_RETOQUE = 0, COSTO_COLLAGE = 0, COSTO_FOTO_EXTRA = 0, COSTO_TEXTO_FOTO = 0, FOTOS_COLLAGE_INCLUIDAS = 5;
function sincronizarMontos() {
    COSTO_RETOQUE = modValor("retoque");
    COSTO_COLLAGE = modValor("armado_collage");
    COSTO_FOTO_EXTRA = modValor("foto_extra_collage");
    COSTO_TEXTO_FOTO = modValor("texto_impreso");
    const fe = mod("foto_extra_collage");
    FOTOS_COLLAGE_INCLUIDAS = (fe && fe.incluidas) || 5;
}
const FUENTES = [
    { nombre: "Clásica",    css: "system-ui, sans-serif" },
    { nombre: "Elegante",   css: "'Playfair Display', serif" },
    { nombre: "Manuscrita", css: "'Dancing Script', cursive" },
    { nombre: "Caligrafía", css: "'Great Vibes', cursive" },
    { nombre: "Divertida",  css: "'Pacifico', cursive" },
    { nombre: "Retro",      css: "'Lobster', cursive" },
    { nombre: "Casual",     css: "'Caveat', cursive" },
    { nombre: "Moderna",    css: "'Bebas Neue', sans-serif" },
    { nombre: "Romántica",  css: "'Satisfy', cursive" }
];

const PLANTILLAS_COLLAGE = {
    2: [[.03,.03,.94,.455],[.03,.515,.94,.455]],
    3: [[.03,.03,.94,.455],[.03,.515,.455,.455],[.515,.515,.455,.455]],
    4: [[.03,.03,.455,.455],[.515,.03,.455,.455],[.03,.515,.455,.455],[.515,.515,.455,.455]],
    5: [[.03,.03,.94,.4],[.03,.46,.455,.25],[.515,.46,.455,.25],[.03,.74,.455,.23],[.515,.74,.455,.23]],
    6: [[.03,.03,.455,.29],[.515,.03,.455,.29],[.03,.355,.455,.29],[.515,.355,.455,.29],[.03,.68,.455,.29],[.515,.68,.455,.29]]
};

/* Estructuras de UI derivadas del catálogo (cada ítem lleva su SKU).
   Collage: el precio de la variante es SOLO impresión por copia; el armado,
   las fotos extra y el retoque se cobran como modificadores (una vez por
   diseño, ver precioConocidoFoto). */
let CATALOGO_FOTOS = {}, CATALOGO_SOUVENIRS = {}, TIPOS_TAZA = [], CATALOGO_CUADROS = [];
/* Las otras dos secciones del catálogo. Los álbumes son familias igual que los
   cuadros (una tarjeta, las medidas adentro de la ficha). Los stickers no: cada
   diseño se mira y se pide suelto, así que se aplanan a una lista de a uno. */
let CATALOGO_ALBUMES = [], STICKERS_DTF = [];

function construirCatalogosUI() {
    sincronizarMontos();

    // --- Fotos (revelado + collage), agrupadas para el simulador ---
    const gruposDef = (CAT.ui && CAT.ui.grupos_fotos) || {};
    const fotos = {};
    Object.keys(gruposDef).forEach(k => {
        const g = gruposDef[k];
        fotos[k] = { titulo: g.titulo, escena: g.escena, esPolaroid: !!g.esPolaroid, esCollage: !!g.esCollage, items: [] };
    });
    const fotosDe = (v) => {
        const arr = [];
        if (v.imagen) arr.push(v.imagen);
        (v.imagenes_extra || []).forEach(u => { if (u) arr.push(u); });
        return arr;
    };
    /* «Visible en la tienda web» es una casilla de la app de administración:
       el artículo existe y se vende en el mostrador, pero no se publica acá.
       Se respetaba solo en los cuadros, así que destildarla en un revelado, un
       souvenir o una taza no hacía absolutamente nada. Se compara contra false
       a propósito: el catálogo embebido no trae la clave, y ausente = visible. */
    const seVendeEnLaWeb = (v) => v.activo !== false && v.visible_web !== false;

    const meterVariante = (v) => {
        const g = v.render && v.render.grupo;
        if (!g || !fotos[g] || !seVendeEnLaWeb(v)) return;
        if (v.especial) {
            fotos[g].items.push({ sku: v.sku, nombre: v.nombre, precio: 0, especial: true, estilo: "sin-borde", fotos: fotosDe(v) });
        } else {
            const estilo = (v.atributos && v.atributos.estilo === "polaroid") ? "polaroid" : "sin-borde";
            fotos[g].items.push({ sku: v.sku, nombre: v.nombre, precio: v.precio, w: v.render.w, h: v.render.h, estilo: estilo, fotos: fotosDe(v) });
        }
    };
    const rev = producto("revelado");
    if (rev) rev.variantes.forEach(meterVariante);
    const coll = producto("collage");
    if (coll) coll.variantes.forEach(meterVariante);
    CATALOGO_FOTOS = fotos;
    // La preview en celular no debe depender del catálogo remoto (que trae escena 'escritorio'):
    if (CATALOGO_FOTOS.chicos) CATALOGO_FOTOS.chicos.escena = "celular";
    if (CATALOGO_FOTOS.polaroid) CATALOGO_FOTOS.polaroid.escena = "celular";

    // --- Souvenirs ---
    const souv = {};
    [["foto_tarjeta", "tarjeta"], ["foto_iman", "iman"], ["llaveros", "llaveros"], ["pines", "pines"]].forEach(par => {
        const p = producto(par[0]);
        if (!p || p.visible_web === false) return;
        const items = p.variantes
            .filter(v => seVendeEnLaWeb(v) && v.precio != null)
            .map(v => ({ sku: v.sku, nombre: v.nombre, precio: v.precio, fotos: fotosDe(v) }));
        if (items.length) souv[par[1]] = { titulo: p.nombre, items: items };
    });
    CATALOGO_SOUVENIRS = souv;

    // --- Tazas ---
    const taz = producto("tazas");
    TIPOS_TAZA = taz ? taz.variantes.filter(seVendeEnLaWeb).map(v => ({ sku: v.sku, nombre: v.nombre, precio: v.precio, fotos: fotosDe(v) })) : [];

    /* --- Cuadros ---
       Producto aparte del revelado y del collage: el cuadro se vende solo y
       después se le vincula (opcional) una foto o un collage del cliente.
       Entra acá cualquier producto cuya CATEGORÍA empiece con "cuadro", que es
       lo que se carga desde la app de administración. No necesita la columna
       "render": las medidas salen del nombre de la variante (ej. "20x30 cm"). */
    /* Familias por categoría: mismo armado para cuadros y para álbumes. Las
       filas del mismo producto son las combinaciones que existen (terminación ×
       medida) y se agrupan en UNA familia: el catálogo muestra una tarjeta y la
       ficha arma los selectores con la columna "atributos". */
    const familiasDe = (reCategoria, tipo) => {
        const salida = [];
        (CAT.productos || []).forEach(p => {
            if (p.visible_web === false) return;
            if (!reCategoria.test(String(p.categoria || "").trim())) return;
            const opciones = [];
            (p.variantes || []).forEach(v => {
                if (v.activo === false || v.visible_web === false) return;
                if (v.precio == null && !v.a_cotizar) return;
                const at = {};
                Object.keys(v.atributos || {}).forEach(k => {
                    const val = String(v.atributos[k] == null ? "" : v.atributos[k]).trim();
                    if (val) at[k] = val;
                });
                // La medida sale del atributo; si no está, del nombre de la variante.
                const textoMedida = String(at.medida || v.nombre || "");
                const cm = medidasCm(textoMedida);
                opciones.push({
                    sku: v.sku,
                    nombre: String(v.nombre || "").trim(),   // lo que se lee en la ficha
                    atributos: at,
                    precio: v.precio,
                    aCotizar: !!v.a_cotizar,
                    w: (v.render && v.render.w) || cm.w,
                    h: (v.render && v.render.h) || cm.h,
                    /* Medida normalizada ("20x30") para poder filtrar y ordenar aunque
                       en la hoja esté escrita "20 x 30 cm" o solo en el nombre. */
                    medida: medidaClave(textoMedida),
                    fotos: fotosDe(v)
                });
            });
            if (opciones.length) {
                salida.push({
                    id: p.id, producto: p.nombre, tipo: tipo, opciones: opciones,
                    material: tipo === "cuadro" ? materialDe(p, opciones) : ""
                });
            }
        });
        return salida;
    };

    /* --- Cuadros ---
       Producto aparte del revelado y del collage: el cuadro se vende solo y
       después se le vincula (opcional) una foto o un collage del cliente.
       Entra acá cualquier producto cuya CATEGORÍA empiece con "cuadro", que es
       lo que se carga desde la app de administración. */
    CATALOGO_CUADROS = familiasDe(/^cuadro/i, "cuadro");

    /* --- Álbumes ---
       Misma mecánica: categoría que empiece con "album"/"álbum" en la hoja. */
    CATALOGO_ALBUMES = familiasDe(/^(album|álbum)/i, "album");

    /* --- Stickers DTF ---
       Acá cada FILA de la hoja es un sticker distinto (su diseño, su foto y su
       precio), no una variante de algo: por eso se aplanan. Cae adentro
       cualquier producto cuya categoría empiece con "sticker" o "dtf".
       La foto tiene que ser PNG con fondo transparente: la plancha de abajo los
       muestra pegados sobre el fondo, sin recuadro que los disimule. */
    const stk = [];
    (CAT.productos || []).forEach(p => {
        if (p.visible_web === false) return;
        if (!/^(sticker|dtf|calcoman)/i.test(String(p.categoria || "").trim())) return;
        (p.variantes || []).forEach(v => {
            if (!seVendeEnLaWeb(v)) return;
            if (v.precio == null && !v.a_cotizar) return;
            const fotos = fotosDe(v);
            stk.push({
                sku: v.sku,
                nombre: String(v.nombre || p.nombre || "").trim(),
                producto: String(p.nombre || "").trim(),
                precio: v.precio,
                aCotizar: !!v.a_cotizar,
                fotos: fotos,
                img: fotos[0] || ""
            });
        });
    });
    /* Sin foto no hay sticker que mostrar: la sección entera es visual. */
    STICKERS_DTF = stk.filter(x => x.img);
}
construirCatalogosUI();

/* Refresco remoto del catálogo (pestaña "Catalogo" de la hoja, vía Apps Script).
   Si falla o no valida, se sigue usando el embebido sin molestar al usuario.

   OJO: el catálogo embebido NO trae los cuadros, que viven solo en la hoja. Si
   esto no llega, la sección de cuadros queda vacía y parece que no hay nada
   para vender. Por eso acá se avisa en qué estado está y se reintenta. */
let ultimoRefrescoCat = 0;
let estadoCatalogo = "cargando";   // cargando | listo | error

/* La tienda es una sola página: si el catálogo llega DESPUÉS de que el cliente
   abrió la pantalla, hay que repintarla o se queda mirando el vacío. */
function refrescarCatalogoAbierto() {
    const abierta = id => { const p = document.getElementById(id); return p && !p.classList.contains("oculto"); };
    if (abierta("p-catalogo")) renderCatalogo();
    if (abierta("p-albumes")) renderAlbumes();
    /* Los stickers se repintan enteros (carrusel + plancha): si llegaron recién,
       la pantalla estaba mostrando el cartel de "buscando". */
    if (abierta("p-stickers")) renderSeccionStickers();
    if (abierta("p-revelar")) renderRevelar();
    if (abierta("p-calendario")) refrescarCalAbierto();
}
function reintentarCatalogo() {
    estadoCatalogo = "cargando";
    refrescarCatalogoAbierto();
    cargarCatalogoRemoto();
}
function cargarCatalogoRemoto(reintento) {
    if (!PEDIDOS_URL) { estadoCatalogo = "listo"; return; }
    ultimoRefrescoCat = Date.now();
    const ctrl = ("AbortController" in window) ? new AbortController() : null;
    /* Apps Script tarda varios segundos cuando está frío, y en un celular con
       señal floja 5 s se cortaban antes de tiempo. */
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 15000) : null;
    /* El "?t=" cambia en cada pedido: sin eso el navegador puede servir la
       respuesta guardada y un producto recién cargado en administración no
       aparecería hasta que al cliente se le venza la caché. */
    fetch(PEDIDOS_URL + "?accion=catalogo&t=" + Date.now(),
          Object.assign({ cache: "no-store" }, ctrl ? { signal: ctrl.signal } : {}))
        .then(r => r.json())
        .then(data => {
            if (data && Array.isArray(data.productos) && Array.isArray(data.modificadores)) {
                CAT = data;
                // La hoja no puede representar overrides por producto (ej. retoque
                // por_diseño en collage): el ida y vuelta los aplana a "[object Object]".
                // Restauramos la config estructural de modificadores desde el embebido;
                // los PRECIOS igual siguen viniendo de la hoja.
                (CATALOGO_V2.productos || []).forEach(pe => {
                    const pr = (CAT.productos || []).find(p => p.id === pe.id);
                    if (pr && Array.isArray(pe.modificadores)) pr.modificadores = pe.modificadores;
                });
                construirCatalogosUI();
                /* Si en la hoja se despublicaron todas las tazas, dejar la del
                   catálogo embebido cobraría un precio que ya no existe. */
                if (typeof taza !== "undefined" && taza) taza.tipo = TIPOS_TAZA[1] || TIPOS_TAZA[0] || null;
                actualizarEtiquetasPrecios();
                estadoCatalogo = "listo";
                refrescarCatalogoAbierto();
                refrescarPacksAbierto();
                aplicarEnlaceInicial();   // el cuadro compartido recién ahora existe
                console.log("Catálogo remoto cargado (v" + ((data.meta && data.meta.version) || "?") + ").");
            } else {
                throw new Error("respuesta sin catálogo");
            }
        })
        .catch(() => {
            /* Un solo reintento: levanta el caso típico (Apps Script frío) sin
               castigar con esperas al que de verdad no tiene señal. */
            if (!reintento) { setTimeout(() => cargarCatalogoRemoto(true), 2500); return; }
            estadoCatalogo = "error";
            refrescarCatalogoAbierto();
            console.log("Catálogo remoto no disponible; se usa el embebido v" + ((CATALOGO_V2.meta && CATALOGO_V2.meta.version) || "?") + ".");
        })
        .finally(() => { if (timer) clearTimeout(timer); });
}

/* La tienda no se recarga nunca (es una sola página): sin esto, quien la deja
   abierta seguiría viendo el catálogo de cuando entró. Al volver a la pestaña
   se refresca, como mucho una vez cada cinco minutos. */
document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    if (Date.now() - ultimoRefrescoCat < 5 * 60 * 1000) return;
    cargarCatalogoRemoto();
});

/* Etiquetas de precio del HTML que dependen del catálogo */
function actualizarEtiquetasPrecios() {
    const set = (id, txt) => { const el = document.getElementById(id); if (el) el.innerText = txt; };
    set("lbl-monto-retoque", formatear(COSTO_RETOQUE));
    set("lbl-monto-texto", formatear(COSTO_TEXTO_FOTO));
    set("lbl-monto-texto-modal", formatear(COSTO_TEXTO_FOTO));
    set("lbl-monto-armado", formatear(COSTO_COLLAGE));
    set("lbl-monto-foto-extra", formatear(COSTO_FOTO_EXTRA));
    set("lbl-fotos-incluidas", String(FOTOS_COLLAGE_INCLUIDAS));
}

const MESES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];

const EVENTOS = {
    danzas: { titulo: "Danzas", campos: [
        { id: "academia", label: "Academia / nombre", tipo: "text", ph: "Ej: Academia de danzas Brisé" },
        { id: "anio", label: "Año", tipo: "number", ph: "Ej: 2026" },
        { id: "lugar", label: "Lugar", tipo: "text", ph: "Ej: Teatro Español, Trelew" },
        { id: "fecha", label: "Fecha", tipo: "date" }
    ]},
    actos: { titulo: "Actos escolares", campos: [
        { id: "nivel", label: "Nivel", tipo: "select", opciones: ["Jardín", "Escuela", "Primaria"] },
        { id: "modalidad", label: "Tipo de acto", tipo: "select", opciones: ["Académico", "Artístico"] },
        { id: "escuela", label: "Número y nombre de la escuela", tipo: "text", ph: "Ej: Escuela N° 123 D. F. Sarmiento" },
        { id: "anio", label: "Año", tipo: "number", ph: "Ej: 2026" },
        { id: "mes", label: "Mes", tipo: "select", opciones: MESES }
    ]},
    bautismos: { titulo: "Bautismos", campos: [
        { id: "tipoLugar", label: "Tipo de lugar", tipo: "select", opciones: ["Parroquia", "Iglesia", "Otro"] },
        { id: "lugar", label: "Nombre del lugar", tipo: "text", ph: "Ej: Parroquia María Auxiliadora" },
        { id: "fecha", label: "¿Cuándo fue?", tipo: "date" }
    ]},
    otros: { titulo: "Otros eventos", campos: [
        { id: "detalle", label: "Contanos qué evento buscás", tipo: "textarea", ph: "Ej: Cumpleaños de 15, lugar y fecha" },
        { id: "fecha", label: "Fecha (si la sabés)", tipo: "date" }
    ]}
};

/* Estado en memoria */
let flujo = "pedido";
let cliente = { nombre: "", telefono: "", email: "" };
let carrito = [];
let grupoActual = null;
/* La clave del grupo ("chicos", "collage"…), no el objeto: es lo que viaja en
   la URL para poder rearmar el simulador al refrescar o al compartirlo. */
let grupoActualKey = "";
let selFoto = { sku: "", nombre: "", precio: 0, estilo: "sin-borde", especial: false };
let adjuntosSim = [];
let selSouv = { sku: "", nombre: "", precio: 0, subtitulo: "" };
let adjuntosSouv = [];
/* TIPOS_TAZA[1] es la cerámica (la que más se vende). El "|| …" es por si la
   hoja se quedó con una sola taza publicada, o con ninguna. */
let taza = { tipo: TIPOS_TAZA[1] || TIPOS_TAZA[0] || null, tieneFondo: false };
let fotoTazaSel = null;
let zTop = 1;
let zBottom = 0;
let eventoActual = null;

/* =========================================================
   2) NAVEGACIÓN
   ========================================================= */
function mostrar(id) {
    /* En la compu los menús intermedios (qué pedir, qué tamaño, qué souvenir)
       no hacen falta: esas opciones son pestañas del taller. */
    if (escritorio.matches && SALTEA_EN_ESCRITORIO[id] && SALTEA_EN_ESCRITORIO[id]()) return;
    const bienv = document.getElementById("p-bienvenida");
    if (bienv) bienv.classList.remove("intro");
    document.querySelectorAll(".pantalla").forEach(p => p.classList.add("oculto"));
    document.getElementById(id).classList.remove("oculto");
    document.body.classList.toggle("en-portada", id === "p-bienvenida");
    document.body.classList.toggle("en-historia", id === "p-recuerdo");
    document.documentElement.classList.toggle("hs-snap", id === "p-recuerdo");
    document.body.classList.toggle("en-taller", !!TALLER_NAV[id]);
    ubicarTallerNav(id);
    setTimeout(ajustarAltoVista, 0);
    pintarBotonCompartir(id);
    window.scrollTo(0, 0);
    /* La URL acompaña a la pantalla: el catálogo lleva sus filtros y el resto
       queda pelado. Si no, el cliente compartiría desde el carrito un enlace a
       un cuadro que ya no está mirando. */
    sincronizarUrl(id);
    if (id === "p-carrito") renderCarrito();
    /* Pageview virtual: sin esto GTM contaría una sola visita por cliente,
       porque nunca se recarga la página. */
    medir("pantalla_vista", {
        pantalla_id: id,
        pantalla: NOMBRE_PANTALLA[id] || id,
        items_carrito: carrito.length
    });
    /* El carrito con ítems es el paso previo a enviar: sirve para medir
       cuántos llegan hasta acá y no terminan enviando. */
    if (id === "p-carrito" && carrito.length) {
        medir("iniciar_checkout", { value: totalCarrito(), items: carrito.length, currency: "ARS" });
    }
}
/* =========================================================
   VERSIÓN DE ESCRITORIO: el taller del pedido
   En la compu, revelado, taza y souvenirs son una sola pantalla de trabajo:
   arriba pestañas (qué producto → qué tamaño o tipo) y abajo dos columnas,
   las opciones a la izquierda y a la derecha la vista (living/celular, el
   diseñador de la taza o del collage, la foto del producto) con el precio y
   el botón de agregar. En el celular nada de esto se activa.
   ========================================================= */
const escritorio = window.matchMedia("(min-width: 1024px)");
/* Pantallas que llevan la barra de pestañas del taller. */
const TALLER_NAV = { "p-simulador": "revelado", "p-taza": "taza", "p-calendario": "calendario", "p-souv-modelo": "souvenirs" };
/* Qué va a la columna derecha de cada pantalla de dos columnas. */
const TALLER_VISTA = {
    /* Del collage y la taza pasa a la derecha solo el lienzo: sus herramientas
       quedan a la izquierda, así la columna de la vista entra en la pantalla. */
    "p-simulador":   ["#sim-vista", "#lienzo-collage", "#p-simulador > .caja-precio"],
    "p-taza":        ["#taza-disenador", "#p-taza > .caja-precio"],
    "p-calendario":  ["#cal-disenador", "#p-calendario > .caja-precio"],
    "p-souv-modelo": ["#souv-vista", "#p-souv-modelo > .caja-precio"],
    "p-ficha":       ["#ficha-foto-caja", "#ficha-thumbs", "#p-ficha > .caja-precio"]
};
/* Menús que en la compu se saltean: devuelven true si pudieron ir directo
   al taller (si el catálogo todavía no cargó, se muestra el menú común). */
const SALTEA_EN_ESCRITORIO = {
    "p-menu":       () => abrirRevelado(),
    "p-categorias": () => abrirRevelado(),
    "p-souvenirs":  () => abrirSouvenirDirecto()
};
function abrirRevelado(key) {
    const k = key || (CATALOGO_FOTOS[grupoActualKey] ? grupoActualKey : "medianos");
    if (!CATALOGO_FOTOS[k]) return false;
    cargarSimulador(k);
    return true;
}
function abrirSouvenirDirecto(key) {
    const keys = Object.keys(CATALOGO_SOUVENIRS);
    const k = key || (CATALOGO_SOUVENIRS[selTipoSouv] ? selTipoSouv : keys[0]);
    if (!k) return false;
    elegirTipoSouv(k);
    return true;
}
/* Cambiar de producto o de tamaño rearma la pantalla y se pierden las fotos
   que todavía no se agregaron al carrito: se avisa antes. */
function hayTrabajoSinGuardar() {
    const visible = document.querySelector(".pantalla:not(.oculto)");
    const id = visible && visible.id;
    if (id === "p-simulador") return adjuntosSim.length > 0;
    if (id === "p-taza") return document.querySelectorAll("#lienzo-taza img").length > 0;
    if (id === "p-calendario") return document.querySelectorAll("#lienzo-cal .foto-cal").length > 0;
    if (id === "p-souv-modelo") return adjuntosSouv.length > 0;
    return false;
}
function confirmarCambio() {
    return !hayTrabajoSinGuardar() ||
        confirm("Tenés fotos o un diseño que todavía no agregaste al carrito. Si cambiás, se pierden.\n\n¿Cambiar igual?");
}
function irATaller(tab, sub) {
    const actual = TALLER_NAV[(document.querySelector(".pantalla:not(.oculto)") || {}).id];
    const mismo = actual === tab && (sub === undefined ||
        (tab === "revelado" ? sub === grupoActualKey : sub === selTipoSouv));
    if (mismo || !confirmarCambio()) return;
    if (tab === "revelado") { flujo = "pedido"; abrirRevelado(sub); }
    if (tab === "taza") abrirTaza();
    if (tab === "calendario") abrirCalendario();
    if (tab === "souvenirs") { if (!abrirSouvenirDirecto(sub)) abrirSouvenirs(); }
}
function ubicarTallerNav(id) {
    const nav = document.getElementById("taller-nav");
    if (!nav) return;
    if (!TALLER_NAV[id]) { nav.classList.remove("visible"); return; }
    const pant = document.getElementById(id);
    const barra = pant.querySelector(".barra-sup");
    if (barra) barra.after(nav); else pant.prepend(nav);
    nav.classList.add("visible");
    pintarTallerNav(TALLER_NAV[id]);
}
function pintarTallerNav(tab) {
    document.querySelectorAll("#taller-nav .tn-tabs button").forEach(b =>
        b.classList.toggle("activo", b.dataset.tab === tab));
    const sub = document.getElementById("tn-sub");
    let opciones = [], activa = null;
    if (tab === "revelado") {
        opciones = Object.keys(CATALOGO_FOTOS).map(k => [k, CATALOGO_FOTOS[k].titulo]);
        activa = grupoActualKey;
    } else if (tab === "souvenirs") {
        opciones = Object.keys(CATALOGO_SOUVENIRS).map(k => [k, CATALOGO_SOUVENIRS[k].titulo]);
        activa = selTipoSouv;
    }
    sub.innerHTML = "";
    sub.classList.toggle("oculto", !opciones.length);
    opciones.forEach(([k, titulo]) => {
        const b = document.createElement("button");
        b.type = "button"; b.textContent = titulo;
        if (k === activa) b.className = "activo";
        b.onclick = () => irATaller(tab, k);
        sub.appendChild(b);
    });
}
/* Dos columnas: lo de TALLER_VISTA pasa a la derecha y el resto a la
   izquierda. Cada nodo que se mueve deja una marca en su lugar, así al volver
   a una pantalla angosta todo regresa exactamente adonde estaba. */
function armarTaller(id) {
    const pant = document.getElementById(id);
    if (!pant || pant.__taller) return;
    const cols = document.createElement("div"); cols.className = "taller-cols";
    const ctrl = document.createElement("div"); ctrl.className = "taller-ctrl";
    const vista = document.createElement("div"); vista.className = "taller-vista";
    const movidos = TALLER_VISTA[id].map(sel => document.querySelector(sel)).filter(Boolean).map(n => {
        const marca = document.createComment("taller");
        n.before(marca); vista.appendChild(n);
        return [n, marca];
    });
    const quedan = [...pant.childNodes].filter(n => !(n.nodeType === 1 &&
        (n.classList.contains("barra-sup") || n.id === "taller-nav")));
    quedan.forEach(n => ctrl.appendChild(n));
    cols.append(ctrl, vista);
    pant.appendChild(cols);
    pant.__taller = { cols, movidos, quedan };
}
function desarmarTaller(id) {
    const pant = document.getElementById(id), t = pant && pant.__taller;
    if (!t) return;
    t.quedan.forEach(n => pant.insertBefore(n, t.cols));
    t.movidos.forEach(([n, marca]) => marca.replaceWith(n));
    t.cols.remove();
    /* Sin el achique de ajustarAltoVista(): en el celular va a lo ancho. */
    const vis = pant.querySelector(VISUAL_TALLER[id]);
    if (vis) { vis.style.width = ""; vis.style.maxHeight = ""; vis.style.marginLeft = ""; vis.style.marginRight = ""; }
    pant.__taller = null;
}
function acomodarEscritorio() {
    Object.keys(TALLER_VISTA).forEach(id => escritorio.matches ? armarTaller(id) : desarmarTaller(id));
}
/* La columna derecha entra entera en la pantalla: si con la vista a su
   tamaño natural el precio y el botón quedan abajo del borde, la vista se
   achica (conservando su proporción) lo justo para que entren.
   El lienzo de la taza solo se ajusta vacío: las fotos van ubicadas en
   píxeles y cambiarle el tamaño después las correría. */
const VISUAL_TALLER = {
    "p-simulador":   "#escena",
    "p-taza":        "#lienzo-taza",
    "p-calendario":  "#lienzo-cal",
    "p-souv-modelo": "#souv-vista > *",
    "p-ficha":       "#ficha-foto-caja"
};
function topDoc(el) { let t = 0; while (el) { t += el.offsetTop; el = el.offsetParent; } return t; }
function ajustarAltoVista() {
    const pant = document.querySelector(".pantalla.taller:not(.oculto)");
    if (!escritorio.matches || !pant || !pant.__taller) return;
    const vis = pant.querySelector(VISUAL_TALLER[pant.id]);
    if (!vis || !vis.offsetHeight) return;
    if (pant.id === "p-taza" && vis.children.length) return;
    vis.style.width = ""; vis.style.maxHeight = ""; vis.style.marginLeft = ""; vis.style.marginRight = "";
    const cols = pant.__taller.cols, vista = cols.querySelector(".taller-vista");
    /* offsetTop y no getBoundingClientRect: la pantalla entra con una
       animación que la desplaza y la columna es sticky. */
    const sobra = topDoc(cols) + vista.offsetHeight + 16 - window.innerHeight;
    if (sobra <= 0) return;
    const h = vis.offsetHeight, w = vis.offsetWidth;
    const nuevoH = Math.max(200, h - sobra);
    if (vis.tagName === "IMG") { vis.style.maxHeight = nuevoH + "px"; return; }
    vis.style.width = Math.round(w * nuevoH / h) + "px";
    vis.style.marginLeft = vis.style.marginRight = "auto";
}
window.addEventListener("resize", () => setTimeout(ajustarAltoVista, 0));

acomodarEscritorio();
if (escritorio.addEventListener) escritorio.addEventListener("change", acomodarEscritorio);
else if (escritorio.addListener) escritorio.addListener(acomodarEscritorio);

/* Foto del souvenir elegido, para la columna derecha. Sin fotos cargadas en
   el catálogo se muestra un cartel con el nombre. */
const EMOJI_SOUV = { tarjeta: "📇", iman: "🧲", llaveros: "🔑", pines: "📌" };
function pintarVistaSouv(item) {
    const caja = document.getElementById("souv-vista");
    if (!caja) return;
    const fotos = (item.fotos || []).filter(Boolean);
    caja.innerHTML = "";
    if (fotos.length) {
        const im = document.createElement("img");
        im.onload = () => setTimeout(ajustarAltoVista, 0);
        im.src = fotos[0]; im.alt = item.nombre; im.className = "souv-foto";
        caja.appendChild(im);
    } else {
        const ph = document.createElement("div"); ph.className = "souv-sinfoto";
        const e = document.createElement("span"); e.className = "souv-emoji"; e.textContent = EMOJI_SOUV[selTipoSouv] || "🎁";
        const grupo = CATALOGO_SOUVENIRS[selTipoSouv];
        const t = document.createElement("strong");
        t.textContent = (grupo ? grupo.titulo + " · " : "") + item.nombre;
        ph.append(e, t); caja.appendChild(ph);
        setTimeout(ajustarAltoVista, 0);
    }
}

/* El pedido arranca directo en el menú: los datos del cliente se piden recién
   al agregar el primer ítem al carrito (menos fricción, menos rebote).
   Los eventos tampoco los piden de entrada: para mirar las fotos no hacen
   falta. La consulta del plan B los pide al enviar. */
function irAPedido() { flujo = "pedido"; mostrar("p-menu"); }
function irAEventos() { abrirEventos(); }

/* ── Puerta de datos del cliente ──
   Devuelve true si ya están cargados. Si no, guarda la acción pendiente,
   muestra el formulario y la retoma al guardar. */
let pendienteTrasDatos = null;
let pantallaPrevia = null;
function datosClienteListos() { return !!(cliente.nombre && cliente.telefono); }
function conDatosCliente(accion) {
    if (datosClienteListos()) return true;
    pendienteTrasDatos = accion;
    const actual = document.querySelector(".pantalla:not(.oculto)");
    pantallaPrevia = actual ? actual.id : "p-menu";
    mostrar("p-cliente");
    return false;
}
function volverDeDatos() {
    pendienteTrasDatos = null;
    const destino = pantallaPrevia || "p-bienvenida";
    pantallaPrevia = null;
    mostrar(destino);
}

/* Intención elegida en el catálogo: lleva directo al producto que tocó "Pedir".
   Ya no espera a los datos del cliente (se piden al agregar al carrito). */
let intencionCatalogo = null;
/* El tercer argumento es opcional: la medida que venía filtrada en el catálogo,
   para abrir la ficha ya parada en ella. */
function pedirDeCatalogo(tipo, arg, medida) { flujo = "pedido"; aplicarIntencionCatalogo({ tipo, arg, medida }); }
function aplicarIntencionCatalogo(ic) {
    if (ic.tipo === "foto") { cargarSimulador(ic.arg); }
    else if (ic.tipo === "ficha") { abrirFicha(ic.arg, ic.medida); }   // la ficha decide sola a dónde vuelve
    else if (ic.tipo === "categorias") { mostrar("p-categorias"); }
    else if (ic.tipo === "taza") { abrirTaza(); }
    else if (ic.tipo === "souvenirs") { abrirSouvenirs(); }
    else { mostrar("p-menu"); }
}

/* =========================================================
   CATÁLOGO tipo market (previsualizaciones + precios del catálogo)
   ========================================================= */
/* true = cuadros, álbumes y stickers se muestran sin precio ni carrito: en vez
   de «Agregar» dicen «Consultar stock» y abren WhatsApp con el producto elegido
   (decisión del 16/11/2026). En false vuelve todo como antes. */
const CATALOGO_SIN_PRECIO = true;
function consultarStock(producto) {
    medir("consultar_stock", { producto: producto });
    const msg = "Hola! Quería consultar si tienen stock de: " + producto;
    window.open("https://wa.me/" + TELEFONO_WA + "?text=" + encodeURIComponent(msg), "_blank", "noopener");
}
function consultarStockFicha() {
    if (!fichaFamilia) return;
    const titulo = tituloCuadro(fichaFamilia.producto, fichaSel ? fichaSel.nombre : "");
    consultarStock(titulo + (fichaFamilia.material ? " (" + fichaFamilia.material + ")" : "") +
        "\n" + urlDeFicha(fichaFamilia, medidaDeFicha()));
}
const ETIQUETA_CONSULTAR = '<span class="cat-consultar">💬 Consultar stock</span>';
function minPrecio(items) {
    const ps = (items || []).map(i => i.precio).filter(p => p != null && p > 0);
    return ps.length ? Math.min(...ps) : null;
}
/* Marco vacío con la proporción y la medida del artículo. Es lo que se ve
   mientras no tenga fotos cargadas: antes se dibujaba un cuadro de color
   inventado, que el cliente leía como si fuera el producto. */
function marcoVacio(w, h, texto) {
    const landscape = (w || 1) >= (h || 1);
    const size = landscape ? "width:66%;" : "height:80%;";
    return '<div class="marco-vacio" style="aspect-ratio:' + (w || 1) + '/' + (h || 1) + ';' + size + '">' +
        (texto || "") + "</div>";
}
function previewCuadro(w, h, texto) {
    return '<div class="cat-preview">' + marcoVacio(w, h, texto) + "</div>";
}

/* ── Clasificación de los cuadros: tipo (material) y medida ──
   La medida se normaliza a "20x30" venga como venga escrita, y el material sale
   del atributo "material" de la hoja. Si esa fila todavía no lo tiene cargado se
   deduce del nombre del producto, así los artículos viejos también se filtran. */
function medidaClave(texto) {
    const m = String(texto || "").match(/(\d+)\s*[xX×]\s*(\d+)/);
    return m ? m[1] + "x" + m[2] : "";
}
function areaMedida(clave) {
    const m = String(clave || "").match(/(\d+)x(\d+)/);
    return m ? (+m[1]) * (+m[2]) : 0;
}
/* Cada material con las palabras que lo delatan en el nombre del producto. El
   orden manda: "portarretrato de aluminio símil madera" es de aluminio, así que
   aluminio se pregunta antes que madera. */
const MATERIALES = [
    { nombre: "Aluminio", claves: ["aluminio", "metal", "metálico", "metalico"] },
    { nombre: "Plástico", claves: ["plástico", "plastico", "acrílico", "acrilico", "pvc", "polímero", "polimero"] },
    { nombre: "Vidrio",   claves: ["vidrio", "cristal", "clip"] },
    { nombre: "Madera",   claves: ["madera", "mdf", "fibrofácil", "fibrofacil", "pino"] }
];
/* Sin tildes y en minúscula, para que "plástico" y "plastico" busquen igual.
   El rango de acentos va con \u dentro de un RegExp de texto: así no depende de
   cómo se guarde (o se reguarde) este archivo. */
const RE_ACENTOS = new RegExp("[\\u0300-\\u036f]", "g");
function normalizarTexto(t) {
    return String(t || "").toLowerCase().normalize("NFD").replace(RE_ACENTOS, "");
}
function materialDe(producto, opciones) {
    // 1) Lo cargado a mano en la hoja gana siempre.
    const puesto = (opciones || []).map(o => (o.atributos && o.atributos.material) || "").find(Boolean);
    if (puesto) return String(puesto).trim();
    // 2) Si no, se deduce del nombre del producto (nunca del nombre de la
    //    variante: ahí "símil madera" es un color, no el material).
    const txt = normalizarTexto((producto && producto.nombre) || "");
    const hallado = MATERIALES.find(m => m.claves.some(c => txt.indexOf(normalizarTexto(c)) >= 0));
    return hallado ? hallado.nombre : "";
}
/* Medidas distintas que tiene la familia, de la más chica a la más grande. */
function medidasDeFamilia(fam) {
    const vistas = [];
    (fam.opciones || []).forEach(o => { if (o.medida && vistas.indexOf(o.medida) < 0) vistas.push(o.medida); });
    return vistas.sort((a, b) => areaMedida(a) - areaMedida(b));
}
const FICHAS = {}; // familias de cuadros que abren una ficha de producto (por id de producto)

/* --- Ejes de variación ---
   Salen de la columna "atributos" de la hoja (JSON por fila, ej.
   {"color":"Símil madera gris claro","medida":"13x18 cm"}). Cada clave es un
   selector en la ficha; el orden de acá manda, y una clave nueva que no esté
   en la lista se agrega al final sin tocar código. */
const EJES_CUADRO = {
    color:  { titulo: "el color / la terminación", plural: "colores" },
    medida: { titulo: "la medida",                 plural: "medidas" }
};
/* Atributos que clasifican el artículo pero no se eligen dentro de la ficha:
   el material es el mismo para toda la familia y ya se filtra en el catálogo. */
const EJES_NO_ELEGIBLES = ["material", "tipo"];
function defEje(clave) {
    return EJES_CUADRO[clave] ||
        { titulo: clave, plural: clave + (/s$/i.test(clave) ? "" : "s") };
}
/* Ejes que la familia usa de verdad: clave + valores distintos, en el orden en
   que están en la hoja. Un eje con un solo valor no se muestra (no hay nada que
   elegir), pero el valor sigue estando en el nombre de la variante. */
function ejesDeFamilia(fam) {
    const valores = {}, orden = [];
    (fam.opciones || []).forEach(o => {
        Object.keys(o.atributos || {}).forEach(k => {
            if (!valores[k]) { valores[k] = []; orden.push(k); }
            if (valores[k].indexOf(o.atributos[k]) < 0) valores[k].push(o.atributos[k]);
        });
    });
    const conocidos = Object.keys(EJES_CUADRO);
    const peso = k => { const i = conocidos.indexOf(k); return i < 0 ? conocidos.length : i; };
    return orden.sort((a, b) => peso(a) - peso(b))
        .filter(k => EJES_NO_ELEGIBLES.indexOf(k) < 0)
        .filter(k => valores[k].length > 1)
        .map(k => ({ clave: k, titulo: defEje(k).titulo, plural: defEje(k).plural, valores: valores[k] }));
}
/* El precio que se le muestra al cliente.
   "A cotizar" es lo que se dice cuando NO hay número. Si la fila tiene un precio
   cargado, ese número manda aunque además esté marcada "a cotizar": la marca
   pasa a ser una nota ("a confirmar"), que es exactamente lo que el carrito
   viene haciendo desde siempre (cobra el precio y aclara al lado).
   Hace falta porque las dos cosas conviven en la hoja: cargar un precio desde
   la pantalla de Precios de la app NO destilda "a cotizar", así que esconder el
   número dejaba el catálogo entero diciendo "A cotizar" con los precios puestos. */
function precioDe(o) {
    return (o && o.precio != null && o.precio > 0) ? o.precio : null;
}
/* Nota chiquita para la fila que tiene precio Y la marca de cotizar. */
function notaACotizar(o) {
    return (o && o.aCotizar && precioDe(o) != null) ? ' <small>a confirmar</small>' : "";
}
function preciosDeFamilia(fam) {
    return (fam.opciones || []).map(precioDe).filter(p => p != null);
}

/* Preview con las fotos reales del producto (principal + resto). Los thumbs
   cambian la foto grande al tocarlos. Se usa cuando el artículo tiene fotos
   cargadas desde el panel de administración; si no, se cae al dibujo. */
function previewFotos(item, id) {
    const fotos = (item.fotos || []).filter(Boolean);
    const idm = "catf-" + (id || item.sku);
    let html = '<div class="cat-preview foto-real">' +
        '<img id="' + idm + '" class="cat-foto-main" src="' + fotos[0] + '" alt="Foto del producto" loading="lazy">';
    if (fotos.length > 1) {
        html += '<div class="cat-thumbs">' + fotos.map((f, i) =>
            '<img src="' + f + '" class="' + (i === 0 ? "activa" : "") +
            '" onclick="swapCatFoto(\'' + idm + '\',\'' + f + '\',this)" alt="">').join("") + "</div>";
    }
    return html + "</div>";
}
function swapCatFoto(idm, url, el) {
    const img = document.getElementById(idm);
    if (img) img.src = url;
    const cont = el.parentElement;
    cont.querySelectorAll("img").forEach(t => t.classList.toggle("activa", t === el));
}

/* "Portarretrato de madera" + "20x30 cm". La medida puede faltar: sin esto
   quedaría un espacio colgando al final del título. */
function tituloCuadro(etiqueta, nombre) { return (etiqueta + " " + (nombre || "")).trim(); }

/* Una tarjeta por familia (producto de la hoja), no por combinación: si el
   portarretrato viene en 5 terminaciones y 3 medidas, el catálogo muestra una
   sola tarjeta y las 15 combinaciones se eligen adentro de la ficha. */
function tarjetaCuadro(fam, medidaFiltrada) {
    FICHAS[fam.id] = fam;
    const ops = fam.opciones;
    /* Con un filtro de medida puesto, la tarjeta muestra la foto de ESA medida y
       la ficha se abre directo en ella: si el cliente pidió 20x30, no tiene que
       volver a elegirlo adentro. */
    const delFiltro = medidaFiltrada ? ops.filter(o => o.medida === medidaFiltrada) : ops;
    const candidatas = delFiltro.length ? delFiltro : ops;
    const conFoto = candidatas.find(o => o.fotos && o.fotos.length) || candidatas[0];
    const preview = (conFoto.fotos && conFoto.fotos.length)
        ? previewFotos(conFoto, fam.id)
        : previewCuadro(candidatas[0].w, candidatas[0].h, candidatas[0].medida);
    const ejes = ejesDeFamilia(fam);
    const partes = [];
    if (fam.material) partes.push(fam.material);
    ejes.forEach(e => partes.push(e.valores.length + " " + e.plural));
    const sub = partes.length ? partes.join(" · ") : "Elegilo solo o con una foto tuya.";
    const precios = preciosDeFamilia(fam);
    let precio;
    if (!precios.length) precio = "A cotizar";
    else if (Math.min(...precios) !== Math.max(...precios)) precio = "<small>desde </small>" + formatear(Math.min(...precios));
    else precio = formatear(precios[0]);
    if (CATALOGO_SIN_PRECIO) precio = ETIQUETA_CONSULTAR;
    const abrir = "pedirDeCatalogo('ficha','" + fam.id + "'" +
        (medidaFiltrada ? ",'" + medidaFiltrada + "'" : "") + ")";
    return '<div class="cat-card">' +
        preview +
        '<div class="cat-cuerpo">' +
            '<div class="cat-titulo">' + fam.producto + '</div>' +
            '<div class="cat-sub">' + sub + '</div>' +
            '<div class="cat-precio">' + precio + '</div>' +
            '<button class="cat-pedir" onclick="' + abrir + '">' + (CATALOGO_SIN_PRECIO ? "Ver más →" : "Ver / pedir →") + '</button>' +
        '</div></div>';
}
function tarjetaMini(emoji, titulo, precioMin, intento, arg) {
    const precio = (precioMin != null && !CATALOGO_SIN_PRECIO) ? '<div class="cat-precio"><small>desde </small>' + formatear(precioMin) + '</div>' : '';
    const onclick = arg ? "pedirDeCatalogo('" + intento + "','" + arg + "')" : "pedirDeCatalogo('" + intento + "')";
    return '<div class="cat-card mini">' +
        '<div class="cat-preview">' + emoji + '</div>' +
        '<div class="cat-cuerpo">' +
            '<div class="cat-titulo">' + titulo + '</div>' + precio +
            '<button class="cat-pedir" onclick="' + onclick + '">Pedir →</button>' +
        '</div></div>';
}
/* --- Filtros del catálogo de cuadros ---
   "" = sin filtrar. Se guardan mientras dura la visita: al volver de una ficha
   el cliente encuentra el catálogo como lo había dejado. */
let filtroCuadros = { material: "", medida: "" };

function setFiltroCuadro(clave, valor) {
    filtroCuadros[clave] = (filtroCuadros[clave] === valor) ? "" : valor;
    renderCatalogo();
    // El enlace queda listo para compartir sin tocar nada más.
    sincronizarUrl("p-catalogo");
    medir("filtrar_cuadros", { material: filtroCuadros.material || "todos", medida: filtroCuadros.medida || "todas" });
}

/* Compartir una sección entera ("mirá los stickers que tienen"). El enlace
   lleva ?ver=… y abre la tienda directamente ahí, sin pasar por la portada.
   Mismo camino que el resto: en el celular sale el menú del sistema (ahí está
   WhatsApp) y en la compu se copia al portapapeles. */
const TITULO_SECCION = {
    "p-catalogo-menu": "El catálogo de Trelewflash",
    "p-albumes":       "Álbumes de fotos de Trelewflash",
    "p-stickers":      "Stickers DTF de Trelewflash",
    "p-menu":          "Todo lo que hacemos en Trelewflash",
    "p-categorias":    "Revelado de fotos en Trelewflash",
    "p-simulador":     "Revelado de fotos en Trelewflash",
    "p-souvenirs":     "Souvenirs de Trelewflash",
    "p-taza":          "Tazas personalizadas de Trelewflash",
    "p-calendario":    "Almanaques con tus fotos en Trelewflash",
    "p-eventos":       "Fotos de eventos de Trelewflash",
    "p-promos":        "La promo de 30 fotos de Trelewflash",
    "p-donde":         "Dónde estamos y a dónde enviamos",
    "p-servicios":     "Los servicios de Trelewflash",
    "p-sociales":      "Fotografía profesional para eventos en Trelewflash",
    "p-recuerdo":      "Recuerdo Escolar de Trelewflash",
    "p-revelar":       "¿Imprimir o revelar? Revelado de fotos en Trelewflash"
};
/* Qué dice el botón en cada pantalla. El carrito no está: compartir el enlace
   no comparte el pedido (el carrito vive en la memoria del navegador de cada
   uno), así que el botón prometería algo que no pasa. Tampoco el catálogo de
   cuadros, que tiene el suyo entre los filtros y comparte la selección. */
const BOTON_COMPARTIR = {
    "p-catalogo-menu": "📲 Compartir el catálogo",
    "p-albumes":       "📲 Compartir los álbumes",
    "p-stickers":      "📲 Compartir los stickers",
    "p-menu":          "📲 Compartir esta lista",
    "p-categorias":    "📲 Compartir el revelado",
    "p-simulador":     "📲 Compartir estos tamaños",
    "p-souvenirs":     "📲 Compartir los souvenirs",
    "p-taza":          "📲 Compartir las tazas",
    "p-calendario":    "📲 Compartir los almanaques",
    "p-eventos":       "📲 Compartir esta sección",
    "p-evento-ver":    "📲 Compartir este evento",
    "p-promos":        "📲 Compartir la promo",
    "p-donde":         "📲 Compartir la dirección",
    "p-servicios":     "📲 Compartir los servicios",
    "p-sociales":      "📲 Compartir el presupuesto",
    "p-recuerdo":      "📲 Compartir la propuesta",
    "p-revelar":       "📲 Compartir"
};
/* Lo pone mostrar() al final de la pantalla, una sola vez. Antes estaba escrito
   a mano en el HTML de cada una, que era la forma segura de que a la próxima
   sección alguien se olvidara de ponérselo. */
function pintarBotonCompartir(idPantalla) {
    const texto = BOTON_COMPARTIR[idPantalla];
    if (!texto) return;
    const panel = document.getElementById(idPantalla);
    if (!panel || panel.querySelector(".fila-compartir")) return;
    const fila = document.createElement("div");
    fila.className = "cat-filtro-fila fila-compartir";
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip-filtro";
    b.innerText = texto;
    b.onclick = () => compartirSeccion(idPantalla);
    fila.appendChild(b);
    (panel.querySelector(".hs-compartir") || panel).appendChild(fila);
}
async function compartirSeccion(idPantalla) {
    const deEvento = idPantalla === "p-evento-ver" && eventoAbierto;
    /* El evento se comparte por su página propia (e/<id>/), que es la que
       tiene su título y su portada para la vista previa de Facebook y
       WhatsApp. Si todavía no está armada, la resuelve 404.html. El #fotos
       hace que quien lo toca vaya derecho a las fotos; sin él, la página
       muestra el evento (es la versión que indexa Google). */
    /* La lista de eventos va por eventos/, que tiene su vista previa propia
       (collage de portadas); «?ver=eventos» mostraría la de la portada. */
    const url = deEvento ? new URL("e/" + eventoAbierto.id + "/#fotos", urlBase()).toString()
              : idPantalla === "p-eventos" ? new URL("eventos/", urlBase()).toString()
              : urlDeSeccion(idPantalla);
    const titulo = deEvento ? "Fotos de «" + eventoAbierto.titulo + "»"
                 : TITULO_SECCION[idPantalla] || "Trelewflash";
    const texto = (idPantalla === "p-eventos" || deEvento)
        ? titulo + " — buscá tus fotos y pedilas por WhatsApp"
        : titulo + " — mirá todos los diseños y pedí el tuyo";
    medir("compartir_seccion", {
        seccion: SECCION_URL[idPantalla] || idPantalla,
        via: navigator.share ? "nativo" : "copiar"
    });
    if (navigator.share) {
        /* Cancelar el menú de compartir tira AbortError: no es un error nuestro
           y no hay que avisarle nada al cliente. */
        try { await navigator.share({ title: titulo, text: texto, url: url }); return; }
        catch (e) { if (e && e.name === "AbortError") return; }
    }
    try {
        await navigator.clipboard.writeText(texto + "\n" + url);
        avisoToast("🔗 Enlace copiado. Pegalo en WhatsApp.");
    } catch (e) {
        window.prompt("Copiá el enlace de esta sección:", url);
    }
}

/* Compartir la selección tal como está: "todos los 20x30", "los de madera". */
async function compartirCatalogo() {
    const url = urlDelCatalogo();
    const titulo = tituloSeleccion();
    const texto = titulo + " — Trelewflash";
    medir("compartir_cuadros_filtrados", {
        material: filtroCuadros.material || "todos",
        medida: filtroCuadros.medida || "todas",
        via: navigator.share ? "nativo" : "copiar"
    });
    if (navigator.share) {
        try { await navigator.share({ title: titulo, text: texto, url: url }); return; }
        catch (e) { if (e && e.name === "AbortError") return; }
    }
    try {
        await navigator.clipboard.writeText(texto + "\n" + url);
        avisoToast("🔗 Enlace copiado. Pegalo en WhatsApp.");
    } catch (e) {
        window.prompt("Copiá el enlace de estos cuadros:", url);
    }
}
function cuadrosFiltrados() {
    return CATALOGO_CUADROS.filter(fam => {
        if (filtroCuadros.material && fam.material !== filtroCuadros.material) return false;
        if (filtroCuadros.medida && !(fam.opciones || []).some(o => o.medida === filtroCuadros.medida)) return false;
        return true;
    });
}
/* Una fila de chips por eje de clasificación. Solo se dibuja si hay más de una
   opción: con un único material, filtrar por material no ayuda a nadie. */
function filaFiltro(titulo, clave, valores, etiqueta) {
    if (valores.length < 2) return "";
    const chip = (v, txt) => '<button type="button" class="chip-filtro' +
        (filtroCuadros[clave] === v ? " activo" : "") + '" onclick="setFiltroCuadro(\'' + clave + "','" + v + '\')">' +
        txt + "</button>";
    return '<div class="cat-filtro-fila"><span class="cat-filtro-tit">' + titulo + "</span>" +
        chip("", "Todos") + valores.map(v => chip(v, etiqueta ? etiqueta(v) : v)).join("") + "</div>";
}
function renderFiltrosCuadros() {
    const materiales = [], medidas = [];
    CATALOGO_CUADROS.forEach(fam => {
        if (fam.material && materiales.indexOf(fam.material) < 0) materiales.push(fam.material);
        medidasDeFamilia(fam).forEach(m => { if (medidas.indexOf(m) < 0) medidas.push(m); });
    });
    materiales.sort((a, b) => a.localeCompare(b, "es"));
    medidas.sort((a, b) => areaMedida(a) - areaMedida(b));
    const filas = filaFiltro("Tipo", "material", materiales) +
                  filaFiltro("Tamaño", "medida", medidas, v => v + " cm");
    /* Compartir lo que se está viendo. Solo tiene sentido si hay filtros para
       tocar: sin ellos, el enlace es el de la tienda y ya está en la barra. */
    const compartir = filas
        ? '<div class="cat-filtro-fila"><button type="button" class="chip-filtro" ' +
          'onclick="compartirCatalogo()">📲 ' +
          ((filtroCuadros.material || filtroCuadros.medida)
              ? "Compartir estos cuadros" : "Compartir el catálogo") + "</button></div>"
        : "";
    document.getElementById("cat-filtros").innerHTML = filas + compartir;
}
/* Qué decir cuando no hay ninguna tarjeta para mostrar. Son tres situaciones
   distintas y confundirlas hace que el cliente crea que no vendemos cuadros:
   filtró de más, el catálogo todavía viene en camino, o no se pudo traer. */
function mensajeSinCuadros() {
    if (CATALOGO_CUADROS.length) {
        return '<p class="cat-vacio">No tenemos cuadros con esa combinación. ' +
            'Probá con otro tipo o medida, o escribinos y lo buscamos.</p>';
    }
    if (estadoCatalogo === "cargando") return '<p class="cat-vacio">Buscando los cuadros…</p>';
    if (estadoCatalogo === "error") {
        return '<p class="cat-vacio">No pudimos traer los cuadros en este momento. ' +
            '<button type="button" class="chip-filtro" onclick="reintentarCatalogo()">Reintentar</button></p>';
    }
    return '<p class="cat-sub">Pronto vas a ver acá nuestros cuadros.</p>';
}
function renderCatalogo() {
    /* --- Cuadros ---
       Son un producto propio (categoría "cuadros" del catálogo), no las medidas
       grandes del revelado ni los collage: esos se piden desde su propio flujo.
       El cuadro se compra solo y la foto se le vincula después, si el cliente quiere. */
    CATALOGO_CUADROS.forEach(fam => { FICHAS[fam.id] = fam; }); // la ficha se abre aunque esté filtrada
    renderFiltrosCuadros();
    const visibles = cuadrosFiltrados();
    const cuadros = visibles.map(fam => tarjetaCuadro(fam, filtroCuadros.medida)).join("");
    document.getElementById("cat-cuadros").innerHTML = cuadros || mensajeSinCuadros();

    // --- Más productos ---
    let reveladoMin = null;
    ["chicos", "medianos", "grandes", "polaroid"].forEach(k => {
        const m = minPrecio((CATALOGO_FOTOS[k] && CATALOGO_FOTOS[k].items) || []);
        if (m != null && (reveladoMin == null || m < reveladoMin)) reveladoMin = m;
    });
    const tazaMin = minPrecio(TIPOS_TAZA);
    let souvMin = null;
    Object.keys(CATALOGO_SOUVENIRS).forEach(k => {
        const m = minPrecio(CATALOGO_SOUVENIRS[k].items);
        if (m != null && (souvMin == null || m < souvMin)) souvMin = m;
    });
    document.getElementById("cat-mas").innerHTML =
        tarjetaMini("📸", "Revelado de fotos", reveladoMin, "categorias") +
        tarjetaMini("☕", "Taza personalizada", tazaMin, "taza") +
        tarjetaMini("🎁", "Souvenirs", souvMin, "souvenirs");
}
function abrirCatalogo() { renderCatalogo(); mostrar("p-catalogo"); }

/* =========================================================
   3 bis) CATÁLOGO COMPLETO
   El botón del inicio ya no lleva derecho a los cuadros: abre este desvío con
   las tres secciones (cuadros y portarretratos · álbumes · stickers DTF).
   ========================================================= */
function abrirCatalogoCompleto() { mostrar("p-catalogo-menu"); }

/* La ficha ahora la abren dos catálogos. Se recuerda cuál para que "Volver"
   no deposite al cliente en una sección que nunca miró. */
let origenFicha = "p-catalogo";
function volverDeFicha() { mostrar(origenFicha || "p-catalogo"); }

/* Cómo se llama lo que se está mirando en la ficha. Sin esto un álbum decía
   "Solo el cuadro" y "el precio corresponde al cuadro". */
function etiquetaFicha() {
    return (fichaFamilia && fichaFamilia.tipo === "album")
        ? { sing: "álbum", art: "el álbum", contr: "al álbum", volver: "⬅ Volver a los álbumes", emoji: "📖" }
        : { sing: "cuadro", art: "el cuadro", contr: "al cuadro", volver: "⬅ Volver al catálogo", emoji: "🖼" };
}
function aplicarTextosFicha() {
    const e = etiquetaFicha();
    const set = (id, txt) => { const el = document.getElementById(id); if (el) el.innerText = txt; };
    set("btn-volver-ficha", e.volver);
    set("btn-ficha-sinfoto", e.emoji + " Solo " + e.art);
    set("btn-compartir-ficha", "📲 Compartir este " + e.sing);
    set("ficha-nota-precio", "El precio corresponde " + e.contr +
        ". Si le vinculás una foto, coordinamos con vos la impresión y el armado final.");
}

/* =========================================================
   ÁLBUMES
   Familias igual que los cuadros (una tarjeta por producto, las medidas se
   eligen adentro), pero sin filtros: son pocos y no tienen material.
   ========================================================= */
function tarjetaAlbum(fam) {
    FICHAS[fam.id] = fam;                       // la ficha se abre desde acá
    const ops = fam.opciones;
    const conFoto = ops.find(o => o.fotos && o.fotos.length);
    const preview = conFoto ? previewFotos(conFoto, fam.id)
                            : '<div class="cat-preview">📖</div>';
    const ejes = ejesDeFamilia(fam);
    const partes = ejes.map(e => e.valores.length + " " + e.plural);
    const sub = partes.length ? partes.join(" · ") : "Para guardar tus fotos impresas.";
    const precios = preciosDeFamilia(fam);
    let precio;
    if (!precios.length) precio = "A cotizar";
    else if (Math.min(...precios) !== Math.max(...precios)) precio = "<small>desde </small>" + formatear(Math.min(...precios));
    else precio = formatear(precios[0]);
    if (CATALOGO_SIN_PRECIO) precio = ETIQUETA_CONSULTAR;
    return '<div class="cat-card">' + preview +
        '<div class="cat-cuerpo">' +
            '<div class="cat-titulo">' + escHtml(fam.producto) + '</div>' +
            '<div class="cat-sub">' + escHtml(sub) + '</div>' +
            '<div class="cat-precio">' + precio + '</div>' +
            '<button class="cat-pedir" onclick="abrirFichaDeAlbum(\'' + fam.id + '\')">' + (CATALOGO_SIN_PRECIO ? "Ver más →" : "Ver / pedir →") + '</button>' +
        '</div></div>';
}
function abrirFichaDeAlbum(id) { flujo = "pedido"; origenFicha = "p-albumes"; abrirFicha(id); }
/* Los álbumes viven solo en la hoja, igual que los cuadros: mientras no llegue
   (o si falló) hay que decir qué está pasando, no dejar el hueco en blanco. */
function mensajeSinAlbumes() {
    if (estadoCatalogo === "cargando") return '<p class="cat-vacio">Buscando los álbumes…</p>';
    if (estadoCatalogo === "error") {
        return '<p class="cat-vacio">No pudimos traer los álbumes en este momento. ' +
            '<button type="button" class="chip-filtro" onclick="reintentarCatalogo()">Reintentar</button></p>';
    }
    return '<p class="cat-vacio">Todavía no hay álbumes publicados. Escribinos y te contamos qué tenemos.</p>';
}
function renderAlbumes() {
    CATALOGO_ALBUMES.forEach(fam => { FICHAS[fam.id] = fam; });
    const html = CATALOGO_ALBUMES.map(tarjetaAlbum).join("");
    document.getElementById("alb-grid").innerHTML = html || mensajeSinAlbumes();
}
function abrirAlbumes() { renderAlbumes(); mostrar("p-albumes"); }

/* =========================================================
   STICKERS DTF
   Dos vistas de la misma lista: el carrusel (uno grande, con su precio) y la
   plancha de abajo, donde están todos pegados sobre el fondo. La plancha se
   arma de a tandas a medida que el cliente baja: pueden ser cientos de PNG y
   cargarlos todos de una deja el celular clavado.
   ========================================================= */
let stkIdx = 0;
function stickerPorSku(sku) { return STICKERS_DTF.find(x => x.sku === sku) || null; }
function precioSticker(st) {
    if (CATALOGO_SIN_PRECIO) return "<small>Consultar stock</small>";
    const p = precioDe(st);
    return p != null ? formatear(p) + notaACotizar(st) : "<small>A cotizar</small>";
}

/* --- Carrusel ---
   Las imágenes se cargan solo cerca de la que se está mirando (el track es una
   fila de N pantallas: sin esto el navegador se bajaría los N stickers juntos). */
function renderCarruselStickers() {
    const track = document.getElementById("stk-track");
    const dots = document.getElementById("stk-dots");
    if (!track || !dots) return;
    track.innerHTML = ""; dots.innerHTML = "";
    const pieViejo = document.querySelector("#stk-carrusel .stk-pie");
    if (pieViejo) pieViejo.remove();
    if (!STICKERS_DTF.length) {
        /* El botón de reintentar va acá porque la plancha de abajo, sin
           stickers, queda escondida: sería el único lugar donde ofrecerlo. */
        track.innerHTML = '<div class="stk-vacio"><span>' + textoSinStickers() +
            (estadoCatalogo === "error"
                ? ' <button type="button" class="chip-filtro" onclick="reintentarCatalogo()">Reintentar</button>'
                : "") + "</span></div>";
        document.querySelectorAll("#stk-carrusel .carrusel-flecha").forEach(f => f.style.display = "none");
        dots.style.display = "none";
        return;
    }
    STICKERS_DTF.forEach((st, i) => {
        const slide = document.createElement("div");
        slide.className = "stk-slide";
        const img = document.createElement("img");
        img.alt = st.nombre; img.dataset.src = st.img;
        slide.appendChild(img);
        track.appendChild(slide);
        const d = document.createElement("button"); d.type = "button";
        d.setAttribute("aria-label", "Ir al sticker " + (i + 1));
        if (i === 0) d.className = "activo";
        d.onclick = () => irSticker(i);
        dots.appendChild(d);
    });
    /* El pie es uno solo, fijo abajo del carrusel: cambia de contenido con la
       imagen en vez de repetirse en cada slide. */
    const pie = document.createElement("div");
    pie.className = "stk-pie";
    pie.innerHTML = '<div class="stk-datos"><div class="stk-nom" id="stk-nom"></div>' +
                    '<div class="stk-precio" id="stk-precio"></div></div>' +
                    '<button type="button" class="stk-add" id="stk-add">➕ Agregar</button>';
    document.getElementById("stk-carrusel").appendChild(pie);
    const solo = STICKERS_DTF.length <= 1;
    document.querySelectorAll("#stk-carrusel .carrusel-flecha").forEach(f => f.style.display = solo ? "none" : "");
    dots.style.display = solo ? "none" : "";
    stkIdx = 0; aplicarSticker();
}
/* Deja cargadas la imagen actual y sus vecinas; el resto espera su turno. */
function precargarStickers(i) {
    const imgs = document.querySelectorAll("#stk-track .stk-slide img");
    if (!imgs.length) return;
    [i - 1, i, i + 1].forEach(k => {
        const img = imgs[(k + imgs.length) % imgs.length];
        if (img && !img.getAttribute("src") && img.dataset.src) img.src = img.dataset.src;
    });
}
function aplicarSticker() {
    const track = document.getElementById("stk-track");
    if (!track || !STICKERS_DTF.length) return;
    track.style.transform = "translateX(" + (-stkIdx * 100) + "%)";
    const dots = document.getElementById("stk-dots");
    if (dots) [...dots.children].forEach((d, i) => d.classList.toggle("activo", i === stkIdx));
    const st = STICKERS_DTF[stkIdx];
    const nom = document.getElementById("stk-nom");
    const pre = document.getElementById("stk-precio");
    const add = document.getElementById("stk-add");
    if (nom) nom.innerText = st.nombre;
    if (pre) pre.innerHTML = precioSticker(st);
    if (add && CATALOGO_SIN_PRECIO) {
        add.innerText = "💬 Consultar";
        add.onclick = () => consultarStock("sticker DTF " + st.nombre);
    } else if (add) add.onclick = () => agregarStickerAlCarrito(st.sku);
    precargarStickers(stkIdx);
}
function irSticker(i) {
    if (!STICKERS_DTF.length) return;
    stkIdx = (i + STICKERS_DTF.length) % STICKERS_DTF.length;
    aplicarSticker();
}
function nextStk() { irSticker(stkIdx + 1); }
function prevStk() { irSticker(stkIdx - 1); }
/* --- La plancha (todos los stickers) --- */
const STK_TANDA = 12;          // cuántos se agregan cada vez que se llega al final
let stkPintados = 0, stkObs = null;
function textoSinStickers() {
    if (estadoCatalogo === "cargando") return "Buscando los stickers…";
    if (estadoCatalogo === "error") return "No pudimos traer los stickers en este momento.";
    return "Todavía no hay stickers publicados. Escribinos y te mostramos los que tenemos.";
}
function renderMosaicoStickers() {
    const cont = document.getElementById("stk-mosaico");
    if (!cont) return;
    if (stkObs) { stkObs.disconnect(); stkObs = null; }
    cont.innerHTML = ""; stkPintados = 0;
    const ayuda = document.getElementById("stk-pie-ayuda");
    const seccion = document.getElementById("stk-seccion");
    /* Sin stickers no hay plancha: el aviso ya lo da el carrusel de arriba y
       repetirlo abajo, con su título y todo, parece un error de la página. */
    if (seccion) seccion.classList.toggle("oculto", !STICKERS_DTF.length);
    cont.classList.toggle("oculto", !STICKERS_DTF.length);
    if (!STICKERS_DTF.length) { if (ayuda) ayuda.innerText = ""; return; }
    if (ayuda) ayuda.innerText = STICKERS_DTF.length + " diseños. Tocá uno para agrandarlo.";
    /* El centinela va al final de la grilla: cuando entra en pantalla es que el
       cliente llegó abajo y hay que servirle la tanda siguiente. */
    const centinela = document.createElement("p");
    centinela.className = "stk-cargando";
    centinela.id = "stk-centinela";
    cont.appendChild(centinela);
    masStickers();
    if (window.IntersectionObserver) {
        stkObs = new IntersectionObserver(ents => {
            if (ents.some(e => e.isIntersecting)) masStickers();
        }, { rootMargin: "300px 0px" });
        stkObs.observe(centinela);
    }
}
function masStickers() {
    const cont = document.getElementById("stk-mosaico");
    const centinela = document.getElementById("stk-centinela");
    if (!cont || stkPintados >= STICKERS_DTF.length) return;
    const hasta = Math.min(stkPintados + STK_TANDA, STICKERS_DTF.length);
    for (let i = stkPintados; i < hasta; i++) {
        const st = STICKERS_DTF[i];
        const b = document.createElement("button");
        b.type = "button";
        b.className = "stk-peg";
        b.dataset.sku = st.sku;
        b.title = st.nombre;
        const img = document.createElement("img");
        img.alt = st.nombre;
        img.loading = "lazy";
        img.onload = () => img.classList.add("lista");
        /* Un PNG que no está en Drive (o que se borró) dejaría un hueco fantasma
           que igual se puede tocar: mejor sacar el sticker de la plancha. */
        img.onerror = () => b.remove();
        img.src = st.img;
        b.appendChild(img);
        b.onclick = ev => { ev.stopPropagation(); agrandarSticker(b); };
        cont.insertBefore(b, centinela);
    }
    stkPintados = hasta;
    if (!centinela) return;
    const faltan = STICKERS_DTF.length - stkPintados;
    centinela.innerText = faltan > 0 ? "Seguí bajando para ver " + faltan + " más…" : "";
    if (faltan <= 0) {
        if (stkObs) { stkObs.disconnect(); stkObs = null; }
        return;
    }
    /* El observador avisa cuando el centinela ENTRA en pantalla; si después de
       esta tanda sigue estando a la vista (pantalla grande, pocos stickers), no
       hay entrada nueva que avisar y la carga se quedaría trabada esperando un
       scroll que el cliente no necesita hacer. Volver a observarlo dispara una
       lectura fresca del estado actual y encadena la tanda siguiente. */
    if (stkObs) { stkObs.unobserve(centinela); stkObs.observe(centinela); }
}
/* Tocar un sticker lo agranda en el lugar (no abre otra pantalla: la gracia es
   que sigan pareciendo calcos pegados) y saca la etiqueta con precio y pedido. */
function agrandarSticker(b) {
    const yaEstaba = b.classList.contains("grande");
    achicarStickers();
    if (yaEstaba) return;
    const st = stickerPorSku(b.dataset.sku);
    if (!st) return;
    const globo = document.createElement("span");
    globo.className = "stk-globo";
    globo.innerHTML = '<span class="g-datos"><span class="g-nom"></span>' +
                      '<span class="g-precio">' + precioSticker(st) + "</span></span>" +
                      '<button type="button" class="g-add">➕ Pedir</button>';
    globo.querySelector(".g-nom").innerText = st.nombre;
    const gAdd = globo.querySelector(".g-add");
    if (CATALOGO_SIN_PRECIO) {
        gAdd.innerText = "💬 Consultar";
        gAdd.onclick = ev => { ev.stopPropagation(); consultarStock("sticker DTF " + st.nombre); };
    } else gAdd.onclick = ev => { ev.stopPropagation(); agregarStickerAlCarrito(st.sku); };
    globo.onclick = ev => ev.stopPropagation();
    b.appendChild(globo);
    /* Los de los bordes crecen hacia adentro: si crecieran desde el centro, el
       de la última columna se saldría de la pantalla y quedaría cortado. */
    b.style.transformOrigin = origenAgrandado(b) + " center";
    b.classList.add("grande");
    /* Mirarlo grande abajo también lo pone en el carrusel de arriba: son la
       misma lista y así el cliente no lo pierde de vista. */
    const i = STICKERS_DTF.findIndex(x => x.sku === st.sku);
    if (i >= 0) irSticker(i);
    medir("ver_sticker", { sticker: st.nombre, sku: st.sku });
}
/* Hacia dónde crece el sticker al agrandarse, según cuánto lugar tenga a cada
   lado dentro de la plancha. */
function origenAgrandado(b) {
    const cont = document.getElementById("stk-mosaico");
    if (!cont) return "center";
    const rc = cont.getBoundingClientRect(), rb = b.getBoundingClientRect();
    const centro = rb.left + rb.width / 2, mitad = rb.width * 1.85 / 2;
    if (centro - mitad < rc.left) return "left";
    if (centro + mitad > rc.right) return "right";
    return "center";
}
function achicarStickers() {
    document.querySelectorAll("#stk-mosaico .stk-peg.grande").forEach(el => {
        el.classList.remove("grande");
        el.style.transformOrigin = "";
        const g = el.querySelector(".stk-globo");
        if (g) g.remove();
    });
}
/* Tocar en cualquier otro lado (o Escape) devuelve el sticker a su lugar. */
document.addEventListener("click", () => achicarStickers());
document.addEventListener("keydown", ev => { if (ev.key === "Escape") achicarStickers(); });

function agregarStickerAlCarrito(sku) {
    const st = stickerPorSku(sku);
    if (!st) return;
    flujo = "pedido";
    if (!conDatosCliente(() => agregarStickerAlCarrito(sku))) return;
    const unit = st.precio || 0;
    carrito.push({
        id: Date.now() + Math.random(),
        tipo: "Sticker DTF",
        sku: st.sku, producto: st.producto || "Stickers DTF", variante: st.nombre,
        cant: 1, precioUnit: unit, mods: [],
        desc: st.nombre + " × 1",
        detalle: "Sticker DTF para planchar",
        subtotal: unit,
        aCotizar: !!st.aCotizar,
        fotos: []
    });
    medir("agregar_al_carrito", {
        producto: "Sticker DTF", variante: st.nombre, cantidad: 1,
        fotos_adjuntas: 0, value: totalCarrito(), currency: "ARS"
    });
    achicarStickers();
    actualizarBadges();
    avisoAgregado();
}
(function initStkCarrusel() {
    const car = document.getElementById("stk-carrusel");
    if (!car) return;
    let x0 = null, y0 = null;
    car.addEventListener("touchstart", ev => {
        if (ev.touches.length !== 1) { x0 = null; return; }
        x0 = ev.touches[0].clientX; y0 = ev.touches[0].clientY;
    }, { passive: true });
    car.addEventListener("touchend", ev => {
        if (x0 == null) return;
        const t = ev.changedTouches[0];
        const dx = t.clientX - x0, dy = t.clientY - y0;
        x0 = null;
        /* Solo si el gesto fue claramente horizontal: si no, el cliente estaba
           bajando la página y le cambiaríamos el sticker de abajo del dedo. */
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
            if (dx < 0) nextStk(); else prevStk();
        }
    }, { passive: true });
})();

/* Ojo con el nombre: "renderStickers" ya está tomado por el buscador de
   emojis del editor (los que se pegan sobre una foto), que no tiene nada que
   ver con estos. */
function renderSeccionStickers() { renderCarruselStickers(); renderMosaicoStickers(); }
function abrirStickersDTF() { renderSeccionStickers(); mostrar("p-stickers"); }

/* --- Ficha de producto (cuadro) ---
   Está armada alrededor de las fotos reales del artículo: la galería manda, y
   los selectores cambian la foto grande. Ya no se dibuja el cuadro de fantasía
   ni se elige un "marco referencial": el marco es el que se ve en la foto y el
   color se elige mirando la miniatura de esa terminación. */
/* fichaFamilia = el producto entero; fichaSel = la combinación elegida (la fila
   de la hoja con su SKU y su precio), que es lo que termina en el carrito. */
let fichaFamilia = null, fichaEjes = [], fichaValores = {};
let fichaSel = null, adjuntosFicha = [], fichaConFoto = false;
/* Medida que llegó ya elegida desde el catálogo. Mientras esté puesta, el
   selector de medida no se dibuja como paso: queda la línea de arriba con el
   tamaño y un "cambiar" chiquito, y los pasos se numeran sin él. */
let fichaMedidaFijada = "";
/* Foto que el cliente eligió enmarcar desde el flujo de revelado: al abrir la
   ficha de un cuadro se adjunta sola (ver ofrecerEnmarcar). */
let fotoParaEnmarcar = null;
/* Acepta el id de la familia o, para no romper enlaces viejos, el SKU de
   cualquiera de sus combinaciones. */
function familiaDeFicha(clave) {
    if (FICHAS[clave]) return { fam: FICHAS[clave], opcion: null };
    for (const id of Object.keys(FICHAS)) {
        const o = FICHAS[id].opciones.find(x => x.sku === clave);
        if (o) return { fam: FICHAS[id], opcion: o };
    }
    return null;
}
/* ── Enlace propio de cada cuadro ──
   La tienda es una sola página, así que la URL la manejamos a mano: sin esto,
   compartir un cuadro por WhatsApp mandaba a la portada y el que abría el
   enlace tenía que ir a buscarlo. */
function urlDeFicha(fam, medida) {
    const u = new URL(location.href);
    u.hash = "";
    u.search = "";
    u.searchParams.set("cuadro", fam.id);
    if (medida) u.searchParams.set("medida", medida);
    return u.toString();
}
/* Solo para la barra de direcciones: le devuelve las etiquetas de campaña con
   las que se llegó. Los links que el cliente comparte NO las llevan (urlBase,
   urlDeSeccion y urlDeFicha salen limpias), si no la visita del amigo se le
   contaría a la historia de Instagram por la que entró el primero. */
function conCampania(url) {
    const u = new URL(url);
    (window.PARAMS_CAMPANIA || []).forEach(([k, v]) => { if (!u.searchParams.has(k)) u.searchParams.set(k, v); });
    return u.toString();
}
function urlBase() {
    const u = new URL(location.href);
    u.hash = ""; u.search = "";
    return u.toString();
}
/* El catálogo con los filtros puestos: "…?tipo=Madera&tamano=20x30". Sin
   filtros queda la URL pelada, que es la de la tienda entera. */
function urlDelCatalogo() {
    const u = new URL(urlBase());
    if (filtroCuadros.material) u.searchParams.set("tipo", filtroCuadros.material);
    if (filtroCuadros.medida) u.searchParams.set("tamano", filtroCuadros.medida);
    return u.toString();
}
/* Cómo se lee la selección actual, para el texto que se comparte. */
function tituloSeleccion() {
    const partes = [];
    if (filtroCuadros.material) partes.push("de " + filtroCuadros.material.toLowerCase());
    if (filtroCuadros.medida) partes.push("de " + filtroCuadros.medida + " cm");
    return partes.length ? "Cuadros " + partes.join(" ") : "Nuestros cuadros";
}
/* La URL siempre describe lo que se está mirando. La ficha la maneja aparte
   (apila historial); acá van el catálogo y el resto de las pantallas. */
function sincronizarUrl(idPantalla) {
    if (!window.history || !history.replaceState) return;
    if (idPantalla === "p-ficha") return;
    const destino = conCampania((idPantalla === "p-catalogo") ? urlDelCatalogo()
                  : (SECCION_URL[pantallaConUrl(idPantalla)] ? urlDeSeccion(idPantalla) : urlBase()));
    if (location.href !== destino) history.replaceState(null, "", destino);
}

/* ── Cada pantalla, su dirección ──
   Sirve para dos cosas al mismo tiempo: mandar el enlace por WhatsApp
   ("…?ver=stickers") y que refrescar el navegador devuelva al cliente donde
   estaba en vez de tirarlo al inicio.
   El catálogo de cuadros no está acá porque tiene la suya, que además lleva los
   filtros puestos (urlDelCatalogo), y la ficha tampoco (va con ?cuadro=). */
const SECCION_URL = {
    "p-catalogo-menu": "catalogo",
    "p-albumes":       "albumes",
    "p-stickers":      "stickers",
    "p-menu":          "pedido",
    "p-categorias":    "tamanos",
    "p-simulador":     "revelado",
    "p-souvenirs":     "souvenirs",
    "p-taza":          "taza",
    "p-calendario":    "almanaque",
    "p-eventos":       "eventos",
    "p-carrito":       "carrito",
    "p-promos":        "promos",
    "p-donde":         "donde",
    "p-servicios":     "servicios",
    "p-sociales":      "fotografia-eventos",
    "p-recuerdo":      "recuerdo-escolar",
    "p-revelar":       "revelar"
};
/* Pantallas que son un PASO adentro de otra: no tienen dirección propia porque
   dependen de algo que el cliente eligió un momento antes y que al refrescar ya
   no está (qué souvenir, qué evento, los datos a medio escribir). Se las manda
   a la pantalla de la que cuelgan: refrescar retrocede un paso, que es mucho
   mejor que volver al principio. */
function pantallaConUrl(idPantalla) {
    if (idPantalla === "p-souv-modelo") return "p-souvenirs";
    if (idPantalla === "p-evento-form" || idPantalla === "p-eventos-consulta") return "p-eventos";
    if (idPantalla === "p-evento-ver") return "p-eventos";
    if (idPantalla === "p-cliente") return (flujo === "eventos") ? "p-eventos" : "p-menu";
    return idPantalla;
}
function urlDeSeccion(idPantalla) {
    const real = pantallaConUrl(idPantalla);
    const u = new URL(urlBase());
    u.searchParams.set("ver", SECCION_URL[real]);
    /* Un evento es la galería más el evento abierto: «…?ver=eventos&evento=<id>».
       Es el link que se manda a las familias. */
    if (idPantalla === "p-evento-ver" && eventoAbierto) u.searchParams.set("evento", eventoAbierto.id);
    /* El simulador es la única que necesita un dato más para volver a armarse:
       sin el grupo no sabe si mostrar los chicos, los grandes o el collage. */
    if (real === "p-simulador" && grupoActualKey) u.searchParams.set("grupo", grupoActualKey);
    return u.toString();
}
/* Medida de lo que está elegido ahora, normalizada ("20x30"). */
function medidaDeFicha() {
    return (fichaSel && fichaSel.medida) || "";
}

/* Enlace que llegó en la URL. Los cuadros viven solo en la hoja, así que al
   abrir la página todavía no están: se guarda y se aplica cuando llega. */
let fichaPendienteUrl = null, catalogoPendienteUrl = false;
function leerEnlaceInicial() {
    const p = new URLSearchParams(location.search);
    /* ?ver=stickers y compañía: se abre en el acto, sin esperar a la hoja. Cada
       sección sabe decir "buscando…" mientras el catálogo viene en camino y se
       repinta sola cuando llega (refrescarCatalogoAbierto). */
    const ver = String(p.get("ver") || "").toLowerCase();
    if (ver) {
        const pantalla = Object.keys(SECCION_URL).find(k => SECCION_URL[k] === ver);
        if (pantalla) {
            flujo = (pantalla === "p-eventos") ? "eventos" : "pedido";
            /* Cada una se abre por su puerta, no con mostrar() a secas: varias
               tienen que pintarse antes (el catálogo, los souvenirs, la taza) y
               con mostrar() aparecerían vacías. */
            abrirPantallaDeUrl(pantalla, p);
            medir("abrir_seccion_compartida", { seccion: ver });
            return;
        }
    }
    const cuadro = p.get("cuadro");
    const tipo = p.get("tipo") || "", tamano = p.get("tamano") || "";
    if (tipo || tamano) filtroCuadros = { material: tipo, medida: tamano };
    if (cuadro) fichaPendienteUrl = { clave: cuadro, medida: p.get("medida") || "" };
    else if (tipo || tamano) catalogoPendienteUrl = true;
    aplicarEnlaceInicial();
}
/* Puerta de entrada de cada pantalla cuando se llega por la URL. Es la misma
   función que usa el botón correspondiente del menú: así la pantalla queda
   armada igual que si el cliente hubiera llegado tocando. */
function abrirPantallaDeUrl(pantalla, params) {
    switch (pantalla) {
        case "p-stickers":  abrirStickersDTF(); return;
        case "p-albumes":   abrirAlbumes(); return;
        case "p-souvenirs": abrirSouvenirs(); return;
        case "p-taza":      abrirTaza(); return;
        case "p-calendario": abrirCalendario(); return;
        case "p-donde":     abrirDonde(); return;
        /* La promo de 30 fotos se sacó el 25/10/2026: un link viejo a
           ?ver=promos cae en la portada. La pantalla p-promos y PROMOS siguen
           en el código por si vuelve. */
        case "p-promos":    mostrar("p-bienvenida"); return;
        case "p-recuerdo":  abrirRecuerdoEscolar(); return;
        case "p-servicios": abrirServicios(); return;
        case "p-sociales":  abrirSociales(); return;
        case "p-revelar":   abrirRevelar(); return;
        case "p-eventos": {
            if (!params || (!params.get("buscar") && !params.get("explorar") && !params.get("evento")))
                recuperarListaEventos(params);
            /* «&buscar=jardin»: llega con la búsqueda hecha (el cartel del Recuerdo Escolar muestra todos los jardines). */
            const buscar = String((params && params.get("buscar")) || "").trim().slice(0, 60);
            if (buscar) { filtroEventos.texto = buscar; eventosVisibles = EVENTOS_POR_PAGINA; }
            /* «&explorar=abogacia»: llega con esa categoría de «Explorar» elegida. */
            const explorar = String((params && params.get("explorar")) || "").trim().toLowerCase();
            if (categoriaEventos(explorar)) { filtroEventos.categoria = explorar; eventosVisibles = EVENTOS_POR_PAGINA; }
            abrirEventos(String((params && params.get("evento")) || ""));
            return;
        }
        case "p-simulador": {
            /* Sin grupo válido no hay nada que simular: se queda un paso atrás,
               en la pantalla donde se elige el tamaño. */
            const g = String((params && params.get("grupo")) || "");
            if (g && CATALOGO_FOTOS[g]) cargarSimulador(g);
            else mostrar("p-categorias");
            return;
        }
        default: mostrar(pantalla);
    }
}

function aplicarEnlaceInicial() {
    if (!CATALOGO_CUADROS.length) return;     // los cuadros llegan con la hoja
    if (!fichaPendienteUrl && !catalogoPendienteUrl) return;
    flujo = "pedido";
    /* El enlace pudo escribirse a mano o con otra capitalización ("madera"):
       se empareja con el valor real del catálogo para que filtre igual. */
    if (filtroCuadros.material) {
        const real = CATALOGO_CUADROS.map(f => f.material)
            .find(m => m && normalizarTexto(m) === normalizarTexto(filtroCuadros.material));
        if (real) filtroCuadros.material = real;
    }
    renderCatalogo();               // deja el registro de fichas armado
    if (fichaPendienteUrl) {
        const d = fichaPendienteUrl;
        fichaPendienteUrl = null; catalogoPendienteUrl = false;
        abrirFicha(d.clave, d.medida, true);   // true = no volver a apilar historial
        medir("abrir_cuadro_compartido", { cuadro: d.clave, medida: d.medida || "" });
        return;
    }
    catalogoPendienteUrl = false;
    mostrar("p-catalogo");
    medir("abrir_cuadros_filtrados", {
        material: filtroCuadros.material || "todos",
        medida: filtroCuadros.medida || "todas"
    });
}

/* Atrás del navegador: vuelve al catálogo en vez de sacar al cliente del sitio. */
window.addEventListener("popstate", ev => {
    const st = ev.state;
    if (st && st.cuadro) { abrirFicha(st.cuadro, st.medida || "", true); return; }
    const ficha = document.getElementById("p-ficha");
    if (ficha && !ficha.classList.contains("oculto")) mostrar(origenFicha || "p-catalogo");
});

/* medidaPedida = la medida que venía filtrada en el catálogo ("20x30"), para
   abrir la ficha ya parada en ella.
   sinHistorial = se está abriendo desde la URL o desde el botón Atrás, así que
   no hay que apilar una entrada nueva. */
function abrirFicha(clave, medidaPedida, sinHistorial) {
    if (!familiaDeFicha(clave)) renderCatalogo(); // asegura el registro si aún no se pobló
    const enc = familiaDeFicha(clave);
    if (!enc) { mostrar(origenFicha || "p-catalogo"); return; }
    fichaFamilia = enc.fam;
    fichaEjes = ejesDeFamilia(fichaFamilia);
    /* Arranca en la combinación pedida; si no, en la de la medida que venía
       filtrada; si tampoco, en la primera que tenga foto cargada. */
    const deLaMedida = medidaPedida
        ? fichaFamilia.opciones.filter(o => o.medida === medidaPedida) : [];
    const inicial = enc.opcion ||
        deLaMedida.find(o => o.fotos && o.fotos.length) || deLaMedida[0] ||
        fichaFamilia.opciones.find(o => o.fotos && o.fotos.length) || fichaFamilia.opciones[0];
    fichaValores = {};
    fichaEjes.forEach(e => { fichaValores[e.clave] = inicial.atributos[e.clave] || e.valores[0]; });
    /* Si el cliente entró desde el filtro "Tamaño" (o desde un enlace que lo
       lleva), la medida ya está decidida: adentro no se le vuelve a preguntar.
       Solo cuando la combinación con la que abre es de verdad esa medida. */
    fichaMedidaFijada = (medidaPedida && inicial.medida === medidaPedida)
        ? (inicial.atributos.medida || "") : "";
    fichaSel = inicial; adjuntosFicha = [];
    /* Cuadro o álbum: cambian los textos y a dónde vuelve el botón de arriba. */
    origenFicha = (fichaFamilia.tipo === "album") ? "p-albumes" : "p-catalogo";
    aplicarTextosFicha();
    document.getElementById("ficha-desc").innerText =
        "Podés llevarlo solo o vincularle una foto tuya para que vaya puesta.";
    renderThumbs("thumbs-ficha", adjuntosFicha, "ficha");
    document.getElementById("ficha-retoque").checked = false;
    document.getElementById("ficha-retoque-precio").innerText = "+" + formatear(COSTO_RETOQUE);
    document.getElementById("ficha-cant").value = 1;
    /* Por defecto el cuadro va solo. La excepción es cuando el cliente vino de
       "enmarcar esta foto": ahí ya llega con la foto elegida puesta. */
    setFichaConFoto(false);
    if (fotoParaEnmarcar) {
        adjuntosFicha = [fotoParaEnmarcar];
        fotoParaEnmarcar = null;
        setFichaConFoto(true);
        renderThumbs("thumbs-ficha", adjuntosFicha, "ficha");
    }
    aplicarOpcionFicha();
    mostrar("p-ficha");
    /* La URL pasa a ser la de ESTE cuadro: es lo que se comparte y lo que hace
       que el botón Atrás vuelva al catálogo. */
    if (!sinHistorial && window.history && history.pushState) {
        const med = medidaDeFicha();
        history.pushState({ cuadro: fichaFamilia.id, medida: med }, "",
            conCampania(urlDeFicha(fichaFamilia, med)));
    }
}

/* Compartir el cuadro que se está mirando. En el celular abre el menú del
   sistema (ahí está WhatsApp); en la compu copia el enlace. */
async function compartirFicha() {
    if (!fichaFamilia) return;
    const url = urlDeFicha(fichaFamilia, medidaDeFicha());
    const titulo = tituloCuadro(fichaFamilia.producto, fichaSel ? fichaSel.nombre : "");
    const texto = titulo + " — Trelewflash";
    medir("compartir_cuadro", {
        producto: fichaFamilia.producto,
        sku: (fichaSel && fichaSel.sku) || "",
        via: navigator.share ? "nativo" : "copiar"
    });
    if (navigator.share) {
        /* Cancelar el menú de compartir tira AbortError: no es un error nuestro
           y no hay que avisarle nada al cliente. */
        try { await navigator.share({ title: titulo, text: texto, url: url }); return; }
        catch (e) { if (e && e.name === "AbortError") return; }
    }
    try {
        await navigator.clipboard.writeText(texto + "\n" + url);
        avisoToast("🔗 Enlace copiado. Pegalo en WhatsApp.");
    } catch (e) {
        window.prompt("Copiá el enlace de este cuadro:", url);
    }
}

/* --- Selectores de la ficha (terminación, medida, …) --- */

/* Combinaciones que siguen siendo posibles si se ignora un eje: con eso se sabe
   qué valores están disponibles para lo ya elegido. */
function opcionesCompatibles(claveIgnorada) {
    return fichaFamilia.opciones.filter(o =>
        fichaEjes.every(e => e.clave === claveIgnorada ||
            (o.atributos[e.clave] || "") === fichaValores[e.clave]));
}
function opcionElegida() {
    return opcionesCompatibles(null)[0] || null;
}
/* No todas las combinaciones existen (el gris liso puede no venir en 30x40).
   En vez de dejar el chip muerto, se acepta el click y se corre el otro
   selector a la combinación más parecida que sí está cargada. */
function elegirEjeFicha(clave, valor) {
    fichaValores[clave] = valor;
    if (!opcionElegida()) {
        const cands = fichaFamilia.opciones.filter(o => (o.atributos[clave] || "") === valor);
        let mejor = cands[0], puntos = -1;
        cands.forEach(o => {
            const p = fichaEjes.reduce((acc, e) =>
                acc + ((o.atributos[e.clave] || "") === fichaValores[e.clave] ? 1 : 0), 0);
            if (p > puntos) { puntos = p; mejor = o; }
        });
        if (mejor) fichaEjes.forEach(e => { fichaValores[e.clave] = mejor.atributos[e.clave] || ""; });
    }
    /* Si al acomodar el resto se movió la medida (ese color no viene en el
       tamaño que traía elegido), deja de estar decidida: el selector vuelve y
       se queda, para no aparecer y desaparecer a cada toque. */
    if (fichaMedidaFijada && fichaValores.medida !== fichaMedidaFijada) fichaMedidaFijada = "";
    aplicarOpcionFicha();
}
/* Repinta todo lo que depende de la combinación elegida: título, datos,
   selectores, galería y precio. */
function aplicarOpcionFicha() {
    const op = opcionElegida();
    if (op) fichaSel = op;
    document.getElementById("ficha-titulo").innerText =
        tituloCuadro(fichaFamilia.producto, fichaEjes.length ? "" : fichaSel.nombre);
    pintarCabeceraFicha();
    pintarEjesFicha();
    pintarGaleriaFicha();
    recalcularFicha();
    /* Si el cliente cambia de terminación o de medida, el enlace tiene que
       seguirlo: compartir mientras mira el 20x30 no puede mandar al 15x21.
       Va con replaceState (no push) para no llenarle el botón Atrás.
       Solo cuando la ficha ya está en pantalla: durante abrirFicha todavía
       estamos parados en la entrada del catálogo y la pisaríamos. */
    const p = document.getElementById("p-ficha");
    if (p && !p.classList.contains("oculto") && window.history && history.replaceState &&
        location.search.indexOf("cuadro=") >= 0) {
        const med = medidaDeFicha();
        history.replaceState({ cuadro: fichaFamilia.id, medida: med }, "",
            conCampania(urlDeFicha(fichaFamilia, med)));
    }
}
/* Material y medida de lo que está elegido, más el precio arriba de todo: son
   los tres datos que el cliente busca apenas entra. */
function pintarCabeceraFicha() {
    const tags = [];
    if (fichaFamilia.material) tags.push(fichaFamilia.material);
    const medida = (fichaSel && fichaSel.atributos && fichaSel.atributos.medida) ||
        (fichaSel && fichaSel.medida ? fichaSel.medida + " cm" : "");
    if (medida) tags.push(medida);
    document.getElementById("ficha-tags").innerHTML =
        tags.map(t => '<span class="ficha-tag">' + t + "</span>").join("");
    const precioSel = precioDe(fichaSel);
    document.getElementById("p-ficha").classList.toggle("sin-precio", CATALOGO_SIN_PRECIO);
    document.getElementById("ficha-precio-top").innerHTML = CATALOGO_SIN_PRECIO
        ? '<small>Consultá stock y precio por WhatsApp</small>'
        : (precioSel != null)
            ? formatear(precioSel) + notaACotizar(fichaSel)
            : '<small>Precio a confirmar por WhatsApp</small>';
}
function pintarEjesFicha() {
    const cont = document.getElementById("ficha-ejes");
    cont.innerHTML = "";
    fichaPaso = 0;                       // los ejes son los primeros pasos
    fichaEjes.forEach(e => {
        /* La medida que vino elegida del catálogo no vuelve a preguntarse: en su
           lugar va una línea que dice cuál es y deja cambiarla. Si al elegir un
           color la combinación se movió a otra medida, el selector vuelve solo:
           un cambio de tamaño no puede pasar sin que el cliente lo vea. */
        if (e.clave === "medida" && fichaMedidaFijada && fichaValores.medida === fichaMedidaFijada) {
            const fija = document.createElement("p");
            fija.className = "ficha-medida-fija";
            fija.innerHTML = "Medida: <b>" + escHtml(fichaMedidaFijada) + "</b> " +
                '<button type="button" class="link-cambiar" onclick="liberarMedidaFicha()">cambiar</button>';
            cont.appendChild(fija);
            return;
        }
        const disp = {};                       // valor → opción compatible (para el precio y la foto)
        opcionesCompatibles(e.clave).forEach(o => {
            const v = o.atributos[e.clave] || "";
            if (v && !disp[v]) disp[v] = o;
        });
        /* Para la miniatura del chip no alcanza con las combinaciones
           compatibles: si el color todavía no está cargado en la medida elegida
           igual queremos mostrar cómo es ese color. */
        const cualquiera = {};
        fichaFamilia.opciones.forEach(o => {
            const v = o.atributos[e.clave] || "";
            if (v && !cualquiera[v] && o.fotos && o.fotos.length) cualquiera[v] = o;
        });
        // El precio solo se muestra en el eje que lo hace cambiar (la medida).
        const precios = e.valores.map(v => disp[v] ? precioDe(disp[v]) : null);
        const conPrecio = precios.filter(p => p != null);
        const mostrarPrecio = conPrecio.length > 1 && Math.min(...conPrecio) !== Math.max(...conPrecio);
        /* El color se elige mirando: si cada terminación tiene su foto, el chip
           la muestra. Sin fotos se cae al chip de texto de siempre. */
        const conFoto = e.clave === "color" && e.valores.every(v => cualquiera[v]);

        const titulo = document.createElement("p");
        titulo.className = "instruccion";
        titulo.innerText = pasoFicha() + ". Elegí " + e.titulo + ":";
        cont.appendChild(titulo);
        const grid = document.createElement("div");
        grid.className = conFoto ? "grid-colores" : "grid-botones";
        e.valores.forEach((v, i) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = (conFoto ? "chip-color" : "btn-medida") +
                (fichaValores[e.clave] === v ? " activo" : "") + (disp[v] ? "" : " no-hay");
            const precio = mostrarPrecio && precios[i] != null
                ? '<span class="chip-precio">' + formatear(precios[i]) + "</span>" : "";
            b.innerHTML = conFoto
                ? '<img src="' + cualquiera[v].fotos[0] + '" alt="" loading="lazy">' + v + precio
                : v + precio;
            if (!disp[v]) b.title = "No disponible con lo que elegiste; tocalo y ajustamos el resto.";
            b.onclick = () => elegirEjeFicha(e.clave, v);
            grid.appendChild(b);
        });
        cont.appendChild(grid);
    });
}
/* Vuelve a mostrar el selector de medida: el cliente quiere otro tamaño del que
   traía elegido del catálogo. */
function liberarMedidaFicha() {
    fichaMedidaFijada = "";
    aplicarOpcionFicha();
    medir("ficha_cambiar_medida", { cuadro: fichaFamilia ? fichaFamilia.id : "" });
}

/* Los pasos se numeran al pintar: cuántos hay depende de los ejes que tenga
   cargados el producto. */
let fichaPaso = 0;
function pasoFicha() { return ++fichaPaso; }

/* Fotos de la combinación elegida. Si esa terminación todavía no tiene foto
   propia se usan las de alguna hermana: una foto real del producto dice mucho
   más que un dibujo, aunque el color no sea exactamente ese. */
function fotosDeFicha() {
    if (fichaSel && fichaSel.fotos && fichaSel.fotos.length) return fichaSel.fotos;
    const hermana = fichaFamilia && (fichaFamilia.opciones || []).find(o => o.fotos && o.fotos.length);
    return hermana ? hermana.fotos : [];
}
/* Galería: foto grande + tira de miniaturas debajo. Se repinta al cambiar de
   terminación, así el cliente ve el color que acaba de tocar. */
function pintarGaleriaFicha() {
    // La numeración sigue donde la dejaron los selectores de variante.
    document.getElementById("ficha-paso-foto").innerText = pasoFicha() + ". ¿Querés ponerle una foto ahora?";
    document.getElementById("ficha-paso-cant").innerText = pasoFicha() + ". Cantidad:";

    const caja = document.getElementById("ficha-foto-caja");
    const tira = document.getElementById("ficha-thumbs");
    const fotos = fotosDeFicha();
    if (!fotos.length) {
        // Todavía sin fotos cargadas: marco vacío con la medida, sin inventar nada.
        const it = fichaSel || {};
        caja.innerHTML = marcoVacio(it.w, it.h, (it.medida || "") + (it.medida ? " cm" : ""));
        tira.innerHTML = "";
        return;
    }
    caja.innerHTML = '<img id="ficha-foto-main" class="ficha-foto-main" src="' + fotos[0] +
        '" alt="' + fichaFamilia.producto + '">';
    tira.innerHTML = fotos.length > 1
        ? fotos.map((f, i) => '<img src="' + f + '" class="' + (i === 0 ? "activa" : "") +
            '" onclick="swapCatFoto(\'ficha-foto-main\',\'' + f + '\',this)" alt="">').join("")
        : "";
}
function adjuntarFicha(ev) {
    leerAdjuntos(ev, adjuntosFicha, "thumbs-ficha", "ficha", () => { recalcularFicha(); });
}

/* El cuadro se puede comprar solo: la foto es una decisión aparte. Recién
   cuando el cliente dice que sí aparecen el adjunto y el retoque (que sin
   foto no tendría sentido cobrar). */
function setFichaConFoto(on) {
    fichaConFoto = !!on;
    document.getElementById("btn-ficha-confoto").classList.toggle("activo", fichaConFoto);
    document.getElementById("btn-ficha-sinfoto").classList.toggle("activo", !fichaConFoto);
    document.getElementById("ficha-bloque-foto").classList.toggle("oculto", !fichaConFoto);
    document.getElementById("ficha-nota-sinfoto").classList.toggle("oculto", fichaConFoto);
    if (!fichaConFoto) {
        // Volver a "solo el cuadro" descarta lo que se haya adjuntado.
        adjuntosFicha = [];
        renderThumbs("thumbs-ficha", adjuntosFicha, "ficha");
        document.getElementById("ficha-retoque").checked = false;
    }
    recalcularFicha();
}

/* ---- Ofrecer enmarcar una foto recién pedida ----
   Después de agregar fotos al carrito le preguntamos si quiere alguna en
   cuadro. Si dice que no, no se vuelve a insistir en toda la visita. */
let enmOpciones = [], enmSel = 0, enmRechazado = false;

function ofrecerEnmarcar(fotos) {
    if (enmRechazado) return;
    const validas = (fotos || []).filter(f => f && f.url);
    if (!validas.length) return;
    // Sin cuadros en el catálogo no hay nada que ofrecer.
    if (!Object.keys(FICHAS).length) renderCatalogo();
    if (!Object.keys(FICHAS).length) return;

    enmOpciones = validas.slice(0, 8);
    enmSel = 0;
    pintarEnmThumbs();
    document.getElementById("modal-enmarcar").classList.remove("oculto");
    medir("oferta_enmarcar_vista", { fotos: enmOpciones.length });
}

function pintarEnmThumbs() {
    document.getElementById("enm-thumbs").innerHTML = enmOpciones.map((f, i) =>
        '<div class="thumb"><img src="' + f.url + '" class="' + (i === enmSel ? "elegida" : "") +
        '" onclick="enmElegir(' + i + ')" alt="Foto ' + (i + 1) + '"></div>').join("");
}
function enmElegir(i) { enmSel = i; pintarEnmThumbs(); }

function cerrarEnmarcar(rechazo) {
    document.getElementById("modal-enmarcar").classList.add("oculto");
    if (rechazo) { enmRechazado = true; medir("oferta_enmarcar_rechazada", {}); }
}

function verCuadrosParaFoto() {
    const f = enmOpciones[enmSel];
    cerrarEnmarcar(false);
    if (!f) return;
    /* Copia sin el texto impreso: eso es del revelado, el cuadro no lo cobra.
       Se conserva "file" para poder rehacerla en alta si el cuadro es grande. */
    fotoParaEnmarcar = Object.assign({}, f);
    delete fotoParaEnmarcar.texto;
    delete fotoParaEnmarcar.fuenteIdx;
    medir("enmarcar_ver_cuadros", {});
    abrirCatalogo();
}
function precioFicha() {
    const cant = Math.max(1, parseInt(document.getElementById("ficha-cant").value) || 1);
    const retoqueOn = document.getElementById("ficha-retoque").checked;
    const base = (fichaSel && fichaSel.precio) || 0;   // los "a cotizar" van en 0
    const retoque = retoqueOn
        ? COSTO_RETOQUE * retoquesFacturables(cant, adjuntosFicha.length, !!(fichaSel && fichaSel.esCollage)) : 0;
    return base * cant + retoque;
}
function recalcularFicha() {
    document.getElementById("ficha-precio").innerText = formatear(precioFicha());
}
async function agregarFichaAlCarrito() {
    if (!fichaSel) return;
    if (adjuntosPendientes()) return;
    if (!conDatosCliente(agregarFichaAlCarrito)) return;
    /* Los cuadros son las medidas más grandes del catálogo: acá es donde más
       se nota mandar la foto en alta. */
    await asegurarResolucion(adjuntosFicha, ladoParaMedida(fichaSel.nombre), "thumbs-ficha", "ficha");
    const cant = Math.max(1, parseInt(document.getElementById("ficha-cant").value) || 1);
    const retoqueOn = document.getElementById("ficha-retoque").checked;
    const mods = [];
    if (retoqueOn) {
        const n = retoquesFacturables(cant, adjuntosFicha.length, !!fichaSel.esCollage);
        mods.push({ id: "retoque", nombre: "Retoque digital", cantidad: n, valor_unit: COSTO_RETOQUE, monto: n * COSTO_RETOQUE });
    }
    const unit = fichaSel.precio || 0;
    const familia = (fichaFamilia && fichaFamilia.producto) || "";
    /* El marco es el del artículo, no una elección aparte: lo que identifica lo
       pedido es la variante (terminación + medida) y su SKU. */
    const varianteTxt = fichaSel.nombre || familia;
    const partes = [];
    if (fichaFamilia && fichaFamilia.material) partes.push(fichaFamilia.material);
    partes.push(adjuntosFicha.length ? adjuntosFicha.length + " img adjuntas" : "sin foto (la definimos juntos)");
    if (retoqueOn) partes.push("retoque digital");
    carrito.push({
        id: Date.now() + Math.random(),
        tipo: "Cuadro",
        sku: fichaSel.sku || "", producto: familia, variante: varianteTxt,
        cant: cant, precioUnit: unit, mods: mods,
        desc: tituloCuadro(familia, fichaSel.nombre) + " × " + cant,
        detalle: partes.join(" · "),
        subtotal: unit * cant + montoMods(mods),
        aCotizar: !!fichaSel.aCotizar,
        fotos: adjuntosFicha.slice()
    });
    medir("agregar_al_carrito", {
        producto: familia,
        variante: varianteTxt,
        cantidad: cant,
        fotos_adjuntas: adjuntosFicha.length,
        value: totalCarrito(),
        currency: "ARS"
    });
    adjuntosFicha = [];
    actualizarBadges();
    avisoAgregado();
    mostrar(origenFicha || "p-catalogo");
}
function guardarCliente() {
    const nombre = document.getElementById("in-nombre").value.trim();
    const telefono = document.getElementById("in-telefono").value.trim();
    const email = document.getElementById("in-email").value.trim();
    if (!nombre || !telefono) { document.getElementById("error-cliente").classList.remove("oculto"); return; }
    document.getElementById("error-cliente").classList.add("oculto");
    /* El permiso de avisos es de ese WhatsApp: si cambia el número, se vuelve a preguntar. */
    const mismoTel = telefono.replace(/\D/g, "") === String(cliente.telefono || "").replace(/\D/g, "");
    const avisos = mismoTel ? cliente.avisos : undefined;
    cliente = { nombre, telefono, email };
    if (typeof avisos === "boolean") cliente.avisos = avisos;
    recordarCliente();
    /* Si vino interrumpido por un "agregar al carrito", se vuelve primero a la
       pantalla donde estaba y recién ahí se retoma la acción: así el aviso de
       "agregado" aparece en contexto. Si la acción navega sola (ficha), gana ella. */
    if (pendienteTrasDatos) {
        const f = pendienteTrasDatos, volver = pantallaPrevia;
        pendienteTrasDatos = null; pantallaPrevia = null;
        if (volver) mostrar(volver);
        f();
        return;
    }
    if (flujo === "eventos") { mostrar("p-eventos-consulta"); }
    else if (intencionCatalogo) { const ic = intencionCatalogo; intencionCatalogo = null; aplicarIntencionCatalogo(ic); }
    else { mostrar("p-menu"); }
}

/* ── Datos recordados entre visitas ──
   Quedan guardados en el navegador del propio cliente (localStorage). No se
   envían a ningún lado por su cuenta: solo evitan volver a tipearlos. Si el
   navegador los bloquea (modo incógnito, cookies deshabilitadas), todo sigue
   funcionando: simplemente se piden de nuevo. */
const CLIENTE_LS = "ftf_cliente_v1";
function recordarCliente() {
    try { localStorage.setItem(CLIENTE_LS, JSON.stringify(cliente)); } catch (e) {}
}
function precargarFormCliente() {
    const v = { "in-nombre": cliente.nombre, "in-telefono": cliente.telefono, "in-email": cliente.email };
    Object.keys(v).forEach(id => { const el = document.getElementById(id); if (el) el.value = v[id] || ""; });
}
/* Casilla «avisos de galerías y promos» del carrito. cliente.avisos viaja con el pedido: true = aceptó,
   false = la había marcado y la sacó, sin dato = nunca la tocó (el backend no cambia nada). La galería
   (galeria/index.html) usa el mismo dato guardado. */
function cambiarAvisosPromos(acepta) {
    cliente.avisos = !!acepta;
    recordarCliente();
}
/* Botón "Editar" del carrito: por si el navegador es compartido o cambió el teléfono. */
function editarDatosCliente() {
    precargarFormCliente();
    document.getElementById("error-cliente").classList.add("oculto");
    pendienteTrasDatos = function () { mostrar("p-carrito"); };
    pantallaPrevia = "p-carrito";
    mostrar("p-cliente");
}
(function restaurarCliente() {
    try {
        const g = JSON.parse(localStorage.getItem(CLIENTE_LS) || "null");
        if (g && g.nombre && g.telefono) {
            cliente = { nombre: String(g.nombre), telefono: String(g.telefono), email: String(g.email || "") };
            if (typeof g.avisos === "boolean") cliente.avisos = g.avisos;
            precargarFormCliente();
        }
    } catch (e) {}
})();

/* =========================================================
   3) SIMULADOR DE FOTOS
   ========================================================= */
/* --- Escenas reales (foto de fondo) y escala en cm --- */
const ESCENA = {
    escritorio: { img: "assets/escenas/escritorio.jpg", pxcm: 9.2, cropW: 980, cropH: 612, aspect: 1.6, baseFracX: 0.47, baseFracY: 0.879, anchor: "bottom" },
    pared:      { img: "assets/escenas/pared.jpg", pxcm: 9.2, cropW: 1400, cropH: 874, aspect: 1.6, baseFracX: 0.26, baseFracY: 0.42, anchor: "center" },
    celular:    { img: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI3MDAiIGhlaWdodD0iOTAwIiB2aWV3Qm94PSIwIDAgNzAwIDkwMCI+CjxkZWZzPgo8bGluZWFyR3JhZGllbnQgaWQ9ImJvZHkiIHgxPSIwIiB5MT0iMCIgeDI9IjAiIHkyPSIxIj4KPHN0b3Agb2Zmc2V0PSIwIiBzdG9wLWNvbG9yPSIjNGVhM2Y3Ii8+PHN0b3Agb2Zmc2V0PSIwLjUiIHN0b3AtY29sb3I9IiM0ZDliZjUiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMzZjhlZjAiLz4KPC9saW5lYXJHcmFkaWVudD4KPGxpbmVhckdyYWRpZW50IGlkPSJnbGFzcyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPgo8c3RvcCBvZmZzZXQ9IjAiIHN0b3AtY29sb3I9IiMxYjI0MzAiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMwZDE0MWQiLz4KPC9saW5lYXJHcmFkaWVudD4KPC9kZWZzPgo8cmVjdCB3aWR0aD0iNzAwIiBoZWlnaHQ9IjkwMCIgZmlsbD0iI2VlZjJmNiIvPgo8IS0tIHNvbWJyYSAtLT4KPHJlY3QgeD0iMjA4IiB5PSIxNTYiIHdpZHRoPSIzMDAiIGhlaWdodD0iNjIwIiByeD0iNTYiIGZpbGw9IiMwMDAiIG9wYWNpdHk9IjAuMTAiLz4KPCEtLSBjdWVycG8gLS0+CjxyZWN0IHg9IjIwMCIgeT0iMTQwIiB3aWR0aD0iMzAwIiBoZWlnaHQ9IjYyMCIgcng9IjU2IiBmaWxsPSJ1cmwoI2JvZHkpIiBzdHJva2U9IiMyZjdmZTAiIHN0cm9rZS13aWR0aD0iMiIvPgo8IS0tIGJyaWxsbyBsYXRlcmFsIC0tPgo8cmVjdCB4PSIyMDAiIHk9IjE0MCIgd2lkdGg9IjMwMCIgaGVpZ2h0PSI2MjAiIHJ4PSI1NiIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjYmNkY2ZmIiBzdHJva2Utd2lkdGg9IjMiIG9wYWNpdHk9IjAuMzUiLz4KPCEtLSBib3RvbmVzIGxhdGVyYWxlcyAtLT4KPHJlY3QgeD0iMTk1IiB5PSIyNjAiIHdpZHRoPSI2IiBoZWlnaHQ9IjU1IiByeD0iMyIgZmlsbD0iIzNmOGVmMCIvPgo8cmVjdCB4PSIxOTUiIHk9IjMzNSIgd2lkdGg9IjYiIGhlaWdodD0iNTUiIHJ4PSIzIiBmaWxsPSIjM2Y4ZWYwIi8+CjxyZWN0IHg9IjQ5OSIgeT0iMjkwIiB3aWR0aD0iNiIgaGVpZ2h0PSI4MCIgcng9IjMiIGZpbGw9IiMzZjhlZjAiLz4KPCEtLSBtw7NkdWxvIGRlIGPDoW1hcmEgc3VwLWl6cSAtLT4KPHJlY3QgeD0iMjIyIiB5PSIxNjIiIHdpZHRoPSIxMTgiIGhlaWdodD0iMTE4IiByeD0iMzAiIGZpbGw9IiM2MWE5ZjUiIHN0cm9rZT0iIzhmYzRmYiIgc3Ryb2tlLXdpZHRoPSIyIi8+CjxjaXJjbGUgY3g9IjI1OCIgY3k9IjE5OCIgcj0iMjYiIGZpbGw9InVybCgjZ2xhc3MpIiBzdHJva2U9IiMwYTBmMTYiIHN0cm9rZS13aWR0aD0iMyIvPgo8Y2lyY2xlIGN4PSIyNTgiIGN5PSIxOTgiIHI9IjExIiBmaWxsPSIjMjY0MDVjIi8+CjxjaXJjbGUgY3g9IjI1MCIgY3k9IjE5MCIgcj0iNCIgZmlsbD0iIzdhYTdkNiIgb3BhY2l0eT0iMC44Ii8+CjxjaXJjbGUgY3g9IjI1OCIgY3k9IjI0NCIgcj0iMjYiIGZpbGw9InVybCgjZ2xhc3MpIiBzdHJva2U9IiMwYTBmMTYiIHN0cm9rZS13aWR0aD0iMyIvPgo8Y2lyY2xlIGN4PSIyNTgiIGN5PSIyNDQiIHI9IjExIiBmaWxsPSIjMjY0MDVjIi8+CjxjaXJjbGUgY3g9IjI1MCIgY3k9IjIzNiIgcj0iNCIgZmlsbD0iIzdhYTdkNiIgb3BhY2l0eT0iMC44Ii8+CjxjaXJjbGUgY3g9IjMwNCIgY3k9IjE5OCIgcj0iOCIgZmlsbD0iI2RmZWVmZiIvPgo8Y2lyY2xlIGN4PSIzMDQiIGN5PSIxOTgiIHI9IjQiIGZpbGw9IiM5ZWM5ZjUiLz4KPGNpcmNsZSBjeD0iMzA0IiBjeT0iMjQ0IiByPSI3IiBmaWxsPSIjMmEzOTQ3Ii8+Cjwvc3ZnPg==", pxcm: 42.263, cropW: 700, cropH: 900, aspect: 0.7778, baseFracX: 0.5, baseFracY: 0.5, anchor: "center" },
    celularLado: { img: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMjAwIiBoZWlnaHQ9Ijk2MCIgdmlld0JveD0iMCAwIDEyMDAgOTYwIj4KPGRlZnM+CjxsaW5lYXJHcmFkaWVudCBpZD0iYm9keSIgeDE9IjAiIHkxPSIwIiB4Mj0iMCIgeTI9IjEiPgo8c3RvcCBvZmZzZXQ9IjAiIHN0b3AtY29sb3I9IiM0ZWEzZjciLz48c3RvcCBvZmZzZXQ9IjAuNSIgc3RvcC1jb2xvcj0iIzRkOWJmNSIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzNmOGVmMCIvPgo8L2xpbmVhckdyYWRpZW50Pgo8bGluZWFyR3JhZGllbnQgaWQ9ImdsYXNzIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+CjxzdG9wIG9mZnNldD0iMCIgc3RvcC1jb2xvcj0iIzFiMjQzMCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzBkMTQxZCIvPgo8L2xpbmVhckdyYWRpZW50Pgo8L2RlZnM+CjxyZWN0IHdpZHRoPSIxMjAwIiBoZWlnaHQ9Ijk2MCIgZmlsbD0iI2VlZjJmNiIvPgo8cmVjdCB4PSI3OCIgeT0iMjAwIiB3aWR0aD0iMjg2IiBoZWlnaHQ9IjU4NyIgcng9IjUzIiBmaWxsPSIjMDAwIiBvcGFjaXR5PSIwLjEwIi8+CjxyZWN0IHg9IjcwIiB5PSIxODYiIHdpZHRoPSIyODYiIGhlaWdodD0iNTg3IiByeD0iNTMiIGZpbGw9InVybCgjYm9keSkiIHN0cm9rZT0iIzJmN2ZlMCIgc3Ryb2tlLXdpZHRoPSIyIi8+CjxyZWN0IHg9IjcwIiB5PSIxODYiIHdpZHRoPSIyODYiIGhlaWdodD0iNTg3IiByeD0iNTMiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2JjZGNmZiIgc3Ryb2tlLXdpZHRoPSIzIiBvcGFjaXR5PSIwLjM1Ii8+CjxyZWN0IHg9IjY1IiB5PSIzMDAiIHdpZHRoPSI2IiBoZWlnaHQ9IjUyIiByeD0iMyIgZmlsbD0iIzNmOGVmMCIvPgo8cmVjdCB4PSI2NSIgeT0iMzcyIiB3aWR0aD0iNiIgaGVpZ2h0PSI1MiIgcng9IjMiIGZpbGw9IiMzZjhlZjAiLz4KPHJlY3QgeD0iMzU1IiB5PSIzMjkiIHdpZHRoPSI2IiBoZWlnaHQ9Ijc2IiByeD0iMyIgZmlsbD0iIzNmOGVmMCIvPgo8cmVjdCB4PSI5MSIgeT0iMjA3IiB3aWR0aD0iMTEyIiBoZWlnaHQ9IjExMiIgcng9IjI5IiBmaWxsPSIjNjFhOWY1IiBzdHJva2U9IiM4ZmM0ZmIiIHN0cm9rZS13aWR0aD0iMiIvPgo8Y2lyY2xlIGN4PSIxMjUiIGN5PSIyNDEiIHI9IjI1IiBmaWxsPSJ1cmwoI2dsYXNzKSIgc3Ryb2tlPSIjMGEwZjE2IiBzdHJva2Utd2lkdGg9IjMiLz4KPGNpcmNsZSBjeD0iMTI1IiBjeT0iMjQxIiByPSIxMCIgZmlsbD0iIzI2NDA1YyIvPgo8Y2lyY2xlIGN4PSIxMTgiIGN5PSIyMzQiIHI9IjQiIGZpbGw9IiM3YWE3ZDYiIG9wYWNpdHk9IjAuOCIvPgo8Y2lyY2xlIGN4PSIxMjUiIGN5PSIyODUiIHI9IjI1IiBmaWxsPSJ1cmwoI2dsYXNzKSIgc3Ryb2tlPSIjMGEwZjE2IiBzdHJva2Utd2lkdGg9IjMiLz4KPGNpcmNsZSBjeD0iMTI1IiBjeT0iMjg1IiByPSIxMCIgZmlsbD0iIzI2NDA1YyIvPgo8Y2lyY2xlIGN4PSIxMTgiIGN5PSIyNzgiIHI9IjQiIGZpbGw9IiM3YWE3ZDYiIG9wYWNpdHk9IjAuOCIvPgo8Y2lyY2xlIGN4PSIxNjkiIGN5PSIyNDEiIHI9IjgiIGZpbGw9IiNkZmVlZmYiLz4KPGNpcmNsZSBjeD0iMTY5IiBjeT0iMjg1IiByPSI3IiBmaWxsPSIjMmEzOTQ3Ii8+Cjx0ZXh0IHg9IjIxMy4wIiB5PSI4MDciIGZvbnQtZmFtaWx5PSJBcmlhbCxIZWx2ZXRpY2Esc2Fucy1zZXJpZiIgZm9udC1zaXplPSIyNiIgZmlsbD0iIzY0NzQ4YiIgdGV4dC1hbmNob3I9Im1pZGRsZSI+Q2VsdWxhciAocmVmZXJlbmNpYSk8L3RleHQ+Cjwvc3ZnPg==", pxcm: 40, cropW: 1200, cropH: 960, aspect: 1.25, baseFracX: 0.6667, baseFracY: 0.5, anchor: "center" }
};
const UMBRAL_PARED_CM = 25; // 20x30, 30x40 y mayores van a la pared; hasta 15x21 se apoya en el escritorio

function medidasCm(nombre) {
    const m = nombre.match(/(\d+)\s*x\s*(\d+)/);
    return m ? { w: +m[1], h: +m[2] } : { w: 20, h: 30 };
}

let escenaOverride = null;
let vistaMediano = 'living';
function setVistaMediano(v) {
    vistaMediano = v;
    escenaOverride = (v === 'celular') ? 'celularLado' : null;
    const bl = document.getElementById('btn-vista-living');
    const bc = document.getElementById('btn-vista-celular');
    if (bl) bl.classList.toggle('activo', v === 'living');
    if (bc) bc.classList.toggle('activo', v === 'celular');
    if (selFoto && !selFoto.especial) {
        const cm = medidasCm(selFoto.nombre);
        renderCuadro(cm.w, cm.h, selFoto.estilo || "sin-borde", selFoto.nombre);
    }
}
function renderCuadro(wcm, hcm, estilo, label) {
    const escKey = (escenaOverride && ESCENA[escenaOverride]) ? escenaOverride
                 : (grupoActual && ESCENA[grupoActual.escena]) ? grupoActual.escena
                 : (Math.max(wcm, hcm) >= UMBRAL_PARED_CM ? "pared" : "escritorio");
    const cfg = ESCENA[escKey];
    document.getElementById("escena").style.backgroundImage = "url('" + cfg.img + "')";
    document.getElementById("escena").style.aspectRatio = cfg.aspect || 1.6;
    const cuadro = document.getElementById("cuadro");
    cuadro.className = "cuadro " + estilo;
    const et = document.getElementById("etiqueta");
    let wcmBox = wcm, hcmBox = hcm;
    let inner = document.getElementById("cuadro-foto");
    if (estilo === "polaroid") {
        const REFW = 10, REFH = 15;
        const LADO = 1 * (wcm / REFW), SUP = 1 * (hcm / REFH), INF = 3 * (hcm / REFH);
        const uPct = cfg.pxcm / cfg.cropW * 100;
        cuadro.style.boxSizing = "border-box";
        cuadro.style.background = "#fff";
        cuadro.style.borderWidth = "0";
        cuadro.style.padding = (SUP * uPct) + "% " + (LADO * uPct) + "% " + (INF * uPct) + "%";
        if (!inner) { inner = document.createElement("div"); inner.id = "cuadro-foto"; cuadro.insertBefore(inner, cuadro.firstChild); }
        inner.style.cssText = "width:100%;height:100%;background:linear-gradient(135deg,#93c5fd,#c4b5fd,#fca5a5);";
        et.style.cssText = "position:absolute;left:0;right:0;bottom:2%;text-align:center;color:#333;background:transparent;font-weight:bold;font-size:9px;";
    } else {
        cuadro.style.boxSizing = "";
        cuadro.style.background = "";
        cuadro.style.padding = "";
        cuadro.style.borderWidth = "";
        if (inner) inner.remove();
        et.style.cssText = "";
    }
    const wFrac = wcmBox * cfg.pxcm / cfg.cropW;
    const hFrac = hcmBox * cfg.pxcm / cfg.cropH;
    cuadro.style.width = (wFrac * 100) + "%";
    cuadro.style.height = (hFrac * 100) + "%";
    cuadro.style.left = (cfg.baseFracX * 100) + "%";
    cuadro.style.transform = "translateX(-50%)";
    const top = cfg.anchor === "bottom" ? (cfg.baseFracY - hFrac) : (cfg.baseFracY - hFrac / 2);
    cuadro.style.top = (top * 100) + "%";
    et.innerText = label;
    setTimeout(ajustarAltoVista, 0);
}

function cargarSimulador(categoria) {
    grupoActual = CATALOGO_FOTOS[categoria];
    grupoActualKey = categoria;
    escenaOverride = null; vistaMediano = 'living';
    const tv = document.getElementById("toggle-vista");
    if (tv) tv.classList.toggle("oculto", categoria !== "medianos");
    const blv = document.getElementById("btn-vista-living"); if (blv) blv.classList.add("activo");
    const bcv = document.getElementById("btn-vista-celular"); if (bcv) bcv.classList.remove("activo");
    document.getElementById("titulo-sim").innerText = grupoActual.titulo;
    document.getElementById("nota-collage").classList.toggle("oculto", !grupoActual.esCollage);
    document.getElementById("lbl-cantidad").innerText = grupoActual.esCollage
        ? "3. ¿Cuántas copias del mismo diseño?" : "3. Cantidad de copias:";

    const cont = document.getElementById("botones-medida");
    cont.innerHTML = "";
    grupoActual.items.forEach((item, i) => {
        const btn = document.createElement("button");
        btn.className = "btn-medida" + (i === 0 ? " activo" : "");
        btn.innerText = item.nombre;
        btn.onclick = (e) => elegirMedida(item, e.currentTarget);
        cont.appendChild(btn);
    });

    elegirMedida(grupoActual.items[0], null);
    document.getElementById("chk-retoque").checked = false;
    document.getElementById("panel-iman").classList.toggle("oculto", !grupoActual.esPolaroid);
    document.getElementById("chk-iman").checked = false;
    document.getElementById("in-cantidad").value = 1;
    adjuntosSim = [];
    renderThumbs("thumbs-sim", adjuntosSim, "sim");
    document.getElementById("sec-collage").classList.toggle("oculto", !grupoActual.esCollage);
    if (grupoActual.esCollage) renderPlantillasCollage();
    reiniciarCollage();
    recalcularSim();
    mostrar("p-simulador");
}

function elegirMedida(item, botonEl) {
    selFoto = { sku: item.sku || "", nombre: item.nombre, precio: item.precio, estilo: item.estilo, especial: !!item.especial };
    if (item.especial) {
        document.getElementById("fila-especial").classList.remove("oculto");
        actualizarEspecial();
    } else {
        document.getElementById("fila-especial").classList.add("oculto");
        const cm = medidasCm(item.nombre);
        renderCuadro(cm.w, cm.h, item.estilo, item.nombre);
    }
    if (botonEl) {
        document.querySelectorAll("#botones-medida .btn-medida").forEach(b => b.classList.remove("activo"));
        botonEl.classList.add("activo");
    }
    if (grupoActual && grupoActual.esCollage) actualizarLienzoCollage();
    recalcularSim();
}

function actualizarEspecial() {
    const a = parseFloat(document.getElementById("esp-ancho").value) || 20;
    const b = parseFloat(document.getElementById("esp-alto").value) || 30;
    renderCuadro(a, b, selFoto.estilo || "sin-borde", a + "x" + b + " cm");
    if (grupoActual && grupoActual.esCollage) actualizarLienzoCollage();
    recalcularSim();
}

function fotosExtraCollage() {
    if (!grupoActual || !grupoActual.esCollage) return 0;
    return Math.max(0, adjuntosSim.length - FOTOS_COLLAGE_INCLUIDAS);
}
function medidaSel() { return selFoto.nombre.replace(" cm", ""); }
function precioImanMedida() { const v = varianteIman(medidaSel()); return v ? v.precio : null; }
function imanActivo() {
    return !!(grupoActual && grupoActual.esPolaroid && document.getElementById("chk-iman").checked);
}
/* Cuántos retoques se facturan según el ámbito definido en el catálogo:
   por_foto  → una vez por foto adjunta (mín. 1 por ítem)
   por_diseno→ una vez por ítem/diseño
   por_copia → una vez por copia (comportamiento previo a v4.3) */
function retoquesFacturables(copias, nFotos, enCollage) {
    const m = modDeProducto(enCollage ? "collage" : "revelado", "retoque");
    const ambito = (m && m.ambito) || "por_foto";
    if (ambito === "por_diseno") return 1;
    if (ambito === "por_copia") return Math.max(1, copias);
    return Math.max(1, nFotos || 0);
}
function precioConocidoFoto() {
    const copias = Math.max(1, parseInt(document.getElementById("in-cantidad").value) || 1);
    const retoqueOn = document.getElementById("chk-retoque").checked;
    const textos = adjuntosSim.filter(f => f.texto).length * COSTO_TEXTO_FOTO;
    let base = selFoto.especial ? 0 : selFoto.precio;

    if (grupoActual && grupoActual.esCollage) {
        // La impresión se paga por copia; el armado, las fotos extra y el retoque
        // (trabajo de diseño) se cobran UNA sola vez por diseño.
        const armado = COSTO_COLLAGE;
        const extras = fotosExtraCollage() * COSTO_FOTO_EXTRA;
        const retoque = retoqueOn ? COSTO_RETOQUE * retoquesFacturables(copias, adjuntosSim.length, true) : 0;
        return base * copias + armado + extras + retoque + textos;
    }
    if (imanActivo()) base = precioImanMedida() || base;
    /* Con fotos adjuntas el retoque va foto por foto (✨); sin fotos, manda la casilla. */
    let retoque = 0;
    if (adjuntosSim.length) {
        const n = adjuntosSim.filter(f => f.retoque).length;
        if (n) retoque = COSTO_RETOQUE * retoquesFacturables(n, n, false);
    } else if (retoqueOn) {
        retoque = COSTO_RETOQUE * retoquesFacturables(copias, 0, false);
    }
    return base * copias + retoque + textos;
}

function recalcularSim() {
    document.querySelectorAll("#p-simulador .solo-revelado").forEach(e => e.classList.toggle("oculto", !simEsRevelado()));
    pintarNotaOtraMedida();
    const inCant = document.getElementById("in-cantidad");
    if (grupoActual && !grupoActual.esCollage) {
        if (adjuntosSim.length) { inCant.value = adjuntosSim.length; inCant.disabled = true; }
        else inCant.disabled = false;
        document.getElementById("lbl-cantidad").innerText = adjuntosSim.length
            ? "3. Copias (una por foto adjunta):" : "3. Cantidad de copias:";
    } else {
        inCant.disabled = false;
    }
    if (grupoActual && grupoActual.esPolaroid) {
        const p = precioImanMedida();
        document.getElementById("precio-iman-lbl").innerText = p ? formatear(p) + " por copia" : "a cotizar";
    }
    document.getElementById("precio-sim").innerText =
        formatear(precioConocidoFoto()) + (selFoto.especial ? " + tamaño a cotizar" : "");

    const nota = document.getElementById("nota-fotos-collage");
    if (grupoActual && grupoActual.esCollage) {
        nota.classList.remove("oculto");
        const n = adjuntosSim.length, extra = fotosExtraCollage();
        if (n === 0) nota.innerText = "Subí hasta " + FOTOS_COLLAGE_INCLUIDAS + " fotos incluidas en el precio.";
        else if (extra === 0) nota.innerText = n + " de " + FOTOS_COLLAGE_INCLUIDAS + " fotos incluidas.";
        else nota.innerText = n + " fotos · " + extra + " extra (+" + formatear(extra * COSTO_FOTO_EXTRA) + ").";
    } else {
        nota.classList.add("oculto");
    }
}

function detalleFotoItem(it) {
    const partes = [it.estilo === "polaroid" ? "Polaroid" : "Impresión estándar"];
    if (it.iman) partes.push("con imán");
    if (it.fotos.length) partes.push(it.fotos.length + " img adjuntas");
    /* Pedido A-0030 (07/12/2026): llegó «× 4» sin ninguna foto y nadie lo notó.
       Lo que falta queda escrito en el carrito, en la hoja y en el WhatsApp. */
    const faltan = it.cant - it.fotos.length;
    if (faltan > 0) partes.push(it.fotos.length
        ? "⚠️ faltan " + faltan + " foto" + (faltan === 1 ? "" : "s") + ": las mando por WhatsApp"
        : "⚠️ sin fotos: las mando por WhatsApp");
    const nTxt = it.fotos.filter(f => f.texto).length;
    if (nTxt) partes.push(nTxt + " con texto impreso");
    if (it.retoque) partes.push("retoque digital");
    return partes.join(" · ");
}

/* Modificadores facturados de un ítem de revelado (retoque + textos), según catálogo */
function modsFotoItem(it) {
    const mods = [];
    if (it.retoque) {
        const n = retoquesFacturables(it.cant, (it.fotos || []).length, false);
        mods.push({ id: "retoque", nombre: "Retoque digital", cantidad: n, valor_unit: COSTO_RETOQUE, monto: n * COSTO_RETOQUE });
    }
    const nTxt = (it.fotos || []).filter(f => f.texto).length;
    if (nTxt) mods.push({ id: "texto_impreso", nombre: "Texto impreso", cantidad: nTxt, valor_unit: COSTO_TEXTO_FOTO, monto: nTxt * COSTO_TEXTO_FOTO });
    return mods;
}

/* Revelado o collage sin fotos: antes de agregarlo se pregunta si las adjunta
   ahora o las manda por WhatsApp (A-0030 llegó pagado y sin fotos). */
function avisoSinFotos() {
    if (adjuntosSim.length) return false;
    const cant = Math.max(1, parseInt(document.getElementById("in-cantidad").value) || 1);
    document.getElementById("sf-texto").innerText = "Pediste " + cant + " cop" + (cant === 1 ? "ia" : "ias") +
        " de " + medidaSel() + ", pero no adjuntaste ninguna foto.";
    document.getElementById("modal-sin-fotos").classList.remove("oculto");
    medir("revelado_sin_fotos", { variante: medidaSel(), cantidad: cant });
    return true;
}
function sinFotosAdjuntar() {
    document.getElementById("modal-sin-fotos").classList.add("oculto");
    medir("revelado_sin_fotos_eleccion", { eleccion: "adjuntar" });
    const inp = document.querySelector('#p-simulador input[type=file][onchange^="adjuntarSim"]');
    if (inp) { inp.closest("label").scrollIntoView({ behavior: "smooth", block: "center" }); inp.click(); }
}
function sinFotosPorWhatsApp() {
    document.getElementById("modal-sin-fotos").classList.add("oculto");
    medir("revelado_sin_fotos_eleccion", { eleccion: "whatsapp" });
    agregarFotoAlCarrito(true);
}
/* ✕, tocar afuera o Escape: cierra sin agregar nada. */
function cerrarSinFotos() {
    const m = document.getElementById("modal-sin-fotos");
    if (m.classList.contains("oculto")) return;
    m.classList.add("oculto");
    medir("revelado_sin_fotos_eleccion", { eleccion: "cerrar" });
}
document.addEventListener("keydown", ev => { if (ev.key === "Escape") cerrarSinFotos(); });

async function agregarFotoAlCarrito(sinFotosOk) {
    if (adjuntosPendientes()) return;
    /* El aviso de «sin fotos» va antes de pedir los datos (22/12/2026). */
    if (sinFotosOk !== true && avisoSinFotos()) return;
    if (!conDatosCliente(() => agregarFotoAlCarrito(true))) return;
    const cant = Math.max(1, parseInt(document.getElementById("in-cantidad").value) || 1);
    const retoque = document.getElementById("chk-retoque").checked;
    const esCollage = grupoActual && grupoActual.esCollage;

    let nombreItem = selFoto.nombre;
    if (selFoto.especial) {
        const a = document.getElementById("esp-ancho").value, b = document.getElementById("esp-alto").value;
        nombreItem = "Medida especial " + a + "x" + b + " cm";
    }

    /* La medida se elige antes o después de adjuntar, así que recién acá se sabe
       cuántos píxeles hace falta mandar: para una ampliación se rehacen las fotos
       desde el archivo original. */
    await asegurarResolucion(adjuntosSim, ladoParaMedida(nombreItem), "thumbs-sim", "sim");

    let fotosItem = adjuntosSim.slice();

    if (esCollage) {
        // Cada collage es un diseño distinto: no se agrupa.
        let partes = ["Collage", adjuntosSim.length ? adjuntosSim.length + " foto(s)" : "⚠️ sin fotos: las mando por WhatsApp"];
        const extra = fotosExtraCollage();
        if (extra) partes.push(extra + " extra");
        if (retoque) partes.push("retoque digital");
        const snap = snapshotCollage();
        if (snap) {
            fotosItem.unshift({ name: "diseño-collage.jpg", url: snap }); partes.push("con diseño propio");
            const fuera = estadoFotosCollage().faltan.length;
            if (fuera) partes.push("⚠️ " + fuera + " foto(s) no están en el diseño");
        }
        const nTxt = adjuntosSim.filter(f => f.texto).length;
        const mods = [{ id: "armado_collage", nombre: "Armado de collage", cantidad: 1, valor_unit: COSTO_COLLAGE, monto: COSTO_COLLAGE }];
        if (extra) mods.push({ id: "foto_extra_collage", nombre: "Foto extra", cantidad: extra, valor_unit: COSTO_FOTO_EXTRA, monto: extra * COSTO_FOTO_EXTRA });
        if (retoque) mods.push({ id: "retoque", nombre: "Retoque digital", cantidad: 1, valor_unit: COSTO_RETOQUE, monto: COSTO_RETOQUE });
        if (nTxt) mods.push({ id: "texto_impreso", nombre: "Texto impreso", cantidad: nTxt, valor_unit: COSTO_TEXTO_FOTO, monto: nTxt * COSTO_TEXTO_FOTO });
        const base = selFoto.especial ? 0 : selFoto.precio;
        carrito.push({
            id: Date.now() + Math.random(),
            tipo: "Foto collage",
            sku: selFoto.sku || "COLL-ESP", producto: "Foto collage", variante: nombreItem, esCollage: true,
            cant: cant, precioUnit: base, mods: mods,
            desc: nombreItem + " × " + cant,
            detalle: partes.join(" · "),
            subtotal: base * cant + montoMods(mods),
            aCotizar: selFoto.especial,
            fotos: fotosItem
        });
    } else {
        const imanOn = imanActivo();
        // El imán resuelve a otro SKU (producto Foto imán): su precio depende de la medida.
        let unit = selFoto.especial ? 0 : selFoto.precio;
        let sku = selFoto.sku || "";
        let prodNombre = "Revelado de fotos";
        let varianteNombre = nombreItem + (selFoto.estilo === "polaroid" ? " polaroid" : " estándar");
        if (imanOn) {
            const vi = varianteIman(medidaSel());
            if (vi) { unit = vi.precio; sku = vi.sku; prodNombre = "Foto imán"; varianteNombre = nombreItem + " con imán (polaroid)"; }
        }
        /* Con fotos: un renglón para las que llevan ✨ retoque y otro para las que
           no (una copia por foto). Sin fotos: la casilla y la cantidad, como antes. */
        const tandas = fotosItem.length
            ? [false, true].map(r => ({ retoque: r, fotos: fotosItem.filter(f => !!f.retoque === r) }))
                           .filter(t => t.fotos.length).map(t => ({ ...t, cant: t.fotos.length }))
            : [{ retoque: retoque, fotos: [], cant: cant }];
        tandas.forEach(t => {
            // Si ya hay un ítem con el mismo SKU y retoque, se agrupa.
            const existente = carrito.find(it => it.tipo === "Revelado de foto" &&
                it.sku === sku && it.retoque === t.retoque && it.iman === imanOn);
            if (existente) {
                existente.cant += t.cant;
                existente.fotos = existente.fotos.concat(t.fotos);
                existente.mods = modsFotoItem(existente);
                existente.subtotal = existente.precioUnit * existente.cant + montoMods(existente.mods);
                existente.desc = nombreItem + " × " + existente.cant;
                existente.detalle = detalleFotoItem(existente);
            } else {
                const nuevo = {
                    id: Date.now() + Math.random(),
                    tipo: "Revelado de foto",
                    sku: sku, producto: prodNombre, variante: varianteNombre, esCollage: false,
                    medida: nombreItem, estilo: selFoto.estilo, retoque: t.retoque, iman: imanOn,
                    cant: t.cant, precioUnit: unit,
                    desc: nombreItem + " × " + t.cant,
                    detalle: "",
                    aCotizar: selFoto.especial,
                    fotos: t.fotos
                };
                nuevo.mods = modsFotoItem(nuevo);
                nuevo.subtotal = nuevo.precioUnit * nuevo.cant + montoMods(nuevo.mods);
                nuevo.detalle = detalleFotoItem(nuevo);
                carrito.push(nuevo);
            }
        });
    }

    medir("agregar_al_carrito", {
        producto: esCollage ? "Foto collage" : "Revelado de fotos",
        variante: nombreItem,
        cantidad: cant,
        fotos_adjuntas: fotosItem.length,
        value: totalCarrito(),
        currency: "ARS"
    });

    /* Se guardan antes de limpiar: son las que se le ofrecen para enmarcar. */
    const fotosRecienPedidas = adjuntosSim.slice();

    // Limpiar el formulario para seguir agregando sin salir de la página
    adjuntosSim = [];
    renderThumbs("thumbs-sim", adjuntosSim, "sim");
    document.getElementById("in-cantidad").value = 1;
    document.getElementById("chk-retoque").checked = false;
    document.getElementById("chk-retoque").indeterminate = false;
    document.getElementById("chk-iman").checked = false;
    if (esCollage) reiniciarCollage();
    recalcularSim();
    actualizarBadges();
    if (esCollage) avisoAgregado();
    else avisoToast('<span>✅ Agregado. ¿Fotos de otra medida? Sumalas al mismo pedido.</span>' +
                    '<button onclick="mostrar(\'p-carrito\')">🛒 Ver carrito</button>', 7);
    ofrecerEnmarcar(fotosRecienPedidas);
}

/* Debajo de «Agregar al carrito»: lo que ya hay de revelado y cómo sumar otra
   medida al mismo pedido. */
function pintarNotaOtraMedida() {
    const nota = document.getElementById("nota-otra-medida");
    if (!nota) return;
    const rev = carrito.filter(it => it.tipo === "Revelado de foto");
    if (!rev.length || !simEsRevelado()) { nota.classList.add("oculto"); return; }
    const lista = rev.map(it => escHtml(it.desc) + (it.retoque ? " ✨ con retoque" : "")).join(" · ");
    nota.innerHTML = '✅ <b>Ya está en tu pedido:</b> ' + lista + '.<br>' +
        '¿Tenés fotos para <b>otra medida</b>? Elegila, adjuntá esas fotos y tocá «Agregar al carrito»: ' +
        'se suman al <b>mismo pedido</b>.' +
        '<div class="botones">' +
        '<button type="button" class="btn-tool" onclick="irAElegirMedida()">📏 Otra medida de acá</button>' +
        '<button type="button" class="btn-tool" onclick="mostrar(\'p-categorias\')">🖼 Otros tamaños</button>' +
        '<button type="button" class="btn-tool" onclick="mostrar(\'p-carrito\')">🛒 Ver el pedido</button>' +
        '</div>';
    nota.classList.remove("oculto");
}
function irAElegirMedida() {
    const b = document.getElementById("botones-medida");
    if (b) b.scrollIntoView({ behavior: "smooth", block: "center" });
}

/* --- Diseñador de collage --- */
let colSel = null, plantillaCol = 0;

function renderPlantillasCollage() {
    const cont = document.getElementById("plantillas-collage");
    cont.innerHTML = "";
    Object.keys(PLANTILLAS_COLLAGE).forEach(n => {
        const btn = document.createElement("button");
        btn.className = "btn-plantilla"; btn.type = "button"; btn.title = n + " fotos";
        let svg = '<svg viewBox="0 0 60 84">';
        PLANTILLAS_COLLAGE[n].forEach(r => {
            svg += '<rect x="' + (r[0]*60).toFixed(1) + '" y="' + (r[1]*84).toFixed(1) +
                   '" width="' + (r[2]*60).toFixed(1) + '" height="' + (r[3]*84).toFixed(1) + '" rx="2" fill="#cbd5e1"/>';
        });
        svg += '</svg>';
        btn.innerHTML = svg + '<div style="font-size:11px;font-weight:bold;color:#475569;">' + n + ' fotos</div>';
        btn.onclick = (e) => aplicarPlantilla(+n, e.currentTarget);
        cont.appendChild(btn);
    });
}

function actualizarLienzoCollage() {
    let cm;
    if (selFoto.especial) {
        cm = { w: parseFloat(document.getElementById("esp-ancho").value) || 20,
               h: parseFloat(document.getElementById("esp-alto").value) || 30 };
    } else cm = medidasCm(selFoto.nombre);
    document.getElementById("lienzo-collage").style.aspectRatio = cm.w + " / " + cm.h;
    seguirTamLienzo("lienzo-collage");
}

let turnoPlantilla = 0;   // dos plantillas seguidas: solo dibuja la última (si no, se duplicaban las fotos)
function aplicarPlantilla(n, botonEl) {
    if (!adjuntosSim.length) { alert("Primero adjuntá tus fotos (paso 4) y después elegí la plantilla."); return; }
    plantillaCol = n; colSel = null;
    setModoCelda(false);
    document.querySelectorAll("#plantillas-collage .btn-plantilla").forEach(b => b.classList.remove("activo"));
    if (botonEl) botonEl.classList.add("activo");
    const lienzo = document.getElementById("lienzo-collage");
    lienzo.classList.remove("oculto");
    document.getElementById("tools-collage").classList.remove("oculto");
    document.getElementById("sliders-collage").classList.remove("oculto");
    actualizarLienzoCollage();
    lienzo.innerHTML = "";
    const turno = ++turnoPlantilla;
    requestAnimationFrame(() => {
        if (turno !== turnoPlantilla) return;
        seguirTamLienzo("lienzo-collage");
        const rc = lienzo.getBoundingClientRect();
        PLANTILLAS_COLLAGE[n].forEach((r, i) => {
            const img = document.createElement("img");
            const adj = adjuntosSim[i % adjuntosSim.length];
            img.src = adj.url; img._adj = adj;   // de qué adjunto salió (ver estadoFotosCollage)
            img.className = "foto-collage";
            img.style.left = (r[0]*rc.width) + "px"; img.style.top = (r[1]*rc.height) + "px";
            img.style.width = (r[2]*rc.width) + "px"; img.style.height = (r[3]*rc.height) + "px";
            img.style.zIndex = ++zTop;
            img.dataset.celda = "1";
            img.dataset.posx = 50; img.dataset.posy = 50;
            img.style.objectPosition = "50% 50%";
            arrastrableCol(img);
            lienzo.appendChild(img);
        });
    });
}

/* Al adjuntar las fotos el collage se arma solo, con la plantilla de esa
   cantidad: antes había que descubrir el paso 5 y elegirla a mano, y la
   mayoría mandaba las fotos sin diseño. Si el cliente ya movió algo
   (colTocado), no se le pisa lo que hizo. */
let colTocado = false, colCambio = null;
function autoPlantillaCollage() {
    if (!grupoActual || !grupoActual.esCollage || colTocado || adjuntosSim.length < 2) return;
    const n = Math.min(6, adjuntosSim.length);
    if (n === plantillaCol && document.querySelectorAll("#lienzo-collage .foto-collage").length) return;
    const botones = document.querySelectorAll("#plantillas-collage .btn-plantilla");
    aplicarPlantilla(n, botones[n - 2] || null);
    colTocado = false;
}
/* Intercambiar dos fotos de lugar: se toca el botón con una foto elegida y
   después la otra. En el celular arrastrar una foto encima de otra no sirve,
   porque arrastrar ya es reencuadrar. */
function cambiarLugarCol() {
    if (!colSel || !colSel.dataset.celda) { alert("Tocá primero una de las fotos que querés cambiar de lugar."); return; }
    colCambio = colSel;
    const b = document.getElementById("btn-cambiar-col");
    if (b) { b.classList.add("activo"); b.innerText = "👉 Ahora tocá la otra foto"; }
}
function terminarCambioCol(otra) {
    const a = colCambio; colCambio = null;
    const b = document.getElementById("btn-cambiar-col");
    if (b) { b.classList.remove("activo"); b.innerText = "🔀 Cambiar de lugar"; }
    if (!a || !otra || a === otra || !a.isConnected || !otra.dataset.celda) return;
    [a.src, otra.src] = [otra.src, a.src];
    [a._adj, otra._adj] = [otra._adj, a._adj];
    const ao = a.dataset.orig || "", oo = otra.dataset.orig || "";
    if (oo) a.dataset.orig = oo; else delete a.dataset.orig;
    if (ao) otra.dataset.orig = ao; else delete otra.dataset.orig;
    [a, otra].forEach(el => { el.dataset.posx = 50; el.dataset.posy = 50; el.style.objectPosition = "50% 50%"; });
}

/* ── Fotos adjuntas que no están en el diseño (21/12/2026) ──
   Las plantillas llegan a 6 fotos y, si el cliente ya movió algo, las que suma
   después no entran solas: se cobraban como extra y faltaban en el diseño sin
   que nadie avisara. Al revés, con menos fotos que lugares se repiten. */
function estadoFotosCollage() {
    const lienzo = document.getElementById("lienzo-collage");
    const usadas = [...lienzo.querySelectorAll(".foto-collage")].map(el => el._adj).filter(Boolean);
    if (lienzo.classList.contains("oculto") || !lienzo.querySelector(".foto-collage")) return { faltan: [], repetidas: 0 };
    return { faltan: adjuntosSim.filter(f => !usadas.includes(f)), repetidas: usadas.length - new Set(usadas).size };
}
function pintarAvisoCollage() {
    const cont = document.getElementById("aviso-collage"), e = estadoFotosCollage(), n = e.faltan.length;
    cont.classList.toggle("oculto", !n && !e.repetidas);
    document.getElementById("btn-sumar-col").classList.toggle("oculto", !n);
    document.getElementById("txt-aviso-collage").innerText = n
        ? "⚠️ " + (n === 1 ? "1 de tus fotos no está" : n + " de tus fotos no están") + " en el diseño."
        : "ℹ️ La plantilla tiene más lugares que fotos: hay fotos repetidas. Sumá más fotos o elegí una plantilla más chica.";
}
function sumarFaltantesCol() {
    const lienzo = document.getElementById("lienzo-collage"), W = lienzo.clientWidth, H = lienzo.clientHeight;
    estadoFotosCollage().faltan.forEach((f, i) => {
        const img = document.createElement("img"), w = W * 0.32, paso = (i % 6) * W * 0.05;
        img.src = f.url; img._adj = f; img.className = "foto-collage";
        img.style.width = w + "px"; img.style.height = w + "px";
        img.style.left = W * 0.2 + paso + "px"; img.style.top = H * 0.3 + paso + "px";
        img.style.zIndex = ++zTop;
        img.dataset.posx = 50; img.dataset.posy = 50;
        arrastrableCol(img); lienzo.appendChild(img); seleccionarCol(img);
    });
    colTocado = true;
}
/* La foto que se quita de los adjuntos se va también del diseño. */
function quitarDelCollage(f) {
    const lienzo = document.getElementById("lienzo-collage");
    lienzo.querySelectorAll(".foto-collage").forEach(el => {
        if (el._adj !== f) return;
        if (colSel === el) colSel = null;
        el.remove();
    });
    if (!adjuntosSim.length) reiniciarCollage();
    else if (!colTocado && adjuntosSim.length > 1) { plantillaCol = 0; autoPlantillaCollage(); }
}
new MutationObserver(pintarAvisoCollage).observe(document.getElementById("lienzo-collage"),
    { childList: true, attributes: true, attributeFilter: ["class"] });

/* El lienzo de la taza y el del collage cambian de tamaño con el diseño ya
   armado (otra medida, girar el celular, achicar la ventana) y las fotos están
   ubicadas en píxeles: sin esto quedaban corridas, y así llegaban al pedido.
   El almanaque hace lo mismo por su cuenta (revisarTamCal). */
const TAM_LIENZO = {};
function seguirTamLienzo(id) {
    const L = document.getElementById(id), w = L.clientWidth, h = L.clientHeight, t = TAM_LIENZO[id];
    if (!w || !h) return;
    TAM_LIENZO[id] = { w, h };
    if (!t || (t.w === w && t.h === h)) return;
    const kx = w / t.w, ky = h / t.h, k = Math.min(kx, ky);
    L.querySelectorAll(".foto-taza, .texto-taza, .foto-collage").forEach(el => {
        const x = parseFloat(el.style.left) || 0, y = parseFloat(el.style.top) || 0, w0 = el.offsetWidth, h0 = el.offsetHeight;
        if (el.dataset.celda) {   // los cuadros de la plantilla se estiran con la hoja
            el.style.left = x * kx + "px"; el.style.top = y * ky + "px";
            el.style.width = w0 * kx + "px"; el.style.height = h0 * ky + "px";
            return;
        }
        /* El resto no se deforma: mantiene su centro. El fondo sigue cubriendo la hoja. */
        const f = el.classList.contains("es-fondo") ? Math.max(kx, ky) : k;
        if (el.classList.contains("texto-taza")) el.style.fontSize = (parseFloat(el.style.fontSize) || 24) * f + "px";
        else {
            el.style.width = w0 * f + "px";
            if (el.style.height) el.style.height = h0 * f + "px";
        }
        el.style.left = (x + w0 / 2) * kx - w0 * f / 2 + "px";
        el.style.top = (y + h0 / 2) * ky - h0 * f / 2 + "px";
    });
}
["lienzo-taza", "lienzo-collage"].forEach(id => {
    if (window.ResizeObserver) new ResizeObserver(() => seguirTamLienzo(id)).observe(document.getElementById(id));
});

function reiniciarCollage() {
    turnoPlantilla++; plantillaCol = 0; colSel = null; colTocado = false; colCambio = null;
    const lienzo = document.getElementById("lienzo-collage");
    lienzo.innerHTML = ""; lienzo.classList.add("oculto");
    document.getElementById("tools-collage").classList.add("oculto");
    document.getElementById("sliders-collage").classList.add("oculto");
    document.querySelectorAll("#plantillas-collage .btn-plantilla").forEach(b => b.classList.remove("activo"));
}

let modoCeldaMover = false;
function setModoCelda(v) {
    modoCeldaMover = v;
    const b = document.getElementById("btn-modo-celda");
    if (b) { b.classList.toggle("activo", v); b.innerText = v ? "🔍 Reencuadrar fotos" : "✥ Mover fotos"; }
}
function toggleModoCelda() { setModoCelda(!modoCeldaMover); }
function arrastrableCol(el) {
    let sx, sy, sl, st, spx, spy, activo = false;
    el.addEventListener("pointerdown", e => {
        if (colCambio) { terminarCambioCol(el); seleccionarCol(el); colTocado = true; e.preventDefault(); return; }
        seleccionarCol(el); activo = true; colTocado = true; el.setPointerCapture(e.pointerId);
        sx = e.clientX; sy = e.clientY;
        sl = parseFloat(el.style.left) || 0; st = parseFloat(el.style.top) || 0;
        spx = parseFloat(el.dataset.posx); if (isNaN(spx)) spx = 50;
        spy = parseFloat(el.dataset.posy); if (isNaN(spy)) spy = 50;
        e.preventDefault();
    });
    el.addEventListener("pointermove", e => {
        if (!activo) return;
        if (el.dataset.celda && !modoCeldaMover) {
            // Reencuadre DENTRO de la celda: se mueve el contenido (object-position),
            // no el cuadro preestablecido por la plantilla.
            const px = limitar(spx - (e.clientX - sx) * (100 / el.offsetWidth), 0, 100);
            const py = limitar(spy - (e.clientY - sy) * (100 / el.offsetHeight), 0, 100);
            el.dataset.posx = px; el.dataset.posy = py;
            el.style.objectPosition = px + "% " + py + "%";
            return;
        }
        const c = document.getElementById("lienzo-collage").getBoundingClientRect();
        let x = sl + (e.clientX - sx), y = st + (e.clientY - sy);
        x = limitar(x, 0, c.width - el.offsetWidth);
        y = limitar(y, 0, c.height - el.offsetHeight);
        el.style.left = x + "px"; el.style.top = y + "px";
    });
    el.addEventListener("pointerup", () => activo = false);
    el.addEventListener("pointercancel", () => activo = false);
}

function seleccionarCol(el) {
    document.querySelectorAll(".foto-collage").forEach(f => f.classList.remove("seleccionada"));
    el.classList.add("seleccionada"); colSel = el;
    const lw = document.getElementById("lienzo-collage").getBoundingClientRect().width;
    document.getElementById("slider-col").max = el.classList.contains("es-fondo") ? 300 : 100;
    document.getElementById("slider-col").value = Math.round(el.offsetWidth / lw * 100);
    document.getElementById("slider-rot-col").value = parseFloat(el.dataset.rot) || 0;
    document.getElementById("slider-borde-col").value = parseInt(el.dataset.bw) || 0;
}

function resizeCol(val) {
    if (!colSel) return;
    const lw = document.getElementById("lienzo-collage").getBoundingClientRect().width;
    const ratio = colSel.offsetHeight / colSel.offsetWidth;
    const w = lw * val / 100;
    colSel.style.width = w + "px"; colSel.style.height = (w * ratio) + "px";
}

function rotCol(val) { if (!colSel) return; colSel.dataset.rot = val; colSel.style.transform = "rotate(" + val + "deg)"; }
function bordeCol(v) { if (colSel) { colSel.dataset.bw = v; aplicarBorde(colSel); } }
function bordeColorCol(c) { if (colSel) { colSel.dataset.bc = c; aplicarBorde(colSel); } }
function recortarCol() {
    if (!colSel) { alert("Tocá primero una foto del diseño."); return; }
    const el = colSel;
    if (!el.dataset.orig) el.dataset.orig = el.src;
    abrirCrop(el.dataset.orig, res => { el.src = res; });
}
function aplicarBorde(el) {
    const w = parseInt(el.dataset.bw) || 0;
    el.style.border = w > 0 ? w + "px solid " + (el.dataset.bc || "#ffffff") : "none";
}
function frenteCol() { if (colSel) colSel.style.zIndex = ++zTop; }
function fondoCol()  { if (colSel) colSel.style.zIndex = --zBottom; }
function borrarCol() { if (colSel) { colSel.remove(); colSel = null; } }

function snapshotCollage() {
    const lienzo = document.getElementById("lienzo-collage");
    const fotos = [...lienzo.querySelectorAll(".foto-collage")];
    if (lienzo.classList.contains("oculto") || !fotos.length) return null;
    const rc = lienzo.getBoundingClientRect();
    if (!rc.width || !rc.height) return null;
    const esc = 2;
    const cv = document.createElement("canvas");
    cv.width = Math.round(rc.width * esc); cv.height = Math.round(rc.height * esc);
    const ctx = cv.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
    fotos.sort((a, b) => (parseInt(a.style.zIndex) || 0) - (parseInt(b.style.zIndex) || 0)).forEach(img => {
        const w = img.offsetWidth * esc, h = img.offsetHeight * esc;
        const x = (parseFloat(img.style.left) || 0) * esc, y = (parseFloat(img.style.top) || 0) * esc;
        const rot = (parseFloat(img.dataset.rot) || 0) * Math.PI / 180;
        const iw = img.naturalWidth, ih = img.naturalHeight;
        if (!iw || !ih) return;
        const s = Math.max(w / iw, h / ih);
        const sw = w / s, sh = h / s;
        ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rot);
        const _px = parseFloat(img.dataset.posx), _py = parseFloat(img.dataset.posy);
        const pcx = (isNaN(_px) ? 50 : _px) / 100, pcy = (isNaN(_py) ? 50 : _py) / 100;
        try { ctx.drawImage(img, (iw - sw) * pcx, (ih - sh) * pcy, sw, sh, -w / 2, -h / 2, w, h); } catch (e) {}
        const bw = (parseInt(img.dataset.bw) || 0) * esc;
        if (bw > 0) { ctx.strokeStyle = img.dataset.bc || "#ffffff"; ctx.lineWidth = bw; ctx.strokeRect(-w / 2 + bw / 2, -h / 2 + bw / 2, w - bw, h - bw); }
        ctx.restore();
    });
    try { return cv.toDataURL("image/jpeg", 0.85); } catch (e) { return null; }
}

/* Molde de impresión de la taza que se usa en el taller: 3150x1470 px a 381 dpi
   (21 x 9,8 cm). El diseño se exporta SIEMPRE a esa medida, no al tamaño que
   tenga el lienzo en pantalla, para que llegue listo para imprimir.
   Si cambia el molde, se cambia acá y la proporcion del lienzo en el CSS
   (.lienzo-taza, aspect-ratio). */
const TAZA_PRINT = { w: 3150, h: 1470 };

function snapshotTaza() {
    const lienzo = document.getElementById("lienzo-taza");
    if (lienzo.classList.contains("oculto") || !lienzo.querySelector(".foto-taza, .texto-taza")) return null;
    const cv = lienzoTazaACanvas(TAZA_PRINT.w);
    if (!cv) return null;
    try { return cv.toDataURL("image/jpeg", 0.85); } catch (e) { return null; }
}
/* El lienzo de la taza pasado a un canvas del ancho pedido: a tamaño de
   imprenta para el pedido y chico para la vista 3D. Un solo dibujo para las
   dos cosas, así lo que se ve girando es lo mismo que le llega al local. */
function lienzoTazaACanvas(anchoPx) {
    const lienzo = document.getElementById("lienzo-taza");
    const hijos = [...lienzo.querySelectorAll(".foto-taza, .texto-taza")];
    const rc = lienzo.getBoundingClientRect();
    if (!rc.width || !rc.height) return null;
    const esc = anchoPx / rc.width;
    const cv = document.createElement("canvas");
    cv.width = anchoPx; cv.height = Math.round(anchoPx * TAZA_PRINT.h / TAZA_PRINT.w);
    const ctx = cv.getContext("2d");
    const bg = lienzo.style.backgroundColor;
    ctx.fillStyle = (bg && bg !== "") ? bg : "#ffffff";
    ctx.fillRect(0, 0, cv.width, cv.height);
    hijos.sort((a, b) => (parseInt(a.style.zIndex) || 0) - (parseInt(b.style.zIndex) || 0)).forEach(el => {
        const x = (parseFloat(el.style.left) || 0) * esc, y = (parseFloat(el.style.top) || 0) * esc;
        const w = el.offsetWidth * esc, h = el.offsetHeight * esc;
        const rot = (parseFloat(el.dataset.rot) || 0) * Math.PI / 180;
        ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rot);
        if (el.classList.contains("texto-taza")) {
            const fs = (parseFloat(el.style.fontSize) || 24) * esc;
            ctx.font = "bold " + fs + "px " + (el.style.fontFamily || "sans-serif");
            ctx.fillStyle = el.style.color || "#1e293b";
            ctx.textAlign = "center"; ctx.textBaseline = "middle";
            const lineas = (el.textContent || "").split("\n"), lh = fs * 1.2;
            const y0 = -(lineas.length - 1) * lh / 2;
            lineas.forEach((ln, i) => ctx.fillText(ln, 0, y0 + i * lh));
        } else {
            const iw = el.naturalWidth, ih = el.naturalHeight;
            if (iw && ih) {
                const s = Math.max(w / iw, h / ih), sw = w / s, sh = h / s;
                try { ctx.drawImage(el, (iw - sw) / 2, (ih - sh) / 2, sw, sh, -w / 2, -h / 2, w, h); } catch (e) {}
            }
            const bw = (parseInt(el.dataset.bw) || 0) * esc;
            if (bw > 0) { ctx.strokeStyle = el.dataset.bc || "#ffffff"; ctx.lineWidth = bw; ctx.strokeRect(-w / 2 + bw / 2, -h / 2 + bw / 2, w - bw, h - bw); }
        }
        ctx.restore();
    });
    return cv;
}

/* =========================================================
   VISTA 3D DE LA TAZA
   Una taza que gira con el diseño puesto, dibujada en un canvas común (sin
   librerías ni WebGL, para que ande igual en un celular viejo): el diseño se
   pega en franjas verticales sobre un cilindro. Se redibuja sola cuando
   cambia algo en #lienzo-taza (un MutationObserver), así que las herramientas
   del diseñador no tienen que avisarle nada.
   TAZA_3D.arco es cuánto de la vuelta ocupa la zona de impresión: 21 cm de
   molde sobre los ~25,8 cm de contorno de una taza de 330 ml. Si cambia el
   molde (TAZA_PRINT), revisar ese número.
   ========================================================= */
const TAZA_3D = { arco: 293 * Math.PI / 180, margenV: 0.045, anchoTex: 1024 };
const taza3d = { rot: 0, destino: null, tex: null, vacia: true, arrastrando: false, pausaHasta: 0, corriendo: false, pendiente: 0 };

function texturaTaza3d() {
    const lienzo = document.getElementById("lienzo-taza");
    taza3d.vacia = !lienzo.querySelector(".foto-taza, .texto-taza") && !taza.tieneFondo;
    let cv = taza3d.vacia ? null : lienzoTazaACanvas(TAZA_3D.anchoTex);
    if (!cv) {
        /* Sin diseño todavía: se marca la zona que se imprime, para que se
           entienda qué parte de la taza va a ocupar. */
        cv = document.createElement("canvas");
        cv.width = TAZA_3D.anchoTex; cv.height = Math.round(cv.width * TAZA_PRINT.h / TAZA_PRINT.w);
        const c = cv.getContext("2d");
        c.fillStyle = "#fffbe0"; c.fillRect(0, 0, cv.width, cv.height);
        c.strokeStyle = "#d6c400"; c.lineWidth = 6; c.setLineDash([22, 16]);
        c.strokeRect(12, 12, cv.width - 24, cv.height - 24);
        c.fillStyle = "#8a7f00"; c.font = "bold 64px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
        [1 / 6, 1 / 2, 5 / 6].forEach(u => c.fillText("Tu diseño", cv.width * u, cv.height / 2));
    }
    taza3d.tex = cv;
}
/* Muchos cambios seguidos (arrastrar una foto) rehacen la textura como mucho
   una vez cada 90 ms. */
function refrescarTaza3d() {
    if (taza3d.pendiente) return;
    taza3d.pendiente = setTimeout(() => { taza3d.pendiente = 0; texturaTaza3d(); arrancarTaza3d(); }, 90);
}
function girarTazaA(lado) {
    const paso = TAZA_3D.arco / 3;
    taza3d.destino = lado === "izq" ? paso : lado === "der" ? -paso : 0;
    taza3d.pausaHasta = Date.now() + 6000;
    arrancarTaza3d();
}
function arrancarTaza3d() {
    if (taza3d.corriendo) return;
    taza3d.corriendo = true;
    requestAnimationFrame(cuadroTaza3d);
}
function cuadroTaza3d() {
    const cv = document.getElementById("taza3d-cv");
    /* Con la pantalla de la taza oculta no se gasta batería: el bucle se corta
       y lo vuelve a arrancar abrirTaza() o un cambio en el lienzo. */
    if (!cv || !cv.offsetParent) { taza3d.corriendo = false; return; }
    const quieto = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    let sigue = false;
    if (taza3d.destino !== null) {
        let d = taza3d.destino - taza3d.rot;
        d = Math.atan2(Math.sin(d), Math.cos(d));          // por el camino corto
        if (Math.abs(d) < 0.01) { taza3d.rot = taza3d.destino; taza3d.destino = null; }
        else { taza3d.rot += d * 0.18; }
        sigue = true;
    } else if (!taza3d.arrastrando && !quieto && Date.now() > taza3d.pausaHasta) {
        taza3d.rot += 0.008; sigue = true;
    } else if (!quieto && !taza3d.arrastrando) sigue = true;   // esperando para volver a girar
    dibujarTaza3d(cv);
    if (sigue || taza3d.arrastrando) requestAnimationFrame(cuadroTaza3d);
    else taza3d.corriendo = false;
}
function dibujarTaza3d(cv) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr);
    if (!W || !H) return;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    if (!taza3d.tex) texturaTaza3d();
    const ctx = cv.getContext("2d"), tex = taza3d.tex;
    ctx.clearRect(0, 0, W, H);

    /* Medidas de la taza en pantalla: cilindro visto un poco desde arriba. */
    const alto = H * 0.70, R = Math.min(alto * 0.43, W * 0.30), ry = R * 0.20;
    const cx = W / 2, yTop = (H - alto) / 2 - ry * 0.2, yBot = yTop + alto;
    const borde = c => ry * c;                    // cuánto baja el borde en la columna (c = cos del ángulo)
    const asaAng = Math.PI + taza3d.rot;          // el asa, opuesta al centro del diseño
    const asaS = Math.sin(asaAng), asaC = Math.cos(asaAng);

    // Sombra en la mesa
    const som = ctx.createRadialGradient(cx, yBot + ry * 0.9, R * 0.2, cx, yBot + ry * 0.9, R * 1.5);
    som.addColorStop(0, "rgba(0,0,0,.28)"); som.addColorStop(1, "rgba(0,0,0,0)");
    ctx.save(); ctx.translate(0, (yBot + ry * 0.9) * 0.72); ctx.scale(1, 0.28);
    ctx.fillStyle = som; ctx.fillRect(cx - R * 1.6, yBot + ry * 0.9 - R * 1.6, R * 3.2, R * 3.2); ctx.restore();

    const asa = () => {
        /* Un arco en «D» que sale del costado: sus puntos giran con la taza,
           así de frente se ve como una barra y de costado como un asa. */
        const sale = R * 0.62, medio = alto * 0.5, altoAsa = alto * 0.50, pts = [];
        for (let i = 0; i <= 24; i++) {
            const t = i / 24 * Math.PI;           // 0 arriba, π abajo
            const fuera = Math.sin(t) * sale, y = -Math.cos(t) * altoAsa / 2;
            pts.push([cx + (R * 0.97 + fuera) * asaS, yTop + medio + y + ry * asaC * (1 + fuera / R)]);
        }
        const trazo = (ancho, color) => {
            ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
            ctx.lineWidth = ancho; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = color; ctx.stroke();
        };
        const g = R * 0.17;
        trazo(g + 2 * dpr, "#b9bec6"); trazo(g, asaC < 0 ? "#e9ebee" : "#fbfbfc"); trazo(g * 0.35, "#ffffff");
    };
    if (asaC < 0) asa();                           // asa atrás: la tapa el cuerpo

    // Cuerpo: silueta
    const silueta = () => {
        ctx.beginPath();
        ctx.moveTo(cx - R, yTop);
        ctx.lineTo(cx - R, yBot);
        ctx.ellipse(cx, yBot, R, ry, 0, Math.PI, 0, true);
        ctx.lineTo(cx + R, yTop);
        ctx.ellipse(cx, yTop, R, ry, 0, 0, Math.PI, true);
        ctx.closePath();
    };
    silueta(); ctx.fillStyle = "#fdfdfd"; ctx.fill();

    // Diseño: una franja por columna de pantalla
    ctx.save(); silueta(); ctx.clip();
    const mV = alto * TAZA_3D.margenV, hDis = alto - 2 * mV, paso = Math.max(1, Math.round(dpr));
    for (let sx = -Math.floor(R) + 1; sx < R - 1; sx += paso) {
        const s = sx / R, c = Math.sqrt(1 - s * s);
        let fi = Math.asin(s) - taza3d.rot;
        fi = Math.atan2(Math.sin(fi), Math.cos(fi));
        const u = fi / TAZA_3D.arco + 0.5;
        if (u < 0 || u > 1) continue;
        const anchoSrc = Math.max(1, tex.width * (paso / (R * Math.max(c, 0.08))) / TAZA_3D.arco);
        const srcX = Math.min(tex.width - anchoSrc, Math.max(0, u * tex.width - anchoSrc / 2));
        ctx.drawImage(tex, srcX, 0, anchoSrc, tex.height, cx + sx, yTop + mV + borde(c), paso + 0.6, hDis);
    }
    // Volumen: sombra hacia los costados y un brillo
    const luz = ctx.createLinearGradient(cx - R, 0, cx + R, 0);
    luz.addColorStop(0, "rgba(0,0,0,.34)"); luz.addColorStop(0.16, "rgba(0,0,0,.08)");
    luz.addColorStop(0.30, "rgba(255,255,255,.22)"); luz.addColorStop(0.42, "rgba(255,255,255,0)");
    luz.addColorStop(0.80, "rgba(0,0,0,.08)"); luz.addColorStop(1, "rgba(0,0,0,.38)");
    ctx.fillStyle = luz; ctx.fillRect(cx - R, yTop - ry, 2 * R, alto + 3 * ry);
    ctx.restore();

    // Boca: borde y el interior
    ctx.beginPath(); ctx.ellipse(cx, yTop, R, ry, 0, 0, 2 * Math.PI); ctx.fillStyle = "#f4f5f7"; ctx.fill();
    const dentro = ctx.createLinearGradient(cx - R, 0, cx + R, 0);
    dentro.addColorStop(0, "#c9ccd2"); dentro.addColorStop(0.5, "#eceef1"); dentro.addColorStop(1, "#b8bcc3");
    ctx.beginPath(); ctx.ellipse(cx, yTop + ry * 0.06, R * 0.93, ry * 0.86, 0, 0, 2 * Math.PI); ctx.fillStyle = dentro; ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx, yTop, R, ry, 0, 0, 2 * Math.PI);
    ctx.lineWidth = Math.max(1, dpr); ctx.strokeStyle = "rgba(100,110,125,.45)"; ctx.stroke();

    if (asaC >= 0) asa();                          // asa adelante: va encima
}
(function iniciarTaza3d() {
    const cv = document.getElementById("taza3d-cv"), lienzo = document.getElementById("lienzo-taza");
    if (!cv || !lienzo) return;
    new MutationObserver(refrescarTaza3d).observe(lienzo, { childList: true, subtree: true, attributes: true, characterData: true });
    lienzo.addEventListener("load", refrescarTaza3d, true);   // las fotos terminan de cargar después
    /* Al volver a la pantalla de la taza (desde el carrito, por ejemplo). */
    new MutationObserver(refrescarTaza3d).observe(document.getElementById("p-taza"), { attributes: true, attributeFilter: ["class"] });
    let x0 = 0, rot0 = 0;
    cv.addEventListener("pointerdown", e => {
        taza3d.arrastrando = true; taza3d.destino = null; x0 = e.clientX; rot0 = taza3d.rot;
        try { cv.setPointerCapture(e.pointerId); } catch (err) {}
        arrancarTaza3d();
    });
    cv.addEventListener("pointermove", e => {
        if (!taza3d.arrastrando) return;
        taza3d.rot = rot0 + (e.clientX - x0) / (cv.clientWidth * 0.26);
    });
    const soltar = () => { if (taza3d.arrastrando) { taza3d.arrastrando = false; taza3d.pausaHasta = Date.now() + 6000; } };
    cv.addEventListener("pointerup", soltar); cv.addEventListener("pointercancel", soltar);
    window.addEventListener("resize", arrancarTaza3d);
})();

/* =========================================================
   4) SOUVENIRS
   ========================================================= */
let selTipoSouv = null;
function abrirSouvenirs() {
    const cont = document.getElementById("souv-subcats");
    cont.innerHTML = "";
    Object.keys(CATALOGO_SOUVENIRS).forEach((key) => {
        const btn = document.createElement("button");
        btn.className = "btn-medida" + (key === selTipoSouv ? " activo" : "");
        btn.innerText = CATALOGO_SOUVENIRS[key].titulo;
        btn.onclick = (e) => {
            selTipoSouv = key;
            cont.querySelectorAll(".btn-medida").forEach(b => b.classList.remove("activo"));
            e.currentTarget.classList.add("activo");
            const bc = document.getElementById("btn-cont-souv");
            if (bc) bc.disabled = false;
        };
        cont.appendChild(btn);
    });
    const bc = document.getElementById("btn-cont-souv");
    if (bc) bc.disabled = !selTipoSouv;
    mostrar("p-souvenirs");
}
function continuarSouv() {
    if (selTipoSouv) elegirTipoSouv(selTipoSouv);
}
function elegirTipoSouv(key) {
    selTipoSouv = key;
    const grupo = CATALOGO_SOUVENIRS[key];
    const tit = document.getElementById("souv-modelo-titulo");
    if (tit) tit.innerText = grupo.titulo;
    const cont = document.getElementById("souv-items");
    cont.innerHTML = "";
    grupo.items.forEach((item, i) => {
        const btn = document.createElement("button");
        btn.className = "btn-medida" + (i === 0 ? " activo" : "");
        btn.innerHTML = escHtml(item.nombre) + "<br><small>" + formatear(item.precio) + "</small>";
        btn.onclick = (e) => elegirSouv(item, grupo.titulo, e.currentTarget);
        cont.appendChild(btn);
    });
    elegirSouv(grupo.items[0], grupo.titulo, null);
    document.getElementById("in-cant-souv").value = 1;
    adjuntosSouv = [];
    renderThumbs("thumbs-souv", adjuntosSouv, "souv");
    mostrar("p-souv-modelo");
}
function elegirSouv(item, subtitulo, botonEl) {
    selSouv = { sku: item.sku || "", nombre: item.nombre, precio: item.precio, subtitulo: subtitulo };
    pintarVistaSouv(item);
    if (botonEl) {
        document.querySelectorAll("#souv-items .btn-medida").forEach(b => b.classList.remove("activo"));
        botonEl.classList.add("activo");
    }
    recalcularSouv();
}
function precioSouvActual() {
    const cant = Math.max(1, parseInt(document.getElementById("in-cant-souv").value) || 1);
    return selSouv.precio * cant;
}
function recalcularSouv() { document.getElementById("precio-souv").innerText = formatear(precioSouvActual()); }
function agregarSouvAlCarrito() {
    if (adjuntosPendientes()) return;
    if (!conDatosCliente(agregarSouvAlCarrito)) return;
    const cant = Math.max(1, parseInt(document.getElementById("in-cant-souv").value) || 1);
    const partes = [];
    if (adjuntosSouv.length) partes.push(adjuntosSouv.length + " img adjuntas");
    carrito.push({
        id: Date.now() + Math.random(),
        tipo: "Souvenir",
        sku: selSouv.sku || "", producto: selSouv.subtitulo, variante: selSouv.nombre,
        cant: cant, precioUnit: selSouv.precio, mods: [],
        desc: selSouv.subtitulo + " " + selSouv.nombre + " × " + cant,
        detalle: partes.length ? partes.join(" · ") : "Sin imágenes adjuntas",
        subtotal: precioSouvActual(),
        aCotizar: false,
        fotos: adjuntosSouv.slice()
    });
    medir("agregar_al_carrito", {
        producto: selSouv.subtitulo,
        variante: selSouv.nombre,
        cantidad: cant,
        fotos_adjuntas: adjuntosSouv.length,
        value: totalCarrito(),
        currency: "ARS"
    });
    adjuntosSouv = [];
    renderThumbs("thumbs-souv", adjuntosSouv, "souv");
    document.getElementById("in-cant-souv").value = 1;
    recalcularSouv();
    actualizarBadges();
    avisoAgregado();
}

/* =========================================================
   5) ARMADOR DE TAZA
   ========================================================= */
function abrirTaza() {
    /* Sin ninguna taza publicada en la hoja no hay nada que armar: mejor decirlo
       que abrir una pantalla que se rompe al tocar cualquier cosa. */
    if (!TIPOS_TAZA.length || !taza.tipo) {
        alert("Por ahora no tenemos tazas disponibles para pedir por la web.\n\n" +
              "Escribinos por WhatsApp y las vemos juntos.");
        return;
    }
    const cont = document.getElementById("taza-tipos");
    cont.innerHTML = "";
    TIPOS_TAZA.forEach((t) => {
        const lab = document.createElement("label"), r = document.createElement("input");
        r.type = "radio"; r.name = "taza-tipo"; r.checked = t.nombre === taza.tipo.nombre;
        r.onchange = () => elegirTipoTaza(t);
        const txt = document.createElement("span");
        txt.innerHTML = escHtml(t.nombre) + " <small>" + formatear(t.precio) + "</small>";
        lab.append(r, txt); cont.appendChild(lab);
    });
    const lienzo = document.getElementById("lienzo-taza");
    lienzo.innerHTML = ""; lienzo.style.backgroundImage = ""; lienzo.style.background = "#fff";
    taza.tieneFondo = false; fotoTazaSel = null;
    document.getElementById("taza-texto").value = "";
    document.getElementById("color-texto-taza").value = "#1e293b";
    llenarSelectFuentes("fuente-taza");
    document.getElementById("fuente-taza").value = 0;
    document.getElementById("slider-borde").value = 0;
    document.getElementById("slider-rot").value = 0;
    document.getElementById("in-cant-taza").value = 1;
    recalcularTaza();
    mostrar("p-taza");
}
function elegirTipoTaza(t) {
    taza.tipo = t;
    recalcularTaza();
}
/* Las fotos que entran al lienzo de la taza se reescalan igual que las del
   resto de la tienda. Antes entraban tal cual salían del celular (4-8 MB cada
   una) y de ahí viajaban al pedido: con tres fotos el POST se pasaba del tope
   y enviarPedido() descartaba TODAS las imágenes del pedido, incluido el
   diseño ya armado. 2400 px alcanza de sobra para el molde de 3150 px de
   ancho y deja cada foto en menos de 1 MB.
   Se procesan de a una (no en paralelo) por lo mismo que leerAdjuntos: diez
   fotos grandes a la vez dejan el celular clavado. */
const MAX_LADO_TAZA = 2400;
async function subirFotosTaza(ev) {
    const lienzo = document.getElementById("lienzo-taza");
    const files = [...ev.target.files];
    ev.target.value = "";
    if (!files.length) return;
    /* Mismo contador que los otros adjuntos: agregarTazaAlCarrito no puede
       llevarse el diseño mientras todavía se están preparando las fotos. */
    const fallidas = [];
    adjuntosEnProceso++;
    try {
        for (let k = 0; k < files.length; k++) {
            const f = await fotoParaDiseno(files[k], fallidas);
            if (!f) continue;
            const img = document.createElement("img");
            img.src = f.url; img.className = "foto-taza";
            img.style.left = (12 + k * 18) + "px"; img.style.top = (12 + k * 18) + "px"; img.style.zIndex = ++zTop;
            /* Entra ya a un tamaño que se ve bien en la taza (casi todo el alto
               de la zona) y repartida a lo ancho: antes caían todas chiquitas
               en la esquina y había que agrandarlas una por una. */
            const puesto = lienzo.querySelectorAll(".foto-taza:not(.es-fondo)").length;
            img.onload = () => {
                img.onload = null;
                const rc = lienzo.getBoundingClientRect();
                if (!rc.width || !img.naturalWidth) return;
                let h = rc.height * 0.82, w = h * img.naturalWidth / img.naturalHeight;
                if (w > rc.width * 0.31) { w = rc.width * 0.31; h = w * img.naturalHeight / img.naturalWidth; }
                const centro = rc.width * [1 / 6, 5 / 6, 1 / 2][puesto % 3];   // un lado, el otro, el medio
                img.style.width = Math.round(w) + "px";
                img.style.left = Math.round(limitar(centro - w / 2, 0, rc.width - w)) + "px";
                img.style.top = Math.round((rc.height - h) / 2) + "px";
                if (fotoTazaSel === img) seleccionarFotoTaza(img);
            };
            hacerArrastrable(img); lienzo.appendChild(img); seleccionarFotoTaza(img);
        }
    } finally {
        adjuntosEnProceso--;
    }
    avisarFotosFallidas(fallidas);
}
async function subirFondoTaza(ev) {
    const file = ev.target.files[0]; ev.target.value = ""; if (!file) return;
    adjuntosEnProceso++;
    try {
        const f = await comprimirFoto(file, MAX_LADO_TAZA);
        if (f) agregarFondoElemento("lienzo-taza", f.url, "foto-taza");
    } finally {
        adjuntosEnProceso--;
    }
}
async function subirFondoCollage(ev) {
    const file = ev.target.files[0]; ev.target.value = ""; if (!file) return;
    if (document.getElementById("lienzo-collage").classList.contains("oculto")) {
        alert("Primero elegí una plantilla para armar el diseño."); return;
    }
    adjuntosEnProceso++;
    try {
        /* El fondo del collage no viaja al pedido (va dentro del diseño que
           arma snapshotCollage), pero sin comprimir se come la memoria del
           celular mientras se lo mueve por el lienzo. */
        const f = await comprimirFoto(file);
        if (f) agregarFondoElemento("lienzo-collage", f.url, "foto-collage");
    } finally {
        adjuntosEnProceso--;
    }
}
function agregarFondoElemento(lienzoId, url, clase) {
    const lienzo = document.getElementById(lienzoId);
    const viejo = lienzo.querySelector(".es-fondo"); if (viejo) viejo.remove();
    const img = document.createElement("img");
    img.src = url; img.className = clase + " es-fondo";
    const rc = lienzo.getBoundingClientRect();
    img.style.left = "0px"; img.style.top = "0px"; img.style.width = rc.width + "px";
    img.style.zIndex = --zBottom;
    if (clase === "foto-taza") { hacerArrastrable(img); lienzo.appendChild(img); seleccionarFotoTaza(img); taza.tieneFondo = true; }
    else { arrastrableCol(img); lienzo.appendChild(img); seleccionarCol(img); }
}
function colorFondoTaza(ev) {
    const l = document.getElementById("lienzo-taza");
    l.style.backgroundImage = ""; l.style.backgroundColor = ev.target.value; taza.tieneFondo = true;
}
function hacerArrastrable(el) {
    let sx, sy, startL, startT, activo = false;
    el.addEventListener("pointerdown", e => {
        seleccionarFotoTaza(el); activo = true; el.setPointerCapture(e.pointerId);
        sx = e.clientX; sy = e.clientY;
        startL = parseFloat(el.style.left) || 0; startT = parseFloat(el.style.top) || 0;
        e.preventDefault();
    });
    el.addEventListener("pointermove", e => {
        if (!activo) return;
        const c = document.getElementById("lienzo-taza").getBoundingClientRect();
        let x = startL + (e.clientX - sx), y = startT + (e.clientY - sy);
        x = limitar(x, 0, c.width - el.offsetWidth);
        y = limitar(y, 0, c.height - el.offsetHeight);
        el.style.left = x + "px"; el.style.top = y + "px";
    });
    el.addEventListener("pointerup", () => activo = false);
    el.addEventListener("pointercancel", () => activo = false);
}
function seleccionarFotoTaza(el) {
    document.querySelectorAll(".foto-taza, .texto-taza").forEach(f => f.classList.remove("seleccionada"));
    el.classList.add("seleccionada"); fotoTazaSel = el;
    const s = document.getElementById("slider-taza");
    if (el.classList.contains("texto-taza")) { s.min = 14; s.max = 80; s.value = parseFloat(el.style.fontSize) || 24; }
    else {
        const rcw = document.getElementById("lienzo-taza").getBoundingClientRect().width;
        s.min = 40; s.max = el.classList.contains("es-fondo") ? Math.round(rcw * 2.5) : 240; s.value = el.offsetWidth;
    }
    document.getElementById("slider-rot").value = parseFloat(el.dataset.rot) || 0;
    document.getElementById("slider-borde").value = parseInt(el.dataset.bw) || 0;
}
/* MARCO CON MANIJAS (como en un programa de diseño)
   Un marco sobre la foto o el texto elegido con dos manijas: ↻ gira y ⤡ cambia
   el tamaño, las dos alrededor del centro. Sigue solo al elemento con un
   MutationObserver sobre el lienzo: mover, borrar o elegir otro no le avisan.
   Cuando no hay nada elegido el marco se saca, porque ajustarAltoVista() solo
   acomoda el lienzo si está vacío. */
/* El mismo marco sirve para la taza y para el collage: cada uno dice cuál es su
   lienzo, cuál es el elemento elegido y qué barra del celular hay que mantener
   al día. En el collage el alto está fijado en píxeles, así que se escala junto
   con el ancho (conAlto). */
const CAJA_TAZA = { lienzo: "lienzo-taza", id: "caja-sel-taza", sel: () => fotoTazaSel, sliderRot: "slider-rot",
    trasTam: el => { document.getElementById("slider-taza").value = el.classList.contains("texto-taza")
        ? parseFloat(el.style.fontSize) : el.offsetWidth; } };
const CAJA_COL = { lienzo: "lienzo-collage", id: "caja-sel-col", sel: () => colSel, sliderRot: "slider-rot-col", conAlto: true,
    trasTam: el => { document.getElementById("slider-col").value =
        Math.round(el.offsetWidth / document.getElementById("lienzo-collage").clientWidth * 100); } };
function cajaSel(cfg) {
    const lienzo = document.getElementById(cfg.lienzo), el = cfg.sel();
    let c = document.getElementById(cfg.id);
    if (!el || !el.isConnected) { if (c) c.remove(); return; }
    if (!c) {
        c = document.createElement("div"); c.id = cfg.id; c.className = "caja-sel";
        [["girar", "↻", "Girar"], ["tam", "⤡", "Agrandar o achicar"]].forEach(([tipo, ic, titulo]) => {
            const m = document.createElement("span");
            m.className = "manija " + tipo; m.textContent = ic; m.title = titulo;
            manijaCaja(m, tipo, cfg); c.appendChild(m);
        });
    }
    if (c.parentNode !== lienzo) lienzo.appendChild(c);
    const css = { left: el.style.left || "0px", top: el.style.top || "0px",
        width: el.offsetWidth + "px", height: el.offsetHeight + "px",
        transform: "rotate(" + (parseFloat(el.dataset.rot) || 0) + "deg)" };
    Object.keys(css).forEach(k => { if (c.style[k] !== css[k]) c.style[k] = css[k]; });
}
function manijaCaja(m, tipo, cfg) {
    let activo = false, cx, cy, d0, a0, w0, h0, fs0, rot0, ox, oy;
    const lienzo = () => document.getElementById(cfg.lienzo);
    m.addEventListener("pointerdown", e => {
        const el = cfg.sel(); if (!el) return;
        const rc = lienzo().getBoundingClientRect();
        ox = rc.left + lienzo().clientLeft; oy = rc.top + lienzo().clientTop;
        cx = ox + (parseFloat(el.style.left) || 0) + el.offsetWidth / 2;
        cy = oy + (parseFloat(el.style.top) || 0) + el.offsetHeight / 2;
        d0 = Math.hypot(e.clientX - cx, e.clientY - cy) || 1;
        a0 = Math.atan2(e.clientY - cy, e.clientX - cx);
        w0 = el.offsetWidth; h0 = el.offsetHeight; fs0 = parseFloat(el.style.fontSize) || 24; rot0 = parseFloat(el.dataset.rot) || 0;
        activo = true; try { m.setPointerCapture(e.pointerId); } catch (err) {}
        e.preventDefault(); e.stopPropagation();
    });
    m.addEventListener("pointermove", e => {
        const el = cfg.sel(); if (!activo || !el) return;
        if (tipo === "girar") {
            let g = rot0 + (Math.atan2(e.clientY - cy, e.clientX - cx) - a0) * 180 / Math.PI;
            g = ((g + 180) % 360 + 360) % 360 - 180;
            /* Cerca de derecho, de costado o cabeza abajo, se endereza sola. */
            [-180, -90, 0, 90, 180].forEach(r => { if (Math.abs(g - r) < 4) g = r; });
            el.dataset.rot = Math.round(g); aplicarRot(el);
            document.getElementById(cfg.sliderRot).value = el.dataset.rot;
        } else {
            const k = Math.hypot(e.clientX - cx, e.clientY - cy) / d0;
            if (el.classList.contains("texto-taza") || el.classList.contains("texto-cal")) el.style.fontSize = limitar(fs0 * k, 8, 260) + "px";
            else {
                const w = limitar(w0 * k, 30, lienzo().clientWidth * 2.5);
                el.style.width = w + "px";
                if (cfg.conAlto) el.style.height = (h0 * w / w0) + "px";
            }
            el.style.left = (cx - ox - el.offsetWidth / 2) + "px";
            el.style.top = (cy - oy - el.offsetHeight / 2) + "px";
            cfg.trasTam(el);
        }
    });
    const soltar = () => { activo = false; };
    m.addEventListener("pointerup", soltar); m.addEventListener("pointercancel", soltar);
}
/* El almanaque llama a seguirCajaSel(CAJA_CAL) desde su bloque, más abajo. */
function seguirCajaSel(cfg) {
    const lienzo = document.getElementById(cfg.lienzo);
    if (!lienzo) return;
    new MutationObserver(recs => {
        const c = document.getElementById(cfg.id);
        if (c && recs.every(r => r.target === c || c.contains(r.target))) return;   // sus propios cambios
        cajaSel(cfg);
    }).observe(lienzo, { childList: true, subtree: true, attributes: true, characterData: true });
    lienzo.addEventListener("load", () => cajaSel(cfg), true);
}
[CAJA_TAZA, CAJA_COL].forEach(seguirCajaSel);
/* TECLADO en los tres diseñadores (21/12/2026). Solo con el foco en el lienzo
   (Tab o un clic en el diseño), así las flechas siguen bajando la página en el
   resto. Flechas mueven (Shift, de a 10), + y - cambian el tamaño, R gira 90°,
   Enter pasa al siguiente y Supr borra. */
function tecladoDiseno(cfg, clases, elegir, borrar) {
    const L = document.getElementById(cfg.lienzo);
    L.tabIndex = 0;
    L.setAttribute("role", "group");
    L.setAttribute("aria-label", "Diseño. Enter elige, flechas mueven, más y menos cambian el tamaño, R gira, Suprimir borra.");
    L.addEventListener("pointerdown", () => L.focus({ preventScroll: true }), true);
    L.addEventListener("keydown", e => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const el = cfg.sel(), k = e.key;
        if (k === "Enter") {
            const todos = [...L.querySelectorAll(clases)];
            if (todos.length) elegir(todos[(todos.indexOf(el) + 1) % todos.length]);
            e.preventDefault(); return;
        }
        if (!el || !el.isConnected) return;
        const x = parseFloat(el.style.left) || 0, y = parseFloat(el.style.top) || 0;
        const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
        const w = el.offsetWidth, h = el.offsetHeight;
        if (dir) {
            const paso = e.shiftKey ? 10 : 1;
            el.style.left = limitar(x + dir[0] * paso, -w / 2, L.clientWidth - w / 2) + "px";
            el.style.top = limitar(y + dir[1] * paso, -h / 2, L.clientHeight - h / 2) + "px";
        } else if (k === "+" || k === "-") {
            const f = k === "+" ? 1.05 : 1 / 1.05;
            if (el.matches(".texto-taza, .texto-cal")) el.style.fontSize = limitar((parseFloat(el.style.fontSize) || 24) * f, 8, 260) + "px";
            else {
                const nw = limitar(w * f, 30, L.clientWidth * 2.5);
                el.style.width = nw + "px";
                if (cfg.conAlto) el.style.height = h * nw / w + "px";
            }
            el.style.left = x + (w - el.offsetWidth) / 2 + "px";
            el.style.top = y + (h - el.offsetHeight) / 2 + "px";
        } else if (k === "r" || k === "R") {
            let r = (parseFloat(el.dataset.rot) || 0) + 90;
            if (r > 180) r -= 360;
            el.dataset.rot = r; aplicarRot(el);
            document.getElementById(cfg.sliderRot).value = r;
        } else if (k === "Delete" || k === "Backspace") {
            borrar();
        } else return;
        e.preventDefault();
        if (cfg === CAJA_COL) colTocado = true;
        if ((dir || k === "+" || k === "-") && cfg.sel()) cfg.trasTam(el);
    });
}
tecladoDiseno(CAJA_TAZA, ".foto-taza, .texto-taza", el => seleccionarFotoTaza(el), () => borrarFotoSel());
tecladoDiseno(CAJA_COL, ".foto-collage", el => seleccionarCol(el), () => borrarCol());
function redimensionarSel(val) {
    if (!fotoTazaSel) return;
    if (fotoTazaSel.classList.contains("texto-taza")) fotoTazaSel.style.fontSize = val + "px";
    else fotoTazaSel.style.width = val + "px";
}
function aplicarRot(el) { el.style.transform = "rotate(" + (parseFloat(el.dataset.rot) || 0) + "deg)"; }
function rotarSel(val) { if (!fotoTazaSel) return; fotoTazaSel.dataset.rot = val; aplicarRot(fotoTazaSel); }
function rotar90() {
    if (!fotoTazaSel) return;
    let r = (parseFloat(fotoTazaSel.dataset.rot) || 0) + 90;
    if (r > 180) r -= 360;
    fotoTazaSel.dataset.rot = r; aplicarRot(fotoTazaSel);
    document.getElementById("slider-rot").value = r;
}
function centrarSelTaza() {
    const el = fotoTazaSel; if (!el) { alert("Tocá primero lo que querés centrar."); return; }
    const L = document.getElementById("lienzo-taza");
    el.style.left = (L.clientWidth - el.offsetWidth) / 2 + "px";
    el.style.top = (L.clientHeight - el.offsetHeight) / 2 + "px";
}
function traerAlFrente() { if (fotoTazaSel) fotoTazaSel.style.zIndex = ++zTop; }
function mandarAlFondo() { if (fotoTazaSel) fotoTazaSel.style.zIndex = --zBottom; }
function duplicarSel() {
    if (!fotoTazaSel || fotoTazaSel.classList.contains("texto-taza") || fotoTazaSel.classList.contains("es-fondo")) return;
    const orig = fotoTazaSel;
    const copia = orig.cloneNode(true);
    copia.classList.remove("seleccionada");
    copia.style.left = ((parseFloat(orig.style.left) || 0) + 16) + "px";
    copia.style.top = ((parseFloat(orig.style.top) || 0) + 16) + "px";
    copia.style.zIndex = ++zTop;
    hacerArrastrable(copia);
    document.getElementById("lienzo-taza").appendChild(copia);
    seleccionarFotoTaza(copia);
}
function borrarFotoSel() {
    if (!fotoTazaSel) return;
    if (fotoTazaSel.classList.contains("texto-taza")) document.getElementById("taza-texto").value = "";
    fotoTazaSel.remove(); fotoTazaSel = null;
}
function actualizarTextoTaza() {
    const val = document.getElementById("taza-texto").value;
    const lienzo = document.getElementById("lienzo-taza");
    let el = document.getElementById("texto-taza-el");
    if (!val.trim()) { if (el) { if (fotoTazaSel === el) fotoTazaSel = null; el.remove(); } return; }
    if (!el) {
        el = document.createElement("div");
        el.id = "texto-taza-el"; el.className = "texto-taza";
        el.style.left = "18px"; el.style.top = "95px"; el.style.zIndex = ++zTop;
        el.style.color = document.getElementById("color-texto-taza").value;
        el.style.fontFamily = FUENTES[+document.getElementById("fuente-taza").value || 0].css;
        hacerArrastrable(el); lienzo.appendChild(el); seleccionarFotoTaza(el);
    }
    el.textContent = val;
}
function colorTextoTaza(c) {
    const el = document.getElementById("texto-taza-el");
    if (el) el.style.color = c;
}
function fuenteTextoTaza(i) {
    const el = document.getElementById("texto-taza-el");
    if (el) el.style.fontFamily = FUENTES[+i || 0].css;
}
function bordeSel(v) { if (fotoTazaSel && !fotoTazaSel.classList.contains("texto-taza")) { fotoTazaSel.dataset.bw = v; aplicarBorde(fotoTazaSel); } }
function bordeColorSel(c) { if (fotoTazaSel && !fotoTazaSel.classList.contains("texto-taza")) { fotoTazaSel.dataset.bc = c; aplicarBorde(fotoTazaSel); } }
function recortarSelTaza() {
    if (!fotoTazaSel || fotoTazaSel.classList.contains("texto-taza")) { alert("Tocá primero una foto del diseño."); return; }
    const el = fotoTazaSel;
    if (!el.dataset.orig) el.dataset.orig = el.src;
    abrirCrop(el.dataset.orig, res => { el.src = res; });
}
function precioTazaActual() {
    if (!taza.tipo) return 0;
    const cant = Math.max(1, parseInt(document.getElementById("in-cant-taza").value) || 1);
    return taza.tipo.precio * cant;
}
function recalcularTaza() { document.getElementById("precio-taza").innerText = formatear(precioTazaActual()); }
function agregarTazaAlCarrito() {
    if (!taza.tipo) return;
    if (adjuntosPendientes()) return;
    if (!conDatosCliente(agregarTazaAlCarrito)) return;
    const cant = Math.max(1, parseInt(document.getElementById("in-cant-taza").value) || 1);
    const texto = document.getElementById("taza-texto").value.trim();
    /* Numeradas: si todas se llamaran igual, en la carpeta de Drive quedarían
       cuatro archivos "foto-taza" y no habría forma de saber cuál es cuál. */
    const fotos = [...document.querySelectorAll(".foto-taza:not(.es-fondo)")]
        .map((img, i) => ({ name: "foto-taza-" + (i + 1) + ".jpg", url: img.src }));
    const partes = [fotos.length + " foto(s)"];
    if (taza.tieneFondo) partes.push("con fondo");
    if (texto) partes.push('texto: "' + texto + '" (letra ' + FUENTES[+document.getElementById("fuente-taza").value || 0].nombre + ')');
    const snapTaza = snapshotTaza();
    if (snapTaza) { fotos.unshift({ name: "diseño-taza.jpg", url: snapTaza }); partes.push("con diseño propio"); }
    carrito.push({
        id: Date.now() + Math.random(),
        tipo: "Taza personalizada",
        sku: taza.tipo.sku || "", producto: "Taza sublimada", variante: "Taza " + taza.tipo.nombre,
        cant: cant, precioUnit: taza.tipo.precio, mods: [],
        desc: "Taza " + taza.tipo.nombre + " × " + cant,
        detalle: partes.join(" · "),
        subtotal: precioTazaActual(),
        aCotizar: false,
        fotos: fotos
    });
    medir("agregar_al_carrito", {
        producto: "Taza sublimada",
        variante: "Taza " + taza.tipo.nombre,
        cantidad: cant,
        fotos_adjuntas: fotos.length,
        value: totalCarrito(),
        currency: "ARS"
    });
    actualizarBadges();
    avisoAgregado();
}

/* =========================================================
   5 bis) ARMADOR DE ALMANAQUE
   Almanaque de una hoja como los que arma el local (PEDIDOS\12-ALMANAQUES del
   servidor): fotos del cliente, el año grande y los 12 meses con los domingos
   y los feriados nacionales sombreados. Tres diseños: meses alrededor
   (apaisado, como el 10x15 y el 15x21 del local), meses abajo (apaisado) y
   vertical con los meses abajo (como el 20x30).
   Los meses NO son elementos del lienzo: los dibuja dibujarMesesCal() en un
   canvas que va encima de todo y no toma los toques (#cal-meses). Es la misma
   función que arma el diseño a tamaño de imprenta, así lo que se ve es lo que
   le llega al local. Fotos, stickers y textos van debajo, como en la taza, y
   se mueven con el mismo marco con manijas (CAJA_CAL).
   Las posiciones están en píxeles del lienzo. Cuando el lienzo cambia de
   tamaño (otra medida u otro diseño, la compu que lo achica para que entre)
   todo se reescala solo (seguirTamanoCal, con un ResizeObserver).
   Precio: si en la hoja hay un producto cuyo id, nombre o categoría diga
   «almanaque» o «calendario» (una variante por medida, «10x15 cm»…), mandan
   sus precios. Si no, los de PRECIOS_CAL_BASE (los que pasó Marcelo el
   30/11/2026). Una medida sin precio va «a cotizar».
   ========================================================= */
const MESES_CAL = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio",
    "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const DIAS_CAL = ["L", "M", "X", "J", "V", "S", "D"];
/* Precios del local (30/11/2026). Si cambian y el almanaque no está en la hoja,
   se cambian acá. */
const PRECIOS_CAL_BASE = { "10x15": 3000, "13x18": 4500, "15x21": 6000, "14x30": 6000, "20x30": 8000, "30x40": 18000 };
/* 14x30 (15/12/2026, pedido de Marcelo): la tira vertical, 14 de ancho por 30 de alto, $6.000 (precio que pasó Marcelo
   ese día; si algún día se carga el almanaque en la hoja, mandan los de la hoja). */
/* Medidas que solo se arman paradas: con los diseños apaisados los meses quedarían diminutos. */
const MEDIDAS_SOLO_VERTICAL_CAL = ["14x30"];
/* Píxeles de las plantillas del local (381 dpi), lado largo primero. Una medida
   que no está acá se calcula a 381 dpi. El 30x40 sale más chico (unos 290 dpi):
   ver MAX_PX_CAL. */
const PX_MEDIDA_CAL = { "10x15": [2280, 1500], "13x18": [2700, 1905], "15x21": [3150, 2280], "20x30": [4500, 3000],
    "14x30": [4500, 2100], "30x40": [6000, 4500] };
/* Los canvas de más de ~16 millones de píxeles fallan en el iPhone. */
const MAX_PX_CAL = 16000000;
const MAX_FOTOS_CAL = 6;
const DISENOS_CAL = [
    { id: "alrededor", nombre: "Meses alrededor", vertical: false },
    { id: "abajo",     nombre: "Meses abajo",     vertical: false },
    { id: "vertical",  nombre: "Vertical",        vertical: true }
];
const ESTILOS_CAL = [
    { id: "clasico", nombre: "Clásico",  fondo: "#ffffff", tarjeta: "#ffffff", borde: "#b91c1c", titulo: "#111827",
      texto: "#111827", domingo: "#c8102e", sombra: "#dcdfe4", sutil: "#b4bac3", acento: "#c8102e" },
    { id: "flash",   nombre: "Amarillo", fondo: "#FFE81A", tarjeta: "#ffffff", borde: "#1a1a00", titulo: "#1a1a00",
      texto: "#1a1a00", domingo: "#c8102e", sombra: "#e2e4e8", sutil: "#b4bac3", acento: "#1a1a00" },
    { id: "celeste", nombre: "Celeste",  fondo: "#cfe3fb", tarjeta: "#ffffff", borde: "#1d4ed8", titulo: "#1e3a8a",
      texto: "#0f172a", domingo: "#dc2626", sombra: "#dbe3ef", sutil: "#b4bfd1", acento: "#1d4ed8" },
    { id: "rosa",    nombre: "Rosa",     fondo: "#fbdbe9", tarjeta: "#ffffff", borde: "#db2777", titulo: "#831843",
      texto: "#1f2937", domingo: "#be123c", sombra: "#f3dbe6", sutil: "#c9b5bf", acento: "#db2777" },
    { id: "verde",   nombre: "Verde",    fondo: "#d9f2df", tarjeta: "#ffffff", borde: "#15803d", titulo: "#14532d",
      texto: "#111827", domingo: "#c8102e", sombra: "#dbe9df", sutil: "#b3c4b8", acento: "#15803d" },
    { id: "noche",   nombre: "Noche",    fondo: "#111827", tarjeta: "#1f2937", borde: "#facc15", titulo: "#facc15",
      texto: "#f9fafb", domingo: "#f87171", sombra: "#374151", sutil: "#6b7280", acento: "#facc15" }
];
/* Feriados que pone un decreto y la ley no deja calcular (los «puentes»
   turísticos, un traslado especial). El Dec. 614/2025 también permite trasladar
   los feriados trasladables que caen sábado o domingo; el destino lo determina
   la autoridad, así que al anunciarse se carga acá la fecha nueva y se quita la
   original. "MM-DD" suma un feriado; "-MM-DD" saca uno que se movió.
   Al 30/11/2026 el Gobierno no había decretado los puentes turísticos de 2027. */
const FERIADOS_DECRETO = {};

const cal = { diseno: "alrededor", medida: "15x21", anio: 2027, estilo: ESTILOS_CAL[0], ops: [],
    tocado: false, colorPropio: false, tam: null };
let calSel = null;

function lienzoCal() { return document.getElementById("lienzo-cal"); }
function anioPorDefectoCal() { const h = new Date(); return h.getMonth() >= 8 ? h.getFullYear() + 1 : h.getFullYear(); }
function disenoCal() { return DISENOS_CAL.find(d => d.id === cal.diseno) || DISENOS_CAL[0]; }

/* --- Feriados nacionales (ley 27.399) --- */
function pascuaCal(Y) {
    const f = Math.floor, a = Y % 19, b = f(Y / 100), c = Y % 100, d = f(b / 4), e = b % 4, g0 = f((b + 8) / 25),
        g = f((b - g0 + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = f(c / 4), k = c % 4,
        l = (32 + 2 * e + 2 * i - h - k) % 7, m = f((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
    return new Date(Y, f(n / 31) - 1, (n % 31) + 1);
}
/* Devuelve un Set con mes*100+día (mes desde 0). */
function feriadosCal(anio) {
    const s = new Set(), clave = d => d.getMonth() * 100 + d.getDate();
    [[1, 1], [3, 24], [4, 2], [5, 1], [5, 25], [6, 20], [7, 9], [12, 8], [12, 25]]
        .forEach(([m, d]) => s.add((m - 1) * 100 + d));
    const p = pascuaCal(anio);
    [-48, -47, -2].forEach(n => { const d = new Date(p); d.setDate(d.getDate() + n); s.add(clave(d)); });   // carnaval y Viernes Santo
    /* Trasladables: martes y miércoles pasan al lunes anterior; jueves y
       viernes, al lunes siguiente. */
    [[6, 17], [8, 17], [10, 12], [11, 20]].forEach(([m, d]) => {
        const f = new Date(anio, m - 1, d);
        f.setDate(f.getDate() + ({ 2: -1, 3: -2, 4: 4, 5: 3 }[f.getDay()] || 0));
        s.add(clave(f));
    });
    (FERIADOS_DECRETO[anio] || []).forEach(t => {
        const [m, d] = String(t).replace(/^-/, "").split("-").map(Number);
        if (String(t)[0] === "-") s.delete((m - 1) * 100 + d); else s.add((m - 1) * 100 + d);
    });
    return s;
}

/* --- Dónde va cada mes y dónde las fotos (en píxeles de una hoja W x H) --- */
function layoutCal(diseno, W, H) {
    const mg = W * 0.018, g = W * 0.011, meses = [];
    if (diseno === "alrededor") {
        /* Grilla de 6 x 4: enero a marzo bajan por la izquierda, abril a
           septiembre van abajo y octubre a diciembre suben por la derecha. */
        const cw = (W - 2 * mg - 5 * g) / 6, ch = (H - 2 * mg - 3 * g) / 4;
        [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [5, 2], [5, 1], [5, 0]]
            .forEach(([c, r], i) => meses.push({ mes: i, x: mg + c * (cw + g), y: mg + r * (ch + g), w: cw, h: ch }));
        return { meses, zona: { x: mg + cw + g, y: mg, w: 4 * cw + 3 * g, h: 3 * ch + 2 * g } };
    }
    /* Vertical: 4 columnas de meses; en una hoja muy angosta (14x30) 3 columnas, así cada mes sigue legible. */
    const cols = diseno === "vertical" ? (W / H < 0.55 ? 3 : 4) : 6, filas = 12 / cols;
    const cw = (W - 2 * mg - (cols - 1) * g) / cols, ch = cw * 0.92;
    const y0 = H - mg - filas * ch - (filas - 1) * g;
    for (let i = 0; i < 12; i++) {
        meses.push({ mes: i, x: mg + (i % cols) * (cw + g), y: y0 + Math.floor(i / cols) * (ch + g), w: cw, h: ch });
    }
    return { meses, zona: { x: mg, y: mg, w: W - 2 * mg, h: y0 - g - mg } };
}
function rrCal(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function dibujarMesCal(ctx, b, anio, est, fer) {
    const { x, y, w, h } = b, fuente = "Arial, Helvetica, sans-serif";
    ctx.save();
    rrCal(ctx, x, y, w, h, Math.min(w, h) * 0.07);
    ctx.fillStyle = est.tarjeta; ctx.fill();
    ctx.lineWidth = Math.max(1, w * 0.014); ctx.strokeStyle = est.borde; ctx.stroke();
    const px = w * 0.05, cw = (w - 2 * px) / 7;
    const hT = h * 0.15, hS = h * 0.1, yT = y + h * 0.025, yS = yT + hT, yD = yS + hS;
    const rh = (y + h - h * 0.035 - yD) / 6;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = est.titulo; ctx.font = "bold " + (hT * 0.72) + "px " + fuente;
    ctx.fillText(MESES_CAL[b.mes], x + w / 2, yT + hT * 0.54);
    ctx.font = "bold " + (hS * 0.78) + "px " + fuente;
    DIAS_CAL.forEach((d, i) => { ctx.fillStyle = i === 6 ? est.domingo : est.texto; ctx.fillText(d, x + px + cw * (i + .5), yS + hS / 2); });
    ctx.fillStyle = est.borde;
    ctx.fillRect(x + px, yD - h * 0.004, w - 2 * px, Math.max(1, h * 0.008));
    /* La columna del domingo, sombreada como en los almanaques del local. */
    ctx.fillStyle = est.sombra;
    ctx.fillRect(x + px + cw * 6.06, yD + rh * 0.08, cw * 0.88, rh * 6 - rh * 0.16);
    const off = (new Date(anio, b.mes, 1).getDay() + 6) % 7;
    const n = new Date(anio, b.mes + 1, 0).getDate(), prev = new Date(anio, b.mes, 0).getDate();
    for (let k = 0; k < 42; k++) {
        const col = k % 7, d = k - off + 1, cx = x + px + cw * (col + .5), cy = yD + rh * (Math.floor(k / 7) + .5);
        if (d < 1 || d > n) {
            ctx.fillStyle = est.sutil; ctx.font = (rh * 0.58) + "px " + fuente;
            ctx.fillText(String(d < 1 ? prev + d : d - n), cx, cy);
            continue;
        }
        const esFer = fer.has(b.mes * 100 + d);
        if (esFer && col !== 6) {
            ctx.fillStyle = est.sombra;
            rrCal(ctx, cx - cw * 0.44, cy - rh * 0.45, cw * 0.88, rh * 0.9, rh * 0.15); ctx.fill();
        }
        ctx.fillStyle = (col === 6 || esFer) ? est.domingo : est.texto;
        ctx.font = "bold " + (rh * 0.62) + "px " + fuente;
        ctx.fillText(String(d), cx, cy);
    }
    ctx.restore();
}
function dibujarMesesCal(ctx, W, H) {
    const fer = feriadosCal(cal.anio);
    layoutCal(cal.diseno, W, H).meses.forEach(b => dibujarMesCal(ctx, b, cal.anio, cal.estilo, fer));
}
function pintarMesesCal() {
    const L = lienzoCal(), cv = document.getElementById("cal-meses");
    if (!L || !cv || !L.clientWidth) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = Math.round(L.clientWidth * dpr), h = Math.round(L.clientHeight * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const ctx = cv.getContext("2d");
    ctx.clearRect(0, 0, w, h);
    dibujarMesesCal(ctx, w, h);
}

/* --- Medidas y precios --- */
function productoCal() {
    return (CAT.productos || []).find(p => p.visible_web !== false &&
        /almanaque|calendario/i.test([p.id, p.nombre, p.categoria].join(" "))) || null;
}
function medidaDeTextoCal(t) {
    const m = String(t || "").match(/(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)/i);
    return m ? m[1].replace(",", ".") + "x" + m[2].replace(",", ".") : "";
}
function opcionesCal() {
    const p = productoCal(), ops = [];
    if (p) (p.variantes || []).forEach(v => {
        if (v.activo === false || v.visible_web === false) return;
        const med = medidaDeTextoCal((v.atributos && v.atributos.medida) || v.nombre);
        if (!med || ops.some(o => o.medida === med)) return;
        const precio = (v.precio == null || v.precio === "") ? null : Number(v.precio);
        ops.push({ medida: med, sku: v.sku || "", precio: isFinite(precio) ? precio : null, producto: p.nombre });
    });
    if (!ops.length) Object.keys(PRECIOS_CAL_BASE).forEach(m =>
        ops.push({ medida: m, sku: "", precio: PRECIOS_CAL_BASE[m], producto: "Almanaque con foto" }));
    const area = o => o.medida.split("x").reduce((a, b) => a * Number(b), 1);
    return ops.sort((a, b) => area(a) - area(b));
}
function opcionCalActual() { return cal.ops.find(o => o.medida === cal.medida) || cal.ops[0] || null; }
function tamPxCal() {
    const med = cal.medida, [a, b] = med.split("x").map(Number);
    const px = PX_MEDIDA_CAL[med] || [Math.round(Math.max(a, b) / 2.54 * 381), Math.round(Math.min(a, b) / 2.54 * 381)];
    return disenoCal().vertical ? { w: px[1], h: px[0] } : { w: px[0], h: px[1] };
}
function precioCalActual() {
    const o = opcionCalActual();
    const cant = Math.max(1, parseInt(document.getElementById("in-cant-cal").value) || 1);
    return (o && o.precio != null) ? o.precio * cant : null;
}
function recalcularCal() {
    const p = precioCalActual();
    document.getElementById("precio-cal").innerText = p == null ? "A cotizar" : formatear(p);
}

/* --- Opciones de arriba (diseño, medida, año, colores) --- */
function iconoDisenoCal(d) {
    const W = d.vertical ? 22 : 30, H = d.vertical ? 30 : 22, lay = layoutCal(d.id, W, H), z = lay.zona;
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:' + W + 'px;height:' + H + 'px">' +
        '<rect x=".5" y=".5" width="' + (W - 1) + '" height="' + (H - 1) + '" fill="#fff" stroke="#64748b"/>' +
        '<rect x="' + z.x + '" y="' + z.y + '" width="' + z.w + '" height="' + z.h + '" fill="#93c5fd"/>' +
        lay.meses.map(m => '<rect x="' + m.x + '" y="' + m.y + '" width="' + m.w + '" height="' + m.h + '" fill="#ef4444" opacity=".75"/>').join("") +
        '</svg>';
}
function chipsCal(contId, items, activo, html, alElegir) {
    const cont = document.getElementById(contId);
    cont.innerHTML = "";
    items.forEach(it => {
        const b = document.createElement("button");
        b.type = "button"; b.className = "cal-chip" + (it === activo ? " activo" : "");
        b.innerHTML = html(it);
        b.onclick = () => { alElegir(it); pintarOpcionesCal(); };
        cont.appendChild(b);
    });
}
function pintarOpcionesCal() {
    const soloV = MEDIDAS_SOLO_VERTICAL_CAL.includes(cal.medida);
    chipsCal("cal-disenos", soloV ? DISENOS_CAL.filter(d => d.vertical) : DISENOS_CAL, disenoCal(), d => iconoDisenoCal(d) + escHtml(d.nombre),
        d => { if (d.id !== cal.diseno) { cal.diseno = d.id; aplicarFormatoCal(); } });
    chipsCal("cal-medidas", cal.ops, opcionCalActual(),
        o => escHtml(o.medida) + " <small>" + (o.precio == null ? "a cotizar" : formatear(o.precio)) + "</small>",
        o => {
            if (o.medida === cal.medida) return;
            cal.medida = o.medida;
            if (MEDIDAS_SOLO_VERTICAL_CAL.includes(o.medida) && !disenoCal().vertical) cal.diseno = "vertical";
            aplicarFormatoCal();
        });
    const a0 = anioPorDefectoCal();
    chipsCal("cal-anios", [a0, a0 + 1], cal.anio, a => String(a), a => { cal.anio = a; actualizarTextosCal(); pintarMesesCal(); });
    chipsCal("cal-estilos", ESTILOS_CAL, cal.estilo,
        e => '<span class="cal-muestra" style="background:' + e.fondo + ';border-color:' + e.borde + '"></span>' + escHtml(e.nombre),
        e => elegirEstiloCal(e));
}
function elegirEstiloCal(e) {
    const viejo = cal.estilo;
    cal.estilo = e;
    if (!cal.colorPropio) { lienzoCal().style.backgroundColor = e.fondo; document.getElementById("cal-color-fondo").value = e.fondo; }
    /* El color del año sigue al estilo mientras el cliente no haya elegido otro. */
    const ca = document.getElementById("cal-color-anio");
    if (ca.value.toLowerCase() === viejo.acento.toLowerCase()) ca.value = e.acento;
    const ct = document.getElementById("cal-color-texto");
    if (ct.value.toLowerCase() === viejo.titulo.toLowerCase()) ct.value = e.titulo;
    actualizarTextosCal();
    pintarMesesCal();
}
/* La proporción del lienzo cambia: el ResizeObserver reescala lo que haya. */
function aplicarFormatoCal() {
    const t = tamPxCal(), L = lienzoCal();
    L.style.aspectRatio = t.w + " / " + t.h;
    recalcularCal();
    setTimeout(() => { ajustarAltoVista(); revisarTamCal(); }, 0);
}
/* El ResizeObserver no avisa con la página de fondo: por eso los cambios de
   formato también llaman a revisarTamCal() directamente. */
function revisarTamCal() {
    const L = lienzoCal(), w = L.clientWidth, h = L.clientHeight;
    if (!w || !h) return;
    const t = cal.tam;
    cal.tam = { w, h };
    if (t && (t.w !== w || t.h !== h)) reescalarCal(w / t.w, h / t.h);
    pintarMesesCal();
}
function seguirTamanoCal() {
    const L = lienzoCal();
    if (L && window.ResizeObserver) new ResizeObserver(revisarTamCal).observe(L);
    window.addEventListener("resize", () => setTimeout(revisarTamCal, 0));
}
function reescalarCal(kx, ky) {
    const kt = Math.min(kx, ky);
    lienzoCal().querySelectorAll(".foto-cal, .texto-cal").forEach(el => {
        el.style.left = (parseFloat(el.style.left) || 0) * kx + "px";
        el.style.top = (parseFloat(el.style.top) || 0) * ky + "px";
        if (el.classList.contains("texto-cal")) el.style.fontSize = (parseFloat(el.style.fontSize) || 24) * kt + "px";
        else if (el.classList.contains("sticker-cal")) {
            el.style.width = el.offsetWidth * kt + "px"; el.style.height = el.offsetHeight * kt + "px";
        } else { el.style.width = el.offsetWidth * kx + "px"; el.style.height = el.offsetHeight * ky + "px"; }
    });
    if (!cal.tocado) acomodarFotosCal();
    ubicarTextosCal();
}

/* --- Ubicación automática: fotos en la zona libre y abajo la franja del año --- */
function franjaCal() {
    const L = lienzoCal(), z = layoutCal(cal.diseno, L.clientWidth, L.clientHeight).zona;
    const hayTexto = !!document.querySelector("#lienzo-cal .texto-cal");
    const fh = hayTexto ? z.h * (disenoCal().vertical ? 0.17 : 0.23) : 0;
    return { fotos: { x: z.x, y: z.y, w: z.w, h: z.h - fh }, franja: { x: z.x, y: z.y + z.h - fh, w: z.w, h: fh } };
}
function fotosCal() { return [...lienzoCal().querySelectorAll(".foto-cal:not(.es-fondo):not(.sticker-cal)")]; }
function acomodarFotosCal() {
    const fotos = fotosCal(), n = fotos.length;
    if (!n) return;
    const a = franjaCal().fotos, g = Math.max(3, a.w * 0.015);
    /* Cuántas columnas: la que deja cada cuadro más cerca de 4:3. */
    let mejor = 1, dif = Infinity;
    for (let c = 1; c <= n; c++) {
        const r = Math.ceil(n / c), asp = ((a.w - (c - 1) * g) / c) / ((a.h - (r - 1) * g) / r);
        const d = Math.abs(Math.log(asp / 1.33));
        if (d < dif) { dif = d; mejor = c; }
    }
    const cols = mejor, filas = Math.ceil(n / cols), ch = (a.h - (filas - 1) * g) / filas;
    fotos.forEach((el, i) => {
        const f = Math.floor(i / cols), enFila = f === filas - 1 ? n - f * cols : cols;
        const cw = (a.w - (enFila - 1) * g) / enFila, c = i - f * cols;
        el.style.left = a.x + c * (cw + g) + "px"; el.style.top = a.y + f * (ch + g) + "px";
        el.style.width = cw + "px"; el.style.height = ch + "px";
    });
}
function reacomodarCal() {
    if (!fotosCal().length) { alert("Primero agregá tus fotos."); return; }
    cal.tocado = false;
    acomodarFotosCal();
}
function medirTextoCal(el) {
    const cv = medirTextoCal.cv || (medirTextoCal.cv = document.createElement("canvas")), ctx = cv.getContext("2d");
    ctx.font = "bold 100px " + (el.style.fontFamily || "sans-serif");
    const lineas = (el.textContent || " ").split("\n");
    return { ancho: Math.max(...lineas.map(l => ctx.measureText(l).width)) / 100 * 1.06, alto: lineas.length * 1.1 };
}
/* Los textos que el cliente no movió se acomodan solos en la franja de abajo
   de la zona de las fotos: el año a la izquierda y el texto a la derecha, o
   uno solo al medio. */
function ubicarTextosCal() {
    const L = lienzoCal();
    if (!L.clientWidth) return;
    const anio = document.getElementById("cal-anio-el"), txt = document.getElementById("cal-texto-el");
    const fr = franjaCal().franja, ambos = anio && txt;
    [[anio, ambos ? 0 : null], [txt, ambos ? 1 : null]].forEach(([el, lado]) => {
        if (!el || el.dataset.tocado) return;
        const w = lado === null ? fr.w : (lado === 0 ? fr.w * 0.4 : fr.w * 0.6);
        const x0 = fr.x + (lado === 1 ? fr.w * 0.4 : 0);
        const m = medirTextoCal(el);
        const fs = Math.max(8, Math.min(fr.h * 0.86 / m.alto, w * 0.94 / m.ancho));
        el.style.fontSize = fs + "px";
        el.style.left = x0 + w / 2 - el.offsetWidth / 2 + "px";
        el.style.top = fr.y + fr.h / 2 - el.offsetHeight / 2 + "px";
    });
}
function textoCalEl(id) {
    let el = document.getElementById(id);
    if (!el) {
        el = document.createElement("div");
        /* Los textos van arriba de las fotos: «Al frente» de una foto no los tapa. */
        el.id = id; el.className = "texto-cal"; el.style.zIndex = 1000000 + (++zTop);
        arrastrableCal(el); lienzoCal().appendChild(el);
    }
    return el;
}
function actualizarTextosCal() {
    const conBorde = document.getElementById("cal-contorno").checked;
    const habia = !!document.querySelector("#lienzo-cal .texto-cal");
    const fijar = (id, texto, fuenteSel, colorSel) => {
        let el = document.getElementById(id);
        if (!texto) { if (el) { if (calSel === el) calSel = null; el.remove(); } return; }
        el = textoCalEl(id);
        const fam = FUENTES[+document.getElementById(fuenteSel).value || 0].css;
        el.textContent = texto; el.style.fontFamily = fam;
        el.style.color = document.getElementById(colorSel).value;
        el.classList.toggle("con-contorno", conBorde);
        /* La letra elegida puede no haber bajado todavía: al llegar cambia el
           ancho del texto. */
        if (document.fonts && document.fonts.load) document.fonts.load("bold 40px " + fam).then(ubicarTextosCal, () => {});
    };
    fijar("cal-anio-el", document.getElementById("cal-ver-anio").checked ? String(cal.anio) : "", "cal-fuente-anio", "cal-color-anio");
    fijar("cal-texto-el", document.getElementById("cal-texto").value.trim(), "cal-fuente-texto", "cal-color-texto");
    const hay = !!document.querySelector("#lienzo-cal .texto-cal");
    if (hay !== habia && !cal.tocado) acomodarFotosCal();   // aparece o se va la franja de los textos
    ubicarTextosCal();
}

/* --- Fotos, fondo y stickers --- */
function nuevaFotoCal(url, clase, cors) {
    const img = document.createElement("img");
    if (cors) img.crossOrigin = "anonymous";   // stickers: sin esto el diseño no se puede guardar
    img.src = url; img.className = "foto-cal" + (clase ? " " + clase : ""); img.draggable = false;
    img.style.left = "10px"; img.style.top = "10px"; img.style.width = "120px"; img.style.height = "90px";
    img.style.zIndex = ++zTop;
    arrastrableCal(img); lienzoCal().appendChild(img); seleccionarCal(img);
    return img;
}
async function subirFotosCal(ev) {
    const files = [...ev.target.files];
    ev.target.value = "";
    if (!files.length) return;
    const lugar = MAX_FOTOS_CAL - fotosCal().length;
    if (lugar <= 0) { alert("El almanaque lleva hasta " + MAX_FOTOS_CAL + " fotos. Borrá alguna para poner otra."); return; }
    if (files.length > lugar) alert("El almanaque lleva hasta " + MAX_FOTOS_CAL + " fotos: se agregan las primeras " + lugar + ".");
    const fallidas = [];
    adjuntosEnProceso++;
    try {
        for (const file of files.slice(0, lugar)) {
            const f = await fotoParaDiseno(file, fallidas);
            if (!f) continue;
            nuevaFotoCal(f.url);
            if (!cal.tocado) acomodarFotosCal();
        }
    } finally {
        adjuntosEnProceso--;
    }
    avisarFotosFallidas(fallidas);
}
async function subirFondoCal(ev) {
    const file = ev.target.files[0]; ev.target.value = ""; if (!file) return;
    adjuntosEnProceso++;
    try {
        const f = await comprimirFoto(file, MAX_LADO_TAZA);
        if (!f) return;
        const viejo = lienzoCal().querySelector(".es-fondo"); if (viejo) viejo.remove();
        const L = lienzoCal(), img = nuevaFotoCal(f.url, "es-fondo");
        img.style.left = "0px"; img.style.top = "0px";
        img.style.width = L.clientWidth + "px"; img.style.height = L.clientHeight + "px";
        img.style.zIndex = --zBottom;
    } finally {
        adjuntosEnProceso--;
    }
}
function colorFondoCal(c) { lienzoCal().style.backgroundColor = c; cal.colorPropio = true; }
function stickerCal(url) {
    const L = lienzoCal(), lado = Math.round(L.clientWidth * 0.12);
    const el = nuevaFotoCal(url, "sticker-cal", true);
    const z = franjaCal().fotos;
    el.style.width = el.style.height = lado + "px";
    el.style.left = z.x + z.w / 2 - lado / 2 + "px"; el.style.top = z.y + z.h / 2 - lado / 2 + "px";
}

/* --- Mover, elegir y editar lo elegido --- */
function marcarTocadoCal(el) {
    if (el.classList.contains("texto-cal")) el.dataset.tocado = "1";
    else if (!el.classList.contains("es-fondo") && !el.classList.contains("sticker-cal")) cal.tocado = true;
}
function arrastrableCal(el) {
    let sx, sy, l0, t0, activo = false;
    el.addEventListener("pointerdown", e => {
        seleccionarCal(el); activo = true;
        try { el.setPointerCapture(e.pointerId); } catch (err) {}
        sx = e.clientX; sy = e.clientY; l0 = parseFloat(el.style.left) || 0; t0 = parseFloat(el.style.top) || 0;
        e.preventDefault(); e.stopPropagation();
    });
    el.addEventListener("pointermove", e => {
        if (!activo) return;
        const L = lienzoCal(), dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.abs(dx) + Math.abs(dy) < 3) return;
        marcarTocadoCal(el);
        /* Puede quedar a medias afuera de la hoja (se corta), pero no perderse. */
        el.style.left = limitar(l0 + dx, -el.offsetWidth / 2, L.clientWidth - el.offsetWidth / 2) + "px";
        el.style.top = limitar(t0 + dy, -el.offsetHeight / 2, L.clientHeight - el.offsetHeight / 2) + "px";
    });
    const soltar = () => { activo = false; };
    el.addEventListener("pointerup", soltar); el.addEventListener("pointercancel", soltar);
}
function seleccionarCal(el) {
    lienzoCal().querySelectorAll(".seleccionada").forEach(f => f.classList.remove("seleccionada"));
    calSel = el;
    if (!el) return;
    el.classList.add("seleccionada");
    const s = document.getElementById("slider-cal");
    if (el.classList.contains("texto-cal")) { s.min = 8; s.max = 220; s.value = parseFloat(el.style.fontSize) || 24; }
    else { s.min = 5; s.max = 250; s.value = Math.round(el.offsetWidth / lienzoCal().clientWidth * 100); }
    document.getElementById("slider-rot-cal").value = parseFloat(el.dataset.rot) || 0;
    document.getElementById("slider-borde-cal").value = parseInt(el.dataset.bw) || 0;
}
function tamSelCal(v) {
    const el = calSel; if (!el) return;
    marcarTocadoCal(el);
    const cx = (parseFloat(el.style.left) || 0) + el.offsetWidth / 2, cy = (parseFloat(el.style.top) || 0) + el.offsetHeight / 2;
    if (el.classList.contains("texto-cal")) el.style.fontSize = v + "px";
    else {
        const w = lienzoCal().clientWidth * v / 100, h = el.offsetHeight * w / (el.offsetWidth || 1);
        el.style.width = w + "px"; el.style.height = h + "px";
    }
    el.style.left = cx - el.offsetWidth / 2 + "px"; el.style.top = cy - el.offsetHeight / 2 + "px";
}
function rotSelCal(v) { if (calSel) { calSel.dataset.rot = v; aplicarRot(calSel); } }
function rotar90Cal() {
    if (!calSel) return;
    let r = (parseFloat(calSel.dataset.rot) || 0) + 90;
    if (r > 180) r -= 360;
    rotSelCal(r); document.getElementById("slider-rot-cal").value = r;
}
function bordeSelCal(v) { if (calSel && !calSel.classList.contains("texto-cal")) { calSel.dataset.bw = v; aplicarBorde(calSel); } }
function bordeColorSelCal(c) { if (calSel && !calSel.classList.contains("texto-cal")) { calSel.dataset.bc = c; aplicarBorde(calSel); } }
function frenteCal() { if (calSel) calSel.style.zIndex = (calSel.classList.contains("texto-cal") ? 1000000 : 0) + (++zTop); }
function fondoSelCal() { if (calSel) calSel.style.zIndex = --zBottom; }
function borrarSelCal() {
    const el = calSel; if (!el) { alert("Tocá primero lo que querés borrar."); return; }
    calSel = null;
    if (el.id === "cal-anio-el") { document.getElementById("cal-ver-anio").checked = false; actualizarTextosCal(); return; }
    if (el.id === "cal-texto-el") { document.getElementById("cal-texto").value = ""; actualizarTextosCal(); return; }
    el.remove();
    if (!cal.tocado) acomodarFotosCal();
}
function recortarSelCal() {
    const el = calSel;
    if (!el || el.tagName !== "IMG" || el.classList.contains("sticker-cal")) { alert("Tocá primero una foto del diseño."); return; }
    if (!el.dataset.orig) el.dataset.orig = el.src;
    abrirCrop(el.dataset.orig, res => { el.src = res; });
}
const CAJA_CAL = { lienzo: "lienzo-cal", id: "caja-sel-cal", sel: () => calSel, sliderRot: "slider-rot-cal", conAlto: true,
    trasTam: el => { marcarTocadoCal(el); seleccionarCal(el); } };

/* --- El diseño a tamaño de imprenta (lo mismo que se ve, más grande) --- */
function lienzoCalACanvas(anchoPedido) {
    const L = lienzoCal(), W0 = L.clientWidth, H0 = L.clientHeight;
    if (!W0 || !H0) return null;
    const t = tamPxCal();
    let W = anchoPedido || t.w;
    if (W * W * t.h / t.w > MAX_PX_CAL) {
        W = Math.floor(Math.sqrt(MAX_PX_CAL * t.w / t.h));
        /* El alto se redondea al píxel: en algunas proporciones eso podía
           dejar el canvas unos píxeles por encima del límite del celular. */
        while (W * Math.round(W * t.h / t.w) > MAX_PX_CAL) W--;
    }
    const H = Math.round(W * t.h / t.w), esc = W / W0;
    const cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d");
    ctx.fillStyle = L.style.backgroundColor || cal.estilo.fondo;
    ctx.fillRect(0, 0, W, H);
    [...L.querySelectorAll(".foto-cal, .texto-cal")]
        .sort((a, b) => (parseInt(a.style.zIndex) || 0) - (parseInt(b.style.zIndex) || 0)).forEach(el => {
        const w = el.offsetWidth * esc, h = el.offsetHeight * esc;
        const x = (parseFloat(el.style.left) || 0) * esc, y = (parseFloat(el.style.top) || 0) * esc;
        ctx.save();
        ctx.translate(x + w / 2, y + h / 2); ctx.rotate((parseFloat(el.dataset.rot) || 0) * Math.PI / 180);
        if (el.classList.contains("texto-cal")) {
            const fs = (parseFloat(el.style.fontSize) || 24) * esc, lh = fs * 1.1;
            ctx.font = "bold " + fs + "px " + (el.style.fontFamily || "sans-serif");
            ctx.textAlign = "center"; ctx.textBaseline = "middle";
            const lineas = (el.textContent || "").split("\n"), y0 = -(lineas.length - 1) * lh / 2;
            if (el.classList.contains("con-contorno")) {
                ctx.strokeStyle = "#fff"; ctx.lineWidth = fs * 0.12; ctx.lineJoin = "round";
                lineas.forEach((ln, i) => ctx.strokeText(ln, 0, y0 + i * lh));
            }
            ctx.fillStyle = el.style.color || "#111";
            lineas.forEach((ln, i) => ctx.fillText(ln, 0, y0 + i * lh));
        } else {
            const iw = el.naturalWidth, ih = el.naturalHeight, bw = (parseInt(el.dataset.bw) || 0) * esc;
            if (iw && ih) {
                try {
                    if (el.classList.contains("sticker-cal")) {
                        const s = Math.min(w / iw, h / ih);
                        ctx.drawImage(el, -iw * s / 2, -ih * s / 2, iw * s, ih * s);
                    } else {
                        /* object-fit: cover, recortando parejo de los dos lados; el
                           borde va por dentro, como en la vista (box-sizing). */
                        const iW = w - 2 * bw, iH = h - 2 * bw, s = Math.max(iW / iw, iH / ih), sw = iW / s, sh = iH / s;
                        ctx.drawImage(el, (iw - sw) / 2, (ih - sh) / 2, sw, sh, -w / 2 + bw, -h / 2 + bw, iW, iH);
                    }
                } catch (e) {}
            }
            if (bw > 0) { ctx.strokeStyle = el.dataset.bc || "#ffffff"; ctx.lineWidth = bw; ctx.strokeRect(-w / 2 + bw / 2, -h / 2 + bw / 2, w - bw, h - bw); }
        }
        ctx.restore();
    });
    dibujarMesesCal(ctx, W, H);
    return cv;
}
async function verCalGrande() {
    try { if (document.fonts) await document.fonts.ready; } catch (e) {}
    const cv = lienzoCalACanvas(1800);
    if (!cv) return;
    try { document.getElementById("cal-ver-img").src = cv.toDataURL("image/jpeg", 0.85); } catch (e) { return; }
    document.getElementById("modal-cal-ver").classList.remove("oculto");
}

/* --- Abrir y agregar al carrito --- */
function abrirCalendario() {
    cal.ops = opcionesCal();
    if (!cal.ops.some(o => o.medida === cal.medida)) cal.medida = (cal.ops.find(o => o.medida === "15x21") || cal.ops[0]).medida;
    cal.diseno = MEDIDAS_SOLO_VERTICAL_CAL.includes(cal.medida) ? "vertical" : "alrededor";
    cal.anio = anioPorDefectoCal(); cal.estilo = ESTILOS_CAL[0];
    cal.tocado = false; cal.colorPropio = false;
    const L = lienzoCal();
    L.querySelectorAll(".foto-cal, .texto-cal").forEach(el => el.remove());
    calSel = null;
    L.style.backgroundColor = cal.estilo.fondo;
    document.getElementById("cal-color-fondo").value = cal.estilo.fondo;
    llenarSelectFuentes("cal-fuente-anio"); llenarSelectFuentes("cal-fuente-texto");
    document.getElementById("cal-fuente-anio").value = 5;    // Retro
    document.getElementById("cal-fuente-texto").value = 2;   // Manuscrita
    document.getElementById("cal-color-anio").value = cal.estilo.acento;
    document.getElementById("cal-color-texto").value = cal.estilo.titulo;
    document.getElementById("cal-ver-anio").checked = true;
    document.getElementById("cal-contorno").checked = true;
    document.getElementById("cal-texto").value = "";
    document.getElementById("slider-borde-cal").value = 0;
    document.getElementById("slider-rot-cal").value = 0;
    document.getElementById("in-cant-cal").value = 1;
    pintarOpcionesCal();
    aplicarFormatoCal();
    mostrar("p-calendario");
    /* setTimeout y no requestAnimationFrame: con la pestaña de fondo este no corre. */
    setTimeout(() => { revisarTamCal(); actualizarTextosCal(); }, 0);
}
/* Si el catálogo llega con la pantalla abierta, se ponen los precios. */
function refrescarCalAbierto() {
    const ops = opcionesCal();
    cal.ops = ops;
    if (!ops.some(o => o.medida === cal.medida)) { cal.medida = (ops.find(o => o.medida === "15x21") || ops[0]).medida; aplicarFormatoCal(); }
    pintarOpcionesCal(); recalcularCal();
}
async function agregarCalAlCarrito() {
    if (adjuntosPendientes()) return;
    const L = lienzoCal();
    if (!L.querySelector(".foto-cal:not(.sticker-cal)") &&
        !confirm("Tu almanaque todavía no tiene ninguna foto tuya. ¿Lo agregás igual?")) return;
    if (!conDatosCliente(agregarCalAlCarrito)) return;
    try { if (document.fonts) await document.fonts.ready; } catch (e) {}
    const o = opcionCalActual(), d = disenoCal();
    const cant = Math.max(1, parseInt(document.getElementById("in-cant-cal").value) || 1);
    const fotos = fotosCal().map((img, i) => ({ name: "foto-almanaque-" + (i + 1) + ".jpg", url: img.src }));
    const fondo = L.querySelector(".es-fondo");
    if (fondo) fotos.push({ name: "fondo-almanaque.jpg", url: fondo.src });
    const partes = [d.nombre, "colores " + cal.estilo.nombre, fotos.length + " foto(s)"];
    const texto = document.getElementById("cal-texto").value.trim();
    if (document.getElementById("cal-anio-el")) partes.push("año grande (letra " + FUENTES[+document.getElementById("cal-fuente-anio").value || 0].nombre + ")");
    if (texto) partes.push('texto: "' + texto + '" (letra ' + FUENTES[+document.getElementById("cal-fuente-texto").value || 0].nombre + ')');
    const cv = lienzoCalACanvas();
    let diseno = null;
    try { diseno = cv && cv.toDataURL("image/jpeg", 0.88); } catch (e) {}
    if (diseno) { fotos.unshift({ name: "diseño-almanaque-" + o.medida + ".jpg", url: diseno }); partes.push("con diseño propio"); }
    const unit = o.precio == null ? 0 : o.precio;
    carrito.push({
        id: Date.now() + Math.random(),
        tipo: "Almanaque personalizado",
        sku: o.sku || "", producto: o.producto || "Almanaque con foto", variante: "Almanaque " + o.medida + " · " + d.nombre,
        cant: cant, precioUnit: unit, mods: [],
        desc: "Almanaque " + cal.anio + " " + o.medida + " × " + cant,
        detalle: partes.join(" · "),
        subtotal: unit * cant,
        aCotizar: o.precio == null, notaCotizar: "precio a confirmar",
        fotos: fotos
    });
    medir("agregar_al_carrito", {
        producto: "Almanaque con foto",
        variante: "Almanaque " + o.medida + " · " + d.nombre,
        cantidad: cant,
        fotos_adjuntas: fotos.length,
        value: totalCarrito(),
        currency: "ARS"
    });
    actualizarBadges();
    avisoAgregado();
}
(function prepararCal() {
    const L = lienzoCal();
    if (!L) return;
    seguirTamanoCal();
    seguirCajaSel(CAJA_CAL);
    tecladoDiseno(CAJA_CAL, ".foto-cal, .texto-cal", el => seleccionarCal(el), () => borrarSelCal());
    /* Tocar la hoja (no una foto) suelta lo elegido: así se ve limpio. */
    L.addEventListener("pointerdown", e => { if (e.target === L) seleccionarCal(null); });
})();

/* =========================================================
   6) EVENTOS SOCIALES · GALERÍA
   Cada evento es un PDF de Drive (o varios) con las fotos numeradas. El
   cliente lo mira acá, anota los números y los manda por WhatsApp.
   La lista vive en la pestaña Eventos de la hoja y se carga desde el admin;
   se pide recién cuando alguien entra a la sección, no con cada visita a la
   tienda. Viene así desde el backend:
     { id, fecha:"2026-09-21", titulo, etiquetas:[…], pdfs:[{rotulo, id}],
       lugar?, portada?, descripcion? }
   ========================================================= */
const EVENTOS_POR_PAGINA = 24;
const EVENTOS_CHIPS = 8;          // etiquetas más usadas que salen como botón
let listaEventos = null;          // null = todavía no llegó
let estadoEventos = "nuevo";      // nuevo | cargando | listo | error
let filtroEventos = { texto: "", etiqueta: "", categoria: "" };
let eventosVisibles = EVENTOS_POR_PAGINA;
let eventoAbierto = null;
let parteEvento = 0;
let eventoPendiente = "";         // id que llegó por link y espera a la lista
let scrollListaEventos = 0;

/* Al volver de una galería la página se carga de nuevo: la búsqueda, los «Ver más» y la altura se guardan al
   salir. Se recuperan solo con «atrás» o con «⬅ Eventos» de la galería (?volver=1); entrando de cero, no. */
const EVENTOS_VUELTA_SS = "tf_eventos_vuelta";
let alturaPorRecuperar = 0;
window.addEventListener("pagehide", () => {
    const p = document.getElementById("p-eventos");
    if (!p || p.classList.contains("oculto")) return;
    try {
        sessionStorage.setItem(EVENTOS_VUELTA_SS, JSON.stringify(
            { filtro: filtroEventos, visibles: eventosVisibles, y: Math.round(window.scrollY) }));
    } catch (e) {}
});
function recuperarListaEventos(params) {
    const nav = window.performance && performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
    if (!(params && params.get("volver")) && !(nav && nav.type === "back_forward")) return;
    let g = null;
    try { g = JSON.parse(sessionStorage.getItem(EVENTOS_VUELTA_SS) || "null"); } catch (e) {}
    if (!g || !g.filtro) return;
    filtroEventos = { texto: String(g.filtro.texto || ""), etiqueta: String(g.filtro.etiqueta || ""),
                      categoria: String(g.filtro.categoria || "") };
    eventosVisibles = Math.max(EVENTOS_POR_PAGINA, Number(g.visibles) || 0);
    alturaPorRecuperar = Number(g.y) || 0;
    if (alturaPorRecuperar && window.history && "scrollRestoration" in history) history.scrollRestoration = "manual";
}
let timerBuscarEventos = null;

/* Puerta de la sección: el botón de la portada, ?ver=eventos y
   ?ver=eventos&evento=<id>. */
function abrirEventos(idEvento) {
    flujo = "eventos";
    if (idEvento) eventoPendiente = idEvento;
    const input = document.getElementById("ev-buscar");
    if (input && input.value !== filtroEventos.texto) input.value = filtroEventos.texto;
    mostrar("p-eventos");
    pintarEventos();
    if (estadoEventos === "listo") abrirEventoPendiente();
    else cargarEventos();
}

/* La última lista que llegó bien queda en el navegador del cliente: se muestra
   al toque y la del backend la reemplaza cuando llega. Si Apps Script está
   frío o caído, el cliente igual ve los eventos (a lo sumo sin el más nuevo). */
const EVENTOS_LS = "tf_eventos";
let eventosCrudos = "";           // el JSON que se está mostrando, para no repintar igual
function eventosGuardados() {
    try { return localStorage.getItem(EVENTOS_LS) || ""; } catch (e) { return ""; }
}
function recibirEventos(json, deGuardado) {
    if (json === eventosCrudos) return;
    let eventos;
    try { eventos = JSON.parse(json); } catch (e) { return; }
    if (!Array.isArray(eventos)) return;
    eventosCrudos = json;
    listaEventos = eventos.filter(e => e && e.id && Array.isArray(e.pdfs) && (e.pdfs.length || galeriaDeEvento(e.id)))
                          .map(prepararEvento);
    pintarEventos();
    sumarEventosAlCarrusel();
    /* Un link a un evento que la copia guardada no tiene puede ser uno recién
       publicado: se espera a la lista del backend antes de decir que no está. */
    if (deGuardado && eventoPendiente && !listaEventos.some(e => e.id === eventoPendiente)) return;
    abrirEventoPendiente();
}

/* Esperas antes de cada reintento. Apps Script frío puede tardar 10-20 s y
   a veces falla la primera vez aunque a los segundos ande. */
const EVENTOS_REINTENTOS = [3000, 8000];
function cargarEventos(intento) {
    intento = Number(intento) || 0;
    if (estadoEventos === "cargando" || estadoEventos === "listo") return;
    // Pase lo que pase con la copia guardada, la lista del backend se pide igual.
    if (!listaEventos) { try { const g = eventosGuardados(); if (g) recibirEventos(g, true); } catch (e) {} }
    if (!PEDIDOS_URL) { estadoEventos = listaEventos ? "listo" : "error"; pintarEventos(); return; }
    estadoEventos = "cargando";
    pintarEventos();
    const ctrl = ("AbortController" in window) ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 25000) : null;
    fetch(PEDIDOS_URL + "?accion=eventos&t=" + Date.now(),
          Object.assign({ cache: "no-store" }, ctrl ? { signal: ctrl.signal } : {}))
        .then(r => r.json())
        .then(data => {
            if (!data || !data.ok || !Array.isArray(data.eventos)) throw new Error("sin eventos");
            const json = JSON.stringify(data.eventos);
            try { localStorage.setItem(EVENTOS_LS, json); } catch (e) { /* navegación privada o sin lugar */ }
            estadoEventos = "listo";
            recibirEventos(json, false);
        })
        .catch(() => {
            estadoEventos = "nuevo";
            if (intento < EVENTOS_REINTENTOS.length) {
                setTimeout(() => cargarEventos(intento + 1), EVENTOS_REINTENTOS[intento]);
                return;
            }
            // Con la copia guardada en pantalla no hace falta mostrar el error.
            estadoEventos = listaEventos ? "listo" : "error";
            pintarEventos();
            if (listaEventos) abrirEventoPendiente();
        })
        .finally(() => { if (timer) clearTimeout(timer); });
}

/* Lo que se calcula una vez por evento: el texto donde busca el buscador y
   la fecha escrita. Busca también por mes y año («agosto», «2025»). */
function prepararEvento(e) {
    e.etiquetas = Array.isArray(e.etiquetas) ? e.etiquetas : [];
    e.fechaTexto = fechaLargaEvento(e.fecha);
    // «762 Académico» no dice «escuela», y así es como la buscan; a varias también les dicen colegio.
    const escuela = /^\s*\d{3,4}\s+(acad|enet|epja)|\b(escuela|colegio|epja)\b\D{0,6}\d/i.test(e.titulo) ? "escuela colegio" : "";
    e.buscar = textoBuscable([e.titulo, escuela, e.lugar, e.etiquetas.join(" "), e.descripcion, e.fechaTexto, fechaCortaEvento(e.fecha)].join(" "));
    return e;
}
function fechaLargaEvento(iso) {
    const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return "";
    return Number(m[3]) + " de " + MESES[Number(m[2]) - 1].toLowerCase() + " de " + m[1];
}
function fechaCortaEvento(iso) {
    const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[3] + "/" + m[2] + "/" + m[1] : "";
}

/* La portada elegida en el admin; si no hay, la primera página del primer PDF,
   que Drive entrega como imagen a cualquiera si el archivo es público. */
function miniaturaDrive(id) { return "https://lh3.googleusercontent.com/d/" + id + "=w640-rj"; }
/* La de lh3 falla de a ratos con PDFs pesados; esta otra de Drive suele andar
   justo cuando aquella no. */
function miniaturaDrive2(id) { return "https://drive.google.com/thumbnail?id=" + id + "&sz=w640"; }
const PORTADAS_EVENTOS = {
    "amulen-2026-11": "assets/eventos/amulen-centro-cultural-noviembre-2026.webp",
    "dia-de-la-tradicion-del-sol-2026-11": "assets/eventos/dia-de-la-tradicion-del-sol-noviembre-2026.webp"
};
function portadaEvento(e) { return PORTADAS_EVENTOS[e.id] || e.portada || (e.pdfs[0] ? miniaturaDrive(e.pdfs[0].id) : ""); }
/* Si la portada cargada no abre (por ejemplo una foto de WordPress que ya no
   está), se cae a las del PDF, una por una (data-alt, separadas por espacio);
   si ninguna abre, queda la tapa con la marca. */
function portadaEventoFallo(img) {
    const alts = (img.getAttribute("data-alt") || "").split(" ").filter(Boolean);
    const sig = alts.shift();
    img.setAttribute("data-alt", alts.join(" "));
    if (sig) { img.src = sig; return; }
    img.onerror = null;
    img.outerHTML = TAPA_SIN_PORTADA;
}
/* Evento sin portada (22/12/2026: las academias protegidas se cargan sin foto, para no mostrar chicos). */
const TAPA_SIN_PORTADA = '<span class="ev-portada ev-sin-portada" aria-hidden="true"><b>TRELEW FLASH</b><span>📸 Ver las fotos</span></span>';
/* Sin referrer: Google corta a ratos (429) las portadas de Drive según la página que las pide. */
function imagenEvento(e, alternativas) {
    const src = portadaEvento(e);
    if (!src) return TAPA_SIN_PORTADA;
    return '<img class="ev-portada" loading="lazy" alt="" referrerpolicy="no-referrer" src="' + escHtml(src) + '" data-alt="' + escHtml(alternativas || "") + '" onerror="portadaEventoFallo(this)">';
}

/* Eventos con galería propia (galeria/): se ven en la lista como cualquier otro,
   pero la tarjeta abre la galería en vez del PDF. No salen de la hoja. */
const EVENTOS_GALERIA = [{
    galeria: "galeria/compartir/sandra-halloween/",
    titulo: "Sandra Liberatti, Halloween",
    lugar: "Teatro Verdi",
    fecha: "2026-10-31",
    fechaTexto: "31 de octubre de 2026",
    etiquetas: ["Danzas"],
    portada: "galeria/eventos/sandra-halloween/portada-fab-3592.webp"
}];
/* Los eventos de la hoja que ya tienen galería abren la galería en vez del PDF.
   galeria/galerias.js lo arma publicar_galerias.py: { id del evento: dirección }.
   Si no carga, siguen abriendo el PDF. */
function galeriaDeEvento(id) { return (window.GALERIAS_EVENTOS || {})[id] || ""; }
/* ===== BUSCAR UN EVENTO (20/12/2026) =====
   Antes tenía que coincidir todo tal cual: «fotos escuela 762», «jardín N° 429» o «fotos de egresados» daban cero
   aunque el evento estuviera. Ahora no cuentan los signos, el «N°» ni las palabras de relleno, y un número se busca
   entero («escuela 5» no trae la 53); si no hay ninguno, como comienzo («71» mientras escribe 712). */
const RELLENO_BUSQUEDA = ["foto", "fotos", "fotografia", "fotografias", "de", "del", "la", "las", "el", "los", "en", "y", "a", "al",
    "mi", "n", "no", "nro", "num", "numero"];
function textoBuscable(t) { return " " + normalizarTexto(t).replace(/[^a-z0-9]+/g, " ").trim() + " "; }
function palabrasBuscadas(texto) {
    return textoBuscable(texto).replace(/ (n|nro|num|numero)(\d)/g, " $2").trim().split(" ").filter(p => p && RELLENO_BUSQUEDA.indexOf(p) === -1);
}
const esNumeroBuscado = p => /^\d+$/.test(p);
function buscarEnEventos(lista, texto) {
    const palabras = palabrasBuscadas(texto);
    if (!palabras.length) return lista;
    for (const forma of [p => " " + p + " ", p => " " + p, p => p]) {
        const r = lista.filter(e => palabras.every(p => e.buscar.indexOf(esNumeroBuscado(p) ? forma(p) : p) !== -1));
        if (r.length || !palabras.some(esNumeroBuscado)) return r;
    }
    return [];
}
/* Cuántas letras hay que cambiar para pasar de una palabra a la otra (hasta «tope»). */
function distanciaPalabras(a, b, tope) {
    if (Math.abs(a.length - b.length) > tope) return tope + 1;
    let fila = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
        const nueva = [i];
        for (let j = 1; j <= b.length; j++) {
            nueva[j] = Math.min(fila[j] + 1, nueva[j - 1] + 1, fila[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        }
        fila = nueva;
    }
    return fila[b.length];
}
/* Cuando no hay ninguno: los que coinciden en el número, o en palabras casi iguales («briset» por «Brisé»). Un número
   que no está no se cambia por otro: sería mostrar otra escuela. */
function eventosParecidos(texto) {
    const palabras = palabrasBuscadas(texto), numeros = palabras.filter(p => esNumeroBuscado(p) && p.length < 5);
    const largas = palabras.filter(p => !esNumeroBuscado(p) && p.length > 3);
    const comunes = ["escuela", "colegio", "jardin", "acto", "academico", "egresados", "turno", "teatro", "trelew", "diciembre", "danza", "danzas", "academia", "instituto"];
    const propias = largas.filter(p => comunes.indexOf(p) === -1);
    if (!numeros.length && !propias.length) return [];
    return todosLosEventos().map(e => {
        if (!numeros.every(p => e.buscar.indexOf(" " + p + " ") !== -1)) return null;
        const suyas = e.buscar.trim().split(" ");
        const puntos = p => e.buscar.indexOf(p) !== -1 ? 2
            : suyas.some(s => s.length > 3 && distanciaPalabras(p, s, p.length > 7 ? 2 : 1) <= (p.length > 7 ? 2 : 1)) ? 1 : 0;
        const deLasPropias = propias.reduce((n, p) => n + puntos(p), 0);
        if (!numeros.length && !deLasPropias) return null;
        return { e, n: deLasPropias * 10 + largas.reduce((n, p) => n + puntos(p), 0) };
    }).filter(Boolean).sort((a, b) => b.n - a.n || String(b.e.fecha || "").localeCompare(String(a.e.fecha || "")))
      .slice(0, 6).map(x => x.e);
}
function todosLosEventos() {
    EVENTOS_GALERIA.forEach(e => { if (!e.buscar) e.buscar = textoBuscable([e.titulo, e.lugar, e.fechaTexto].concat(e.etiquetas).join(" ")); });
    return EVENTOS_GALERIA.concat(listaEventos || []);
}
function eventosFiltrados() {
    const etiqueta = normalizarTexto(filtroEventos.etiqueta);
    return buscarEnEventos(todosLosEventos().filter(e =>
        (!etiqueta || e.etiquetas.some(t => normalizarTexto(t) === etiqueta)) &&
        enCategoriaEventos(e, filtroEventos.categoria)), filtroEventos.texto);
}

/* Lo que buscan y no está (20/12/2026): se anota en la pestaña «Busquedas» de nuestra hoja, sin decir quién fue, para
   saber qué escuela falta o cómo la escriben. Espera a que dejen de escribir y va una vez por visita. A Google va solo
   que pasó, sin el texto: a veces escriben el apellido del chico. Mails y teléfonos no se anotan. */
let timerSinResultado = null;
const sinResultadoAnotados = new Set();
function anotarBusquedaSinResultado(texto, parecidos) {
    clearTimeout(timerSinResultado);
    const t = String(texto || "").replace(/\s+/g, " ").trim().slice(0, 60);
    const k = textoBuscable(t).trim();
    if (k.length < 3 || /@/.test(t) || /\d{6}/.test(t.replace(/[\s.-]/g, "")) || sinResultadoAnotados.has(k)) return;
    timerSinResultado = setTimeout(() => {
        sinResultadoAnotados.add(k);
        medir("busqueda_sin_resultado", { parecidos: parecidos });
        try { if (localStorage.getItem("tf_no_medir") === "1") return; } catch (e) {}
        if (!PEDIDOS_URL) return;
        try {
            const cuerpo = JSON.stringify({ accion: "busquedaSinResultado", texto: t, parecidos: parecidos });
            if (!(navigator.sendBeacon && navigator.sendBeacon(PEDIDOS_URL, cuerpo))) {
                fetch(PEDIDOS_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: cuerpo, keepalive: true }).catch(() => {});
            }
        } catch (e) {}
    }, 2000);
}
function avisoSinResultado(texto, parecidos) {
    const t = escHtml(texto.trim());
    // Sin parecidos, justo abajo queda «¿No encontrás tu evento?» con su botón: no hace falta otro link.
    return '<p class="ev-vacio">No encontramos «' + t + '». ' + (parecidos
        ? '¿Será alguno de estos? Si no, <a href="https://wa.me/' + TELEFONO_WA + '?text=' +
          encodeURIComponent("Hola! Busco las fotos de «" + texto.trim() + "» y no las encuentro en la página.") +
          '" target="_blank" rel="noopener">preguntanos por WhatsApp</a>.'
        : 'Probá con menos palabras, con el número de la escuela o con el mes.') + '</p>';
}

function tarjetaEvento(e) {
    const destinoGaleria = e.galeria || galeriaDeEvento(e.id);
    if (destinoGaleria) {
        return '<a class="ev-card" href="' + escHtml(destinoGaleria) + '" style="text-decoration:none;display:block">' +
            imagenEvento(e) +
            '<span class="ev-cuerpo"><span class="ev-tit">' + escHtml(e.titulo) + '</span>' +
            '<span class="ev-fecha" style="display:block">' + escHtml([e.fechaTexto, e.lugar].filter(Boolean).join(" · ")) + '</span>' +
            '<span class="ev-tags">' + e.etiquetas.map(t => '<span class="ev-tag">' + escHtml(t) + '</span>').join("") +
            '<span class="ev-tag">Galería</span></span></span></a>';
    }
    const id = e.pdfs[0].id;
    const alt = (e.portada ? miniaturaDrive(id) + " " : "") + miniaturaDrive2(id);
    return '<button type="button" class="ev-card" data-id="' + escHtml(e.id) + '" onclick="abrirEvento(this.dataset.id)">' +
        imagenEvento(e, alt) +
        '<span class="ev-cuerpo"><span class="ev-tit">' + escHtml(e.titulo) + '</span>' +
        (e.fechaTexto ? '<span class="ev-fecha" style="display:block">' + escHtml(e.fechaTexto) + '</span>' : "") +
        (e.etiquetas.length || galeriaDeEvento(e.id) ? '<span class="ev-tags">' +
            e.etiquetas.slice(0, 3).map(t => '<span class="ev-tag">' + escHtml(t) + '</span>').join("") +
            (galeriaDeEvento(e.id) ? '<span class="ev-tag">Galería</span>' : "") + '</span>' : "") +
        '</span></button>';
}

function pintarEventos() {
    const lista = document.getElementById("ev-lista");
    const resumen = document.getElementById("ev-resumen");
    const mas = document.getElementById("ev-mas");
    if (!lista) return;
    document.getElementById("ev-limpiar").classList.toggle("oculto", !filtroEventos.texto);
    pintarChipsEventos();
    mas.classList.add("oculto");
    clearTimeout(timerSinResultado);
    if (!listaEventos) {
        resumen.innerText = "";
        lista.innerHTML = estadoEventos === "error"
            ? '<p class="ev-vacio">No pudimos cargar los eventos. Revisá la conexión y ' +
              '<button type="button" class="chip-filtro" onclick="cargarEventos()">↻ probá de nuevo</button></p>'
            : '<p class="ev-vacio">⏳ Buscando eventos…</p>';
        return;
    }
    const encontrados = eventosFiltrados().sort((a, b) =>
        String(b.fecha || "").localeCompare(String(a.fecha || ""))
    );
    const filtrando = filtroEventos.texto || filtroEventos.etiqueta || filtroEventos.categoria;
    const cat = categoriaEventos(filtroEventos.categoria);
    const n = encontrados.length;
    resumen.innerText = !filtrando
        ? n + (n === 1 ? " evento publicado" : " eventos publicados") + ", los más nuevos primero."
        : n ? n + (n === 1 ? " evento" : " eventos") +
              (filtroEventos.texto ? " para «" + filtroEventos.texto.trim() + "»" : "") +
              (cat ? " en " + cat.nombre : "") +
              (filtroEventos.etiqueta ? " en " + filtroEventos.etiqueta : "") + "."
            : "";
    // Solo si no está en ningún lado; con un filtro puesto, el filtro puede ser lo que lo esconde.
    if (!n && filtroEventos.texto.trim() && !buscarEnEventos(todosLosEventos(), filtroEventos.texto).length) {
        const parecidos = eventosParecidos(filtroEventos.texto);
        lista.innerHTML = avisoSinResultado(filtroEventos.texto, parecidos.length) + parecidos.map(tarjetaEvento).join("");
        if (estadoEventos === "listo") anotarBusquedaSinResultado(filtroEventos.texto, parecidos.length);
        return;
    }
    if (!n) {
        lista.innerHTML = '<p class="ev-vacio">' + (filtrando
            ? "No encontramos eventos con eso. Probá con menos palabras, con el número de la escuela o con el mes."
            : "Todavía no hay eventos publicados.") + '</p>';
        return;
    }
    lista.innerHTML = encontrados.slice(0, eventosVisibles).map(tarjetaEvento).join("");
    mas.classList.toggle("oculto", n <= eventosVisibles);
    if (alturaPorRecuperar) {
        const y = alturaPorRecuperar;
        alturaPorRecuperar = 0;
        setTimeout(() => window.scrollTo(0, y), 0);
    }
}

/* Fila de filtros activos: la categoría de «Explorar» y la etiqueta que se
   tocó en un evento, cada una con su ✕. Sin filtros queda vacía (antes acá
   iban siempre las 8 etiquetas más usadas; ahora eso lo hace «Explorar»). */
function pintarChipsEventos() {
    const cont = document.getElementById("ev-etiquetas");
    const cat = categoriaEventos(filtroEventos.categoria);
    const chips = [];
    if (cat) chips.push('<button type="button" class="chip-filtro activo" data-quitar="categoria" aria-label="Quitar ' +
        escHtml(cat.nombre) + '">' + cat.emoji + " " + escHtml(cat.nombre) + '<span class="chip-x" aria-hidden="true">✕</span></button>');
    if (filtroEventos.etiqueta) chips.push('<button type="button" class="chip-filtro activo" data-quitar="etiqueta" aria-label="Quitar ' +
        escHtml(filtroEventos.etiqueta) + '">' + escHtml(filtroEventos.etiqueta) + '<span class="chip-x" aria-hidden="true">✕</span></button>');
    cont.innerHTML = chips.join("");
    cont.querySelectorAll("button").forEach(b => b.onclick = () => {
        filtroEventos[b.dataset.quitar] = "";
        eventosVisibles = EVENTOS_POR_PAGINA;
        pintarEventos();
    });
    pintarCategoriasEventos();
}

/* ===== EXPLORAR =====
   Categorías fijas para recorrer los eventos sin saber el nombre. Las etiquetas
   de la hoja no alcanzan (están cargadas a medias y a veces mal), así que cada
   categoría junta: palabras del título o del lugar (al principio de una palabra,
   sin tildes; son pedazos de expresión regular) y etiquetas exactas de la hoja
   (en minúscula y sin tildes). Las que no tienen ningún evento no se muestran.
   «?ver=eventos&explorar=<id>» llega con la categoría elegida. */
const CATEGORIAS_EVENTOS = [
    { id: "egresados",  emoji: "🎓", nombre: "Egresados",   palabras: ["egresad", "graduad", "colacion"], etiquetas: ["egresados", "graduados"] },
    { id: "actos",      emoji: "🏫", nombre: "Actos",       palabras: ["actos?\\b", "jura\\b"], etiquetas: ["acto academico", "acto central", "acto", "fechas patrias"] },
    { id: "diplomas",   emoji: "📜", nombre: "Diplomas",    palabras: ["diploma", "colacion", "matricula"] },
    { id: "comuniones", emoji: "🕊️", nombre: "Comuniones",  palabras: ["comunion", "confirmacion", "bautismo", "biblia", "misa\\b"], etiquetas: ["comunion", "misa"] },
    { id: "abogacia",   emoji: "⚖️", nombre: "Abogacía",    palabras: ["abogad", "abogacia"] },
    { id: "danzas",     emoji: "💃", nombre: "Danzas",      palabras: ["danza", "ballet", "baile", "dance", "flamenco"], etiquetas: ["danzas", "danzas espanolas", "flamenco"] },
    { id: "folklore",   emoji: "🪕", nombre: "Folklore",    palabras: ["folkl", "folcl", "folckl", "tradicion"], etiquetas: ["folklore", "tradicion", "pena"] },
    { id: "fechas-patrias", emoji: '<span class="ev-bandera"></span>', nombre: "Fechas patrias", palabras: ["25 de mayo", "9 de julio", "bandera", "independencia", "san martin"], etiquetas: ["fechas patrias"] },
    { id: "jardines",   emoji: "🧸", nombre: "Jardines",    palabras: ["jardin"], etiquetas: ["jardin de infantes"] },
    { id: "escuelas",   emoji: "🎒", nombre: "Escuelas",    palabras: ["escuela"], etiquetas: ["escuela primaria", "escuela secundaria"] },
    { id: "galas",      emoji: "🎭", nombre: "Galas y muestras", palabras: ["gala\\b", "muestra"], etiquetas: ["gala", "muestra", "artistico"] },
    { id: "musica",     emoji: "🎤", nombre: "Música",      palabras: ["concierto", "coro\\b", "orquesta", "cantante"], etiquetas: ["cantantes", "concierto"] },
    { id: "acrobacia",  emoji: "🤸", nombre: "Acrobacia y telas", palabras: ["acrobac", "telas\\b"], etiquetas: ["acrobacias", "destrezas"] },
    { id: "fiestas",    emoji: "🎉", nombre: "Fiestas y aniversarios", palabras: ["fiesta", "aniversario"], etiquetas: ["fiesta", "aniversarios"] }
];
CATEGORIAS_EVENTOS.forEach(c => {
    c.re = new RegExp("(^|[^a-z0-9])(" + c.palabras.join("|") + ")");
    c.etiquetas = c.etiquetas || [];
});
function categoriaEventos(id) { return id ? CATEGORIAS_EVENTOS.find(c => c.id === id) || null : null; }
/* Las categorías de cada evento se calculan una vez y quedan guardadas en él. */
function categoriasDeEvento(e) {
    if (!e._cats) {
        const texto = normalizarTexto((e.titulo || "") + " " + (e.lugar || ""));
        const tags = (e.etiquetas || []).map(t => normalizarTexto(t).trim());
        e._cats = CATEGORIAS_EVENTOS.filter(c => c.re.test(texto) || c.etiquetas.some(t => tags.indexOf(t) !== -1))
                                    .map(c => c.id);
    }
    return e._cats;
}
function enCategoriaEventos(e, id) { return !id || categoriasDeEvento(e).indexOf(id) !== -1; }

function pintarCategoriasEventos() {
    const panel = document.getElementById("ev-categorias");
    if (!panel || panel.classList.contains("oculto")) return;
    const sel = filtroEventos.categoria;
    const cuenta = {};
    EVENTOS_GALERIA.concat(listaEventos || [])
        .forEach(e => categoriasDeEvento(e).forEach(id => { cuenta[id] = (cuenta[id] || 0) + 1; }));
    const cats = CATEGORIAS_EVENTOS.filter(c => cuenta[c.id] || c.id === sel);
    panel.innerHTML = '<p class="ev-cat-tit">¿Qué tipo de evento buscás?</p>' + (listaEventos
        ? cats.map(c => {
            const n = cuenta[c.id] || 0;
            return '<button type="button" class="ev-cat' + (c.id === sel ? " activo" : "") + '" data-cat="' + c.id + '"' +
                ' aria-pressed="' + (c.id === sel) + '"><span class="ev-cat-emoji" aria-hidden="true">' + c.emoji + '</span>' +
                '<span><span class="ev-cat-nom">' + escHtml(c.nombre) + '</span>' +
                '<span class="ev-cat-n">' + n + (n === 1 ? " evento" : " eventos") + '</span></span></button>';
        }).join("")
        : '<p class="ev-cat-tit" style="font-weight:normal">⏳ Cargando los eventos…</p>');
    panel.querySelectorAll("[data-cat]").forEach(b => b.onclick = () => elegirCategoriaEventos(b.dataset.cat));
}
function alternarExplorarEventos(abrir) {
    const panel = document.getElementById("ev-categorias");
    const boton = document.getElementById("ev-explorar");
    abrir = (typeof abrir === "boolean") ? abrir : panel.classList.contains("oculto");
    panel.classList.toggle("oculto", !abrir);
    boton.setAttribute("aria-expanded", String(abrir));
    if (abrir) { pintarCategoriasEventos(); medir("explorar_eventos", {}); }
}
function elegirCategoriaEventos(id) {
    filtroEventos.categoria = (id && id !== filtroEventos.categoria) ? id : "";
    eventosVisibles = EVENTOS_POR_PAGINA;
    if (filtroEventos.categoria) medir("explorar_categoria", { categoria: filtroEventos.categoria });
    alternarExplorarEventos(false);
    pintarEventos();
    // En el celular el panel ocupaba media pantalla: se sube hasta los resultados.
    const res = document.getElementById("ev-resumen");
    if (res && res.getBoundingClientRect().top < 0) res.scrollIntoView({ block: "start" });
}

function filtrarEventosPorEtiqueta(t) {
    filtroEventos.etiqueta = (t && t !== filtroEventos.etiqueta) ? t : "";
    eventosVisibles = EVENTOS_POR_PAGINA;
    if (document.getElementById("p-eventos").classList.contains("oculto")) mostrar("p-eventos");
    pintarEventos();
}
function alBuscarEventos() {
    clearTimeout(timerBuscarEventos);
    timerBuscarEventos = setTimeout(() => {
        filtroEventos.texto = document.getElementById("ev-buscar").value;
        eventosVisibles = EVENTOS_POR_PAGINA;
        pintarEventos();
    }, 150);
}
function limpiarBusquedaEventos() {
    const input = document.getElementById("ev-buscar");
    input.value = "";
    filtroEventos.texto = "";
    eventosVisibles = EVENTOS_POR_PAGINA;
    pintarEventos();
    input.focus();
}
function verMasEventos() {
    eventosVisibles += EVENTOS_POR_PAGINA;
    pintarEventos();
}

function abrirEventoPendiente() {
    if (!eventoPendiente) return;
    const id = eventoPendiente;
    eventoPendiente = "";
    if (listaEventos.some(e => e.id === id)) {
        medir("abrir_evento_compartido", { evento: id });
        abrirEvento(id, true);
    } else {
        avisoToast("Ese evento ya no está publicado. Buscalo en la lista o consultanos.", 5);
    }
}

function abrirEvento(id, desdeLink) {
    const e = (listaEventos || []).find(x => x.id === id);
    if (!e) return;
    const galeria = galeriaDeEvento(id);
    if (galeria) {
        medir("abrir_evento_galeria", { evento: id });
        // Desde un link compartido se reemplaza, para que «atrás» no vuelva a redirigir.
        if (desdeLink) location.replace(galeria); else location.href = galeria;
        return;
    }
    const lista = document.getElementById("p-eventos");
    if (!lista.classList.contains("oculto")) scrollListaEventos = window.scrollY;
    eventoAbierto = e;
    document.getElementById("evv-titulo").innerText = e.titulo;
    document.getElementById("evv-meta").innerText = [e.fechaTexto, e.lugar].filter(Boolean).join(" · ");
    const tags = document.getElementById("evv-etiquetas");
    tags.innerHTML = e.etiquetas.map(t => '<button type="button" class="chip-filtro" data-t="' + escHtml(t) + '">' +
        escHtml(t) + '</button>').join("");
    tags.querySelectorAll("button").forEach(b => b.onclick = () => {
        cerrarVisorEvento();
        filtroEventos.texto = "";
        document.getElementById("ev-buscar").value = "";
        filtroEventos.etiqueta = "";
        filtrarEventosPorEtiqueta(b.dataset.t);
    });
    const desc = document.getElementById("evv-desc");
    desc.innerText = e.descripcion || "";
    desc.classList.toggle("oculto", !e.descripcion);
    const partes = document.getElementById("evv-partes");
    partes.classList.toggle("oculto", e.pdfs.length < 2);
    partes.innerHTML = e.pdfs.length < 2 ? "" : e.pdfs.map((p, i) =>
        '<button type="button" class="chip-filtro" data-i="' + i + '">' + escHtml(p.rotulo || "Parte " + (i + 1)) + '</button>').join("");
    partes.querySelectorAll("button").forEach(b => b.onclick = () => elegirParteEvento(Number(b.dataset.i)));
    document.getElementById("evv-numeros").value = "";
    elegirParteEvento(0);
    pintarRelacionados(e);
    mostrar("p-evento-ver");
    medir("ver_evento", { evento: e.id, partes: e.pdfs.length });
}

function elegirParteEvento(i) {
    const e = eventoAbierto;
    if (!e || !e.pdfs[i]) return;
    parteEvento = i;
    const pdf = e.pdfs[i];
    document.getElementById("evv-visor").src = "https://drive.google.com/file/d/" + pdf.id + "/preview";
    document.getElementById("evv-abrir").href = "https://drive.google.com/file/d/" + pdf.id + "/view";
    document.querySelectorAll("#evv-partes button").forEach(b => b.classList.toggle("activo", Number(b.dataset.i) === i));
    actualizarWaEvento();
}
function rotuloParteEvento() {
    const e = eventoAbierto;
    return e && e.pdfs.length > 1 ? (e.pdfs[parteEvento].rotulo || "Parte " + (parteEvento + 1)) : "";
}
/* El mensaje de WhatsApp se rearma con cada número que el cliente escribe. */
function actualizarWaEvento() {
    const e = eventoAbierto;
    if (!e) return;
    const rotulo = rotuloParteEvento();
    const fecha = fechaCortaEvento(e.fecha);
    const numeros = document.getElementById("evv-numeros").value.trim();
    const msg = "¡Hola Trelewflash! Quiero fotos del evento «" + e.titulo + "»" +
        (fecha ? " (" + fecha + ")" : "") + (rotulo ? " — " + rotulo : "") + ".\n\nNúmeros de las fotos:\n" + numeros;
    document.getElementById("evv-wa").href = "https://wa.me/" + TELEFONO_WA + "?text=" + encodeURIComponent(msg);
}
function medirPedidoEvento() {
    if (eventoAbierto) medir("pedir_fotos_evento", { evento: eventoAbierto.id, parte: parteEvento + 1 });
}
/* Registra en la hoja los números que el cliente anotó, además del WhatsApp.
   Sin números no hay nada que registrar y el enlace funciona como siempre. Con
   números hacen falta nombre y teléfono: si faltan se piden y se retoma. El
   registro es "disparar y olvidar" a propósito: si el backend falla, el pedido
   igual llega por WhatsApp, que es lo que el cliente espera. */
function pedirFotosEvento(ev) {
    medirPedidoEvento();
    const numeros = document.getElementById("evv-numeros").value.trim();
    if (!eventoAbierto || !numeros) return;
    flujo = "eventos";
    if (!datosClienteListos()) {
        if (ev) ev.preventDefault();
        conDatosCliente(function () {
            registrarPedidoEvento(numeros);
            window.open(document.getElementById("evv-wa").href, "_blank");
        });
        return;
    }
    registrarPedidoEvento(numeros);
}
function registrarPedidoEvento(numeros) {
    if (!PEDIDOS_URL || !eventoAbierto) return;
    try {
        fetch(PEDIDOS_URL, {
            method: "POST", mode: "no-cors", keepalive: true,
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify({
                accion: "pedidoEvento", version: APP_VERSION,
                evento: { id: eventoAbierto.id, titulo: eventoAbierto.titulo, parte: rotuloParteEvento() },
                origen: window.origenDelPedido ? origenDelPedido() : undefined,
                cliente: cliente, numeros: numeros
            })
        }).catch(function () {});
    } catch (e) { /* el WhatsApp sale igual */ }
}

/* «Quizás te interese ver…»: los que comparten más etiquetas y, entre esos,
   los más cercanos en fecha. */
function pintarRelacionados(e) {
    const cont = document.getElementById("evv-relacionados");
    const propias = e.etiquetas.map(normalizarTexto);
    const dist = x => Math.abs(new Date(x.fecha) - new Date(e.fecha)) || 0;
    const otros = (listaEventos || []).filter(x => x.id !== e.id).map(x => ({
        ev: x, comunes: x.etiquetas.filter(t => propias.indexOf(normalizarTexto(t)) !== -1).length
    })).filter(o => o.comunes > 0 || !propias.length)
      .sort((a, b) => (b.comunes - a.comunes) || (dist(a.ev) - dist(b.ev)))
      .slice(0, 3).map(o => o.ev);
    cont.className = otros.length ? "ev-relacionados" : "oculto";
    cont.innerHTML = otros.length
        ? '<h3>Quizás te interese ver…</h3><div class="ev-grid">' + otros.map(tarjetaEvento).join("") + '</div>'
        : "";
}

/* Al salir del evento se apaga el visor: un visor de Drive abierto de fondo
   sigue gastando memoria y datos del celular. */
function cerrarVisorEvento() {
    const f = document.getElementById("evv-visor");
    if (f && f.src) f.src = "about:blank";
}
/* Los tres eventos más recientes, en el carrusel de la portada. Se combinan
   los publicados desde la hoja con las galerías independientes y se ordenan
   por fecha, para que estas últimas también puedan aparecer acá. Van AL FINAL
   del carrusel: llegan unos segundos después de que la portada ya está andando. */
const EVENTOS_EN_CARRUSEL = 3;
let eventosEnCarrusel = false;
/* Con la copia guardada la lista puede llegar mientras la página todavía se
   está armando (link directo a ?ver=eventos), antes que el carrusel: en ese
   caso los suma initNov cuando arranca. */
let carruselIniciado = false;
function sumarEventosAlCarrusel() {
    if (!carruselIniciado || eventosEnCarrusel || !listaEventos) return;
    eventosEnCarrusel = true;
    /* Las portadas subidas a assets/eventos/ pueden tener versión vertical para
       el celular con el mismo nombre terminado en "-vertical.jpg". */
    const galerias = EVENTOS_GALERIA.map(e => Object.assign({}, e, {
        fecha: e.fecha || String(e.fechaTexto || "").split("/").reverse().join("-")
    }));
    const recientes = galerias.concat(listaEventos.filter(portadaEvento)).sort(   // sin portada no van al carrusel
        (a, b) =>
        String(b.fecha || "").localeCompare(String(a.fecha || ""))
    ).slice(0, EVENTOS_EN_CARRUSEL);
    recientes.forEach(e => {
        const esGaleria = !!e.galeria;
        const portada = esGaleria ? e.portada : portadaEvento(e);
        NOVEDADES.push({
            img: portada,
            imgFallback: esGaleria ? portada : (e.pdfs[0] ? miniaturaDrive(e.pdfs[0].id) : e.portada),
            emoji: "📸",
            imgVertical: !esGaleria && /\/assets\/eventos\/[^\/]+\.jpg$/.test(e.portada || "")
                ? e.portada.replace(/\.jpg$/, "-vertical.jpg") : undefined,
            titulo: e.titulo, color: "linear-gradient(135deg,#1f2937,#4a4a00)", ajuste: "cubrir",
            accion: esGaleria ? "galeria" : "evento", evento: e.id, galeria: e.galeria,
            cta: "Ver las fotos ➜"
        });
    });
    const actual = novIdx;
    renderNovedades();
    novIdx = actual; aplicarNov();
    reiniciarAutoNov();
}

function volverAEventos() {
    cerrarVisorEvento();
    mostrar("p-eventos");
    pintarEventos();
    window.scrollTo(0, scrollListaEventos);
}
function buscarOtrosEventos() {
    cerrarVisorEvento();
    filtroEventos = { texto: "", etiqueta: "", categoria: "" };
    eventosVisibles = EVENTOS_POR_PAGINA;
    const input = document.getElementById("ev-buscar");
    input.value = "";
    mostrar("p-eventos");
    pintarEventos();
    input.focus();
}

/* =========================================================
   6) EVENTOS SOCIALES · CONSULTA (plan B)
   Para quien no encuentra su evento en la galería.
   ========================================================= */
function abrirEventoForm(key) {
    eventoActual = key;
    const cfg = EVENTOS[key];
    document.getElementById("titulo-evento").innerText = cfg.titulo;
    document.getElementById("error-evento").classList.add("oculto");
    document.getElementById("evento-campos").innerHTML = cfg.campos.map(c => {
        if (c.tipo === "select") {
            return '<div class="campo"><label>' + c.label + '</label><select id="ev-' + c.id + '">' +
                   c.opciones.map(o => "<option>" + o + "</option>").join("") + "</select></div>";
        } else if (c.tipo === "textarea") {
            return '<div class="campo"><label>' + c.label + '</label><textarea id="ev-' + c.id + '" rows="3" placeholder="' + (c.ph || "") + '"></textarea></div>';
        } else {
            return '<div class="campo"><label>' + c.label + '</label><input id="ev-' + c.id + '" type="' + c.tipo + '" placeholder="' + (c.ph || "") + '"></div>';
        }
    }).join("");
    mostrar("p-evento-form");
}
function enviarConsultaEvento() {
    const cfg = EVENTOS[eventoActual];
    /* A esta pantalla se puede llegar por un enlace compartido (?ver=eventos),
       que entra derecho sin pasar por el formulario de datos. Sin esta puerta
       el mensaje salía con "Cliente:" y "WhatsApp:" vacíos y del otro lado no
       había a quién contestarle. */
    flujo = "eventos";
    if (!conDatosCliente(enviarConsultaEvento)) return;
    const datos = [];
    cfg.campos.forEach(c => {
        const val = document.getElementById("ev-" + c.id).value.trim();
        if (val) datos.push({ label: c.label, val: val });
    });
    if (datos.length === 0) { document.getElementById("error-evento").classList.remove("oculto"); return; }
    document.getElementById("error-evento").classList.add("oculto");

    let msg = "¡Hola Trelewflash! Busco fotos de un evento social:\n\n";
    msg += "Cliente: " + cliente.nombre + "\nWhatsApp: " + cliente.telefono + "\n";
    if (cliente.email) msg += "Email: " + cliente.email + "\n";
    msg += "\nTipo de evento: " + cfg.titulo + "\n";
    datos.forEach(d => { msg += "- " + d.label + ": " + d.val + "\n"; });
    msg += "\n¿Me ayudan a encontrar mis fotos? ¡Gracias!";
    window.open("https://wa.me/" + TELEFONO_WA + "?text=" + encodeURIComponent(msg), "_blank");
}

/* =========================================================
   7) ADJUNTOS (reutilizable)
   ========================================================= */
/* Las fotos del cliente se reescalan antes de viajar al backend: una foto de
   celular pesa 4-8 MB y en base64 un 33% más, así que con 4 o 5 el POST fallaba
   y el pedido quedaba sin registrar. 2000 px de lado mayor alcanza para imprimir
   hasta 15x21 a ~240 dpi y deja cada foto en ~600 KB. El original no se pierde:
   el cliente igual manda sus fotos por WhatsApp. */
const MAX_LADO_FOTO = 2000;
const CALIDAD_FOTO = 0.85;
const MAX_FOTOS_ITEM = 20;
/* Tope del POST al backend. Apps Script acepta bastante más, pero un celular
   puede quedarse sin memoria armando el JSON. Ver enviarPedido(). */
const MAX_POST_MB = 18;

/* Resolución que necesita cada medida impresa. Se calcula desde los centímetros
   del nombre de la variante ("20x30 cm" → 30 cm → 2835 px a 240 dpi), así que
   si mañana agregás una medida al catálogo, se ajusta sola.
   Con el piso de 2000 px: 10x15 = 338 dpi, 13x18 = 282, 15x21 = 242. */
const DPI_OBJETIVO = 240;
const MAX_LADO_FOTO_TOPE = 4000;   // techo: más que esto pesa de más y no se nota
function ladoParaMedida(texto) {
    const m = String(texto || "").match(/(\d+)\s*[xX×]\s*(\d+)/);
    if (!m) return MAX_LADO_FOTO;
    const cm = Math.max(parseInt(m[1], 10), parseInt(m[2], 10));
    if (!cm) return MAX_LADO_FOTO;
    return limitar(Math.ceil(cm / 2.54 * DPI_OBJETIVO), MAX_LADO_FOTO, MAX_LADO_FOTO_TOPE);
}

/* Reescala y recomprime una foto. Ante cualquier problema devuelve el archivo
   tal cual vino: comprimir es una optimización, nunca un motivo para perder
   el adjunto.
   Guarda el File original y las medidas para poder rehacerla en más resolución
   si después el cliente elige una ampliación (ver asegurarResolucion). */
function comprimirFoto(file, maxLado) {
    const tope = maxLado || MAX_LADO_FOTO;
    return new Promise(resolve => {
        const r = new FileReader();
        r.onerror = () => resolve(null);
        r.onload = e => {
            const original = e.target.result;
            const salida = (url, lado, ladoOriginal) => resolve({
                name: file.name, url: url, file: file,
                lado: lado || 0, ladoOriginal: ladoOriginal || lado || 0
            });
            const img = new Image();
            img.onerror = () => salida(original);
            img.onload = () => {
                const lado = Math.max(img.naturalWidth, img.naturalHeight);
                try {
                    if (!lado) return salida(original);
                    const esc = Math.min(1, tope / lado);
                    const cv = document.createElement("canvas");
                    cv.width = Math.round(img.naturalWidth * esc);
                    cv.height = Math.round(img.naturalHeight * esc);
                    const ctx = cv.getContext("2d");
                    /* El JPEG no tiene transparencia: sin este relleno, un PNG
                       transparente saldría con fondo negro. Blanco = el papel. */
                    ctx.fillStyle = "#ffffff";
                    ctx.fillRect(0, 0, cv.width, cv.height);
                    ctx.drawImage(img, 0, 0, cv.width, cv.height);
                    const chica = cv.toDataURL("image/jpeg", CALIDAD_FOTO);
                    /* Una foto ya chica puede engordar al recomprimirla: en ese caso gana el original. */
                    if (chica.length < original.length) salida(chica, Math.max(cv.width, cv.height), lado);
                    else salida(original, lado, lado);
                } catch (err) { salida(original, lado, lado); }
            };
            img.src = original;
        };
        r.readAsDataURL(file);
    });
}

/* Sube la resolución de los adjuntos cuando la medida elegida lo pide (una 30x40
   necesita más píxeles que una 10x15). Rehace la foto desde el archivo original,
   así que solo aplica a las que no fueron recortadas a mano. */
async function asegurarResolucion(fotos, ladoNecesario, contId, tipo) {
    const pendientes = fotos.filter(f =>
        f && f.file && !f.recortada && f.lado < ladoNecesario && f.ladoOriginal > f.lado);
    if (!pendientes.length) return;

    const cont = contId ? document.getElementById(contId) : null;
    if (cont) cont.innerHTML = '<div class="nota-info" style="flex-basis:100%;">⏳ Preparando ' +
                               pendientes.length + ' foto(s) en alta calidad para la ampliación…</div>';
    adjuntosEnProceso++;
    try {
        for (const f of pendientes) {
            const nueva = await comprimirFoto(f.file, ladoNecesario);
            if (nueva && nueva.lado > f.lado) { f.url = nueva.url; f.lado = nueva.lado; }
        }
    } finally {
        adjuntosEnProceso--;
    }
    if (cont) renderThumbs(contId, fotos, tipo);
}

/* ── Que las fotos entren en el POST ──
   Las imágenes viajan como data URL, o sea texto: su largo ES lo que va a pesar
   el pedido. Si no entran, enviarPedido() las descarta TODAS y el pedido queda
   sin carpeta de Drive; antes de llegar a eso conviene bajarles la resolución,
   que es una pérdida mucho menor. 30 fotos de 2000 px no entran; las mismas a
   1500 px sí, y a esa medida una 15x21 sigue imprimiendo bien. */
const TOPE_FOTOS_PEDIDO = Math.floor(MAX_POST_MB * 1024 * 1024 * 0.85);
function pesoFotos(fotos) { return (fotos || []).reduce((s, f) => s + ((f.url || "").length), 0); }
function pesoFotosCarrito() { return carrito.reduce((s, it) => s + pesoFotos(it.fotos), 0); }

/* Baja la resolución por escalones hasta que el conjunto entre en `disponible`.
   Rehace cada foto desde el archivo original, así que no se degrada dos veces:
   siempre se parte del mismo original, no de la versión ya achicada. */
async function ajustarFotosAlTope(fotos, disponible, contId, tipo) {
    if (pesoFotos(fotos) <= disponible) return true;
    const cont = contId ? document.getElementById(contId) : null;
    if (cont) cont.innerHTML = '<div class="nota-info" style="flex-basis:100%;">⏳ Preparando tus fotos ' +
                               'para que viajen con el pedido…</div>';
    adjuntosEnProceso++;
    try {
        for (const lado of [1600, 1400, 1200, 1000]) {
            for (const f of fotos) {
                /* Sin el archivo original no hay de dónde rehacerla, y una foto
                   recortada a mano perdería el recorte. */
                if (!f || !f.file || f.recortada || f.lado <= lado) continue;
                const nueva = await comprimirFoto(f.file, lado);
                if (nueva) { f.url = nueva.url; f.lado = nueva.lado; }
            }
            if (pesoFotos(fotos) <= disponible) break;
        }
    } finally {
        adjuntosEnProceso--;
    }
    if (cont) renderThumbs(contId, fotos, tipo);
    return pesoFotos(fotos) <= disponible;
}

/* Preparar 10 fotos lleva unos segundos: si el cliente toca "Agregar al carrito"
   mientras tanto, el ítem se guardaría sin ellas. Este contador lo evita. */
let adjuntosEnProceso = 0;
/* Fotos que no se pudieron leer: antes se salteaban sin decir nada. */
function avisarFotosFallidas(nombres) {
    if (!nombres.length) return;
    alert((nombres.length === 1 ? "No pudimos abrir esta foto y no se agregó:" : "No pudimos abrir estas fotos y no se agregaron:") +
          "\n\n" + nombres.join("\n") + "\n\nProbá con otra copia en JPG o mandánosla por WhatsApp.");
}
/* Para los diseñadores: además de leerse, el navegador tiene que poder
   dibujarla (un HEIC en la compu se lee pero sale vacío en el diseño). */
async function fotoParaDiseno(file, fallidas) {
    const f = await comprimirFoto(file, MAX_LADO_TAZA);
    if (f && f.lado) return f;
    fallidas.push(file.name);
    return null;
}
function adjuntosPendientes() {
    if (adjuntosEnProceso > 0) {
        alert("Esperá un momento: todavía estamos preparando tus fotos.");
        return true;
    }
    return false;
}

function adjuntarSim(ev) {
    leerAdjuntos(ev, adjuntosSim, "thumbs-sim", "sim", () => {
        /* Las que llegan con «retocar todas» marcado (y no a medias) vienen con retoque. */
        const chk = document.getElementById("chk-retoque");
        const todas = chk.checked && !chk.indeterminate;
        adjuntosSim.forEach(f => { if (f.retoque === undefined) f.retoque = todas; });
        sincronizarChkRetoque();
        renderThumbs("thumbs-sim", adjuntosSim, "sim");
        recalcularSim(); autoPlantillaCollage(); pintarAvisoCollage();
    });
}
/* ── Retoque por foto (26/11/2026) ──
   Antes era una sola casilla para toda la tanda: para retocar una foto sola había
   que agregarla aparte, y un cliente terminó armando dos pedidos. Ahora cada foto
   del revelado lleva su ✨ y la casilla grande es «retocar todas». Al agregar, las
   que tienen retoque van a su propio renglón del carrito. En collage el retoque es
   por diseño y sigue siendo la casilla sola. */
function simEsRevelado() { return !(grupoActual && grupoActual.esCollage); }
function sincronizarChkRetoque() {
    const chk = document.getElementById("chk-retoque");
    if (!simEsRevelado() || !adjuntosSim.length) { chk.indeterminate = false; return; }
    const n = adjuntosSim.filter(f => f.retoque).length;
    chk.checked = n === adjuntosSim.length;
    chk.indeterminate = n > 0 && n < adjuntosSim.length;
}
function cambioRetoqueTodas() {
    const chk = document.getElementById("chk-retoque");
    chk.indeterminate = false;
    if (simEsRevelado()) {
        adjuntosSim.forEach(f => { f.retoque = chk.checked; });
        renderThumbs("thumbs-sim", adjuntosSim, "sim");
    }
    recalcularSim();
}
function toggleRetoqueFoto(i) {
    const f = adjuntosSim[i]; if (!f) return;
    f.retoque = !f.retoque;
    sincronizarChkRetoque();
    renderThumbs("thumbs-sim", adjuntosSim, "sim");
    recalcularSim();
}
function adjuntarSouv(ev) { leerAdjuntos(ev, adjuntosSouv, "thumbs-souv", "souv", null); }
/* La promo lleva su propio tope: son 30 copias, más que el máximo por producto
   del resto de la tienda (ver agregarPromoAlCarrito). */
function adjuntarPromo(ev) {
    leerAdjuntos(ev, adjuntosPromo, "thumbs-promo", "promo", trasAdjuntarPromo, topeFotosPromo());
}
/* Toda foto recién subida vale una copia hasta que el cliente diga otra cosa. */
function trasAdjuntarPromo() {
    adjuntosPromo.forEach(f => { if (!f.copias) f.copias = 1; });
    renderThumbs("thumbs-promo", adjuntosPromo, "promo");
    actualizarPromo();
}
/* maxFotos: cuántas acepta ESTE destino. Sin él vale el máximo por producto. */
async function leerAdjuntos(ev, destino, contId, tipo, onDone, maxFotos) {
    const files = [...ev.target.files];
    ev.target.value = "";
    if (!files.length) return;

    const tope = maxFotos || MAX_FOTOS_ITEM;
    const lugar = tope - destino.length;
    if (lugar <= 0) {
        alert("Podés adjuntar hasta " + tope + " fotos acá.\n\n" +
              "Si necesitás más, agregá otro ítem al carrito o mandálas por WhatsApp.");
        return;
    }
    const aProcesar = files.slice(0, lugar);
    if (files.length > lugar) {
        alert("Se agregan las primeras " + lugar + " fotos (el máximo es " + tope + " acá).");
    }

    const cont = document.getElementById(contId);
    if (cont) cont.innerHTML = '<div class="nota-info" style="flex-basis:100%;">⏳ Preparando ' +
                               aProcesar.length + ' foto(s)…</div>';
    /* De a una: procesar 10 fotos grandes en paralelo satura la memoria del celular. */
    const fallidas = [];
    adjuntosEnProceso++;
    try {
        for (const file of aProcesar) {
            const f = await comprimirFoto(file);
            if (f) destino.push(f); else fallidas.push(file.name);
        }
    } finally {
        adjuntosEnProceso--;
    }
    renderThumbs(contId, destino, tipo);
    if (onDone) onDone();
    avisarFotosFallidas(fallidas);
}
function renderThumbs(contId, arr, tipo) {
    let out = arr.map((f, i) =>
        '<div class="thumb' + (tipo === "sim" && f.texto ? ' con-texto' : '') +
            (tipo === "sim" && f.retoque && simEsRevelado() ? ' con-retoque' : '') + '"><img src="' + f.url + '">' +
        '<button onclick="quitarAdjunto(\'' + tipo + '\',' + i + ')">×</button>' +
        (tipo === "sim" && simEsRevelado()
            ? '<button class="btn-retoque-foto' + (f.retoque ? ' activo' : '') + '" title="' +
              (f.retoque ? 'Sacar el retoque de esta foto' : 'Retocar esta foto (+' + formatear(COSTO_RETOQUE) + ')') +
              '" aria-pressed="' + (f.retoque ? 'true' : 'false') + '" onclick="toggleRetoqueFoto(' + i + ')">✨</button>'
            : '') +
        (tipo === "sim"
            /* El monto sale del catálogo, no escrito a mano: si en la hoja sube
               el texto impreso, este cartelito quedaba diciendo el precio viejo. */
            ? '<button class="btn-texto-foto" title="Agregar texto impreso (+' + formatear(COSTO_TEXTO_FOTO) + ')" onclick="editarTextoFoto(' + i + ')">📝</button>' +
              '<button class="btn-crop-foto" title="Recortar esta foto" onclick="recortarAdjunto(' + i + ')">✂</button>'
            : '') +
        (tipo === "promo"
            ? '<button class="btn-copias' + ((f.copias || 1) > 1 ? ' varias' : '') +
              '" title="Copias de esta foto: tocá para sumar otra" onclick="masCopiasPromo(' + i + ')">×' +
              (f.copias || 1) + '</button>'
            : '') +
        '</div>'
    ).join("");
    if (tipo === "sim") {
        const conTexto = arr.map((f, i) => f.texto
            ? '📝 Foto ' + (i + 1) + ': <span style="font-family:' + FUENTES[f.fuenteIdx || 0].css + ';font-size:16px;">"' + escHtml(f.texto) + '"</span> <small>(' + FUENTES[f.fuenteIdx || 0].nombre + ')</small>'
            : null).filter(Boolean);
        if (conTexto.length) out += '<div class="nota-info" style="flex-basis:100%;margin:4px 0 0;">' + conTexto.join("<br>") + '</div>';
        const nRet = simEsRevelado() ? arr.filter(f => f.retoque).length : 0;
        if (nRet) out += '<div class="nota-info" style="flex-basis:100%;margin:4px 0 0;">✨ Retoque en ' +
            (nRet === arr.length ? (nRet === 1 ? 'la foto' : 'las ' + nRet + ' fotos') : nRet + ' de ' + arr.length + ' fotos') +
            ' (+' + formatear(nRet * COSTO_RETOQUE) + ')</div>';
    }
    document.getElementById(contId).innerHTML = out;
}

function recortarAdjunto(i) {
    const f = adjuntosSim[i]; if (!f) return;
    if (!f.orig) f.orig = f.url;
    /* recortada: marca que esta foto ya no puede rehacerse desde el archivo
       original (perdería el recorte). Ver asegurarResolucion(). */
    abrirCrop(f.orig, res => {
        f.url = res; f.recortada = true;
        renderThumbs("thumbs-sim", adjuntosSim, "sim");
    });
}

let textoFotoIdx = null;
function editarTextoFoto(i) {
    const f = adjuntosSim[i]; if (!f) return;
    textoFotoIdx = i;
    llenarSelectFuentes("texto-foto-fuente");
    document.getElementById("texto-foto-in").value = f.texto || "";
    document.getElementById("texto-foto-fuente").value = f.fuenteIdx || 0;
    actualizarPreviewTexto();
    document.getElementById("modal-texto").classList.remove("oculto");
}
function actualizarPreviewTexto() {
    const fi = +document.getElementById("texto-foto-fuente").value || 0;
    const p = document.getElementById("texto-foto-preview");
    p.style.fontFamily = FUENTES[fi].css;
    p.textContent = document.getElementById("texto-foto-in").value || "Así se verá tu texto";
}
function textoFotoAplicar() {
    const f = adjuntosSim[textoFotoIdx];
    if (f) {
        f.texto = document.getElementById("texto-foto-in").value.trim();
        f.fuenteIdx = +document.getElementById("texto-foto-fuente").value || 0;
        if (!f.texto) delete f.fuenteIdx;
    }
    cerrarModalTexto();
    renderThumbs("thumbs-sim", adjuntosSim, "sim");
    recalcularSim();
}
function textoFotoQuitar() {
    const f = adjuntosSim[textoFotoIdx];
    if (f) { f.texto = ""; delete f.fuenteIdx; }
    cerrarModalTexto();
    renderThumbs("thumbs-sim", adjuntosSim, "sim");
    recalcularSim();
}
function cerrarModalTexto() { document.getElementById("modal-texto").classList.add("oculto"); textoFotoIdx = null; }
function quitarAdjunto(tipo, i) {
    if (tipo === "sim")  {
        const [f] = adjuntosSim.splice(i, 1);
        sincronizarChkRetoque(); renderThumbs("thumbs-sim", adjuntosSim, "sim"); recalcularSim();
        if (!simEsRevelado()) { quitarDelCollage(f); pintarAvisoCollage(); }
    }
    if (tipo === "souv") { adjuntosSouv.splice(i, 1); renderThumbs("thumbs-souv", adjuntosSouv, "souv"); }
    if (tipo === "ficha") { adjuntosFicha.splice(i, 1); renderThumbs("thumbs-ficha", adjuntosFicha, "ficha"); recalcularFicha(); }
    if (tipo === "promo") { adjuntosPromo.splice(i, 1); renderThumbs("thumbs-promo", adjuntosPromo, "promo"); actualizarPromo(); }
}

/* =========================================================
   8) CARRITO Y ENVÍO
   ========================================================= */
function actualizarBadges() {
    ["badge-taller", "badge-menu", "badge-cat", "badge-sim", "badge-souv", "badge-souv-2", "badge-taza", "badge-cal", "badge-catmenu",
     "badge-catalogo", "badge-albumes", "badge-stickers", "badge-ficha", "badge-donde",
     "badge-promos", "badge-recuerdo", "badge-servicios", "badge-sociales","badge-revelar"].forEach(id => {
        const el = document.getElementById(id); if (el) el.innerText = carrito.length;
    });
}
function totalCarrito() { return carrito.reduce((s, it) => s + it.subtotal, 0); }
function quitarItem(id) { carrito = carrito.filter(it => it.id !== id); thumbsAbiertos.delete(id); actualizarBadges(); renderCarrito(); }

/* Recalcula un ítem ya agregado tras editarlo desde el carrito.
   El revelado tiene helpers propios (modsFotoItem/detalleFotoItem) que ya usa
   el agrupado al agregar; para el resto solo hay que reajustar el retoque, que
   según el ámbito del catálogo puede depender de la cantidad de copias. */
function recalcularItemCarrito(it) {
    if (it.tipo === "Revelado de foto") {
        it.mods = modsFotoItem(it);
        it.detalle = detalleFotoItem(it);
    } else {
        const r = (it.mods || []).find(m => m.id === "retoque");
        if (r) {
            const nFotos = (it.fotos || []).filter(f => !/^diseño-/.test(f.name || "")).length;
            r.cantidad = retoquesFacturables(it.cant, nFotos, !!it.esCollage);
            r.monto = r.cantidad * r.valor_unit;
        }
    }
    it.desc = String(it.desc).replace(/×\s*\d+\s*$/, "× " + it.cant);
    it.subtotal = it.precioUnit * it.cant + montoMods(it.mods);
}
function cambiarCant(id, delta) {
    const it = carrito.find(i => i.id === id);
    if (!it) return;
    const nueva = Math.max(1, (it.cant || 1) + delta);
    if (nueva === it.cant) return;
    it.cant = nueva;
    recalcularItemCarrito(it);
    renderCarrito();
}
function toggleRetoqueItem(id) {
    const it = carrito.find(i => i.id === id);
    if (!it || it.tipo !== "Revelado de foto") return;
    it.retoque = !it.retoque;
    recalcularItemCarrito(it);
    renderCarrito();
}
const MAX_MINI_THUMBS = 6;
let thumbsAbiertos = new Set();
function toggleThumbs(id) { thumbsAbiertos.has(id) ? thumbsAbiertos.delete(id) : thumbsAbiertos.add(id); renderCarrito(); }

function renderCarrito() {
    /* El carrito se puede abrir vacío antes de cargar los datos: en ese caso no
       se muestra la línea de cliente en lugar de "Cliente:  ·  ". */
    document.getElementById("datos-cliente-mini").innerHTML = datosClienteListos()
        ? "<strong>Cliente:</strong> " + escHtml(cliente.nombre) + " · " + escHtml(cliente.telefono) +
          (cliente.email ? " · " + escHtml(cliente.email) : "") +
          "<button type=\"button\" class=\"btn-editar-datos\" onclick=\"editarDatosCliente()\">✏️ Editar</button>" +
          "<label class=\"acepta-avisos\"><input type=\"checkbox\" onchange=\"cambiarAvisosPromos(this.checked)\"" +
          (cliente.avisos === true ? " checked" : "") + "><span>Quiero que me avisen por WhatsApp de nuevas galerías y promos." +
          " <small>Opcional. Te das de baja cuando quieras, escribiéndonos.</small></span></label>"
        : "";

    const lista = document.getElementById("lista-carrito");
    const hayCotizar = carrito.some(it => it.aCotizar);

    if (carrito.length === 0) {
        lista.innerHTML = '<div class="carrito-vacio">Tu carrito está vacío.<br>Agregá fotos, tazas o souvenirs para empezar.</div>';
        gateBotonWA(false);
    } else {
        lista.innerHTML = carrito.map(it => {
            let thumbs = "";
            if (it.fotos && it.fotos.length) {
                const abierto = thumbsAbiertos.has(it.id);
                const visibles = abierto ? it.fotos : it.fotos.slice(0, MAX_MINI_THUMBS);
                let extra = "";
                if (it.fotos.length > MAX_MINI_THUMBS) {
                    extra = '<button class="mini-mas" onclick="toggleThumbs(' + it.id + ')" title="' +
                            (abierto ? 'Ver menos' : 'Ver todas') + '">' +
                            (abierto ? '−' : '+' + (it.fotos.length - MAX_MINI_THUMBS)) + '</button>';
                }
                thumbs = '<div class="mini-thumbs' + (abierto ? ' abierta' : '') + '">' +
                         visibles.map(f => '<img src="' + f.url + '">').join("") + extra + '</div>';
            }
            const precioTxt = (it.notaCotizar && it.aCotizar && !it.subtotal) ? "A cotizar"
                : formatear(it.subtotal) + (it.aCotizar ? "<br><small>+ " + (it.notaCotizar || "tamaño a cotizar") + "</small>" : "");
            /* desc y detalle llevan texto escrito por el cliente (el de la taza,
               la medida especial): iban al innerHTML tal cual, así que un
               «Feliz cumple <3» rompía la línea del carrito. */
            return '<div class="item-carrito"><div>' +
                   '<div class="desc">' + escHtml(it.desc) + '</div>' +
                   '<div class="sub">' + escHtml(it.tipo) + " · " + escHtml(it.detalle) + '</div>' +
                   thumbs +
                   '<div class="editar-item">Cantidad' +
                   '<button type="button" class="btn-cant" onclick="cambiarCant(' + it.id + ',-1)" aria-label="Uno menos"' + (it.cant <= 1 ? ' disabled' : '') + '>−</button>' +
                   '<span class="cant-num">' + it.cant + '</span>' +
                   '<button type="button" class="btn-cant" onclick="cambiarCant(' + it.id + ',1)" aria-label="Uno más">+</button>' +
                   (it.tipo === "Revelado de foto"
                       ? '<label class="chk-item"><input type="checkbox" onchange="toggleRetoqueItem(' + it.id + ')"' + (it.retoque ? " checked" : "") + '> retoque</label>'
                       : "") +
                   '</div>' +
                   '<button class="btn-quitar" onclick="quitarItem(' + it.id + ')">Quitar</button>' +
                   '</div><div class="precio">' + precioTxt + '</div></div>';
        }).join("");
        gateBotonWA(true);
    }

    document.getElementById("btn-otra-medida").classList.toggle("oculto",
        !carrito.some(it => it.tipo === "Revelado de foto"));
    document.getElementById("total-carrito").innerHTML =
        formatear(totalCarrito()) + (hayCotizar ? ' <small style="font-size:14px;color:#64748b;">+ ' + textoACotizar() + '</small>' : "");
}
/* Qué falta cotizar: las medidas especiales del revelado o un producto que
   todavía no tiene precio en la hoja (el almanaque, por ahora). */
function textoACotizar() {
    const sinPrecio = carrito.some(it => it.aCotizar && it.notaCotizar);
    const medidas = carrito.some(it => it.aCotizar && !it.notaCotizar);
    return medidas && sinPrecio ? "medidas y almanaque a cotizar" : sinPrecio ? "almanaque a cotizar" : "medidas a cotizar";
}
function gateBotonWA(activo) {
    const b = document.getElementById("btn-wa-final");
    b.disabled = !activo;
    b.style.opacity = activo ? "1" : ".5";
}

/* Envía el pedido: lo registra en la hoja (si está configurada) y arma el mensaje de WhatsApp. */
async function enviarPedido() {
    if (!carrito.length) return;
    const btn = document.getElementById("btn-wa-final");
    const txtOrig = btn.textContent;
    btn.disabled = true; btn.textContent = "⏳ Registrando pedido…";

    /* Contrato del pedido (v4.3): mismo formato que recibirá el futuro
       POST /pedidos de FastAPI. Los precios viajan como snapshot: el pedido
       nunca vuelve a mirar el catálogo vivo. */
    const payload = {
        version: APP_VERSION,
        moneda: "ARS",
        catalogo_version: (CAT.meta && CAT.meta.version) || null,
        fecha: new Date().toISOString(),
        cliente: cliente,
        total: totalCarrito(),
        aCotizar: carrito.some(it => it.aCotizar),
        origen: window.origenDelPedido ? origenDelPedido() : undefined,   // por dónde llegó (js/origen.js)
        items: carrito.map(it => ({
            tipo: it.tipo, desc: it.desc, detalle: it.detalle,
            subtotal: it.subtotal, aCotizar: !!it.aCotizar,
            sku: it.sku || "",
            producto: it.producto || it.tipo,
            variante: it.variante || "",
            cantidad: it.cant || 1,
            precio_unit: (it.precioUnit != null ? it.precioUnit : it.subtotal),
            modificadores: it.mods || [],
            monto_modificadores: montoMods(it.mods),
            imagenes: (it.fotos || []).map((f, k) => ({ name: nombreFotoPedido(it, f, k), url: f.url }))
        }))
    };

    /* Mismo carrito = mismo envio_id, también si el cliente vuelve a tocar el
       botón después de un error: el .gs devuelve el número que ya dio en vez de
       registrar el pedido dos veces (puede que el primer intento sí haya llegado
       y solo se perdió la respuesta). */
    const firma = firmaCarrito();
    if (!envioPendiente || envioPendiente.firma !== firma) {
        envioPendiente = { firma: firma, id: nuevoIdEnvio() };
    }
    payload.envio_id = envioPendiente.id;

    /* Estado del registro: "sin-backend" (la hoja no está configurada), "ok" o
       "error". Antes los tres casos se mostraban igual, así que una caída del
       backend era invisible: el cliente creía que su pedido estaba guardado. */
    let numero = null, carpeta = null, estado = "sin-backend", sinImagenes = false, intentos = 0;
    const aviso = document.getElementById("aviso-registrando");
    if (PEDIDOS_URL) {
        estado = "error";
        aviso.classList.remove("oculto");
        let cuerpo = JSON.stringify(payload);
        /* Tope de seguridad: si el pedido es enorme igual se registra, pero sin
           imágenes. Perder los adjuntos (que el cliente manda por WhatsApp) es
           mucho mejor que perder el pedido entero. */
        if (cuerpo.length > MAX_POST_MB * 1024 * 1024) {
            payload.items.forEach(it => { it.imagenes = []; });
            payload.imagenes_omitidas = true;
            sinImagenes = true;
            cuerpo = JSON.stringify(payload);
        }
        /* Reintentos (26/11/2026): una clienta tocó «Enviar», salió de Safari
           mientras subían las fotos y el iPhone cortó el envío; el pedido no llegó
           a Apps Script. Ahora, si el envío se corta, se espera a que la página
           vuelva a estar a la vista y se prueba otra vez. Solo se reintenta un
           error de conexión: si el .gs contesta que el pedido no es válido,
           repetirlo daría lo mismo. */
        for (intentos = 1; intentos <= INTENTOS_PEDIDO; intentos++) {
            if (intentos > 1) {
                btn.textContent = "⏳ Reintentando (" + intentos + " de " + INTENTOS_PEDIDO + ")…";
                await esperarPaginaVisible();
                await new Promise(r => setTimeout(r, ESPERA_REINTENTO_MS[intentos - 2] || 6000));
            }
            try {
                const data = await postPedido(cuerpo);
                if (data && data.ok) { numero = data.numero; carpeta = data.carpeta; estado = "ok"; marcarPedidoParaResena(); }
                break;
            } catch (e) { estado = "error"; }
        }
        aviso.classList.add("oculto");
    }

    btn.disabled = false; btn.textContent = txtOrig;
    const subieron = (estado === "ok" && !sinImagenes);
    const wa = "https://wa.me/" + TELEFONO_WA + "?text=" +
               encodeURIComponent(mensajePedido(numero, carpeta, estado, subieron));

    /* "estado" distingue un pedido guardado en la hoja de uno que falló: si en los
       informes aparecen muchos "error", el problema es el backend, no la tienda. */
    const medicionPedido = {
        value: totalCarrito(),
        cantidad_items: carrito.length,
        fotos: carrito.reduce((s, it) => s + ((it.fotos || []).length), 0),
        estado: estado,
        intentos: intentos,
        imagenes_omitidas: sinImagenes,
        currency: "ARS"
    };
    /* El evento se llama "purchase" porque es el único nombre con el que GA4
       cuenta facturación; con cualquier otro el importe queda como un dato
       suelto. Y el número de pedido va como transaction_id, que es lo que usa
       GA4 para no contar dos veces la misma venta si el cliente recarga.
       Si el pedido no se guardó no hay número: sale como "pedido_fallido" (que
       no suma facturación ni va a Meta), para no contar como venta un pedido que
       no está en la hoja, ni dos veces el que falla y después entra. */
    if (numero) medicionPedido.transaction_id = numero;
    /* La lista de productos en el formato que espera GA4: sin esto la
       facturación llega entera pero no se puede abrir por producto.
       El precio sale de subtotal/cantidad y no de precioUnit a propósito: así
       los modificadores (retoque, collage, foto extra) quedan adentro y la suma
       de los ítems da exactamente el total del pedido. */
    medicionPedido.items = carrito.map(function (it) {
        const cant = it.cant || 1;
        const linea = {
            item_id: it.sku || it.producto || it.tipo,
            item_name: it.producto || it.tipo,
            item_category: it.tipo,
            price: Math.round((it.subtotal / cant) * 100) / 100,
            quantity: cant
        };
        if (it.variante) linea.item_variant = it.variante;
        return linea;
    });
    medir(numero ? "purchase" : "pedido_fallido", medicionPedido);

    mostrarResultadoPedido(numero, carpeta, wa, estado, sinImagenes);
}

/* Nombre con que la foto llega a Drive y a la carpeta del servidor. Las que
   llevan retoque empiezan con «RETOQUE-» para que el local las vea sin abrir
   PEDIDO.txt. El diseño del collage no es una foto a retocar. */
function nombreFotoPedido(it, f, k) {
    const nombre = f.name || ("foto-" + (k + 1) + ".jpg");
    const conRetoque = it.retoque || (it.mods || []).some(m => m.id === "retoque");
    return conRetoque && !/^diseño-/.test(nombre) ? "RETOQUE-" + nombre : nombre;
}

/* --- Envío del pedido con reintentos --- */
const INTENTOS_PEDIDO = 4;
const ESPERA_REINTENTO_MS = [2000, 5000, 10000];
/* Generoso a propósito: 17 MB de fotos con datos móviles lentos tardan minutos, y
   cortar un envío que iba bien obliga a subir todo de nuevo. */
const TIEMPO_MAX_ENVIO_MS = 300000;
let envioPendiente = null;            // { firma, id } del carrito que se está mandando
function nuevoIdEnvio() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12);
}
/* Lo que identifica al pedido: cliente, total y cada ítem con sus fotos. Si el
   cliente cambia algo, es otro pedido y lleva otro envio_id. */
function firmaCarrito() {
    return JSON.stringify([cliente && cliente.nombre, cliente && cliente.telefono, totalCarrito(),
        carrito.map(it => [it.sku || it.tipo, it.variante || "", it.cant || 1, it.subtotal,
            (it.fotos || []).map(f => (f.name || "") + ":" + String(f.url || "").length)])]);
}
function esperarPaginaVisible() {
    if (!document.hidden) return Promise.resolve();
    return new Promise(function (r) {
        function listo() { if (!document.hidden) { document.removeEventListener("visibilitychange", listo); r(); } }
        document.addEventListener("visibilitychange", listo);
    });
}
/* Lanza error si no hubo respuesta válida (corte, tiempo agotado, página de
   error de Google en vez de JSON): eso es lo que se reintenta. */
async function postPedido(cuerpo) {
    const ctrl = window.AbortController ? new AbortController() : null;
    const reloj = ctrl ? setTimeout(() => ctrl.abort(), TIEMPO_MAX_ENVIO_MS) : null;
    try {
        const resp = await fetch(PEDIDOS_URL, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: cuerpo,
            signal: ctrl ? ctrl.signal : undefined
        });
        return await resp.json();
    } finally { if (reloj) clearTimeout(reloj); }
}
function reintentarPedido() {
    document.getElementById("modal-pedido").classList.add("oculto");
    enviarPedido();
}

/* subieronImagenes: true solo si el backend recibió las fotos (pedido registrado
   y sin recorte por peso). Define si al cliente se le piden por el chat o no. */
function mensajePedido(numero, carpeta, estado, subieronImagenes) {
    let msg = "¡Hola Trelewflash! Armé mi pedido desde la página web:\n\n";
    if (numero) msg += "N° de pedido: " + numero + "\n";
    msg += "Cliente: " + cliente.nombre + "\nWhatsApp: " + cliente.telefono + "\n";
    if (cliente.email) msg += "Email: " + cliente.email + "\n";
    msg += "\n--- PEDIDO ---\n";
    let totalImgs = 0;
    carrito.forEach((it, i) => {
        totalImgs += (it.fotos ? it.fotos.length : 0);
        msg += (i + 1) + ") " + it.desc + "\n   " + it.detalle + " — " + ((it.notaCotizar && it.aCotizar && !it.subtotal) ? "a cotizar" : formatear(it.subtotal) + (it.aCotizar ? " + " + (it.notaCotizar || "tamaño a cotizar") : "")) + "\n";
        if (it.fotos) it.fotos.forEach((f, k) => { if (f.texto) msg += '   📝 Foto ' + (k + 1) + ': "' + f.texto + '" (letra ' + FUENTES[f.fuenteIdx || 0].nombre + ')\n'; });
    });
    msg += "\nTOTAL ESTIMADO: " + formatear(totalCarrito());
    if (carrito.some(it => it.aCotizar)) msg += " (+ " + textoACotizar() + ")";
    msg += "\n";
    // DEMO: el enlace a la carpeta de Drive queda oculto en el mensaje de WhatsApp a propósito.
    /* Las imágenes viajan al Drive del negocio con el pedido: pedírselas de nuevo
       por chat solo tiene sentido si esa subida NO ocurrió. */
    if (totalImgs > 0) {
        const n = totalImgs === 1 ? "1 imagen" : totalImgs + " imágenes";
        msg += subieronImagenes
            ? "\nYa subí " + n + " junto con el pedido.\n"
            : "\nTe mando " + n + " por este chat.\n";
    }
    if (carrito.some(it => /⚠️ (sin fotos|faltan)/.test(it.detalle || "")))
        msg += "\n⚠️ Te mando por acá las fotos que faltan.\n";
    /* Marca para el negocio: este pedido NO quedó en la hoja, hay que cargarlo a mano. */
    if (estado === "error") msg += "\n⚠️ (Este pedido no se pudo registrar solo en el sistema)\n";
    msg += "\nAdjunto el comprobante de la transferencia para que el pedido pase a revelar / hacer. ¡Gracias!";
    return msg;
}

/* Recuadro de aviso dentro del modal (mismo estilo que el del comprobante). */
function avisoModal(texto) {
    return '<div style="margin-top:12px;padding:10px 12px;background:#fff7ed;border:1px solid #fdba74;' +
           'border-radius:10px;font-size:13px;color:#7c2d12;line-height:1.45;text-align:left;">' + texto + '</div>';
}

const WA_PENDIENTE_LS = "tf_wa_pendiente";
let waPendiente = null;
/* Anota en la hoja (pestaña ClicsWhatsApp) que el cliente tocó «Abrir WhatsApp»; sin esa fila, el local sabe que el
   pedido N° X no llegó por chat y le escribe al número que dejó. */
function avisarClicWhatsApp() {
    const p = waPendiente;
    if (!p || !PEDIDOS_URL) return;
    try {
        const cuerpo = JSON.stringify({ accion: "clicWhatsapp", numero: p.numero });
        if (!(navigator.sendBeacon && navigator.sendBeacon(PEDIDOS_URL, cuerpo))) {
            fetch(PEDIDOS_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: cuerpo, keepalive: true }).catch(() => {});
        }
    } catch (e) {}
    waPendiente = null;
    try { localStorage.removeItem(WA_PENDIENTE_LS); } catch (e) {}
    const b = document.getElementById("aviso-wa-pendiente");
    if (b) b.remove();
}
/* «Cerrar» sin haber tocado el botón verde: se pregunta antes (era la forma más común de perder el WhatsApp). */
function cerrarModalPedido() {
    if (waPendiente && !confirm("Todavía no enviaste tu pedido por WhatsApp, y sin ese mensaje no podemos empezar. ¿Cerrar igual?")) return;
    document.getElementById("modal-pedido").classList.add("oculto");
}
/* Si el cliente volvió a la página sin haber tocado el botón, se le recuerda (hasta 3 días). */
function recordarWhatsAppPendiente() {
    let p = null;
    try { p = JSON.parse(localStorage.getItem(WA_PENDIENTE_LS) || "null"); } catch (e) {}
    if (!p || !p.numero || !p.wa || Date.now() - p.ts > 3 * 864e5) { try { localStorage.removeItem(WA_PENDIENTE_LS); } catch (e) {} return; }
    if (document.getElementById("aviso-wa-pendiente")) return;
    waPendiente = p;
    const b = document.createElement("div");
    b.id = "aviso-wa-pendiente";
    b.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:9999;background:#14532d;color:#fff;padding:12px 14px;" +
        "display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap;font-size:14px;";
    b.innerHTML = "<span>Tu pedido N° " + escHtml(String(p.numero)) + " está guardado, pero <b>falta enviarlo por WhatsApp</b>.</span>" +
        '<a href="' + escHtml(p.wa) + '" target="_blank" rel="noopener" style="background:#25d366;color:#052e16;font-weight:bold;' +
        'padding:8px 14px;border-radius:999px;text-decoration:none;">🟢 Enviar ahora</a>' +
        '<button type="button" style="background:none;border:0;color:#fff;font-size:20px;cursor:pointer" aria-label="Cerrar">✕</button>';
    b.querySelector("a").onclick = avisarClicWhatsApp;
    b.querySelector("button").onclick = () => b.remove();
    document.body.appendChild(b);
}
window.addEventListener("load", () => setTimeout(recordarWhatsAppPendiente, 1500));

function mostrarResultadoPedido(numero, carpeta, wa, estado, sinImagenes) {
    const tit = document.getElementById("pedido-num-titulo");
    const det = document.getElementById("pedido-num-detalle");
    const waBtn = document.getElementById("pedido-wa-btn");
    if (estado === "ok" && numero) {
        tit.innerHTML = "✅ Pedido registrado<br><span style='color:var(--color-principal);font-weight:bold;'>N° " + numero + "</span>";
        det.innerHTML = "Guardamos tu pedido" + (carpeta && !sinImagenes ? " y tus imágenes" : "") +
                        ". Ahora tocá el botón para enviarlo por WhatsApp y coordinar el pago." +
                        (sinImagenes
                            ? avisoModal("📷 Tus fotos pesaban demasiado para subirlas desde acá, así que " +
                                         "el pedido se guardó sin ellas. <b>Mandálas por WhatsApp</b> en el mismo chat.")
                            : "");
    } else if (estado === "error") {
        tit.innerHTML = "📲 Enviá tu pedido por WhatsApp";
        det.innerHTML = "Tocá el botón para abrir WhatsApp con tu pedido cargado. Acordate de adjuntar tus fotos en el chat." +
                        avisoModal("⚠️ No pudimos guardar tu pedido en nuestro sistema (puede ser la conexión). " +
                                   "Podés <b>volver a intentarlo</b> con el botón de abajo o mandarlo igual: " +
                                   "<b>el detalle completo viaja en el mensaje de WhatsApp</b> y lo cargamos nosotros.");
    } else {
        tit.innerHTML = "📲 Enviá tu pedido";
        det.innerHTML = "Tocá el botón para abrir WhatsApp con tu pedido cargado. Acordate de adjuntar tus fotos en el chat.";
    }
    document.getElementById("pedido-reintentar").classList.toggle("oculto", estado !== "error");
    waBtn.href = wa; waBtn.classList.remove("oculto");
    /* Pedidos que entran a la hoja y nunca llegan por WhatsApp (17/12/2026): el cliente cerraba la ventana o la
       página sin tocar el botón verde. Se anota que falta y, cuando toca el botón, se avisa al servidor. */
    waPendiente = (estado === "ok" && numero) ? { numero: numero, wa: wa, ts: Date.now() } : null;
    try { if (waPendiente) localStorage.setItem(WA_PENDIENTE_LS, JSON.stringify(waPendiente)); } catch (e) {}
    /* Conversión final: que el pedido se registre no significa que el cliente
       haya escrito. Esto mide el clic real que abre WhatsApp. */
    waBtn.onclick = function () {
        avisarClicWhatsApp();
        medir("clic_whatsapp", { value: totalCarrito(), items: carrito.length, estado: estado, currency: "ARS" });
    };
    document.getElementById("modal-pedido").classList.remove("oculto");
}

/* =========================================================
   9) UTILIDADES
   ========================================================= */
function formatear(n) { return "$ " + n.toLocaleString("es-AR"); }
function limitar(v, a, b) { const lo = Math.min(a, b), hi = Math.max(a, b); return Math.max(lo, Math.min(v, hi)); }
function llenarSelectFuentes(id) {
    const sel = document.getElementById(id);
    if (sel.options.length) return;
    FUENTES.forEach((f, i) => {
        const o = document.createElement("option");
        o.value = i; o.textContent = f.nombre; o.style.fontFamily = f.css;
        sel.appendChild(o);
    });
}

/* --- Modal de recorte --- */
let cropDestino = null;
function abrirCrop(url, onAplicar) {
    cropDestino = onAplicar;
    const img = document.getElementById("crop-img");
    img.onload = () => {
        const r = document.getElementById("crop-rect");
        r.style.left = "0px"; r.style.top = "0px";
        r.style.width = img.clientWidth + "px"; r.style.height = img.clientHeight + "px";
    };
    img.src = url;
    document.getElementById("modal-crop").classList.remove("oculto");
}
function cropCerrar() { document.getElementById("modal-crop").classList.add("oculto"); cropDestino = null; }
function cropAplicar() {
    const img = document.getElementById("crop-img"), r = document.getElementById("crop-rect");
    const esc = img.naturalWidth / img.clientWidth;
    const x = (parseFloat(r.style.left) || 0) * esc, y = (parseFloat(r.style.top) || 0) * esc;
    const w = r.offsetWidth * esc, h = r.offsetHeight * esc;
    const cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
    cv.getContext("2d").drawImage(img, x, y, w, h, 0, 0, cv.width, cv.height);
    let out;
    try { out = cv.toDataURL("image/jpeg", 0.92); } catch (e) { out = null; }
    const fn = cropDestino;
    cropCerrar();
    if (out && fn) fn(out);
}
(function initCrop() {
    const rect = document.getElementById("crop-rect"), handle = document.getElementById("crop-handle"),
          img = document.getElementById("crop-img");
    let modo = null, sx, sy, sl, st, sw, sh;
    rect.addEventListener("pointerdown", e => {
        if (e.target === handle) return;
        modo = "mover"; sx = e.clientX; sy = e.clientY;
        sl = parseFloat(rect.style.left) || 0; st = parseFloat(rect.style.top) || 0;
        rect.setPointerCapture(e.pointerId); e.preventDefault();
    });
    rect.addEventListener("pointermove", e => {
        if (modo !== "mover") return;
        rect.style.left = limitar(sl + e.clientX - sx, 0, img.clientWidth - rect.offsetWidth) + "px";
        rect.style.top  = limitar(st + e.clientY - sy, 0, img.clientHeight - rect.offsetHeight) + "px";
    });
    rect.addEventListener("pointerup", () => modo = null);
    rect.addEventListener("pointercancel", () => modo = null);
    handle.addEventListener("pointerdown", e => {
        modo = "tam"; sx = e.clientX; sy = e.clientY;
        sw = rect.offsetWidth; sh = rect.offsetHeight;
        handle.setPointerCapture(e.pointerId); e.stopPropagation(); e.preventDefault();
    });
    handle.addEventListener("pointermove", e => {
        if (modo !== "tam") return;
        const l = parseFloat(rect.style.left) || 0, t = parseFloat(rect.style.top) || 0;
        rect.style.width  = limitar(sw + e.clientX - sx, 24, img.clientWidth - l) + "px";
        rect.style.height = limitar(sh + e.clientY - sy, 24, img.clientHeight - t) + "px";
    });
    handle.addEventListener("pointerup", () => modo = null);
    handle.addEventListener("pointercancel", () => modo = null);
})();
function escHtml(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
/* Cartelito de abajo. Se reusa para todo lo que hay que avisar sin cortarle el
   paso al cliente (agregado al carrito, enlace copiado). */
function avisoToast(html, segundos) {
    let t = document.getElementById("toast-carrito");
    if (!t) { t = document.createElement("div"); t.id = "toast-carrito"; document.body.appendChild(t); }
    t.innerHTML = html;
    t.classList.toggle("largo", t.textContent.length > 50);
    t.classList.add("visible");
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove("visible"), (segundos || 4) * 1000);
}
function avisoAgregado() {
    avisoToast('✅ Agregado · ' + carrito.length + ' ítem(s) en el carrito' +
               '<button onclick="mostrar(\'p-carrito\')">🛒 Ver carrito</button>');
}

/* ── v4.3: arranque ──
   1) pinta las etiquetas de precios con el catálogo embebido
   2) intenta refrescar el catálogo desde la hoja (Apps Script) */
actualizarEtiquetasPrecios();
cargarCatalogoRemoto();
/* 3) si entró por un enlace compartido (?cuadro=…), lo abre. Los cuadros solo
      están en la hoja, así que casi siempre se aplica cuando llega el remoto. */
leerEnlaceInicial();

/* ===== STICKERS Y EMOJIS (OpenMoji 618px, CC BY-SA 4.0) =====
   crossOrigin="anonymous" es obligatorio: sin eso el canvas de snapshotTaza/
   snapshotCollage se contamina y toDataURL falla (no se podría guardar).
   jsDelivr envía Access-Control-Allow-Origin:* -> carga y guarda OK. ===== */
let destinoStickerActual = 'taza';
const OPENMOJI_BASE = "https://cdn.jsdelivr.net/gh/hfg-gmuend/openmoji@master/color/618x618/";
const EMOJIS_FULL = [["00A9","copyright"],["00AE","registered"],["203C","bangbang double exclamation mark"],["2049","exclamation question mark interrobang"],["2122","tm trade mark"],["2139","information information source"],["2194","left right arrow left-right arrow"],["2195","arrow up down up down arrow up-down arrow"],["2196","arrow upper left up left arrow up-left arrow"],["2197","arrow upper right up right arrow up-right arrow"],["2198","arrow lower right down right arrow down-right arrow"],["2199","arrow lower left down left arrow down-left arrow"],["21A9","leftwards arrow with hook right arrow curving left"],["21AA","arrow right hook left arrow curving right"],["231A","watch"],["231B","hourglass hourglass done"],["2328","keyboard"],["23CF","eject button eject symbol"],["23E9","fast forward fast forward button fast-forward button"],["23EA","fast reverse button rewind"],["23EB","arrow double up fast up button"],["23EC","arrow double down fast down button"],["23ED","black right pointing double triangle with vertical bar next track button"],["23EE","black left pointing double triangle with vertical bar last track button previous track button"],["23EF","black right pointing triangle with double vertical bar play or pause button"],["23F0","alarm clock"],["23F1","stopwatch"],["23F2","timer clock"],["23F3","hourglass flowing sand hourglass not done"],["23F8","double vertical bar pause button"],["23F9","black square for stop stop button"],["23FA","black circle for record record button"],["24C2","circled m circled m m"],["25AA","black small square"],["25AB","white small square"],["25B6","arrow forward play button"],["25C0","arrow backward reverse button"],["25FB","white medium square"],["25FC","black medium square"],["25FD","white medium small square white medium-small square"],["25FE","black medium small square black medium-small square"],["2600","sun sunny"],["2601","cloud"],["2602","open umbrella umbrella"],["2603","snowman snowman with snow"],["2604","comet"],["260E","phone telephone"],["2611","ballot box with check check box with check"],["2614","umbrella umbrella with rain drops"],["2615","coffee hot beverage"],["2618","shamrock"],["261D","index pointing up point up"],["2620","skull and crossbones"],["2622","radioactive radioactive sign"],["2623","biohazard biohazard sign"],["2626","orthodox cross"],["262A","star and crescent"],["262E","peace symbol"],["262F","yin yang"],["2638","wheel of dharma"],["2639","frowning face white frowning face"],["263A","relaxed smiling face"],["2640","female sign"],["2642","male sign"],["2648","aries aries"],["2649","taurus taurus"],["264A","gemini gemini"],["264B","cancer cancer"],["264C","leo leo"],["264D","virgo virgo"],["264E","libra libra"],["264F","scorpio scorpio scorpius"],["2650","sagittarius sagittarius"],["2651","capricorn capricorn"],["2652","aquarius aquarius"],["2653","pisces pisces"],["265F","chess pawn"],["2660","spade suit spades"],["2663","club suit clubs"],["2665","heart suit hearts"],["2666","diamond suit diamonds"],["2668","hot springs hotsprings"],["267B","recycle recycling symbol"],["267E","infinity"],["267F","wheelchair wheelchair symbol"],["2692","hammer and pick"],["2693","anchor"],["2694","crossed swords"],["2695","medical symbol"],["2696","balance scale scales"],["2697","alembic"],["2699","gear"],["269B","atom symbol"],["269C","fleur de lis fleur-de-lis"],["26A0","warning"],["26A1","high voltage zap"],["26A7","transgender symbol"],["26AA","white circle"],["26AB","black circle"],["26B0","coffin"],["26B1","funeral urn"],["26BD","soccer soccer ball"],["26BE","baseball"],["26C4","snowman snowman without snow"],["26C5","partly sunny sun behind cloud"],["26C8","cloud with lightning and rain thunder cloud and rain"],["26CE","ophiuchus ophiuchus"],["26CF","pick"],["26D1","helmet with white cross rescue worker helmet rescue workers helmet rescue worker’s helmet"],["26D3","chains"],["26D4","no entry"],["26E9","shinto shrine"],["26EA","church"],["26F0","mountain"],["26F1","parasol on ground umbrella on ground"],["26F2","fountain"],["26F3","flag in hole golf"],["26F4","ferry"],["26F5","boat sailboat"],["26F7","skier"],["26F8","ice skate"],["26F9","bouncing ball person person bouncing ball person with ball"],["26FA","tent"],["26FD","fuel pump fuelpump"],["2702","scissors"],["2705","check mark button white check mark"],["2708","airplane"],["2709","envelope"],["270A","fist fist raised raised fist"],["270B","hand raised hand"],["270C","v victory hand"],["270D","writing hand"],["270F","pencil pencil2"],["2712","black nib"],["2714","check mark heavy check mark"],["2716","heavy multiplication x multiply"],["271D","latin cross"],["2721","star of david star of david"],["2728","sparkles"],["2733","eight spoked asterisk eight-spoked asterisk"],["2734","eight pointed black star eight pointed star eight-pointed star"],["2744","snowflake"],["2747","sparkle"],["274C","cross mark x"],["274E","cross mark button negative squared cross mark"],["2753","question red question mark"],["2754","grey question white question mark"],["2755","grey exclamation white exclamation mark"],["2757","exclamation heavy exclamation mark red exclamation mark"],["2763","heart exclamation heavy heart exclamation heavy heart exclamation mark ornament"],["2764","heart red heart"],["2795","heavy plus sign plus"],["2796","heavy minus sign minus"],["2797","divide heavy division sign"],["27A1","arrow right right arrow"],["27B0","curly loop"],["27BF","double curly loop loop"],["2934","arrow heading up right arrow curving up"],["2935","arrow heading down right arrow curving down"],["2B05","arrow left left arrow"],["2B06","arrow up up arrow"],["2B07","arrow down down arrow"],["2B1B","black large square"],["2B1C","white large square"],["2B50","star"],["2B55","hollow red circle o"],["3030","wavy dash"],["303D","part alternation mark"],["3297","japanese congratulations button congratulations japanese congratulations button"],["3299","japanese secret button japanese secret button secret"],["1F004","mahjong mahjong red dragon"],["1F0CF","black joker joker"],["1F170","a button (blood type) a a button blood type"],["1F171","b button (blood type) b b button blood type"],["1F17E","o button (blood type) o button blood type o2"],["1F17F","p button p button parking"],["1F18E","ab button (blood type) ab ab button blood type"],["1F191","cl button cl cl button"],["1F192","cool button cool cool button"],["1F193","free button free free button"],["1F194","id button id id button"],["1F195","new button new new button"],["1F196","ng button ng ng button"],["1F197","ok button ok ok button"],["1F198","sos button sos sos button"],["1F199","up! button up up button"],["1F19A","vs button vs vs button"],["1F201","japanese here button japanese here button koko"],["1F202","japanese service charge button japanese service charge button sa"],["1F21A","japanese free of charge button japanese free of charge button u7121"],["1F22F","japanese reserved button japanese reserved button u6307"],["1F232","japanese prohibited button japanese prohibited button u7981"],["1F233","japanese vacancy button japanese vacancy button u7a7a"],["1F234","japanese passing grade button japanese passing grade button u5408"],["1F235","japanese no vacancy button japanese no vacancy button u6e80"],["1F236","japanese not free of charge button japanese not free of charge button u6709"],["1F237","japanese monthly amount button japanese monthly amount button u6708"],["1F238","japanese application button japanese application button u7533"],["1F239","japanese discount button japanese discount button u5272"],["1F23A","japanese open for business button japanese open for business button u55b6"],["1F250","japanese bargain button ideograph advantage japanese bargain button"],["1F251","japanese acceptable button accept japanese acceptable button"],["1F300","cyclone"],["1F301","foggy"],["1F302","closed umbrella"],["1F303","night with stars"],["1F304","sunrise over mountains"],["1F305","sunrise"],["1F306","city sunset cityscape at dusk"],["1F307","city sunrise sunset"],["1F308","rainbow"],["1F309","bridge at night"],["1F30A","ocean water wave"],["1F30B","volcano"],["1F30C","milky way"],["1F30D","earth africa globe showing europe-africa globe showing europe africa"],["1F30E","earth americas globe showing americas globe showing americas"],["1F30F","earth asia globe showing asia-australia globe showing asia australia"],["1F310","globe with meridians"],["1F311","new moon"],["1F312","waxing crescent moon"],["1F313","first quarter moon"],["1F314","moon waxing gibbous moon"],["1F315","full moon"],["1F316","waning gibbous moon"],["1F317","last quarter moon"],["1F318","waning crescent moon"],["1F319","crescent moon"],["1F31A","new moon face new moon with face"],["1F31B","first quarter moon face first quarter moon with face"],["1F31C","last quarter moon face last quarter moon with face"],["1F31D","full moon face full moon with face"],["1F31E","sun with face"],["1F31F","glowing star star2"],["1F320","shooting star stars"],["1F321","thermometer"],["1F324","sun behind small cloud white sun with small cloud"],["1F325","sun behind large cloud white sun behind cloud"],["1F326","sun behind rain cloud white sun behind cloud with rain"],["1F327","cloud with rain"],["1F328","cloud with snow"],["1F329","cloud with lightning"],["1F32A","cloud with tornado tornado"],["1F32B","fog"],["1F32C","wind blowing face wind face"],["1F32D","hot dog hotdog"],["1F32E","taco"],["1F32F","burrito"],["1F330","chestnut"],["1F331","seedling"],["1F332","evergreen tree"],["1F333","deciduous tree"],["1F334","palm tree"],["1F335","cactus"],["1F336","hot pepper"],["1F337","tulip"],["1F338","cherry blossom"],["1F339","rose"],["1F33A","hibiscus"],["1F33B","sunflower"],["1F33C","blossom"],["1F33D","corn ear of corn"],["1F33E","ear of rice sheaf of rice"],["1F33F","herb"],["1F340","four leaf clover"],["1F341","maple leaf"],["1F342","fallen leaf"],["1F343","leaf fluttering in wind leaves"],["1F344","mushroom"],["1F345","tomato"],["1F346","eggplant"],["1F347","grapes"],["1F348","melon"],["1F349","watermelon"],["1F34A","mandarin orange tangerine"],["1F34B","lemon"],["1F34C","banana"],["1F34D","pineapple"],["1F34E","apple red apple"],["1F34F","green apple"],["1F350","pear"],["1F351","peach"],["1F352","cherries"],["1F353","strawberry"],["1F354","hamburger"],["1F355","pizza"],["1F356","meat on bone"],["1F357","poultry leg"],["1F358","rice cracker"],["1F359","rice ball"],["1F35A","cooked rice rice"],["1F35B","curry curry rice"],["1F35C","ramen steaming bowl"],["1F35D","spaghetti"],["1F35E","bread"],["1F35F","french fries fries"],["1F360","roasted sweet potato sweet potato"],["1F361","dango"],["1F362","oden"],["1F363","sushi"],["1F364","fried shrimp"],["1F365","fish cake fish cake with swirl"],["1F366","icecream soft ice cream"],["1F367","shaved ice"],["1F368","ice cream"],["1F369","doughnut"],["1F36A","cookie"],["1F36B","chocolate bar"],["1F36C","candy"],["1F36D","lollipop"],["1F36E","custard"],["1F36F","honey pot"],["1F370","cake shortcake"],["1F371","bento bento box"],["1F372","pot of food stew"],["1F373","cooking egg fried egg"],["1F374","fork and knife"],["1F375","tea teacup without handle"],["1F376","sake"],["1F377","wine glass"],["1F378","cocktail cocktail glass"],["1F379","tropical drink"],["1F37A","beer beer mug"],["1F37B","beers clinking beer mugs"],["1F37C","baby bottle"],["1F37D","fork and knife with plate plate with cutlery"],["1F37E","bottle with popping cork champagne"],["1F37F","popcorn"],["1F380","ribbon"],["1F381","gift wrapped gift"],["1F382","birthday birthday cake"],["1F383","jack o lantern jack-o-lantern"],["1F384","christmas tree christmas tree"],["1F385","santa claus santa santa claus"],["1F386","fireworks"],["1F387","sparkler"],["1F388","balloon"],["1F389","party popper tada"],["1F38A","confetti ball"],["1F38B","tanabata tree"],["1F38C","crossed flags"],["1F38D","bamboo pine decoration"],["1F38E","japanese dolls dolls japanese dolls"],["1F38F","carp streamer flags"],["1F390","wind chime"],["1F391","moon viewing ceremony rice scene"],["1F392","backpack school satchel"],["1F393","graduation cap mortar board"],["1F396","medal military military medal"],["1F397","reminder ribbon"],["1F399","studio microphone"],["1F39A","level slider"],["1F39B","control knobs"],["1F39E","film frames film strip"],["1F39F","admission tickets tickets"],["1F3A0","carousel horse"],["1F3A1","ferris wheel"],["1F3A2","roller coaster"],["1F3A3","fishing pole fishing pole and fish"],["1F3A4","microphone"],["1F3A5","movie camera"],["1F3A6","cinema"],["1F3A7","headphone headphones"],["1F3A8","art artist palette"],["1F3A9","top hat tophat"],["1F3AA","circus tent"],["1F3AB","ticket"],["1F3AC","clapper clapper board"],["1F3AD","performing arts"],["1F3AE","video game"],["1F3AF","bullseye dart"],["1F3B0","slot machine"],["1F3B1","8ball pool 8 ball"],["1F3B2","game die"],["1F3B3","bowling"],["1F3B4","flower playing cards"],["1F3B5","musical note"],["1F3B6","musical notes notes"],["1F3B7","saxophone"],["1F3B8","guitar"],["1F3B9","musical keyboard"],["1F3BA","trumpet"],["1F3BB","violin"],["1F3BC","musical score"],["1F3BD","running shirt running shirt with sash"],["1F3BE","tennis"],["1F3BF","ski skis"],["1F3C0","basketball"],["1F3C1","checkered flag chequered flag"],["1F3C2","snowboarder"],["1F3C3","person running runner running"],["1F3C4","person surfing surfer"],["1F3C5","medal sports sports medal"],["1F3C6","trophy"],["1F3C7","horse racing"],["1F3C8","american football football"],["1F3C9","rugby football"],["1F3CA","person swimming swimmer"],["1F3CB","person lifting weights weight lifter weight lifting"],["1F3CC","golfer golfing person golfing"],["1F3CD","motorcycle racing motorcycle"],["1F3CE","racing car"],["1F3CF","cricket bat and ball cricket game"],["1F3D0","volleyball"],["1F3D1","field hockey field hockey stick and ball"],["1F3D2","ice hockey ice hockey stick and puck"],["1F3D3","ping pong table tennis paddle and ball"],["1F3D4","mountain snow snow capped mountain snow-capped mountain"],["1F3D5","camping"],["1F3D6","beach umbrella beach with umbrella"],["1F3D7","building construction"],["1F3D8","house buildings houses"],["1F3D9","cityscape"],["1F3DA","derelict house derelict house building"],["1F3DB","classical building"],["1F3DC","desert"],["1F3DD","desert island"],["1F3DE","national park"],["1F3DF","stadium"],["1F3E0","house"],["1F3E1","house with garden"],["1F3E2","office office building"],["1F3E3","japanese post office japanese post office post office"],["1F3E4","european post office post office"],["1F3E5","hospital"],["1F3E6","bank"],["1F3E7","atm sign atm atm sign"],["1F3E8","hotel"],["1F3E9","love hotel"],["1F3EA","convenience store"],["1F3EB","school"],["1F3EC","department store"],["1F3ED","factory"],["1F3EE","izakaya lantern lantern red paper lantern"],["1F3EF","japanese castle japanese castle"],["1F3F0","castle european castle"],["1F3F3","waving white flag white flag"],["1F3F4","black flag waving black flag"],["1F3F5","rosette"],["1F3F7","label"],["1F3F8","badminton badminton racquet and shuttlecock"],["1F3F9","bow and arrow"],["1F3FA","amphora"],["1F400","rat"],["1F401","mouse mouse2"],["1F402","ox"],["1F403","water buffalo"],["1F404","cow cow2"],["1F405","tiger tiger2"],["1F406","leopard"],["1F407","rabbit rabbit2"],["1F408","cat cat2"],["1F409","dragon"],["1F40A","crocodile"],["1F40B","whale whale2"],["1F40C","snail"],["1F40D","snake"],["1F40E","horse racehorse"],["1F40F","ram"],["1F410","goat"],["1F411","ewe sheep"],["1F412","monkey"],["1F413","rooster"],["1F414","chicken"],["1F415","dog dog2"],["1F416","pig pig2"],["1F417","boar"],["1F418","elephant"],["1F419","octopus"],["1F41A","shell spiral shell"],["1F41B","bug"],["1F41C","ant"],["1F41D","bee honeybee"],["1F41E","beetle lady beetle"],["1F41F","fish"],["1F420","tropical fish"],["1F421","blowfish"],["1F422","turtle"],["1F423","hatching chick"],["1F424","baby chick"],["1F425","front facing baby chick front-facing baby chick hatched chick"],["1F426","bird"],["1F427","penguin"],["1F428","koala"],["1F429","poodle"],["1F42A","camel dromedary camel"],["1F42B","camel two hump camel two-hump camel"],["1F42C","dolphin flipper"],["1F42D","mouse mouse face"],["1F42E","cow cow face"],["1F42F","tiger tiger face"],["1F430","rabbit rabbit face"],["1F431","cat cat face"],["1F432","dragon face"],["1F433","spouting whale whale"],["1F434","horse horse face"],["1F435","monkey face"],["1F436","dog dog face"],["1F437","pig pig face"],["1F438","frog"],["1F439","hamster"],["1F43A","wolf"],["1F43B","bear"],["1F43C","panda panda face"],["1F43D","pig nose"],["1F43E","feet paw prints"],["1F43F","chipmunk"],["1F440","eyes"],["1F441","eye"],["1F442","ear"],["1F443","nose"],["1F444","lips mouth"],["1F445","tongue"],["1F446","backhand index pointing up point up 2"],["1F447","backhand index pointing down point down"],["1F448","backhand index pointing left point left"],["1F449","backhand index pointing right point right"],["1F44A","facepunch fist oncoming oncoming fist punch"],["1F44B","wave waving hand"],["1F44C","ok hand ok hand"],["1F44D","+1 thumbs up thumbsup"],["1F44E"," 1 -1 thumbs down thumbsdown"],["1F44F","clap clapping hands"],["1F450","open hands"],["1F451","crown"],["1F452","womans hat woman’s hat"],["1F453","eyeglasses glasses"],["1F454","necktie"],["1F455","shirt t shirt t-shirt tshirt"],["1F456","jeans"],["1F457","dress"],["1F458","kimono"],["1F459","bikini"],["1F45A","womans clothes woman’s clothes"],["1F45B","purse"],["1F45C","handbag"],["1F45D","clutch bag pouch"],["1F45E","mans shoe man’s shoe shoe"],["1F45F","athletic shoe running shoe"],["1F460","high heel high heeled shoe high-heeled shoe"],["1F461","sandal womans sandal woman’s sandal"],["1F462","boot womans boot woman’s boot"],["1F463","footprints"],["1F464","bust in silhouette"],["1F465","busts in silhouette"],["1F466","boy"],["1F467","girl"],["1F468","man"],["1F469","woman"],["1F46A","family"],["1F46B","couple woman and man holding hands"],["1F46C","men holding hands two men holding hands"],["1F46D","two women holding hands women holding hands"],["1F46E","cop police officer"],["1F46F","dancers people with bunny ears"],["1F470","person with veil"],["1F471","blond haired person person blond hair person with blond hair"],["1F472","man with gua pi mao person with skullcap"],["1F473","person wearing turban person with turban"],["1F474","old man older man"],["1F475","old woman older woman"],["1F476","baby"],["1F477","construction worker"],["1F478","princess"],["1F479","japanese ogre ogre"],["1F47A","goblin japanese goblin"],["1F47B","ghost"],["1F47C","angel baby angel"],["1F47D","alien"],["1F47E","alien monster space invader"],["1F47F","angry face with horns imp"],["1F480","skull"],["1F481","information desk person person tipping hand tipping hand person"],["1F482","guard"],["1F483","dancer woman dancing"],["1F484","lipstick"],["1F485","nail care nail polish"],["1F486","massage person getting massage"],["1F487","haircut person getting haircut"],["1F488","barber barber pole"],["1F489","syringe"],["1F48A","pill"],["1F48B","kiss kiss mark"],["1F48C","love letter"],["1F48D","ring"],["1F48E","gem gem stone"],["1F48F","couplekiss kiss"],["1F490","bouquet"],["1F491","couple with heart"],["1F492","wedding"],["1F493","beating heart heartbeat"],["1F494","broken heart"],["1F495","two hearts"],["1F496","sparkling heart"],["1F497","growing heart heartpulse"],["1F498","cupid heart with arrow"],["1F499","blue heart"],["1F49A","green heart"],["1F49B","yellow heart"],["1F49C","purple heart"],["1F49D","gift heart heart with ribbon"],["1F49E","revolving hearts"],["1F49F","heart decoration"],["1F4A0","diamond shape with a dot inside diamond with a dot"],["1F4A1","bulb light bulb"],["1F4A2","anger anger symbol"],["1F4A3","bomb"],["1F4A4","zzz zzz"],["1F4A5","boom collision"],["1F4A6","sweat droplets sweat drops"],["1F4A7","droplet"],["1F4A8","dash dashing away"],["1F4A9","hankey pile of poo poop shit"],["1F4AA","flexed biceps muscle"],["1F4AB","dizzy"],["1F4AC","speech balloon"],["1F4AD","thought balloon"],["1F4AE","white flower"],["1F4AF","100 hundred points"],["1F4B0","money bag moneybag"],["1F4B1","currency exchange"],["1F4B2","heavy dollar sign"],["1F4B3","credit card"],["1F4B4","yen yen banknote"],["1F4B5","dollar dollar banknote"],["1F4B6","euro euro banknote"],["1F4B7","pound pound banknote"],["1F4B8","money with wings"],["1F4B9","chart chart increasing with yen"],["1F4BA","seat"],["1F4BB","computer laptop"],["1F4BC","briefcase"],["1F4BD","computer disk minidisc"],["1F4BE","floppy disk"],["1F4BF","cd optical disk"],["1F4C0","dvd"],["1F4C1","file folder"],["1F4C2","open file folder"],["1F4C3","page with curl"],["1F4C4","page facing up"],["1F4C5","calendar date"],["1F4C6","calendar tear off calendar tear-off calendar"],["1F4C7","card index"],["1F4C8","chart increasing chart with upwards trend"],["1F4C9","chart decreasing chart with downwards trend"],["1F4CA","bar chart"],["1F4CB","clipboard"],["1F4CC","pushpin"],["1F4CD","round pushpin"],["1F4CE","paperclip"],["1F4CF","straight ruler"],["1F4D0","triangular ruler"],["1F4D1","bookmark tabs"],["1F4D2","ledger"],["1F4D3","notebook"],["1F4D4","notebook with decorative cover"],["1F4D5","closed book"],["1F4D6","book open book"],["1F4D7","green book"],["1F4D8","blue book"],["1F4D9","orange book"],["1F4DA","books"],["1F4DB","name badge"],["1F4DC","scroll"],["1F4DD","memo pencil"],["1F4DE","telephone receiver"],["1F4DF","pager"],["1F4E0","fax fax machine"],["1F4E1","satellite satellite antenna"],["1F4E2","loudspeaker"],["1F4E3","mega megaphone"],["1F4E4","outbox tray"],["1F4E5","inbox tray"],["1F4E6","package"],["1F4E7","e mail e-mail email"],["1F4E8","incoming envelope"],["1F4E9","envelope with arrow"],["1F4EA","closed mailbox with lowered flag mailbox closed"],["1F4EB","closed mailbox with raised flag mailbox"],["1F4EC","mailbox with mail open mailbox with raised flag"],["1F4ED","mailbox with no mail open mailbox with lowered flag"],["1F4EE","postbox"],["1F4EF","postal horn"],["1F4F0","newspaper"],["1F4F1","iphone mobile phone"],["1F4F2","calling mobile phone with arrow"],["1F4F3","vibration mode"],["1F4F4","mobile phone off"],["1F4F5","no mobile phones"],["1F4F6","antenna bars signal strength"],["1F4F7","camera"],["1F4F8","camera flash camera with flash"],["1F4F9","video camera"],["1F4FA","television tv"],["1F4FB","radio"],["1F4FC","vhs videocassette"],["1F4FD","film projector"],["1F4FF","prayer beads"],["1F500","shuffle tracks button twisted rightwards arrows"],["1F501","repeat repeat button"],["1F502","repeat one repeat single button"],["1F503","arrows clockwise clockwise vertical arrows"],["1F504","arrows counterclockwise counterclockwise arrows button"],["1F505","dim button low brightness"],["1F506","bright button high brightness"],["1F507","mute muted speaker"],["1F508","speaker speaker low volume"],["1F509","sound speaker medium volume"],["1F50A","loud sound speaker high volume"],["1F50B","battery"],["1F50C","electric plug"],["1F50D","mag magnifying glass tilted left"],["1F50E","mag right magnifying glass tilted right"],["1F50F","lock with ink pen locked with pen"],["1F510","closed lock with key locked with key"],["1F511","key"],["1F512","lock locked"],["1F513","unlock unlocked"],["1F514","bell"],["1F515","bell with slash no bell"],["1F516","bookmark"],["1F517","link"],["1F518","radio button"],["1F519","back arrow back back arrow"],["1F51A","end arrow end end arrow"],["1F51B","on! arrow on on arrow on! arrow"],["1F51C","soon arrow soon soon arrow"],["1F51D","top arrow top top arrow"],["1F51E","no one under eighteen underage"],["1F51F","keycap 10 keycap ten ten"],["1F520","capital abcd input latin uppercase"],["1F521","abcd input latin lowercase"],["1F522","1234 input numbers"],["1F523","input symbols symbols"],["1F524","abc input latin letters"],["1F525","fire"],["1F526","flashlight"],["1F527","wrench"],["1F528","hammer"],["1F529","nut and bolt"],["1F52A","hocho kitchen knife knife"],["1F52B","gun water pistol"],["1F52C","microscope"],["1F52D","telescope"],["1F52E","crystal ball"],["1F52F","dotted six pointed star dotted six-pointed star six pointed star"],["1F530","japanese symbol for beginner beginner japanese symbol for beginner"],["1F531","trident trident emblem"],["1F532","black square button"],["1F533","white square button"],["1F534","red circle"],["1F535","blue circle large blue circle"],["1F536","large orange diamond"],["1F537","large blue diamond"],["1F538","small orange diamond"],["1F539","small blue diamond"],["1F53A","red triangle pointed up small red triangle"],["1F53B","red triangle pointed down small red triangle down"],["1F53C","arrow up small upwards button"],["1F53D","arrow down small downwards button"],["1F549","om om symbol"],["1F54A","dove dove of peace"],["1F54B","kaaba"],["1F54C","mosque"],["1F54D","synagogue"],["1F54E","menorah menorah with nine branches"],["1F550","clock1 one oclock one o’clock"],["1F551","clock2 two oclock two o’clock"],["1F552","clock3 three oclock three o’clock"],["1F553","clock4 four oclock four o’clock"],["1F554","clock5 five oclock five o’clock"],["1F555","clock6 six oclock six o’clock"],["1F556","clock7 seven oclock seven o’clock"],["1F557","clock8 eight oclock eight o’clock"],["1F558","clock9 nine oclock nine o’clock"],["1F559","clock10 ten oclock ten o’clock"],["1F55A","clock11 eleven oclock eleven o’clock"],["1F55B","clock12 twelve oclock twelve o’clock"],["1F55C","clock130 one thirty one-thirty"],["1F55D","clock230 two thirty two-thirty"],["1F55E","clock330 three thirty three-thirty"],["1F55F","clock430 four thirty four-thirty"],["1F560","clock530 five thirty five-thirty"],["1F561","clock630 six thirty six-thirty"],["1F562","clock730 seven thirty seven-thirty"],["1F563","clock830 eight thirty eight-thirty"],["1F564","clock930 nine thirty nine-thirty"],["1F565","clock1030 ten thirty ten-thirty"],["1F566","clock1130 eleven thirty eleven-thirty"],["1F567","clock1230 twelve thirty twelve-thirty"],["1F56F","candle"],["1F570","mantelpiece clock"],["1F573","hole"],["1F574","business suit levitating man in business suit levitating person in suit levitating"],["1F575","detective sleuth or spy"],["1F576","dark sunglasses sunglasses"],["1F577","spider"],["1F578","spider web"],["1F579","joystick"],["1F57A","man dancing"],["1F587","linked paperclips paperclips"],["1F58A","lower left ballpoint pen pen"],["1F58B","fountain pen lower left fountain pen"],["1F58C","lower left paintbrush paintbrush"],["1F58D","crayon lower left crayon"],["1F590","hand with fingers splayed raised hand with fingers splayed"],["1F595","fu middle finger reversed hand with middle finger extended"],["1F596","raised hand with part between middle and ring fingers vulcan salute"],["1F5A4","black heart"],["1F5A5","desktop computer"],["1F5A8","printer"],["1F5B1","computer mouse three button mouse"],["1F5B2","trackball"],["1F5BC","frame with picture framed picture"],["1F5C2","card index dividers"],["1F5C3","card file box"],["1F5C4","file cabinet"],["1F5D1","wastebasket"],["1F5D2","spiral note pad spiral notepad"],["1F5D3","spiral calendar spiral calendar pad"],["1F5DC","clamp compression"],["1F5DD","old key"],["1F5DE","newspaper roll rolled up newspaper rolled-up newspaper"],["1F5E1","dagger dagger knife"],["1F5E3","speaking head speaking head in silhouette"],["1F5E8","left speech bubble"],["1F5EF","right anger bubble"],["1F5F3","ballot box ballot box with ballot"],["1F5FA","world map"],["1F5FB","mount fuji"],["1F5FC","tokyo tower tokyo tower"],["1F5FD","statue of liberty statue of liberty"],["1F5FE","japan map of japan map of japan"],["1F5FF","moai moyai"],["1F600","grinning grinning face"],["1F601","beaming face with smiling eyes grin"],["1F602","face with tears of joy joy"],["1F603","grinning face with big eyes smiley"],["1F604","grinning face with smiling eyes smile"],["1F605","grinning face with sweat sweat smile"],["1F606","grinning squinting face laughing satisfied"],["1F607","innocent smiling face with halo"],["1F608","smiling face with horns smiling imp"],["1F609","wink winking face"],["1F60A","blush smiling face with smiling eyes"],["1F60B","face savoring food yum"],["1F60C","relieved relieved face"],["1F60D","heart eyes smiling face with heart eyes smiling face with heart-eyes"],["1F60E","smiling face with sunglasses sunglasses"],["1F60F","smirk smirking face"],["1F610","neutral face"],["1F611","expressionless expressionless face"],["1F612","unamused unamused face"],["1F613","downcast face with sweat sweat"],["1F614","pensive pensive face"],["1F615","confused confused face"],["1F616","confounded confounded face"],["1F617","kissing kissing face"],["1F618","face blowing a kiss kissing heart"],["1F619","kissing face with smiling eyes kissing smiling eyes"],["1F61A","kissing closed eyes kissing face with closed eyes"],["1F61B","face with tongue stuck out tongue"],["1F61C","stuck out tongue winking eye winking face with tongue"],["1F61D","squinting face with tongue stuck out tongue closed eyes"],["1F61E","disappointed disappointed face"],["1F61F","worried worried face"],["1F620","angry angry face"],["1F621","enraged face pout rage"],["1F622","cry crying face"],["1F623","persevere persevering face"],["1F624","face with steam from nose triumph"],["1F625","disappointed relieved sad but relieved face"],["1F626","frowning frowning face with open mouth"],["1F627","anguished anguished face"],["1F628","fearful fearful face"],["1F629","weary weary face"],["1F62A","sleepy sleepy face"],["1F62B","tired face"],["1F62C","grimacing grimacing face"],["1F62D","loudly crying face sob"],["1F62E","face with open mouth open mouth"],["1F62F","hushed hushed face"],["1F630","anxious face with sweat cold sweat"],["1F631","face screaming in fear scream"],["1F632","astonished astonished face"],["1F633","flushed flushed face"],["1F634","sleeping sleeping face"],["1F635","dizzy face face with crossed out eyes face with crossed-out eyes knocked out face"],["1F636","face without mouth no mouth"],["1F637","face with medical mask mask"],["1F638","grinning cat with smiling eyes smile cat"],["1F639","cat with tears of joy joy cat"],["1F63A","grinning cat smiley cat"],["1F63B","heart eyes cat smiling cat with heart eyes smiling cat with heart-eyes"],["1F63C","cat with wry smile smirk cat"],["1F63D","kissing cat"],["1F63E","pouting cat"],["1F63F","crying cat crying cat face"],["1F640","scream cat weary cat"],["1F641","slightly frowning face"],["1F642","slightly smiling face"],["1F643","upside down face upside-down face"],["1F644","face with rolling eyes roll eyes"],["1F645","no good person gesturing no person gesturing no"],["1F646","ok person person gesturing ok person gesturing ok"],["1F647","bow person bowing"],["1F648","see no evil see no evil monkey see-no-evil monkey"],["1F649","hear no evil hear no evil monkey hear-no-evil monkey"],["1F64A","speak no evil speak no evil monkey speak-no-evil monkey"],["1F64B","person raising hand raising hand"],["1F64C","raised hands raising hands"],["1F64D","frowning person person frowning"],["1F64E","person pouting person with pouting face pouting face"],["1F64F","folded hands pray"],["1F680","rocket"],["1F681","helicopter"],["1F682","locomotive steam locomotive"],["1F683","railway car"],["1F684","bullettrain side high speed train high-speed train"],["1F685","bullet train bullettrain front"],["1F686","train train2"],["1F687","metro"],["1F688","light rail"],["1F689","station"],["1F68A","tram"],["1F68B","train tram car"],["1F68C","bus"],["1F68D","oncoming bus"],["1F68E","trolleybus"],["1F68F","bus stop busstop"],["1F690","minibus"],["1F691","ambulance"],["1F692","fire engine"],["1F693","police car"],["1F694","oncoming police car"],["1F695","taxi"],["1F696","oncoming taxi"],["1F697","automobile car red car"],["1F698","oncoming automobile"],["1F699","blue car sport utility vehicle"],["1F69A","delivery truck truck"],["1F69B","articulated lorry"],["1F69C","tractor"],["1F69D","monorail"],["1F69E","mountain railway"],["1F69F","suspension railway"],["1F6A0","mountain cableway"],["1F6A1","aerial tramway"],["1F6A2","ship"],["1F6A3","person rowing boat rowboat"],["1F6A4","speedboat"],["1F6A5","horizontal traffic light traffic light"],["1F6A6","vertical traffic light"],["1F6A7","construction"],["1F6A8","police car light rotating light"],["1F6A9","triangular flag triangular flag on post"],["1F6AA","door"],["1F6AB","no entry sign prohibited"],["1F6AC","cigarette smoking"],["1F6AD","no smoking"],["1F6AE","litter in bin sign put litter in its place"],["1F6AF","do not litter no littering"],["1F6B0","potable water"],["1F6B1","non potable water non-potable water"],["1F6B2","bicycle bike"],["1F6B3","no bicycles"],["1F6B4","bicyclist person biking"],["1F6B5","mountain bicyclist person mountain biking"],["1F6B6","person walking walking"],["1F6B7","no pedestrians"],["1F6B8","children crossing"],["1F6B9","mens mens room men’s room"],["1F6BA","womens womens room women’s room"],["1F6BB","restroom"],["1F6BC","baby symbol"],["1F6BD","toilet"],["1F6BE","water closet wc"],["1F6BF","shower"],["1F6C0","bath person taking bath"],["1F6C1","bathtub"],["1F6C2","passport control"],["1F6C3","customs"],["1F6C4","baggage claim"],["1F6C5","left luggage"],["1F6CB","couch and lamp"],["1F6CC","person in bed sleeping accommodation sleeping bed"],["1F6CD","shopping shopping bags"],["1F6CE","bellhop bell"],["1F6CF","bed"],["1F6D0","place of worship"],["1F6D1","stop sign"],["1F6D2","shopping cart"],["1F6D5","hindu temple"],["1F6D6","hut"],["1F6D7","elevator"],["1F6D8","landslide"],["1F6DC","wireless"],["1F6DD","playground slide"],["1F6DE","wheel"],["1F6DF","ring buoy"],["1F6E0","hammer and wrench"],["1F6E1","shield"],["1F6E2","oil drum"],["1F6E3","motorway"],["1F6E4","railway track"],["1F6E5","motor boat"],["1F6E9","small airplane"],["1F6EB","airplane departure flight departure"],["1F6EC","airplane arrival airplane arriving flight arrival"],["1F6F0","artificial satellite satellite"],["1F6F3","passenger ship"],["1F6F4","kick scooter"],["1F6F5","motor scooter"],["1F6F6","canoe"],["1F6F7","sled"],["1F6F8","flying saucer"],["1F6F9","skateboard"],["1F6FA","auto rickshaw"],["1F6FB","pickup truck"],["1F6FC","roller skate"],["1F7E0","orange circle"],["1F7E1","yellow circle"],["1F7E2","green circle"],["1F7E3","purple circle"],["1F7E4","brown circle"],["1F7E5","red square"],["1F7E6","blue square"],["1F7E7","orange square"],["1F7E8","yellow square"],["1F7E9","green square"],["1F7EA","purple square"],["1F7EB","brown square"],["1F7F0","heavy equals sign"],["1F90C","pinched fingers"],["1F90D","white heart"],["1F90E","brown heart"],["1F90F","pinching hand"],["1F910","zipper mouth face zipper-mouth face"],["1F911","money mouth face money-mouth face"],["1F912","face with thermometer"],["1F913","nerd face"],["1F914","thinking thinking face"],["1F915","face with head bandage face with head-bandage"],["1F916","robot robot face"],["1F917","hugging face hugs smiling face with open hands"],["1F918","metal sign of the horns"],["1F919","call me hand"],["1F91A","raised back of hand"],["1F91B","fist left left facing fist left-facing fist"],["1F91C","fist right right facing fist right-facing fist"],["1F91D","handshake"],["1F91E","crossed fingers"],["1F91F","love you gesture love-you gesture"],["1F920","cowboy hat face"],["1F921","clown face"],["1F922","nauseated face"],["1F923","rofl rolling on the floor laughing"],["1F924","drooling face"],["1F925","lying face"],["1F926","facepalm person facepalming"],["1F927","sneezing face"],["1F928","face with raised eyebrow raised eyebrow"],["1F929","star struck star-struck"],["1F92A","zany face"],["1F92B","shushing face"],["1F92C","cursing face face with symbols on mouth"],["1F92D","face with hand over mouth hand over mouth"],["1F92E","face vomiting vomiting face"],["1F92F","exploding head"],["1F930","pregnant woman"],["1F931","breast feeding breast-feeding"],["1F932","palms up together"],["1F933","selfie"],["1F934","prince"],["1F935","person in tuxedo"],["1F936","mrs. claus mrs claus"],["1F937","person shrugging shrug"],["1F938","cartwheeling person cartwheeling"],["1F939","juggling person person juggling"],["1F93A","person fencing"],["1F93C","people wrestling wrestling"],["1F93D","person playing water polo water polo"],["1F93E","handball person person playing handball"],["1F93F","diving mask"],["1F940","wilted flower"],["1F941","drum"],["1F942","clinking glasses"],["1F943","tumbler glass"],["1F944","spoon"],["1F945","goal net"],["1F947","1st place medal"],["1F948","2nd place medal"],["1F949","3rd place medal"],["1F94A","boxing glove"],["1F94B","martial arts uniform"],["1F94C","curling stone"],["1F94D","lacrosse"],["1F94E","softball"],["1F94F","flying disc"],["1F950","croissant"],["1F951","avocado"],["1F952","cucumber"],["1F953","bacon"],["1F954","potato"],["1F955","carrot"],["1F956","baguette bread"],["1F957","green salad"],["1F958","shallow pan of food"],["1F959","stuffed flatbread"],["1F95A","egg egg2"],["1F95B","glass of milk milk glass"],["1F95C","peanuts"],["1F95D","kiwi fruit"],["1F95E","pancakes"],["1F95F","dumpling"],["1F960","fortune cookie"],["1F961","takeout box"],["1F962","chopsticks"],["1F963","bowl with spoon"],["1F964","cup with straw"],["1F965","coconut"],["1F966","broccoli"],["1F967","pie"],["1F968","pretzel"],["1F969","cut of meat"],["1F96A","sandwich"],["1F96B","canned food"],["1F96C","leafy green"],["1F96D","mango"],["1F96E","moon cake"],["1F96F","bagel"],["1F970","smiling face with hearts smiling face with three hearts"],["1F971","yawning face"],["1F972","smiling face with tear"],["1F973","partying face"],["1F974","woozy face"],["1F975","hot face"],["1F976","cold face"],["1F977","ninja"],["1F978","disguised face"],["1F979","face holding back tears"],["1F97A","pleading face"],["1F97B","sari"],["1F97C","lab coat"],["1F97D","goggles"],["1F97E","hiking boot"],["1F97F","flat shoe"],["1F980","crab"],["1F981","lion lion face"],["1F982","scorpion"],["1F983","turkey"],["1F984","unicorn unicorn face"],["1F985","eagle"],["1F986","duck"],["1F987","bat"],["1F988","shark"],["1F989","owl"],["1F98A","fox fox face"],["1F98B","butterfly"],["1F98C","deer"],["1F98D","gorilla harambe"],["1F98E","lizard"],["1F98F","rhinoceros"],["1F990","shrimp"],["1F991","squid"],["1F992","giraffe"],["1F993","zebra"],["1F994","hedgehog"],["1F995","sauropod"],["1F996","t-rex t rex t-rex"],["1F997","cricket"],["1F998","kangaroo"],["1F999","llama"],["1F99A","peacock"],["1F99B","hippopotamus"],["1F99C","parrot"],["1F99D","raccoon"],["1F99E","lobster"],["1F99F","mosquito"],["1F9A0","microbe"],["1F9A1","badger"],["1F9A2","swan"],["1F9A3","mammoth"],["1F9A4","dodo"],["1F9A5","sloth"],["1F9A6","otter"],["1F9A7","orangutan"],["1F9A8","skunk"],["1F9A9","flamingo"],["1F9AA","oyster"],["1F9AB","beaver"],["1F9AC","bison"],["1F9AD","seal"],["1F9AE","guide dog"],["1F9AF","probing cane white cane"],["1F9B0","red hair"],["1F9B1","curly hair"],["1F9B2","bald"],["1F9B3","white hair"],["1F9B4","bone"],["1F9B5","leg"],["1F9B6","foot"],["1F9B7","tooth"],["1F9B8","superhero"],["1F9B9","supervillain"],["1F9BA","safety vest"],["1F9BB","ear with hearing aid"],["1F9BC","motorized wheelchair"],["1F9BD","manual wheelchair"],["1F9BE","mechanical arm"],["1F9BF","mechanical leg"],["1F9C0","cheese cheese wedge"],["1F9C1","cupcake"],["1F9C2","salt"],["1F9C3","beverage box"],["1F9C4","garlic"],["1F9C5","onion"],["1F9C6","falafel"],["1F9C7","waffle"],["1F9C8","butter"],["1F9C9","mate"],["1F9CA","ice ice cube"],["1F9CB","bubble tea"],["1F9CC","troll"],["1F9CD","person standing standing person"],["1F9CE","kneeling person person kneeling"],["1F9CF","deaf person"],["1F9D0","face with monocle monocle face"],["1F9D1","adult person"],["1F9D2","child"],["1F9D3","older adult older person"],["1F9D4","bearded person person beard"],["1F9D5","woman with headscarf"],["1F9D6","person in steamy room sauna person"],["1F9D7","climbing person climbing"],["1F9D8","lotus position person in lotus position"],["1F9D9","mage"],["1F9DA","fairy"],["1F9DB","vampire"],["1F9DC","merperson"],["1F9DD","elf"],["1F9DE","genie"],["1F9DF","zombie"],["1F9E0","brain"],["1F9E1","orange heart"],["1F9E2","billed cap"],["1F9E3","scarf"],["1F9E4","gloves"],["1F9E5","coat"],["1F9E6","socks"],["1F9E7","red envelope"],["1F9E8","firecracker"],["1F9E9","jigsaw puzzle piece"],["1F9EA","test tube"],["1F9EB","petri dish"],["1F9EC","dna"],["1F9ED","compass"],["1F9EE","abacus"],["1F9EF","fire extinguisher"],["1F9F0","toolbox"],["1F9F1","brick bricks"],["1F9F2","magnet"],["1F9F3","luggage"],["1F9F4","lotion bottle"],["1F9F5","thread"],["1F9F6","yarn"],["1F9F7","safety pin"],["1F9F8","teddy bear"],["1F9F9","broom"],["1F9FA","basket"],["1F9FB","roll of paper"],["1F9FC","soap"],["1F9FD","sponge"],["1F9FE","receipt"],["1F9FF","nazar amulet"],["1FA70","ballet shoes"],["1FA71","one piece swimsuit one-piece swimsuit"],["1FA72","briefs swim brief"],["1FA73","shorts"],["1FA74","thong sandal"],["1FA75","light blue heart"],["1FA76","grey heart"],["1FA77","pink heart"],["1FA78","drop of blood"],["1FA79","adhesive bandage"],["1FA7A","stethoscope"],["1FA7B","x ray x-ray"],["1FA7C","crutch"],["1FA80","yo yo yo-yo"],["1FA81","kite"],["1FA82","parachute"],["1FA83","boomerang"],["1FA84","magic wand"],["1FA85","pinata piñata"],["1FA86","nesting dolls"],["1FA87","maracas"],["1FA88","flute"],["1FA89","harp"],["1FA8A","trombone"],["1FA8E","treasure chest"],["1FA8F","shovel"],["1FA90","ringed planet"],["1FA91","chair"],["1FA92","razor"],["1FA93","axe"],["1FA94","diya lamp"],["1FA95","banjo"],["1FA96","military helmet"],["1FA97","accordion"],["1FA98","long drum"],["1FA99","coin"],["1FA9A","carpentry saw"],["1FA9B","screwdriver"],["1FA9C","ladder"],["1FA9D","hook"],["1FA9E","mirror"],["1FA9F","window"],["1FAA0","plunger"],["1FAA1","sewing needle"],["1FAA2","knot"],["1FAA3","bucket"],["1FAA4","mouse trap"],["1FAA5","toothbrush"],["1FAA6","headstone"],["1FAA7","placard"],["1FAA8","rock"],["1FAA9","mirror ball"],["1FAAA","identification card"],["1FAAB","low battery"],["1FAAC","hamsa"],["1FAAD","folding hand fan"],["1FAAE","hair pick"],["1FAAF","khanda"],["1FAB0","fly"],["1FAB1","worm"],["1FAB2","beetle"],["1FAB3","cockroach"],["1FAB4","potted plant"],["1FAB5","wood"],["1FAB6","feather"],["1FAB7","lotus"],["1FAB8","coral"],["1FAB9","empty nest"],["1FABA","nest with eggs"],["1FABB","hyacinth"],["1FABC","jellyfish"],["1FABD","wing"],["1FABE","leafless tree"],["1FABF","goose"],["1FAC0","anatomical heart"],["1FAC1","lungs"],["1FAC2","people hugging"],["1FAC3","pregnant man"],["1FAC4","pregnant person"],["1FAC5","person with crown"],["1FAC6","fingerprint"],["1FAC8","hairy creature"],["1FACD","orca"],["1FACE","moose"],["1FACF","donkey"],["1FAD0","blueberries"],["1FAD1","bell pepper"],["1FAD2","olive"],["1FAD3","flatbread"],["1FAD4","tamale"],["1FAD5","fondue"],["1FAD6","teapot"],["1FAD7","pouring liquid"],["1FAD8","beans"],["1FAD9","jar"],["1FADA","ginger root"],["1FADB","pea pod"],["1FADC","root vegetable"],["1FADF","splatter"],["1FAE0","melting face"],["1FAE1","saluting face"],["1FAE2","face with open eyes and hand over mouth"],["1FAE3","face with peeking eye"],["1FAE4","face with diagonal mouth"],["1FAE5","dotted line face"],["1FAE6","biting lip"],["1FAE7","bubbles"],["1FAE8","shaking face"],["1FAE9","face with bags under eyes"],["1FAEA","distorted face"],["1FAEF","fight cloud"],["1FAF0","hand with index finger and thumb crossed"],["1FAF1","rightwards hand"],["1FAF2","leftwards hand"],["1FAF3","palm down hand"],["1FAF4","palm up hand"],["1FAF5","index pointing at the viewer"],["1FAF6","heart hands"],["1FAF7","leftwards pushing hand"],["1FAF8","rightwards pushing hand"]];
const SP_EMOJI = {
    cara:"face",sonrisa:"smile",feliz:"happy",risa:"laugh",reir:"laugh",amor:"love",
    corazon:"heart","corazón":"heart",corazones:"heart",beso:"kiss",fuego:"fire",
    estrella:"star",estrellas:"star",brillo:"sparkles",destello:"sparkles",destellos:"sparkles",
    sol:"sun",luna:"moon",flor:"flower",flores:"flower",rosa:"rose",arbol:"tree","árbol":"tree",
    gato:"cat",perro:"dog",oso:"bear",leon:"lion","león":"lion",mariposa:"butterfly",
    pajaro:"bird","pájaro":"bird",pez:"fish",tortuga:"turtle",torta:"cake",pastel:"cake",
    globo:"balloon",globos:"balloon",regalo:"gift",fiesta:"party",corona:"crown",
    musica:"music","música":"music",nota:"musical",mano:"hand",pulgar:"thumbs",aplauso:"clap",
    arcoiris:"rainbow","arcoíris":"rainbow",unicornio:"unicorn",futbol:"soccer","fútbol":"soccer",
    pelota:"ball",auto:"car",avion:"airplane","avión":"airplane",casa:"house",dinero:"money",
    cafe:"coffee","café":"coffee",cerveza:"beer",vino:"wine",bebe:"baby","bebé":"baby",
    anillo:"ring",diamante:"gem",trofeo:"trophy",medalla:"medal",reloj:"clock",
    camara:"camera","cámara":"camera",foto:"camera",telefono:"phone","teléfono":"phone",
    triste:"sad",llorar:"cry",enojado:"angry",guino:"wink","guiño":"wink",
    lentes:"sunglasses",anteojos:"glasses",angel:"angel","ángel":"angel",diablo:"devil",
    fantasma:"ghost",calabaza:"pumpkin",nieve:"snow",lluvia:"rain",rayo:"lightning",
    check:"check tick",tilde:"check",ok:"ok",corazonrojo:"red heart"
};
let _stkTimer = null;
function _terminos(q) {
    q = (q || "").trim().toLowerCase();
    if (!q) return [];
    const t = [q];
    q.split(/\s+/).forEach(w => { if (SP_EMOJI[w]) t.push(SP_EMOJI[w]); });
    return t;
}
function abrirStickers(destino) {
    destinoStickerActual = destino;
    document.getElementById('modal-stickers').classList.remove('oculto');
    const inp = document.getElementById('buscar-sticker');
    if (inp) inp.value = "";
    renderStickers("");
    if (inp) inp.focus();
}
function renderStickers(q) {
    const grid = document.getElementById('grid-stickers');
    grid.innerHTML = "";
    const terms = _terminos(q);
    const frag = document.createDocumentFragment();
    let n = 0;
    for (let i = 0; i < EMOJIS_FULL.length; i++) {
        const c = EMOJIS_FULL[i][0], kw = EMOJIS_FULL[i][1];
        if (terms.length && !terms.some(t => kw.indexOf(t) >= 0)) continue;
        const url = OPENMOJI_BASE + c + ".png";
        const box = document.createElement('div');
        box.title = kw;
        box.style.cssText = "display:flex;align-items:center;justify-content:center;padding:6px;background:#fff;border:1px solid #e2e8f0;border-radius:6px;cursor:pointer;";
        const img = document.createElement('img');
        img.src = url; img.alt = kw; img.loading = "lazy"; img.decoding = "async";
        img.style.cssText = "width:40px;height:40px;object-fit:contain;";
        box.onclick = () => inyectarSticker(url);
        box.appendChild(img);
        frag.appendChild(box);
        n++;
    }
    if (!n) {
        const p = document.createElement('p');
        p.style.cssText = "grid-column:1/-1;text-align:center;color:#64748b;font-size:13px;padding:12px;";
        p.innerText = "Sin resultados. Probá otra palabra (en inglés funciona mejor).";
        frag.appendChild(p);
    }
    grid.appendChild(frag);
}
function filtrarStickers() {
    if (_stkTimer) clearTimeout(_stkTimer);
    const v = document.getElementById('buscar-sticker').value;
    _stkTimer = setTimeout(() => renderStickers(v), 120);
}
function cerrarStickers() {
    document.getElementById('modal-stickers').classList.add('oculto');
}
function inyectarSticker(url) {
    if (destinoStickerActual === 'calendario') { stickerCal(url); cerrarStickers(); return; }
    if (destinoStickerActual === 'taza') {
        const lienzo = document.getElementById("lienzo-taza");
        const img = document.createElement("img");
        img.crossOrigin = "anonymous";
        img.src = url;
        img.className = "foto-taza";
        img.style.left = "60px"; img.style.top = "60px"; img.style.width = "65px";
        img.style.zIndex = ++zTop;
        hacerArrastrable(img);
        lienzo.appendChild(img);
        seleccionarFotoTaza(img);
    } else {
        const lienzo = document.getElementById("lienzo-collage");
        if (lienzo.classList.contains("oculto")) {
            alert("Primero elegí una plantilla para armar el diseño.");
            cerrarStickers();
            return;
        }
        const img = document.createElement("img");
        img.crossOrigin = "anonymous";
        img.src = url;
        img.className = "foto-collage";
        img.style.left = "70px"; img.style.top = "70px"; img.style.width = "75px";
        img.style.zIndex = ++zTop;
        arrastrableCol(img);
        lienzo.appendChild(img);
        seleccionarCol(img);
    }
    cerrarStickers();
}


/* ===== Carrusel de novedades (pantalla de bienvenida) =====
   Para editar, cambia los items de NOVEDADES (emoji, titulo, texto, color).
   En la compu el carrusel es apaisado y los banners 16:9 lo llenan. En el
   celular parado es alto y angosto: un banner puede sumar `imgVertical`
   (una versión 3:5 o 9:16 del mismo diseño, por ejemplo 1080x1800) y ahí se
   usa esa. En una compu con pantalla ancha el carrusel queda más apaisado que
   16:9 (unos 2,3:1) y el banner deja franjas desenfocadas a los costados: puede
   sumar `imgAncha` (21:9, por ejemplo 2560x1100, con lo importante en el
   centro) y ahí se usa esa. Si una versión no carga, va la `img` de siempre. */
const pantallaParada = window.matchMedia("(orientation: portrait)");
/* 19/10 de la ventana deja el carrusel (ventana menos la barra de arriba) en
   unos 2:1: a partir de ahí el 21:9 entero llena más que el 16:9. */
const pantallaAncha = window.matchMedia("(min-aspect-ratio: 19/10)");
const NOVEDADES = [
    /* Revelado desde el celular. Tiene versión vertical para el celular
       parado. Lleva a la página del anuncio (?ver=revelar): las medidas con
       precio y WhatsApp a mano, en vez de «Elegí el tamaño», que es solo un menú. */
    { img: "assets/revela-celular.webp", imgFallback: "assets/revela-celular.jpg",
      imgVertical: "assets/revela-celular-vertical.webp", emoji: "📸",
      color: "#fcfc14", accion: "revelar", cta: "Ver medidas y precios ➜" },
    /* Bajamos las fotos del celu a un pendrive (servicio en el local, no está
       en el catálogo): lleva a su página, bajar-fotos-del-celular/, que es la
       que indexa Google y tiene el WhatsApp con el mismo mensaje del anuncio.
       Fuente editable en trelewflash-taller/carteles/banner-bajamos-fotos/. */
    { img: "assets/bajamos-fotos.webp", imgFallback: "assets/bajamos-fotos.jpg",
      imgVertical: "assets/bajamos-fotos-vertical.webp", imgAncha: "assets/bajamos-fotos-ancha.webp",
      emoji: "📱", color: "#111", accion: "pagina", pagina: "bajar-fotos-del-celular/",
      cta: "Ver cómo es ➜" },
    /* Recuerdo escolar: la portada de una carpeta, tal cual se entrega. Lleva a
       la pantalla con el presupuesto y el video.
       La portada es 10:7 y el carrusel 16:9: el asset ya viene encajado entero
       sobre un fondo desenfocado de sí misma, para no recortarle el marco.
       El cartel de abajo ("Jardín 0000…") es el de muestra, así que la leyenda
       del carrusel le cae encima a propósito y dice de qué se trata. */
    /* Sin `texto`: la leyenda va en una sola fila con el botón al lado. Los dos
       renglones de antes ("Carpetas y fotos personalizadas…") ocupaban en un
       celular más alto que la foto. Lo que falta contar ya está adentro. */
    { img: "assets/recuerdo-escolar.webp", imgFallback: "assets/recuerdo-escolar.jpg",
      imgVertical: "assets/recuerdo-escolar-vertical.webp",
      emoji: "🎒", titulo: "Recuerdo Escolar",
      color: "linear-gradient(135deg,#1e3a8a,#e11d48)", accion: "recuerdo", cta: "Ver la propuesta ➜" }
];

/* ===== Tarjeta demo: la foto viaja de la pared al celular =====
   Recorrido: colgada en la pared del living → se desprende y crece hasta el
   tamaño real de una 15x21 al lado del celular → se vuelve polaroid, se achica
   y se apoya sobre el teléfono.
   Todas las posiciones salen de ESCENA[] con la MISMA fórmula que renderCuadro(),
   así los tamaños relativos son los verdaderos y no una ilustración. */
const DEMO_VISTA_CM = { w: 15, h: 21 };
/* Cuerpo del teléfono dentro del SVG de la escena 'celularLado' (viewBox 1200x960). */
const DEMO_TEL = { x: 70, y: 186, w: 286, h: 587 };
const DEMO_DUR = 10000;

/* Las tres paradas del recorrido, en píxeles de la tarjeta.
   Cada escena se dibuja en un visor centrado con SU proporción, por eso hay que
   convertir de coordenadas de escena a coordenadas de tarjeta. */
function paradasDemoVista(W, H) {
    const L = ESCENA.pared, C = ESCENA.celularLado, cm = DEMO_VISTA_CM;
    const wL = H * (L.cropW / L.cropH), xL = (W - wL) / 2;
    const wC = H * (C.cropW / C.cropH), xC = (W - wC) / 2;

    // 1) colgada en la pared
    const p1w = cm.w * L.pxcm / L.cropW * wL, p1h = cm.h * L.pxcm / L.cropH * H;
    const p1 = { left: xL + L.baseFracX * wL - p1w / 2, top: L.baseFracY * H - p1h / 2, w: p1w, h: p1h };

    // 2) 15x21 al lado del celular (misma posición que usa el simulador)
    const p2w = cm.w * C.pxcm / C.cropW * wC, p2h = cm.h * C.pxcm / C.cropH * H;
    const p2 = { left: xC + C.baseFracX * wC - p2w / 2, top: C.baseFracY * H - p2h / 2, w: p2w, h: p2h };

    // 3) polaroid apoyada sobre el teléfono
    const telCx = xC + (DEMO_TEL.x + DEMO_TEL.w / 2) / C.cropW * wC;
    const telCy = (DEMO_TEL.y + DEMO_TEL.h / 2) / C.cropH * H;
    const p3w = DEMO_TEL.w * 0.78 / C.cropW * wC, p3h = p3w * 1.2;
    const p3 = { left: telCx - p3w / 2, top: telCy - p3h / 2, w: p3w, h: p3h };

    return { p1: p1, p2: p2, p3: p3 };
}

/* Un fotograma del recorrido: posición + estilo de marco (fino negro o polaroid). */
function cuadroDemo(p, polaroid, giro, opacidad) {
    const b = polaroid ? Math.max(3, p.w * 0.095) : 2;
    return {
        left: p.left + "px", top: p.top + "px", width: p.w + "px", height: p.h + "px",
        borderTopWidth: b + "px", borderRightWidth: b + "px", borderLeftWidth: b + "px",
        borderBottomWidth: (polaroid ? b * 2.6 : b) + "px",
        borderColor: polaroid ? "#ffffff" : "#111111",
        transform: "rotate(" + (giro || 0) + "deg)",
        opacity: opacidad == null ? 1 : opacidad
    };
}

function animarDemoVista(s) {
    const foto = s.querySelector(".dv-foto");
    const living = s.querySelector(".dv-living"), celu = s.querySelector(".dv-celu");
    const chipL = s.querySelector(".dv-chip-living"), chipC = s.querySelector(".dv-chip-celu");
    const r = s.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const P = paradasDemoVista(r.width, r.height);

    const quieto = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    (s.__anims || []).forEach(a => a.cancel());
    if (quieto) {                       // sin movimiento: la foto queda en la pared
        Object.assign(foto.style, cuadroDemo(P.p1, false, 0));
        living.style.opacity = 1; celu.style.opacity = 0;
        s.__anims = [];
        return;
    }

    const APAGADO = { background: "rgba(255,255,255,.82)", color: "#475569", borderColor: "transparent" };
    const ENCENDIDO = { background: "#ffffff", color: "#4a4a00", borderColor: "#4a4a00" };
    const op = (o) => ({ opacity: o });

    /* OJO: el easing va POR FOTOGRAMA (aplica al tramo que arranca en él).
       Puesto en las opciones deforma toda la línea de tiempo y desincroniza
       las paradas con el fundido de las escenas. */
    const SUAVE = "cubic-bezier(.4,0,.2,1)";
    const opts = { duration: DEMO_DUR, iterations: Infinity, easing: "linear" };

    const anims = [
        foto.animate([
            { offset: 0.00, ...cuadroDemo(P.p1, false, 0), easing: "linear" },       // colgada en la pared
            { offset: 0.16, ...cuadroDemo(P.p1, false, 0), easing: "ease-in" },
            { offset: 0.21, ...cuadroDemo(P.p1, false, -3), easing: SUAVE },         // se despega
            { offset: 0.44, ...cuadroDemo(P.p2, false, 0), easing: "linear" },       // ya es la 15x21
            { offset: 0.56, ...cuadroDemo(P.p2, false, 0), easing: SUAVE },
            { offset: 0.78, ...cuadroDemo(P.p3, true, -5), easing: "linear" },       // polaroid sobre el celular
            { offset: 0.92, ...cuadroDemo(P.p3, true, -5), easing: "linear" },
            { offset: 0.96, ...cuadroDemo(P.p3, true, -5, 0), easing: "linear" },
            { offset: 0.97, ...cuadroDemo(P.p1, false, 0, 0), easing: "linear" },    // vuelve invisible al inicio
            { offset: 1.00, ...cuadroDemo(P.p1, false, 0, 1) }
        ], opts),

        living.animate([
            { offset: 0, ...op(1), easing: "linear" }, { offset: 0.22, ...op(1), easing: "ease-in-out" },
            { offset: 0.36, ...op(0), easing: "linear" }, { offset: 0.95, ...op(0), easing: "ease-in-out" },
            { offset: 0.99, ...op(1), easing: "linear" }, { offset: 1, ...op(1) }
        ], opts),

        celu.animate([
            { offset: 0, ...op(0), easing: "linear" }, { offset: 0.22, ...op(0), easing: "ease-in-out" },
            { offset: 0.36, ...op(1), easing: "linear" }, { offset: 0.95, ...op(1), easing: "ease-in-out" },
            { offset: 0.99, ...op(0), easing: "linear" }, { offset: 1, ...op(0) }
        ], opts),

        chipL.animate([
            { offset: 0, ...ENCENDIDO }, { offset: 0.24, ...ENCENDIDO }, { offset: 0.34, ...APAGADO },
            { offset: 0.96, ...APAGADO }, { offset: 1, ...ENCENDIDO }
        ], opts),

        chipC.animate([
            { offset: 0, ...APAGADO }, { offset: 0.24, ...APAGADO }, { offset: 0.34, ...ENCENDIDO },
            { offset: 0.96, ...ENCENDIDO }, { offset: 1, ...APAGADO }
        ], opts)
    ];
    s.__anims = anims;
}

function armarSlideVista(s, n) {
    s.classList.add("con-img", "demo-vista");
    s.style.background = n.color || "#1f2937";
    [["pared", "living"], ["celularLado", "celu"]].forEach(function (par) {
        const escKey = par[0], suf = par[1], cfg = ESCENA[escKey];
        const fase = document.createElement("div");
        fase.className = "dv-fase dv-" + suf;
        const view = document.createElement("div");
        view.className = "dv-view";
        view.style.aspectRatio = cfg.cropW + " / " + cfg.cropH;
        view.style.backgroundImage = "url('" + cfg.img + "')";
        fase.appendChild(view); s.appendChild(fase);
    });
    const foto = document.createElement("div");
    foto.className = "dv-foto";
    s.appendChild(foto);
    const chips = document.createElement("div");
    chips.className = "dv-chips";
    chips.innerHTML = '<span class="dv-chip dv-chip-living">🛋 Living</span>' +
                      '<span class="dv-chip dv-chip-celu">📱 Celular</span>';
    s.appendChild(chips);
    /* Las paradas dependen del tamaño de la tarjeta: hay que rearmarlas al
       cambiar de tamaño, conservando el punto del recorrido. */
    requestAnimationFrame(() => animarDemoVista(s));
    window.addEventListener("resize", () => {
        const t = (s.__anims && s.__anims[0]) ? s.__anims[0].currentTime : 0;
        animarDemoVista(s);
        (s.__anims || []).forEach(a => { a.currentTime = t; });
    });
}
let novIdx = 0, novTimer = null;
/* Arma una tarjeta del carrusel a partir de un item como los de NOVEDADES.
   La usan los dos carruseles de la portada. */
function armarSlideNovedad(n, primera) {
    const s = document.createElement("div");
    s.className = "slide-nov";
    if (n.demo === "vista") {
        armarSlideVista(s, n);
        if (n.titulo || n.texto) {
            const cap = document.createElement("div"); cap.className = "nov-cap";
            if (n.titulo) { const h = document.createElement("h3"); h.textContent = n.titulo; cap.appendChild(h); }
            if (n.texto) { const p = document.createElement("p"); p.textContent = n.texto; cap.appendChild(p); }
            s.appendChild(cap);
        }
    } else if (n.img) {
        s.classList.add("con-img");
        /* Celular parado: si la novedad tiene versión vertical (imgVertical)
           va esa, llenando la pantalla; si no, el banner horizontal entero.
           Compu con pantalla ancha: la versión 21:9 (imgAncha), si la tiene. */
        const vertical = n.imgVertical && pantallaParada.matches;
        const ancha = !vertical && n.imgAncha && pantallaAncha.matches;
        const cubrir = vertical || n.ajuste === "cubrir";
        const fuente = vertical ? n.imgVertical : ancha ? n.imgAncha : n.img;
        if (cubrir) s.classList.add("cubrir");
        s.style.background = n.color || "linear-gradient(135deg,#111,#333)";
        const fb = document.createElement("div"); fb.className = "nov-fallback"; fb.textContent = n.emoji || "\u2728";
        const im = document.createElement("img"); im.className = "nov-img"; im.alt = n.titulo || "";
        /* La primera es lo que se ve al entrar: sin "lazy" y con prioridad alta
           (va precargada desde el <head>). Las demás esperan su turno. */
        if (primera) im.fetchPriority = "high"; else im.loading = "lazy";
        /* Si hay versi\u00f3n liviana (webp animado) se usa esa; ante cualquier
           falla se cae al formato original y, si tampoco carga, al emoji. */
        im.onerror = function () {
            if (fuente !== n.img && im.src.indexOf(fuente) !== -1) { im.src = n.img; return; }
            if (n.imgFallback && im.src.indexOf(n.imgFallback) === -1) { im.src = n.imgFallback; return; }
            im.style.display = "none";
        };
        im.src = fuente;
        s.appendChild(fb);
        /* Copia desenfocada de fondo, para que el banner entero no deje
           franjas lisas arriba y abajo. Si no carga, queda el color. */
        if (!cubrir) {
            const fo = document.createElement("img"); fo.className = "nov-fondo"; fo.alt = ""; fo.loading = "lazy";
            fo.setAttribute("aria-hidden", "true");
            fo.onerror = function () {
                if (fuente !== n.img && fo.src.indexOf(fuente) !== -1) { fo.src = n.img; return; }
                if (n.imgFallback && fo.src.indexOf(n.imgFallback) === -1) { fo.src = n.imgFallback; return; }
                fo.style.display = "none";
            };
            fo.src = fuente;
            s.appendChild(fo);
        }
        s.appendChild(im);
        if (n.titulo || n.texto) {
            const cap = document.createElement("div"); cap.className = "nov-cap";
            if (n.titulo) { const h = document.createElement("h3"); h.textContent = n.titulo; cap.appendChild(h); }
            if (n.texto) { const p = document.createElement("p"); p.textContent = n.texto; cap.appendChild(p); }
            s.appendChild(cap);
        }
    } else {
        s.style.background = n.color || "#4a4a00";
        const e = document.createElement("div"); e.className = "nov-emoji"; e.textContent = n.emoji || "";
        const h = document.createElement("h3"); h.textContent = n.titulo || "";
        const p = document.createElement("p"); p.textContent = n.texto || "";
        s.appendChild(e); s.appendChild(h); s.appendChild(p);
    }
    /* Novedad que lleva a una pantalla: además del cartelito, la
       tarjeta entera responde al toque (ver `levantar`, más abajo). */
    if (n.accion) {
        s.classList.add("nov-accion");
        const cta = document.createElement("button");
        cta.type = "button"; cta.className = "nov-cta";
        cta.textContent = n.cta || "Ver más ➜";
        cta.onclick = ev => { ev.stopPropagation(); abrirNovedad(n); };
        /* Si la novedad tiene leyenda, el botón va adentro: flotando abajo
           a la izquierda le quedaba encima del texto. Sin leyenda (los
           banners, que ya traen todo dibujado) sigue flotando. */
        const cap = s.querySelector(".nov-cap");
        if (cap) cap.classList.add("con-cta");
        (cap || s).appendChild(cta);
    }
    return s;
}
function renderNovedades() {
    const track = document.getElementById("carrusel-track");
    const dots = document.getElementById("carrusel-dots");
    if (!track || !dots) return;
    /* El primer cartel ya viene escrito en index.html (nov-estatica) y se usa ese
       mismo, sin volver a armarlo: si se lo reemplazaba, Chrome contaba el reemplazo
       como el momento en que se vio (PageSpeed marcaba 4,9 s aunque se viera en 1). */
    const est = track.querySelector(".nov-estatica");
    [...track.children].forEach(c => { if (c !== est) c.remove(); });
    dots.innerHTML = "";
    NOVEDADES.forEach((n, i) => {
        if (i === 0 && est && est.dataset.img === n.img) est.classList.add("nov-accion");
        else {
            if (i === 0 && est) { est.remove(); }
            track.appendChild(armarSlideNovedad(n, i === 0));
        }
        const d = document.createElement("button"); d.type = "button";
        d.setAttribute("aria-label", "Ir a la novedad " + (i + 1));
        if (i === 0) d.className = "activo";
        d.onclick = () => { irNovedad(i); reiniciarAutoNov(); };
        dots.appendChild(d);
    });
    novIdx = 0; aplicarNov();
    const solo = NOVEDADES.length <= 1;
    document.querySelectorAll("#carrusel-novedades .carrusel-flecha").forEach(f => f.style.display = solo ? "none" : "");
    dots.style.display = solo ? "none" : "";
}
function aplicarNov() {
    const track = document.getElementById("carrusel-track");
    if (track) track.style.transform = "translateX(" + (-novIdx * 100) + "%)";
    const dots = document.getElementById("carrusel-dots");
    if (dots) [...dots.children].forEach((d, i) => d.classList.toggle("activo", i === novIdx));
}
/* A dónde lleva una novedad tocable. Es el único lugar donde se traduce
   `accion` a una pantalla: agregar un destino nuevo es agregar un `case`. */
function abrirNovedad(n) {
    if (!n || !n.accion) return;
    medir("novedad_tocada", { novedad: n.souvenir || n.accion, evento: n.evento || "" });
    if (n.accion === "promos") abrirPromos();
    if (n.accion === "recuerdo") abrirRecuerdoEscolar();
    if (n.accion === "revelar") { flujo = "pedido"; abrirRevelar(); }
    if (n.accion === "evento") { abrirEventos(); abrirEvento(n.evento); }
    if (n.accion === "galeria" && n.galeria) window.location.href = n.galeria;
    /* Página suelta del sitio (no una pantalla de la tienda): la dirección lleva
       las etiquetas de campaña con las que llegó el cliente. */
    if (n.accion === "pagina" && n.pagina) window.location.href = conCampania(new URL(n.pagina, urlBase()).toString());
    /* Los del carrusel del catálogo. Si el souvenir todavía no cargó (o se
       ocultó desde el admin) se cae a la lista de souvenirs. */
    if (n.accion === "souvenir") {
        if (CATALOGO_SOUVENIRS[n.souvenir]) elegirTipoSouv(n.souvenir); else abrirSouvenirs();
    }
    if (n.accion === "cuadros") abrirCatalogo();
    if (n.accion === "albumes") abrirAlbumes();
    if (n.accion === "consulta") {
        window.open("https://wa.me/" + TELEFONO_WA + "?text=" + encodeURIComponent(n.consulta || ""), "_blank", "noopener");
    }
}
function irNovedad(i) { novIdx = (i + NOVEDADES.length) % NOVEDADES.length; aplicarNov(); }
function nextNov() { irNovedad(novIdx + 1); reiniciarAutoNov(); }
function prevNov() { irNovedad(novIdx - 1); reiniciarAutoNov(); }
/* Cuánto se queda quieta cada novedad antes de pasar a la siguiente.
   Los banners tienen bastante texto adentro: conviene darles tiempo de leerlos. */
const NOV_ESPERA = 7000;
function autoNov() { if (NOVEDADES.length > 1) novTimer = setInterval(() => irNovedad(novIdx + 1), NOV_ESPERA); }
function reiniciarAutoNov() { clearInterval(novTimer); autoNov(); }
function pausarAutoNov() { clearInterval(novTimer); novTimer = null; }
/* ===== Segundo carrusel de la portada: productos del catálogo =====
   Va debajo de los botones, con el mismo aspecto que el de novedades, y cada
   tarjeta lleva a su sección. Para ponerle foto a una se le agrega `img` (y si
   hay versión vertical, `imgVertical`), igual que en NOVEDADES. Las fotos
   conviene que sean verticales 4:5 (por ejemplo 1080x1350): así llenan la
   tarjeta en el celular. Sin foto se ve el emoji con el texto sobre el color. */
const CARRUSEL_CATALOGO = [
    { emoji: "📌", titulo: "Pines", texto: "Con tu foto o tu diseño, para la mochila o la campera.",
      color: "linear-gradient(135deg,#e11d48,#f59e0b)", accion: "souvenir", souvenir: "pines", cta: "Ver pines ➜" },
    { img: "assets/catalogo/llaveros.webp", imgFallback: "assets/catalogo/llaveros.jpg",
      emoji: "🔑", titulo: "Llaveros acrílicos", texto: "Tu foto para llevar siempre encima.",
      color: "linear-gradient(135deg,#0ea5e9,#6366f1)", accion: "souvenir", souvenir: "llaveros", cta: "Ver llaveros ➜" },
    { img: "assets/catalogo/cuadros.webp", imgFallback: "assets/catalogo/cuadros.jpg",
      emoji: "🖼️", titulo: "Cuadros", texto: "Para colgar o para el escritorio, en madera, aluminio o vidrio.",
      color: "linear-gradient(135deg,#78350f,#d97706)", accion: "cuadros", cta: "Ver cuadros ➜" },
    { img: "assets/catalogo/albumes.webp", imgFallback: "assets/catalogo/albumes.jpg",
      emoji: "📖", titulo: "Álbumes de fotos", texto: "Para guardar tus fotos impresas todas juntas.",
      color: "linear-gradient(135deg,#4a4a00,#65a30d)", accion: "albumes", cta: "Ver álbumes ➜" },
    /* El mate todavía no está en el catálogo: por ahora abre una consulta por
       WhatsApp. Cuando se cargue, cambiarle `accion`. */
    { emoji: "🧉", titulo: "Mate de polímero", texto: "Personalizado con tu foto o tu diseño.",
      color: "linear-gradient(135deg,#14532d,#16a34a)", accion: "consulta",
      consulta: "Hola! Quería consultar por un mate de polímero personalizado.", cta: "Consultar ➜" }
];
/* Carrusel sencillo: flechas, puntitos, deslizar con el dedo, pasa solo y
   tocar la tarjeta abre su sección. (El de novedades tiene además la lupa.) */
function montarCarrusel(car, items, espera) {
    if (!car || !items.length) return;
    const track = car.querySelector(".carrusel-track"), dots = car.querySelector(".carrusel-dots");
    let idx = 0, timer = null;
    items.forEach((n, i) => {
        track.appendChild(armarSlideNovedad(n));
        const d = document.createElement("button"); d.type = "button";
        d.setAttribute("aria-label", "Ir a la tarjeta " + (i + 1));
        d.onclick = () => { ir(i); reiniciar(); };
        dots.appendChild(d);
    });
    function ir(i) {
        idx = (i + items.length) % items.length;
        track.style.transform = "translateX(" + (-idx * 100) + "%)";
        [...dots.children].forEach((d, j) => d.classList.toggle("activo", j === idx));
    }
    function reiniciar() { clearInterval(timer); if (items.length > 1) timer = setInterval(() => ir(idx + 1), espera); }
    car.querySelector(".carrusel-flecha.izq").onclick = () => { ir(idx - 1); reiniciar(); };
    car.querySelector(".carrusel-flecha.der").onclick = () => { ir(idx + 1); reiniciar(); };
    let sx = null;
    car.addEventListener("pointerdown", e => { sx = e.isPrimary ? e.clientX : null; });
    car.addEventListener("pointercancel", () => { sx = null; });
    car.addEventListener("pointerup", e => {
        if (sx === null || !e.isPrimary) return;
        const dx = e.clientX - sx; sx = null;
        if (dx < -40) { ir(idx + 1); reiniciar(); }
        else if (dx > 40) { ir(idx - 1); reiniciar(); }
        else if (Math.abs(dx) <= 8 && !e.target.closest(".carrusel-flecha, .carrusel-dots, .nov-cta")) abrirNovedad(items[idx]);
    });
    ir(0); reiniciar();
}
/* false = el catálogo no aparece en la portada (ni el botón «Ver catálogo
   completo» ni el carrusel «Mirá el catálogo»). Se ocultó el 22/10/2026;
   para volver a mostrarlo, ponerlo en true. Volvió el 16/11/2026, sin precios
   (ver CATALOGO_SIN_PRECIO). */
const MOSTRAR_CATALOGO = true;
if (MOSTRAR_CATALOGO) {
    montarCarrusel(document.getElementById("carrusel-catalogo"), CARRUSEL_CATALOGO, 5000);
} else {
    document.getElementById("btn-catalogo").hidden = true;
    document.querySelector(".portada-catalogo").hidden = true;
    document.querySelector(".portada-cuerpo").classList.add("sin-catalogo");
}

/* Las preguntas frecuentes de la portada, en el formato que lee Google (FAQPage),
   armadas desde el HTML para no escribir cada pregunta dos veces. */
(function armarFaqSchema() {
    const items = Array.from(document.querySelectorAll("#portada-faq .faq-item"));
    if (!items.length) return;
    const s = document.createElement("script");
    s.type = "application/ld+json";
    s.textContent = JSON.stringify({
        "@context": "https://schema.org", "@type": "FAQPage",
        mainEntity: items.map(d => ({
            "@type": "Question", name: d.querySelector("summary").textContent.trim(),
            acceptedAnswer: { "@type": "Answer", text: d.querySelector("p").textContent.replace(/\s+/g, " ").trim() }
        }))
    });
    document.head.appendChild(s);
})();

/* Los botones de la portada aparecen a medida que se baja hasta ellos. Si
   entran varios juntos, salen de a uno con un pequeño escalonado. */
(function revelarBotonesInicio() {
    const caja = document.getElementById("caja-inicio");
    if (!caja || !("IntersectionObserver" in window)) return;
    caja.classList.add("revelar");
    const io = new IntersectionObserver(entradas => {
        entradas.filter(en => en.isIntersecting).forEach((en, i) => {
            const b = en.target;
            b.style.transitionDelay = (i * 90) + "ms";
            b.classList.add("visto");
            b.addEventListener("transitionend", () => { b.style.transitionDelay = ""; }, { once: true });
            io.unobserve(b);
        });
    }, { threshold: 0.25 });
    caja.querySelectorAll(".btn-menu").forEach(b => io.observe(b));
})();
(function initNov() {
    renderNovedades(); autoNov();
    carruselIniciado = true;
    /* Al girar el celular (o ensanchar la ventana) se cambia entre la versión
       vertical, la 16:9 y la ancha. */
    const alGirar = () => {
        if (!NOVEDADES.some(n => n.imgVertical || n.imgAncha)) return;
        const actual = novIdx; renderNovedades(); novIdx = actual; aplicarNov();
    };
    [pantallaParada, pantallaAncha].forEach(mq => {
        if (mq.addEventListener) mq.addEventListener("change", alGirar);
        else if (mq.addListener) mq.addListener(alGirar);
    });
    sumarEventosAlCarrusel();
    /* Los eventos del carrusel: se piden un rato después de abrir, cuando el
       catálogo (que es lo que el cliente usa primero) ya salió. De paso la
       galería queda cargada si después entra a verla. */
    setTimeout(cargarEventos, 2500);
    const car = document.getElementById("carrusel-novedades");
    if (!car) return;

    /* Dedos apoyados sobre el carrusel. Con uno se pasa de novedad; con dos se
       pellizca para acercar. */
    const dedos = new Map();
    let sx = null;          // arranque del deslizamiento (un solo dedo)
    let lupa = null;        // datos del pellizco en curso
    let variosDedos = false; // hubo más de un dedo: entonces no es un deslizamiento

    /* ===== Pellizcar para acercar =====
       Es una lupa momentánea: agranda la imagen de la novedad que se está
       viendo y, apenas se sueltan los dedos, vuelve sola a su lugar (no queda
       nada movido ni hay que hacer doble toque para volver). */
    function imgActual() {
        const slide = car.querySelectorAll(".slide-nov")[novIdx];
        return slide ? slide.querySelector(".nov-img") : null;   // la tarjeta demo no tiene imagen
    }
    function dosDedos() {
        const p = [...dedos.values()];
        return { dist: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y),
                 cx: (p[0].x + p[1].x) / 2, cy: (p[0].y + p[1].y) / 2 };
    }
    function empezarLupa() {
        const img = imgActual();
        if (!img) return;                     // la tarjeta demo no se acerca
        const d = dosDedos();
        const caja = img.getBoundingClientRect();
        /* dist0 con un mínimo: si los dedos arrancan casi juntos, sin el piso
           cualquier movimiento daría un zoom enorme de golpe. */
        lupa = { img: img, dist0: Math.max(40, d.dist), cx0: d.cx, cy0: d.cy };
        /* El zoom se hace desde el punto que el usuario pellizcó, no desde el
           centro: así se acerca justo lo que está mirando. */
        img.style.transformOrigin = ((d.cx - caja.left) / caja.width * 100) + "% " +
                                    ((d.cy - caja.top) / caja.height * 100) + "%";
        img.style.transition = "none";
        car.classList.add("pellizcando");
        pausarAutoNov();
        sx = null;   // lo que empezó como deslizamiento pasó a ser pellizco
    }
    function moverLupa() {
        const d = dosDedos();
        const escala = Math.min(4, Math.max(1, d.dist / lupa.dist0));
        lupa.img.style.transform = "translate(" + (d.cx - lupa.cx0) + "px," + (d.cy - lupa.cy0) + "px) scale(" + escala + ")";
    }
    function soltarLupa() {
        const img = lupa.img;
        lupa = null;
        car.classList.remove("pellizcando");
        img.style.transition = "transform .25s ease-out";
        img.style.transform = "";
        /* Al terminar la vuelta se limpia todo, para que la próxima vez el
           origen del zoom se calcule de cero. */
        setTimeout(() => { img.style.transition = ""; img.style.transformOrigin = ""; }, 300);
        reiniciarAutoNov();
    }

    car.addEventListener("pointerdown", e => {
        dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (dedos.size === 1) { sx = e.clientX; variosDedos = false; }
        else { variosDedos = true; if (dedos.size === 2 && !lupa) empezarLupa(); }
    });
    car.addEventListener("pointermove", e => {
        if (!dedos.has(e.pointerId)) return;
        dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (lupa && dedos.size >= 2) { e.preventDefault(); moverLupa(); }
    }, { passive: false });
    function levantar(e) {
        dedos.delete(e.pointerId);
        if (lupa && dedos.size < 2) soltarLupa();
        if (dedos.size === 0) {
            /* Solo se cambia de novedad si fue un dedo solo, de punta a punta.
               Un pellizco (dos dedos) nunca hace pasar de slide. */
            const arranque = sx; sx = null;
            const hubo = variosDedos; variosDedos = false;
            if (hubo || arranque === null || e.type !== "pointerup") return;
            const dx = e.clientX - arranque;
            if (dx < -40) { nextNov(); return; }
            if (dx > 40) { prevNov(); return; }
            /* Casi sin desplazamiento: fue un toque, no un deslizamiento. Las
               flechas, los puntitos y el cartelito tienen lo suyo. */
            if (Math.abs(dx) <= 8 && e.target &&
                !e.target.closest(".carrusel-flecha, .carrusel-dots, .nov-cta")) {
                abrirNovedad(NOVEDADES[novIdx]);
            }
        }
    }
    car.addEventListener("pointerup", levantar);
    car.addEventListener("pointercancel", levantar);
})();


/* Ya se abrió la pantalla que pedía la dirección (leerEnlaceInicial): se vuelve a
   mostrar la página, que el <head> oculta mientras tanto (ver tf-abriendo). */
document.documentElement.classList.remove("tf-abriendo");
