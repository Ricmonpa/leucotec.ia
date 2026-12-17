// ---------------------------------------------------------------------------
// VENTA SIN SERVICIO DE APLICACION — bloque de envio de la hoja V10.4
//
// Leucotec tambien vende biologico solo, sin jornada de vacunacion. En ese
// caso no hay enfermeria, traslados ni insumos: hay un contenedor calificado
// y un flete. Este archivo agrega esa posibilidad a la hoja de Martin SIN
// tocar su rejilla: todo vive de la fila 55 para abajo, igual que el bloque
// del cliente vive en la 43.
//
// Si manana no convence, se borra el bloque y la hoja queda como estaba. Nada
// de lo que Martin usa a diario depende de esto.
//
// Las medidas, pesos, precios y capacidades los confirmo Leucotec el 1 y 2 de
// diciembre de 2026. Aqui SOLO van precios de venta: este repositorio es
// publico y los costos de compra nunca salen de la hoja.
// ---------------------------------------------------------------------------

// Celdas del bloque. Se declaran juntas porque protegerHoja tiene que saber
// cuales son capturables y cuales no.
// Fila 48, no 46: la 46 es el CLIENTE y la 47 el numero de empleados. Las
// tres son verdes y se parecen, y escribir en la equivocada le borraria al
// vendedor el nombre del cliente que tiene capturado.
var CELDA_COSTO_DIA_ETIQUETA = 'A48';
var CELDA_COSTO_DIA = 'B48';

var CELDA_TIPO = 'B55';
var CELDA_MODO = 'B56';
var CELDA_KM = 'B57';
var CELDA_CP = 'B58';
var CELDA_CONTENEDOR = 'B59';
var CELDA_FLETE = 'B60';
var CELDA_VIGENCIA = 'B61';

var TIPOS = ['Campaña con aplicación', 'Venta sin servicio'];
// El tercer modo se agrega AL FINAL a proposito: hay codigo que lee MODOS[0]
// y MODOS[1], y las hojas que ya estan en uso tienen esos dos valores
// escritos en B56. Meterlo en medio los recorreria.
var MODOS = ['Local', 'Foráneo', 'Local sin contenedor'];
var MODO_LOCAL = MODOS[0];
var MODO_FORANEO = MODOS[1];
var MODO_SIN_CONTENEDOR = MODOS[2];

// Transporte propio de Leucotec. Martin, 1 de diciembre de 2026: "25 por km,
// solo ida, y el radio es hasta los 20km", "Despues de 20 es paqueteria".
var TARIFA_LOCAL_POR_KM = 25;
var RADIO_LOCAL_KM = 20;

// El servidor que consulta a las paqueterias. El token de la paqueteria vive
// alli, nunca en esta hoja: quien pueda abrir el script podria copiarlo.
var URL_FLETE = 'https://leucotec.ia.potenttial.site/api/flete';

// Domicilio del almacen. Se comprobo que la tarifa sale UNICAMENTE del codigo
// postal: con la colonia y la ciudad inventadas la paqueteria devolvio los
// mismos precios. Los demas campos van porque la API los exige.
var ORIGEN_ALMACEN = {
  postalCode: '03230',
  state: 'CMX',
  city: 'Benito Juarez',
  district: 'Benito Juarez'
};

/**
 * Cajas calificadas de red fria.
 *
 * La Caja 3 no va por paqueteria: solo sostiene la cadena de frio unas 24 a
 * 30 horas y si la entrega se retrasa el biologico se pierde. Regla de
 * Leucotec del 1 de diciembre de 2026.
 */
var CAJAS = {
  caja3: { nombre: 'Caja 3', largo: 35, ancho: 25, alto: 24, peso: 4, precio: 292.31, horas: 24, paqueteria: false },
  caja4: { nombre: 'Caja 4', largo: 42, ancho: 33, alto: 27, peso: 7, precio: 644.62, horas: 48, paqueteria: true },
  caja6: { nombre: 'Caja 6', largo: 45, ancho: 34, alto: 32, peso: 16, precio: 753.85, horas: 82.9, paqueteria: true }
};

/** Maximo de piezas por caja. El minimo es 1 donde la caja aplica. */
var CAPACIDAD = {
  'Comirnaty 4-11': { caja3: null, caja4: 8, caja6: 12 },
  'Comirnaty adulto': { caja3: null, caja4: 8, caja6: 12 },
  'Fluzactal': { caja3: 10, caja4: 60, caja6: 100 },
  'Vaxigrip': { caja3: 10, caja4: 80, caja6: 180 },
  'Shingrix': { caja3: 8, caja4: 40, caja6: 90 },
  'Gardasil 9': { caja3: 2, caja4: 30, caja6: 75 },
  'Prevenar 20': { caja3: 4, caja4: 30, caja6: 64 }
};

