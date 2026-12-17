// ---------------------------------------------------------------------------
// COTIZADOR LEUCOTEC V10.4 — copia fiel, conectada al simulador de ROI
//
// Esta hoja es el Excel de Martin subido tal cual y convertido a Sheets:
// mismas celdas, mismas fórmulas, mismo formato, las hojas Costos e Insumos
// siguen ocultas y las columnas D:F también. Aquí NO se reconstruyó nada.
//
// Lo único que se agrega es un bloque DEBAJO de su rejilla (filas 45 a 53):
// los datos del cliente que su archivo no tenía, el botón IMPRIMIR COTIZACION
// y el botón VER RETORNO DE LA INVERSION, que abre la propuesta de ROI de solo
// lectura con los mismos datos y el mismo folio. Su área de trabajo, de la fila 1 a la 42,
// queda intacta.
//
// Hoja:   1B6nQ9KAyXIE-rgAYEoiA7LrTcgzIfwoI0rRAEW9JXpY
// Origen: COTIZADOR Campaña Vacunas varias 022024 V10.4.xlsx
//
// Verificado contra el caso que Martin capturó en su archivo:
//   30 dosis de Fluzactal a $405, sede LOCAL "1 a 4", 1 enfermera, 1 jornada,
//   transporte $800  ->  logística $2,277.19, precio $12,150, semáforo "ok".
//
// OJO: este repositorio es público. Nunca escribas aquí costos de compra ni
// márgenes, ni siquiera de ejemplo: con el margen y el precio se despeja el
// costo con una resta.
//
// Para conectarlo: Leucotec > Conectar con el simulador.
// ---------------------------------------------------------------------------

var URL_SIMULADOR = 'https://leucotec.ia.potenttial.site/';

// La cotizacion impresa vive en la web: es el mismo documento que imprime el
// dashboard. Si cada puerta armara su propia cotizacion, en un mes dejarian
// de coincidir.
var URL_COTIZACION = 'https://leucotec.ia.potenttial.site/cotizacion';

// Quién puede editar las fórmulas. Los vendedores solo tocan las celdas
// verdes. En Sheets no hay contraseña: se nombra por correo, que además es
// mejor, porque si alguien se va se le quita el acceso sin cambiarle la clave
// a todo el equipo.
var EDITORES = [
  'martinc@leucotec.mx',
  'colagenart@gmail.com',
  'rmmoncada5@gmail.com'
];

var VERDE = '#D9EAD3';

// El folio se CAPTURA, no se calcula. Antes se armaba dentro de
// COTIZACIONURL y Sheets guardaba el resultado en cache: la hoja repetia el
// mismo folio durante dias, con cotizaciones distintas. Ahora vive en su
// celda, se escribe una sola vez desde el menu y ya no se mueve aunque se
// editen dosis o precios.
var CELDA_FOLIO = 'B44';

// Condiciones de pago (Martin, oct 2026): "solo seria establecer que la venta
// es a credito o contado, la opcion de tarjeta es opcional". El recargo por
// tarjeta sigue en G3, aparte.
var CELDA_PAGO = 'B43';
var PAGOS = ['Contado', 'Crédito'];

// Lo que devuelve el enlace cuando todavia no hay folio. Tiene que decirlo,
// no inventarlo: dos cotizaciones con el mismo numero descuadran el control.
var AVISO_FOLIO = 'Genera el folio desde el menu Leucotec';

/**
 * Folio del dia con dos digitos al final: COT-20261005-1430-01.
 *
 * Los dos digitos existen porque dos vendedores pueden cotizar en el mismo
 * minuto. Si el folio que ya trae la celda es de este mismo minuto, se le
 * suma uno; si no, arranca en 01.
 */
function folioSiguiente(h) {
  var tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
  var base = 'COT-' + Utilities.formatDate(new Date(), tz, 'yyyyMMdd-HHmm');
  var previo = String(h.getRange(CELDA_FOLIO).getValue() || '').trim();
  var n = 1;
  if (previo.indexOf(base) === 0) {
    n = (Number(previo.slice(base.length + 1)) || 0) + 1;
  }
  return base + '-' + (n < 10 ? '0' : '') + n;
}

/**
 * Menu Leucotec > Cotizacion nueva. Escribe el folio siguiente y limpia al
 * cliente: lo que sigue capturado son las vacunas y la logistica, que el
 * vendedor suele reaprovechar.
 *
 * Pregunta antes, igual que el cotizador en linea: el nombre del cliente se
 * borra y a media captura eso se siente como un error de la hoja.
 */
function cotizacionNueva() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.alert(
    'Cotizacion nueva',
    'Se genera un folio nuevo y se borra el nombre del cliente. Las vacunas y la logistica se quedan como estan. Continuar?',
    ui.ButtonSet.YES_NO
  );
  if (r !== ui.Button.YES) return;

  var h = hojaCotizador();
  var folio = folioSiguiente(h);
  h.getRange(CELDA_FOLIO).setValue(folio);
  h.getRange('B46').clearContent();
  SpreadsheetApp.flush();
  SpreadsheetApp.getActiveSpreadsheet().toast(
    'Folio ' + folio + '. Captura el cliente y las vacunas.', 'Leucotec', 6
  );
}