/**
 * Traduce la descripcion del catalogo de Martin al nombre de la tabla de
 * capacidades. Sus descripciones son largas y no son nombres limpios:
 * "GARDASIL 9 - 0.5ML 1 DOSIS JP VPH".
 *
 * Lo que no esta documentado devuelve vacio, no una caja por omision: meter
 * biologico en una caja a ojo es peor que pedirle al vendedor que elija.
 */
function vacunaDeDescripcion(descripcion) {
  var d = String(descripcion || '').toUpperCase();
  if (!d) return '';
  if (d.indexOf('COMIRNATY') >= 0) {
    return d.indexOf('PEDI') >= 0 ? 'Comirnaty 4-11' : 'Comirnaty adulto';
  }
  if (d.indexOf('FLUZACTAL') >= 0) return 'Fluzactal';
  if (d.indexOf('VAXIGRIP') >= 0) return 'Vaxigrip';
  if (d.indexOf('SHINGRIX') >= 0) return 'Shingrix';
  if (d.indexOf('GARDASIL') >= 0) return 'Gardasil 9';
  if (d.indexOf('PREVENAR') >= 0) return 'Prevenar 20';
  return '';
}

/**
 * La caja mas chica que alcance. `porPaqueteria` descarta la Caja 3.
 * Devuelve null cuando el pedido rebasa la Caja 6: ese caso se parte en
 * varias cajas y esa regla Leucotec todavia no la define.
 */
function cajaParaPedido(vacuna, piezas, porPaqueteria) {
  var cap = CAPACIDAD[vacuna];
  if (!cap || !(piezas >= 1)) return null;
  if (!porPaqueteria && cap.caja3 !== null && piezas <= cap.caja3) return CAJAS.caja3;
  if (cap.caja4 !== null && piezas <= cap.caja4) return CAJAS.caja4;
  if (cap.caja6 !== null && piezas <= cap.caja6) return CAJAS.caja6;
  return null;
}

/** Horas del peor caso de un servicio, para compararlas con la caja. */
function horasDeEntrega(tarifa) {
  var texto = String(tarifa.deliveryEstimate || '');
  var numeros = texto.match(/\d+/g);
  var porTexto = 0;
  if (numeros) {
    for (var i = 0; i < numeros.length; i++) {
      porTexto = Math.max(porTexto, Number(numeros[i]) * 24);
    }
  }
  var fecha = tarifa.deliveryDate || {};
  var dif = Number(fecha.dateDifference) || 0;
  var unidad = String(fecha.timeUnit || 'days').toLowerCase();
  var porFecha = unidad.indexOf('hr') === 0 ? dif : dif * 24;
  return Math.max(porTexto, porFecha);
}

/** Cobro del envio local. Devuelve el monto, o -1 si no aplica. */
function fleteLocal(kilometros) {
  var km = Number(kilometros) || 0;
  if (km < 0 || km > RADIO_LOCAL_KM) return -1;
  return km * TARIFA_LOCAL_POR_KM;
}

/** El primer renglon capturado: de el sale la caja del envio. */
function primerRenglon(h) {
  var filas = h.getRange('B5:N12').getValues();
  for (var f = 0; f < filas.length; f++) {
    var d = String(filas[f][0] || '').trim();
    var dosis = Number(filas[f][8]) || 0;
    if (d && d !== 'NINGUNA' && dosis > 0) return { descripcion: d, dosis: dosis };
  }
  return null;
}

/** El modo de envio capturado en B56. */
function modoEnvio(h) {
  return String(h.getRange(CELDA_MODO).getValue() || '').trim();
}

/** True si el envio va por paqueteria. */
function esForaneo(h) {
  return modoEnvio(h) === MODO_FORANEO;
}

/**
 * True si en este modo se le vende una caja calificada al cliente.
 *
 * Pedido por el equipo de Leucotec el 17 de diciembre de 2026: cuando BISERMA
 * entrega directo en la ciudad lleva su propia hielera y se la trae de
 * regreso, asi que cobrarle al cliente una caja calificada seria cobrarle
 * algo que no se lleva.
 *
 * No hay foraneo sin contenedor y es a proposito: en paqueteria el biologico
 * viaja solo y la caja es lo unico que sostiene la cadena de frio.
 */
function llevaContenedor(h) {
  return modoEnvio(h) !== MODO_SIN_CONTENEDOR;
}