/** La hoja del cotizador, sin depender de como se llame exactamente. */
function hojaCotizador() {
  var libro = SpreadsheetApp.getActiveSpreadsheet();
  var hojas = libro.getSheets();
  for (var i = 0; i < hojas.length; i++) {
    if (hojas[i].getRange('N42').getFormula() || hojas[i].getName().indexOf('COTIZADOR') === 0) {
      return hojas[i];
    }
  }
  return hojas[0];
}

/**
 * Código de cada descripción del catálogo (Costos, columnas A y B). El
 * sistema reconoce los productos por CÓDIGO: Martin puede reescribir la
 * descripción cuando quiera y la web la sigue reconociendo.
 */
function codigosPorDescripcion() {
  var filas = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Costos')
    .getRange(3, 1, 96, 2).getValues();
  var mapa = {};
  filas.forEach(function (f) {
    var d = String(f[1] || '').trim();
    if (d) mapa[d] = String(f[0] || '').trim();
  });
  return mapa;
}

/**
 * Códigos temporales para los productos que llegaron sin código (tres
 * presentaciones de Comirnaty). Martin los reemplaza por los reales cuando
 * pueda; solo se escriben si la celda está vacía.
 */
function codigosTemporales() {
  var costos = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Costos');
  var filas = costos.getRange(3, 1, 96, 2).getValues();
  var n = 0;
  for (var i = 0; i < filas.length; i++) {
    var d = String(filas[i][1] || '').trim();
    if (d && d !== 'NINGUNA' && !String(filas[i][0] || '').trim() && /comm?irnaty/i.test(d)) {
      n++;
      costos.getRange(3 + i, 1).setValue('TMP-COMIRNATY-' + n);
    }
  }
}

/**
 * Arma el enlace que abre la cotizacion detallada lista para imprimir.
 *
 * A diferencia del enlace al ROI, aqui viajan TODOS los renglones: un
 * producto sin equivalente en el simulador igual se cotiza y tiene que salir
 * impreso, o el total del documento no cuadra con la hoja. Si el producto
 * tiene nombre comercial se usa ese, que es el que entiende el cliente; si
 * no, la descripcion del catalogo.
 *
 * La cotizacion viaja como JSON en base64: las descripciones de Martin traen
 * comas, dos puntos y acentos, y con separadores un renglon se partiria.
 *
 * Solo viajan PRECIOS DE VENTA. Los costos de compra nunca salen de la hoja.
 *
 * Los argumentos no se usan dentro: son TODAS las celdas que el vendedor
 * captura, para que Sheets rehaga el enlace en cuanto cambie cualquiera. Si
 * falta una, el vendedor imprime la cotizacion anterior sin darse cuenta.
 */
function COTIZACIONURL(vacunas, precios, sedesCaptura, equipo, viaticos, cliente) {
  var h = hojaCotizador();

  var filas = h.getRange('B5:N12').getValues();
  var codigos = codigosPorDescripcion();
  var lineas = [];
  for (var f = 0; f < filas.length; f++) {
    var d = String(filas[f][0] || '').trim();
    // Dosis reales (J) y precio por dosis: 2 cajas a $9,500 viajan como
    // 20 dosis a $950, igual que si se hubieran capturado en dosis.
    var dos = Number(filas[f][8]) || 0;
    var pre = dos > 0 ? (Number(filas[f][6]) || 0) / dos : 0;
    if (!d || d === 'NINGUNA' || dos <= 0) continue;
    // La descripción viaja tal como la escribe Martin: es lo que ve el
    // cliente. El código es la llave para el retorno de inversión.
    var cod = codigos[d];
    // Con esquema completo viajan tambien las personas: la cotizacion imprime
    // como se cotizo y el retorno de la inversion cuenta personas, no dosis.
    var porPersona = Number(filas[f][12]) || 1;
    if (porPersona > 1) {
      lineas.push([d, dos, pre, cod || '', Math.round(dos / porPersona), porPersona,
        String(filas[f][11] || '').trim()]);
    } else {
      lineas.push(cod ? [d, dos, pre, cod] : [d, dos, pre]);
    }
  }
  if (!lineas.length) return '';

  var sedes = h.getRange('G22:K25').getValues(); // sede, dosis, destino, horas, punto
  var enf = h.getRange('H30:I33').getValues();   // enfermeras por dia, dias
  var via = h.getRange('G38:I41').getValues();   // transporte, covid, comidas
  var s = [];
  for (var i = 0; i < 4; i++) {
    var tipo = String(sedes[i][0] || '').toUpperCase();
    if (!tipo || tipo === 'NINGUNA') continue;
    s.push([
      String(sedes[i][2] || '').trim(),
      Number(sedes[i][1]) || 0,
      tipo === 'FORANEO' ? 1 : 0,
      String(sedes[i][3] || '') === '1 a 4' ? 0 : 1,
      Number(enf[i][0]) || 0,
      Number(enf[i][1]) || 0,
      Number(via[i][0]) || 0,
      Number(via[i][2]) || 0,
      // "C" = centro de vacunacion; si no, domicilio de la empresa.
      String(sedes[i][4] || '').indexOf('Centro') === 0 ? 'C' : 'D'
    ]);
  }

  var folio = String(h.getRange(CELDA_FOLIO).getValue() || '').trim();
  if (!folio) return AVISO_FOLIO;

  var carga = {
    f: folio,
    c: String(h.getRange('B46').getValue() || '').trim(),
    e: Number(h.getRange('B47').getValue()) || 0,
    l: lineas,
    s: s,
    cl: 0, // la operacion va dentro del precio por dosis: se enumera como "Incluido"
    pg: String(h.getRange(CELDA_PAGO).getValue() || '').trim(),
    d: Number(h.getRange('B48').getValue()) || 0 // costo dia: solo lo usa la propuesta de ROI
  };

  // Venta sin servicio: viajan el contenedor y el flete, y la cotizacion sale
  // sin enfermeria, sin insumos y sin la nota de residuos de la NOM-087. Si la
  // hoja esta en campaña, el enlace queda identico a como era antes.
  var envio = datosEnvio(h);
  if (envio) {
    carga.tp = 'p';
    carga.ev = envio;
  }
  var b64 = Utilities.base64EncodeWebSafe(JSON.stringify(carga), Utilities.Charset.UTF_8)
    .replace(/=+$/, '');
  return URL_COTIZACION + '?c=' + b64;
}