/** True si la hoja esta cotizando venta sin servicio de aplicacion. */
function esVentaSinServicio(h) {
  return String(h.getRange(CELDA_TIPO).getValue() || '').trim() === TIPOS[1];
}

/** La caja que le toca al pedido capturado, o null. */
function cajaDelPedido(h) {
  if (!llevaContenedor(h)) return null;
  var renglon = primerRenglon(h);
  if (!renglon) return null;
  return cajaParaPedido(vacunaDeDescripcion(renglon.descripcion), renglon.dosis, esForaneo(h));
}

/**
 * Texto del contenedor para la celda. Se escribe, no se calcula con formula:
 * una formula personalizada que lee otras celdas se queda en cache y acaba
 * mostrando la caja de la cotizacion anterior.
 */
function textoContenedor(h) {
  if (!esVentaSinServicio(h)) return '';
  if (!llevaContenedor(h)) {
    return 'No aplica  ·  Leucotec entrega en mano con su propio equipo de red frio y lo recupera';
  }
  var renglon = primerRenglon(h);
  if (!renglon) return 'Captura una vacuna con dosis';
  var vacuna = vacunaDeDescripcion(renglon.descripcion);
  if (!vacuna) {
    return 'Leucotec no tiene documentada la capacidad de este producto';
  }
  var caja = cajaDelPedido(h);
  if (!caja) {
    return renglon.dosis + ' piezas no caben en una sola caja. Hay que partir el pedido.';
  }
  return caja.nombre + '  ·  $' + caja.precio.toFixed(2) +
    '  ·  sostiene la cadena de frio ' + caja.horas + ' horas';
}

/**
 * El costo de un dia de ausencia solo tiene sentido en la campaña: mide lo
 * que le cuesta a la empresa que un empleado falte, y es la base del retorno
 * de la inversion. En una venta de biologico sin aplicacion no hay nada que
 * evitar, y pedirlo confundia al vendedor (Beatriz Robles, 17 de diciembre de
 * 2026).
 *
 * No se borra el valor: el vendedor puede volver a campaña en el mismo
 * minuto y no tiene por que volver a capturarlo. Se marca y se apaga.
 */
function marcarCostoDiaSegunTipo(h) {
  var sinServicio = esVentaSinServicio(h);
  h.getRange(CELDA_COSTO_DIA_ETIQUETA).setValue(
    sinServicio ? 'COSTO DIA / EMPLEADO (no aplica)' : 'COSTO DIA / EMPLEADO'
  );
  h.getRange(CELDA_COSTO_DIA)
    .setBackground(sinServicio ? '#F3F3F3' : VERDE)
    .setFontColor(sinServicio ? '#999999' : '#000000');
}

/**
 * Refresca el contenedor y, si el envio es local, el flete por kilometro.
 *
 * Al volver a campaña se limpia TODO el bloque. Si no, un flete consultado
 * para una venta anterior se queda escrito en pantalla: no llega a la
 * cotizacion impresa, pero el vendedor lo lee como si fuera de la cotizacion
 * que tiene enfrente.
 */
function actualizarEnvio() {
  var h = hojaCotizador();
  h.getRange(CELDA_CONTENEDOR).setValue(textoContenedor(h));
  marcarCostoDiaSegunTipo(h);

  if (!esVentaSinServicio(h)) {
    h.getRange(CELDA_FLETE).clearContent();
    h.getRange(CELDA_VIGENCIA).clearContent();
    return;
  }

  // Los dos modos locales cobran los mismos kilometros: lo unico que cambia
  // entre ellos es si se vende caja.
  if (esForaneo(h)) return;

  var km = Number(h.getRange(CELDA_KM).getValue()) || 0;
  var monto = fleteLocal(km);
  if (monto < 0) {
    h.getRange(CELDA_FLETE).setValue(0);
    h.getRange(CELDA_VIGENCIA).setValue(
      'El destino esta a ' + km + ' km y el transporte propio llega hasta ' +
      RADIO_LOCAL_KM + ' km. Este envio va por paqueteria.'
    );
    return;
  }
  h.getRange(CELDA_FLETE).setValue(monto);
  h.getRange(CELDA_VIGENCIA).setValue(
    km + ' km x $' + TARIFA_LOCAL_POR_KM + ', solo ida, con transporte propio.'
  );
}

/**
 * Consulta a las paqueterias y escribe el flete sugerido.
 *
 * La consulta vive en nuestro servidor, no aqui: el token de la paqueteria no
 * puede estar en un script que varias personas pueden abrir.
 *
 * Solo se ofrecen los servicios que entregan DENTRO de la autonomia de la
 * caja. El 1 de diciembre de 2026 se comprobo con tarifas reales: de quince
 * servicios a Merida con una Caja 4, nueve llegaban tarde, y entre ellos
 * estaban los cinco mas baratos. El vendedor que escoge por precio manda el
 * biologico a la basura.
 */
function consultarFlete() {
  var ui = SpreadsheetApp.getUi();
  var h = hojaCotizador();

  if (!esVentaSinServicio(h)) {
    ui.alert('Esta cotizacion es de campaña con aplicacion. El flete solo aplica en la venta sin servicio.');
    return;
  }
  if (!esForaneo(h)) {
    ui.alert('El envio esta marcado como ' + modoEnvio(h) + '. Captura los kilometros; la consulta a paqueterias es para los foraneos.');
    return;
  }
  var cp = String(h.getRange(CELDA_CP).getValue() || '').trim();
  if (!cp) {
    ui.alert('Captura el codigo postal del cliente. Es lo unico que la paqueteria usa para calcular la tarifa.');
    return;
  }
  var caja = cajaDelPedido(h);
  if (!caja) {
    ui.alert('No hay una caja para este pedido. Revisa el contenedor antes de consultar.');
    return;
  }

  var clave = PropertiesService.getScriptProperties().getProperty('CLAVE_FLETE') || '';
  var cuerpo = {
    origen: ORIGEN_ALMACEN,
    destino: { postalCode: cp, state: 'MX', city: 'Ciudad', district: 'Centro' },
    vacuna: vacunaDeDescripcion(primerRenglon(h).descripcion),
    piezas: primerRenglon(h).dosis,
    porPaqueteria: true,
    caja: caja === CAJAS.caja3 ? 'caja3' : caja === CAJAS.caja4 ? 'caja4' : 'caja6'
  };

  var respuesta;
  try {
    respuesta = UrlFetchApp.fetch(URL_FLETE, {
      method: 'post',
      contentType: 'application/json',
      headers: clave ? { 'X-Clave-Flete': clave } : {},
      payload: JSON.stringify(cuerpo),
      muteHttpExceptions: true
    });
  } catch (fallo) {
    ui.alert('No se pudo consultar a las paqueterias. Captura el monto del envio a mano para seguir.');
    return;
  }

  var datos;
  try {
    datos = JSON.parse(respuesta.getContentText());
  } catch (fallo) {
    ui.alert('La respuesta de las paqueterias no se entendio. Captura el monto a mano.');
    return;
  }
  if (datos.error) {
    ui.alert(datos.error);
    return;
  }

  var viables = datos.viables || [];
  if (!viables.length) {
    h.getRange(CELDA_VIGENCIA).setValue(
      'Ninguna paqueteria entrega dentro de las ' + caja.horas + ' horas que sostiene la ' +
      caja.nombre + '. Este envio no se puede mandar asi.'
    );
    ui.alert(
      'Ninguna de las ' + (datos.descartadas || []).length + ' tarifas llega a tiempo.\n\n' +
      'La ' + caja.nombre + ' sostiene la cadena de frio ' + caja.horas + ' horas y ninguna ' +
      'paqueteria entrega antes. Ese envio no se puede mandar asi.'
    );
    return;
  }

  var mejor = datos.sugerida || viables[0];
  h.getRange(CELDA_FLETE).setValue(mejor.precio);
  h.getRange(CELDA_VIGENCIA).setValue(
    mejor.servicio + ', ' + String(mejor.textoEntrega || '').toLowerCase() + '. ' +
    (datos.leyendaVigencia || '')
  );

  // Las descartadas se cuentan, no se esconden: si el vendedor supiera que
  // habia una mas barata y nadie le dijera por que no se la dimos, dejaria de
  // confiar en la herramienta.
  var descartadas = datos.descartadas || [];
  var detalle = '';
  for (var i = 0; i < Math.min(descartadas.length, 4); i++) {
    detalle += '\n· $' + descartadas[i].opcion.precio + '  ' + descartadas[i].opcion.servicio +
      '\n   ' + descartadas[i].motivo + '\n';
  }
  SpreadsheetApp.getActiveSpreadsheet().toast(
    mejor.servicio + ' · $' + mejor.precio, 'Flete sugerido', 8
  );
  if (descartadas.length) {
    ui.alert(
      'Flete sugerido: $' + mejor.precio + '  (' + mejor.servicio + ')\n\n' +
      'No se pueden usar ' + descartadas.length + ' tarifas:' + detalle +
      (descartadas.length > 4 ? '\n(y ' + (descartadas.length - 4) + ' mas)' : '')
    );
  }
}