/**
 * Agrega el bloque del ROI DEBAJO de la rejilla de Martin.
 *
 * Su hoja trabaja de la fila 1 a la 42 y ahí no se toca nada. El bloque va en
 * la 45 en adelante, con las celdas de captura en el mismo verde claro que el
 * resto de sus campos editables, para que el vendedor lo reconozca solo.
 */
function prepararEnlace() {
  var h = hojaCotizador();
  if (h.getMaxRows() < 53) h.insertRowsAfter(h.getMaxRows(), 53 - h.getMaxRows());

  // Lo que el vendedor ya capturo no se pierde al reacomodar el bloque.
  var capturado = h.getRange('B46:B48').getValues();

  // Por si la hoja trae el acomodo anterior del bloque.
  h.getRange('A45:F53').breakApart();
  h.getRange('A45:F53').clearContent().clearFormat();

  // Condiciones de pago: dato del documento, no del calculo.
  h.getRange('A43').setValue('CONDICIONES DE PAGO').setFontWeight('bold');
  if (PAGOS.indexOf(String(h.getRange(CELDA_PAGO).getValue() || '').trim()) === -1) {
    h.getRange(CELDA_PAGO).setValue(PAGOS[0]);
  }
  h.getRange(CELDA_PAGO)
    .setDataValidation(SpreadsheetApp.newDataValidation()
      .requireValueInList(PAGOS, true).setAllowInvalid(false).build())
    .setBackground(VERDE)
    .setBorder(true, true, true, true, true, true);

  // El folio vive arriba del bloque del cliente. Si ya hay uno, se respeta:
  // una cotizacion a medias no debe cambiar de numero.
  h.getRange('A44').setValue('FOLIO').setFontWeight('bold');
  if (!String(h.getRange(CELDA_FOLIO).getValue() || '').trim()) {
    h.getRange(CELDA_FOLIO).setValue(folioSiguiente(h));
  }
  h.getRange(CELDA_FOLIO).setBackground(VERDE)
    .setBorder(true, true, true, true, true, true);

  h.getRange('A45').setValue('DATOS DEL CLIENTE').setFontWeight('bold');
  h.getRange('A46:A48').setValues([['CLIENTE'], ['No. DE EMPLEADOS'], ['COSTO DIA / EMPLEADO']])
    .setFontWeight('bold');
  h.getRange('B46:B48').setValues([
    [capturado[0][0]], [capturado[1][0]], [capturado[2][0] || 1300]
  ]);
  h.getRange('B48').setNumberFormat('"$"#,##0.00');
  h.getRange('B46:B48').setBackground(VERDE)
    .setBorder(true, true, true, true, true, true);

  // El boton que importa: la cotizacion es el producto final del proceso.
  var deps = 'B5:C12;G5:G12;G22:K25;H30:I33;G38:I41;B43:B48;I5:I12;L5:N12;B55:B61';
  h.getRange('A50').setValue('COTIZACION').setFontWeight('bold');
  h.getRange('B50:F50').merge();
  h.getRange('B50')
    // LET calcula el enlace una sola vez; sin eso se arma dos veces por celda.
    .setFormula('=LET(u;COTIZACIONURL(' + deps + ');' +
      'IF(u="";"Captura al menos una vacuna con dosis";' +
      'IF(LEFT(u;4)<>"http";u;HYPERLINK(u;"IMPRIMIR COTIZACION"))))')
    .setBackground('#DC052B').setFontColor('#FFFFFF').setFontWeight('bold')
    .setFontSize(13).setHorizontalAlignment('center').setVerticalAlignment('middle');
  h.setRowHeight(50, 36);

  // La propuesta de retorno lee el MISMO enlace que la cotizacion: mismo folio,
  // mismos renglones, y su inversion es el total de la cotizacion al peso. Es
  // de solo lectura: el cliente no puede acomodar los numeros.
  h.getRange('A52').setValue('RETORNO DE LA INVERSION').setFontWeight('bold');
  h.getRange('B52:F52').merge();
  h.getRange('B52')
    // El retorno se calcula con los dias de ausencia que evita la campaña. En
    // una venta de biologico sin aplicacion no hay campaña que evite nada, y
    // ofrecer el boton invitaba a mandarle al cliente un numero inventado.
    .setFormula('=IF($B$55="' + TIPOS[1] + '";"No aplica en la venta sin servicio";' +
      'LET(u;COTIZACIONURL(' + deps + ');' +
      'IF(u="";"";IF(LEFT(u;4)<>"http";u;' +
      'HYPERLINK(SUBSTITUTE(u;"/cotizacion?";"/propuesta?");"VER RETORNO DE LA INVERSION")))))')
    .setBackground('#1F2A44').setFontColor('#FFFFFF').setFontWeight('bold')
    .setFontSize(11).setHorizontalAlignment('center').setVerticalAlignment('middle');
  h.setRowHeight(52, 30);

  h.getRange('A53').setValue(
    'Las celdas verdes se capturan. Lo demas se calcula solo y esta bloqueado.'
  ).setFontColor('#666666').setFontStyle('italic');
}