/**
 * Lo que el bloque de envio aporta al enlace de la cotizacion impresa.
 * Devuelve null cuando la cotizacion es de campaña: entonces el enlace sale
 * exactamente igual que antes de que este bloque existiera.
 */
function datosEnvio(h) {
  if (!esVentaSinServicio(h)) return null;

  var foraneo = esForaneo(h);
  var caja = cajaDelPedido(h);
  var km = foraneo ? 0 : (Number(h.getRange(CELDA_KM).getValue()) || 0);
  var flete = Number(h.getRange(CELDA_FLETE).getValue()) || 0;
  var vigencia = String(h.getRange(CELDA_VIGENCIA).getValue() || '').trim();

  return [
    // Una letra por modo. Tiene que coincidir con LETRA_MODO del simulador:
    // de aqui sale la liga que abre la cotizacion impresa.
    foraneo ? 'f' : (llevaContenedor(h) ? 'l' : 's'),
    km,
    caja ? caja.nombre : '',
    caja ? caja.precio : 0,
    caja ? caja.horas : 0,
    flete,
    // El servicio de paqueteria solo se imprime cuando viene de la consulta.
    // En local el texto describe los kilometros, no un servicio.
    foraneo ? vigencia.split('. ')[0] : '',
    foraneo ? vigencia : ''
  ];
}

/**
 * Arma el bloque de envio debajo del bloque del cliente.
 *
 * Igual que el resto de la hoja: verde lo que se captura, gris lo que se
 * calcula solo. La rejilla de Martin, de la fila 1 a la 42, no se toca.
 */
function prepararEnvio() {
  var h = hojaCotizador();
  if (h.getMaxRows() < 62) h.insertRowsAfter(h.getMaxRows(), 62 - h.getMaxRows());

  var capturado = h.getRange('B55:B58').getValues();
  h.getRange('A54:F62').breakApart();
  h.getRange('A54:F62').clearContent().clearFormat();

  h.getRange('A54').setValue('VENTA DE BIOLOGICO SIN SERVICIO DE APLICACION').setFontWeight('bold');

  h.getRange('A55:A61').setValues([
    ['TIPO DE COTIZACION'],
    ['ENVIO'],
    ['KILOMETROS (solo ida)'],
    ['CODIGO POSTAL DESTINO'],
    ['CONTENEDOR'],
    ['FLETE'],
    ['DETALLE DEL ENVIO']
  ]).setFontWeight('bold');

  h.getRange(CELDA_TIPO).setValue(capturado[0][0] || TIPOS[0])
    .setDataValidation(SpreadsheetApp.newDataValidation()
      .requireValueInList(TIPOS, true).setAllowInvalid(false).build());
  h.getRange(CELDA_MODO).setValue(capturado[1][0] || MODO_LOCAL)
    .setDataValidation(SpreadsheetApp.newDataValidation()
      .requireValueInList(MODOS, true).setAllowInvalid(false).build());
  h.getRange(CELDA_KM).setValue(capturado[2][0] || 0);
  h.getRange(CELDA_CP).setValue(capturado[3][0] || '').setNumberFormat('@');

  h.getRange('B55:B58').setBackground(VERDE)
    .setBorder(true, true, true, true, true, true);

  // Gris: lo escribe el sistema. El flete se deja capturable a proposito,
  // porque Leucotec manda sus foraneos por un operador logistico que les cobra
  // otro precio, y porque hay envios que la consulta no puede cotizar.
  h.getRange(CELDA_CONTENEDOR).setBackground('#F3F3F3')
    .setBorder(true, true, true, true, true, true);
  h.getRange(CELDA_FLETE).setBackground(VERDE).setNumberFormat('"$"#,##0.00')
    .setBorder(true, true, true, true, true, true);
  h.getRange(CELDA_VIGENCIA).setBackground('#F3F3F3')
    .setBorder(true, true, true, true, true, true);
  h.getRange('B59:F59').merge();
  h.getRange('B61:F61').merge();
  h.getRange(CELDA_VIGENCIA).setWrap(true).setFontSize(9).setFontColor('#666666');
  h.setRowHeight(61, 32);

  h.getRange('A62').setValue(
    'El flete se puede escribir encima: lo capturado manda sobre lo calculado. ' +
    'Menu Leucotec > Consultar flete de paqueteria.'
  ).setFontColor('#666666').setFontStyle('italic');

  actualizarEnvio();
}