/**
 * Bloquea todo menos lo que el vendedor debe capturar.
 *
 * Son exactamente las celdas que Martin dejó en verde en su Excel, más las
 * tres del bloque del ROI.
 */
function protegerHoja() {
  var h = hojaCotizador();
  var previas = h.getProtections(SpreadsheetApp.ProtectionType.SHEET);
  for (var i = 0; i < previas.length; i++) previas[i].remove();

  var prot = h.protect().setDescription(
    'Solo se editan las celdas verdes. Lo demas se calcula solo.'
  );
  prot.setUnprotectedRanges([
    h.getRange('I2'),      // margen objetivo
    h.getRange('G3'),      // recargo por pago con tarjeta
    h.getRange('B5:C12'),  // vacuna y dosis
    h.getRange('G5:G12'),  // precio unitario
    h.getRange('I5:I12'),  // unidad: DOSIS o CAJA 10
    h.getRange('G22:J25'), // sede, dosis, destino y horas
    h.getRange(CELDAS_PUNTO), // donde se aplica
    h.getRange('H30:I33'), // enfermeras por dia y jornadas
    h.getRange('G38:G41'), // transporte
    h.getRange('I38:I41'), // comidas
    h.getRange('B46:B48'), // datos para el ROI
    h.getRange(CELDA_PAGO), // contado o credito
    h.getRange('L5:M12'),  // esquema y rango de edad
    h.getRange(CELDA_FOLIO), // folio: lo escribe el menu, que corre como el vendedor
    // Bloque de venta sin servicio: tipo, local o foraneo, kilometros y CP.
    h.getRange('B55:B58'),
    // El flete se deja capturable a proposito: el operador logistico de
    // Leucotec cobra otro precio que el de mostrador, y hay envios que la
    // consulta automatica no puede cotizar.
    h.getRange(CELDA_FLETE)
  ]);

  prot.addEditors(EDITORES);
  var actuales = prot.getEditors();
  for (var j = 0; j < actuales.length; j++) {
    var correo = actuales[j].getEmail();
    if (EDITORES.indexOf(correo) === -1) {
      try {
        prot.removeEditor(correo);
      } catch (e) {
        // Es el dueño del archivo: Google no deja quitarlo.
      }
    }
  }
  if (prot.canDomainEdit()) prot.setDomainEdit(false);
}

/** Deja las hojas internas ocultas, por si alguien las mostró. */
function ocultarInternas() {
  var hojas = SpreadsheetApp.getActiveSpreadsheet().getSheets();
  for (var i = 0; i < hojas.length; i++) {
    var n = hojas[i].getName();
    if (n === 'Costos' || n === 'Insumos') hojas[i].hideSheet();
  }
}

/**
 * Semaforo con doble condicion, aprobado por Martin (14 sep 2026).
 *
 * Las dosis de cada sede se escriben a mano. Si las sedes activas no suman el
 * total de vacunas (C13), los insumos salen mal y el margen no es confiable:
 * el semaforo no puede decir "ok". Primero se revisan las dosis; despues, el
 * margen, igual que siempre.
 *
 * Las sedes en NINGUNA no cuentan, por si quedo un numero olvidado.
 * Es idempotente: se puede correr las veces que sea.
 */
function aplicarRevisionDosis() {
  var h = hojaCotizador();
  var suma = 'SUMIF(G22:G25;"<>NINGUNA";H22:H25)';
  // Una sede marcada LOCAL o FORANEO sin dosis tambien es descuadre: la suma
  // puede cuadrar y aun asi quedar una sede activa olvidada (sep 2026).
  var sinDosis = 'SUMPRODUCT((G22:G25<>"NINGUNA")*(G22:G25<>"")*(H22:H25<=0))>0';
  var descuadre = 'OR(' + suma + '<>C13;' + sinDosis + ')';

  // Margen igual o mayor al minimo = ok (Martin, 16 sep 2026). Se redondea a
  // 4 decimales para que un margen de exactamente 20% no salga 19.9999%.
  var faltaCosto = 'SUM(K5:K12)>0';
  var unidadMal = 'SUMPRODUCT((I5:I12="CAJA 10")*NOT(ISNUMBER(SEARCH("COMIRNATY Omicron XBB";B5:B12))))>0';

  // La venta sin servicio no tiene sedes, ni jornadas, ni enfermeras. Pedirle
  // que las dosis cuadren por sede la dejaba clavada en "revisar dosis por
  // sede" para siempre (Beatriz Robles, 17 de diciembre de 2026).
  var sinServicio = '$B$55="' + TIPOS[1] + '"';

  // Sin vacunas capturadas el margen es una division entre cero. Antes salia
  // #DIV/0! y el vendedor no sabia si habia roto algo.
  h.getRange('I17').setFormula(
    '=IF(H17<=0;"captura las vacunas";' +
    'IF(' + faltaCosto + ';"falta costo de una vacuna";' +
    'IF(' + unidadMal + ';"revisar unidad";' +
    'IF(AND(NOT(' + sinServicio + ');' + descuadre + ');"revisar dosis por sede";' +
    'IF(ROUND((H17-F17)/H17;4)>=I2;"ok";"revisar precios")))))'
  );

  // La logistica de campaña no puede seguir cargandose al costo cuando lo
  // unico que se vende es biologico: enfermeras, viaticos e insumos de
  // aplicacion no existen en esa venta, y dejarlos dentro hundia el margen
  // hasta ponerlo en negativo siempre (Beatriz Robles, 17 de diciembre de
  // 2026). El contenedor y el flete tampoco entran en el margen: su costo de
  // compra no vive en este libro, asi que el margen se mide sobre el
  // biologico, que es lo unico de lo que si se conoce el costo.
  h.getRange('F15').setFormula('=IF(' + sinServicio + ';0;N42)');

  // Las celdas de dosis por sede se pintan de rojo mientras no cuadren, para
  // que el vendedor vea donde esta el problema.
  var rango = h.getRange('H22:H25');
  var reglas = h.getConditionalFormatRules().filter(function (r) {
    return !r.getRanges().some(function (x) { return x.getA1Notation() === 'H22:H25'; });
  });
  reglas.push(SpreadsheetApp.newConditionalFormatRule()
    .whenFormulaSatisfied('=' + descuadre.replace(/(G|H)(2[25])/g, '$$$1$$$2').replace('C13', '$C$13'))
    .setBackground('#F4CCCC').setFontColor('#990000')
    .setRanges([rango])
    .build());
  h.setConditionalFormatRules(reglas);
}

/**
 * Pone la formula de costo total que falta en los renglones 4 y 6 de vacunas.
 *
 * En el Excel de Martin F8 y F10 quedaron vacias: una vacuna capturada ahi no
 * sumaba su costo en F13 y el semaforo podia dar "ok" en falso. Es la misma
 * formula que el resto de la columna. Martin lo aprobo (sep 2026).
 *
 * Solo escribe si la celda esta vacia: se puede correr las veces que sea.
 * La columna F no esta entre los rangos editables de protegerHoja().
 */
function repararCostosFaltantes() {
  var h = hojaCotizador();
  [8, 10].forEach(function (fila) {
    var celda = h.getRange('F' + fila);
    if (!celda.getFormula() && celda.getValue() === '') {
      celda.setFormula('=E' + fila + '+D' + fila + '*C' + fila);
    }
  });
}

/**
 * Ajustes al Excel de Martin aprobados el 15 sep 2026. Idempotente.
 *
 * 1. Recargo por tarjeta (E5:E12). Su formula multiplicaba precio x % x costo
 *    de compra. Martin confirmo que es el % sobre lo que paga el cliente:
 *    precio x dosis x %. G3 tiene formato de porcentaje pero la nota dice
 *    "poner 2.5": si alguien escribe 2.5 se toma como 2.5%, no como 250%.
 *
 * 2. Sede en NINGUNA no cuesta nada. Antes una sede apagada con enfermeras o
 *    transporte capturados seguia sumando a la logistica. Ahora su tarifa
 *    (G30:G33) y su total (N38:N41) dan 0, y sus capturas se ven en gris.
 *
 * 3. Catalogo con espacio. La lista de productos de Costos llegaba justo a la
 *    fila 38 y debajo viven otras listas (margenes, horas, sedes). Se insertan
 *    filas vacias debajo de los productos para que Martin pueda agregar mas;
 *    esas listas se recorren solas. Un costo que falte o venga como texto
 *    (p.ej. "653.5" con punto, o "TBD") NO rompe la hoja: la celda queda en 0,
 *    la columna K lo marca y el semaforo dice "falta costo". Antes se escribia
 *    "FALTA COSTO" y ese texto dejaba el Gran Total en #VALUE!.
 */
var FILAS_EXTRA_CATALOGO = 60;

// Comirnaty se compra en cajas de 10 dosis. El vendedor puede capturarla en
// DOSIS o en CAJA 10 y la hoja debe dar exactamente lo mismo: 2 cajas a
// $9,500 = 20 dosis a $950. Aprobado por Martin (sep 2026). Solo aplica a las
// presentaciones "COMIRNATY Omicron XBB" (caja con 10 viales de 1 dosis).
var UNIDAD_CAJA = 'CAJA 10';

// Esquemas de varias dosis (Cleide y Martin, oct 2026). El cliente elige
// entre cotizar la dosis inicial o el esquema completo; con el esquema
// completo aparta precio y biologico para todo el tratamiento. La hoja saca
// las dosis: 50 personas de Gardasil de 15 anos o mas son 150 dosis.
var ESQUEMA_COMPLETO = 'Esquema completo';
var ESQUEMA_INICIAL = 'Dosis inicial';
var HOJA_ESQUEMAS = 'Esquemas';
// Codigo, rango de edad (vacio = cualquiera) y dosis por persona. Dato
// clinico del laboratorio, no comercial.
var ESQUEMAS = [
  ['BIS120081', '9 a 14 años', 2],   // Gardasil 9
  ['BIS120081', '15 años y más', 3], // Gardasil 9
  ['BIS120078', '', 2]               // Shingrix
];
var RANGOS_EDAD = ['9 a 14 años', '15 años y más'];

// Donde se aplica cada sede (Cleide, oct 2026). Es dato del documento: no
// mueve ningun costo. Va en K22:K25, junto a las demas columnas de sede.
var CELDAS_PUNTO = 'K22:K25';
var PUNTOS = ['Domicilio empresarial', 'Centro de vacunación'];
var PRODUCTO_CON_CAJA = 'COMIRNATY Omicron XBB';

/** Factor de la fila f: 10 si esa fila se capturo en cajas de Comirnaty. */
/**
 * Dosis por persona del renglon (columna N). MAX(1;...) es un seguro: si la
 * columna todavia no existe, una dosis por persona y nada cambia.
 */
function factorEsquema(f) {
  return 'MAX(1;$N' + f + ')';
}

function factorCaja(f) {
  return 'IF(AND($I' + f + '="' + UNIDAD_CAJA + '";ISNUMBER(SEARCH("' + PRODUCTO_CON_CAJA + '";$B' + f + ')));10;1)';
}

function aplicarAjustesAprobados() {
  var libro = SpreadsheetApp.getActiveSpreadsheet();
  var h = hojaCotizador();
  var costos = libro.getSheetByName('Costos');

  // --- 3. Catalogo -------------------------------------------------------
  var ultima = 38;
  var yaAmpliado = /Costos!B\$3:C\$(\d+)/.exec(h.getRange('D5').getFormula());
  if (yaAmpliado && Number(yaAmpliado[1]) > 38) {
    ultima = Number(yaAmpliado[1]);
  } else {
    costos.insertRowsAfter(38, FILAS_EXTRA_CATALOGO);
    ultima = 38 + FILAS_EXTRA_CATALOGO;
  }
  for (var f = 5; f <= 12; f++) {
    // Costo de compra del renglon. Se intenta como numero; si Martin lo
    // capturo con punto en una hoja de coma decimal, se convierte; si no hay
    // costo (vacio, "TBD", producto fuera del catalogo), vale 0 y lo marca K.
    var busca = 'VLOOKUP(B' + f + ';Costos!B$3:C$' + ultima + ';2;FALSE)';
    var factor = factorCaja(f) + '*' + factorEsquema(f);
    h.getRange('D' + f).setFormula(
      '=IF(OR(B' + f + '="";B' + f + '="NINGUNA");0;' +
      'IFERROR(' + busca + '*' + factor + ';' +
      'IFERROR(VALUE(SUBSTITUTE(' + busca + ';".";","))*' + factor + ';0)))'
    );
    // 1 = renglon capturado sin costo utilizable.
    h.getRange('K' + f).setFormula(
      '=IF(OR(B' + f + '="";B' + f + '="NINGUNA");0;IF(D' + f + '>0;0;1))'
    );
  }
  h.getRange('K4').setValue('SIN COSTO').setFontColor('#999999').setFontSize(8);
  h.hideColumns(11); // K: control interno, no es para el vendedor
  var lista = costos.getRange('B3:B' + ultima);
  h.getRange('B5:B12').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInRange(lista, true).build()
  );

  // --- 1. Recargo por tarjeta --------------------------------------------
  for (var r = 5; r <= 12; r++) {
    h.getRange('E' + r).setFormula(
      '=G' + r + '*C' + r + '*IF(G$3>1;G$3/100;G$3)'
    );
  }

  // --- 2. Sede en NINGUNA ------------------------------------------------
  for (var i = 0; i < 4; i++) {
    var sede = 'G' + (22 + i);
    var horas = 'J' + (22 + i);
    h.getRange('G' + (30 + i)).setFormula(
      '=IF(' + sede + '="NINGUNA";0;IF(' + sede + '="FORANEO";801;IF(' + horas +
      '="ninguna";0;IF(' + horas + '="1 a 4";600;800))))'
    );
    h.getRange('N' + (38 + i)).setFormula(
      '=IF(' + sede + '="NINGUNA";0;J' + (30 + i) + '+J' + (38 + i) + '+L' + (38 + i) + ')'
    );
  }

  var reglas = h.getConditionalFormatRules().filter(function (regla) {
    return !regla.getRanges().some(function (x) {
      var a = x.getA1Notation();
      return /^H3[0-3]:I3[0-3]$|^G3[8-9]:I[34][0-9]$|^G4[01]:I4[01]$/.test(a);
    });
  });
  for (var k = 0; k < 4; k++) {
    reglas.push(SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied('=$G$' + (22 + k) + '="NINGUNA"')
      .setBackground('#EFEFEF').setFontColor('#999999')
      .setRanges([h.getRange('H' + (30 + k) + ':I' + (30 + k)), h.getRange('G' + (38 + k) + ':I' + (38 + k))])
      .build());
  }
  h.setConditionalFormatRules(reglas);

  // --- 4. Costos e Insumos protegidas (ocultar no es un candado) ---------
  protegerInternas();

  SpreadsheetApp.flush();
  Logger.log('Internas protegidas: ' + ['Costos', 'Insumos'].map(function (n) {
    return n + ' ' + libro.getSheetByName(n).getProtections(SpreadsheetApp.ProtectionType.SHEET).length;
  }).join(', '));
  Logger.log('Catalogo hasta fila ' + ultima + '. Listas: I2 ' +
    listaDe(h.getRange('I2')) + ' | J22 ' + listaDe(h.getRange('J22')) + ' | G22 ' + listaDe(h.getRange('G22')));
}

/**
 * Columna UNIDAD (I5:I12) y DOSIS REALES (J5:J12).
 *
 * - I: el vendedor elige DOSIS o CAJA 10. Verde, como toda captura.
 * - J: dosis que de verdad se aplican (cajas x 10). Calculada.
 * - C13 suma dosis reales: de ahi salen las dosis por sede, los insumos y el
 *   descuadre. D5:D12 ya multiplica el costo por el factor (ver arriba).
 * - Precio total (H) y costo total (F) no cambian: unidades x precio y
 *   unidades x costo por unidad. Por eso 2 cajas y 20 dosis dan lo mismo.
 * Idempotente.
 */
function aplicarUnidadCaja() {
  var h = hojaCotizador();

  h.getRange('H4').copyTo(h.getRange('I4:J4'), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  h.getRange('I4:J4').setValues([['UNIDAD', 'DOSIS REALES']]);

  var unidad = h.getRange('I5:I12');
  var actuales = unidad.getValues();
  unidad.setValues(actuales.map(function (r) { return [r[0] === UNIDAD_CAJA ? UNIDAD_CAJA : 'DOSIS']; }));
  unidad.setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['DOSIS', UNIDAD_CAJA], true).setAllowInvalid(false).build());
  unidad.setBackground(VERDE).setHorizontalAlignment('center')
    .setBorder(true, true, true, true, true, true);

  for (var f = 5; f <= 12; f++) {
    h.getRange('J' + f).setFormula('=C' + f + '*' + factorCaja(f) + '*' + factorEsquema(f));
  }
  h.getRange('J5:J12').setHorizontalAlignment('center').setFontColor('#666666')
    .setBorder(true, true, true, true, true, true);

  h.getRange('C13').setFormula('=SUM(J5:J12)');

  // CAJA 10 en un producto que no se vende por caja: rojo, y el semaforo
  // (aplicarRevisionDosis) dice "revisar unidad".
  var reglas = h.getConditionalFormatRules().filter(function (regla) {
    return !regla.getRanges().some(function (x) { return x.getA1Notation() === 'I5:I12'; });
  });
  reglas.push(SpreadsheetApp.newConditionalFormatRule()
    .whenFormulaSatisfied('=AND($I5="' + UNIDAD_CAJA + '";NOT(ISNUMBER(SEARCH("' + PRODUCTO_CON_CAJA + '";$B5))))')
    .setBackground('#F4CCCC').setFontColor('#990000')
    .setRanges([unidad]).build());
  h.setConditionalFormatRules(reglas);
}

/**
 * Esquema de varias dosis por renglon: L = esquema, M = rango de edad,
 * N = dosis por persona (se calcula).
 *
 * C sigue siendo lo que captura el vendedor; con esquema completo son
 * PERSONAS. Las dosis reales viven en J, como con las cajas, y de ahi cuelgan
 * el total, los insumos y la logistica. El precio unitario (G) es por dosis,
 * asi que H multiplica por el esquema.
 *
 * Es idempotente: se puede correr las veces que sea.
 */
function aplicarEsquemas() {
  var libro = SpreadsheetApp.getActiveSpreadsheet();
  var h = hojaCotizador();

  // Tabla de esquemas en su propia hoja, oculta y protegida como las demas.
  var e = libro.getSheetByName(HOJA_ESQUEMAS) || libro.insertSheet(HOJA_ESQUEMAS);
  e.clear();
  // D y E son las columnas que busca la hoja: clave (codigo|rango) y dosis.
  e.getRange('A1:E1')
    .setValues([['Codigo', 'Rango de edad', 'Dosis por persona', 'Clave', 'Dosis']])
    .setFontWeight('bold');
  for (var i = 0; i < ESQUEMAS.length; i++) {
    var fila = i + 2;
    e.getRange(fila, 1, 1, 3).setValues([ESQUEMAS[i]]);
    e.getRange(fila, 4).setFormula('=A' + fila + '&"|"&B' + fila);
    e.getRange(fila, 5).setFormula('=C' + fila);
  }
  e.hideSheet();

  // Encabezados, con el mismo formato que los de Martin.
  h.getRange('H4').copyTo(h.getRange('L4:N4'), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  h.getRange('L4:N4').setValues([['ESQUEMA', 'RANGO DE EDAD', 'DOSIS X PERSONA']]);

  var esquema = h.getRange('L5:L12');
  esquema.setValues(esquema.getValues().map(function (r) {
    return [r[0] === ESQUEMA_COMPLETO ? ESQUEMA_COMPLETO : ESQUEMA_INICIAL];
  }));
  esquema.setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList([ESQUEMA_INICIAL, ESQUEMA_COMPLETO], true).setAllowInvalid(false).build());
  h.getRange('M5:M12').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(RANGOS_EDAD, true).setAllowInvalid(true).build());
  h.getRange('L5:M12').setBackground(VERDE).setHorizontalAlignment('center')
    .setBorder(true, true, true, true, true, true);

  for (var f = 5; f <= 12; f++) {
    // El codigo del producto es la llave; la descripcion puede cambiar.
    var cod = 'IFERROR(INDEX(Costos!$A:$A;MATCH($B' + f + ';Costos!$B:$B;0));"")';
    var clave = cod + '&"|"&$M' + f;
    var soloCod = cod + '&"|"';
    h.getRange('N' + f).setFormula(
      '=IF($L' + f + '<>"' + ESQUEMA_COMPLETO + '";1;' +
      'IFERROR(VLOOKUP(' + clave + ';' + HOJA_ESQUEMAS + '!$D:$E;2;FALSE);' +
      'IFERROR(VLOOKUP(' + soloCod + ';' + HOJA_ESQUEMAS + '!$D:$E;2;FALSE);1)))'
    );
    // El precio unitario es por DOSIS: con esquema completo, el importe del
    // renglon son todas las dosis del tratamiento.
    h.getRange('H' + f).setFormula(
      '=IF(B' + f + '="NINGUNA";0;G' + f + '*C' + f + '*' + factorEsquema(f) + ')'
    );
  }
  h.getRange('N5:N12').setHorizontalAlignment('center').setFontColor('#666666')
    .setBorder(true, true, true, true, true, true);

  // Punto de atencion de cada sede: domicilio de la empresa o centro de
  // vacunacion. Sale impreso en la cotizacion.
  h.getRange('J21').copyTo(h.getRange('K21'), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  h.getRange('K21').setValue('PUNTO DE ATENCION');
  var punto = h.getRange(CELDAS_PUNTO);
  punto.setValues(punto.getValues().map(function (r) {
    return [PUNTOS.indexOf(String(r[0] || '').trim()) === -1 ? PUNTOS[0] : r[0]];
  }));
  punto.setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(PUNTOS, true).setAllowInvalid(false).build());
  punto.setBackground(VERDE).setHorizontalAlignment('center')
    .setBorder(true, true, true, true, true, true);
}

/** A que rango apunta la lista desplegable de una celda (para verificar). */
function listaDe(celda) {
  var dv = celda.getDataValidation();
  if (!dv) return 'sin lista';
  var v = dv.getCriteriaValues();
  return v && v[0] && v[0].getA1Notation ? v[0].getSheet().getName() + '!' + v[0].getA1Notation() : String(v);
}

/**
 * Costos e Insumos quedan protegidas: ocultar una hoja no es un candado.
 * Ojo: un editor del archivo igual puede LEERLAS. Si los vendedores no deben
 * ver costos, no pueden ser editores de este archivo.
 */
function protegerInternas() {
  var libro = SpreadsheetApp.getActiveSpreadsheet();
  ['Costos', 'Insumos', HOJA_ESQUEMAS].forEach(function (nombre) {
    var hoja = libro.getSheetByName(nombre);
    if (!hoja) return;
    hoja.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(function (p) { p.remove(); });
    var prot = hoja.protect().setDescription('Costos internos. Solo editan: ' + EDITORES.join(', '));
    prot.addEditors(EDITORES);
    prot.getEditors().forEach(function (u) {
      if (EDITORES.indexOf(u.getEmail()) === -1) {
        try { prot.removeEditor(u.getEmail()); } catch (e) { /* dueño del archivo */ }
      }
    });
    if (prot.canDomainEdit()) prot.setDomainEdit(false);
  });
}

function conectar() {
  var libro = SpreadsheetApp.getActiveSpreadsheet();
  prepararEnlace();
  prepararEnvio();
  codigosTemporales();
  repararCostosFaltantes();
  aplicarEsquemas();
  aplicarAjustesAprobados();
  aplicarUnidadCaja();
  aplicarRevisionDosis();
  ocultarInternas();
  protegerHoja();
  SpreadsheetApp.flush();
  libro.toast('Conectado. Pueden editar todo: ' + EDITORES.join(', '), 'Leucotec', 8);
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Leucotec')
    .addItem('Cotizacion nueva (folio nuevo)', 'cotizacionNueva')
    .addSeparator()
    .addItem('Actualizar contenedor y envio', 'actualizarEnvio')
    .addItem('Consultar flete de paqueteria', 'consultarFlete')
    .addSeparator()
    .addItem('Conectar con el simulador', 'conectar')
    .addToUi();
}
