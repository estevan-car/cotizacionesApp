// ===== 1. ELEMENTOS DEL HTML =====
const filas = document.getElementById("filas");
const total = document.getElementById("total");
const botonAgregar = document.getElementById("agregar");
const tipo = document.getElementById("tipo");
const numero = document.getElementById("numero");
const buscador = document.getElementById("guardados");

// Campos de texto que se guardan en cada documento
const campos = ["numero", "fecha", "cliente", "contacto", "condiciones",
                "docCliente", "emisor", "docEmisor", "pago", "origen", "anticipo", "cobrar"];

// Número del documento que se está editando
let abierto = "";

// ===== 2. FORMATO DE MONEDA =====
const formato = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0
});

// ===== 3. TABLA DE SERVICIOS =====
function agregarFila(nombre = "", precio = 0, cantidad = 1) {
  const fila = document.createElement("tr");
  fila.innerHTML = `
    <td><input type="text" class="nombre" list="listaServicios"></td>
    <td><input type="number" class="cantidad" min="1"></td>
    <td><input type="number" class="precio" min="0"></td>
    <td class="subtotal"></td>
    <td><button type="button" class="eliminar">X</button></td>
  `;
  fila.querySelector(".nombre").value = nombre;
  fila.querySelector(".precio").value = precio;
  fila.querySelector(".cantidad").value = cantidad;
  filas.appendChild(fila);
  calcular();
}

function calcular() {
  let suma = 0;

  filas.querySelectorAll("tr").forEach(fila => {
    const cantidad = Number(fila.querySelector(".cantidad").value);
    const precio = Number(fila.querySelector(".precio").value);
    const subtotal = cantidad * precio;

    fila.querySelector(".subtotal").textContent = formato.format(subtotal);
    suma += subtotal;
  });

  total.textContent = formato.format(suma);
  mostrarPagos(suma);
}

// ===== ANTICIPO Y SALDO =====
// Calcula las partes de un total según el porcentaje de anticipo
function repartir(suma, porcentaje) {
  const pct = Math.min(100, Math.max(0, Number(porcentaje) || 0));
  const anticipo = Math.round(suma * pct / 100);
  return { pct, total: suma, anticipo, saldo: suma - anticipo };
}

function mostrarPagos(suma) {
  const partes = repartir(suma, document.getElementById("anticipo").value);
  const resumen = document.getElementById("resumen");

  if (tipo.value === "CC") {
    const que = document.getElementById("cobrar").value;
    const nombres = {
      total: "total",
      anticipo: `anticipo ${partes.pct}%`,
      saldo: "saldo"
    };
    resumen.textContent = `Valor a cobrar (${nombres[que]}): ${formato.format(partes[que])}`;
  } else {
    resumen.textContent = partes.pct === 0 ? "" :
      `Anticipo (${partes.pct}%): ${formato.format(partes.anticipo)}\n` +
      `Saldo contra entrega: ${formato.format(partes.saldo)}`;
  }
}

// ===== 4. TIPO DE DOCUMENTO =====
function aplicarTipo() {
  const esCobro = tipo.value === "CC";
  const nombre = esCobro ? "Cuenta de cobro" : "Cotización";

  document.getElementById("titulo").textContent = nombre;
  document.getElementById("cobro").hidden = !esCobro;
  document.getElementById("bloqueCobrar").hidden = !esCobro;
  document.getElementById("bloqueCondiciones").hidden = esCobro;
  document.getElementById("nota").textContent =
    `Este documento es una ${nombre.toLowerCase()}, no es una factura.`;
  calcular();
}

// ===== 5. GUARDADO EN EL NAVEGADOR =====
function leer() {
  try {
    return JSON.parse(localStorage.getItem("vertriss")) || {};
  } catch {
    return {};
  }
}

// Llena las sugerencias del buscador
function listar() {
  const lista = document.getElementById("listaDocs");
  lista.innerHTML = "";

  Object.entries(leer()).forEach(([clave, doc]) => {
    lista.appendChild(new Option(doc.cliente || "Sin cliente", clave));
  });
}

function siguienteNumero() {
  const usados = Object.keys(leer())
    .filter(n => n.startsWith(tipo.value + "-"))
    .map(n => Number(n.split("-")[1]) || 0);
  const siguiente = Math.max(0, ...usados) + 1;
  return `${tipo.value}-${String(siguiente).padStart(3, "0")}`;
}

function guardar() {
  const todos = leer();
  if (todos[numero.value] && numero.value !== abierto && !confirm("Ya existe ese número. ¿Reemplazarlo?")) return;

  const doc = { tipo: tipo.value };
  campos.forEach(id => doc[id] = document.getElementById(id).value);
  doc.items = [...filas.querySelectorAll("tr")].map(fila => ({
    nombre: fila.querySelector(".nombre").value,
    cantidad: fila.querySelector(".cantidad").value,
    precio: fila.querySelector(".precio").value
  }));

  todos[numero.value] = doc;
  localStorage.setItem("vertriss", JSON.stringify(todos));
  abierto = numero.value;
  listar();
  mostrarDocumentos();
  alert("Guardado");
}

function abrir(clave) {
  const doc = leer()[clave];
  if (!doc) return;

  abierto = clave;

  tipo.value = doc.tipo;
  // Los documentos guardados antes no tienen anticipo ni "cobrar"
  const porDefecto = { anticipo: "50", cobrar: "total" };
  campos.forEach(id =>
    document.getElementById(id).value = doc[id] || porDefecto[id] || "");
  filas.innerHTML = "";
  doc.items.forEach(item => agregarFila(item.nombre, item.precio, item.cantidad));
  calcular();
  aplicarTipo();
}

// ===== MIS DOCUMENTOS =====
// Dibuja las dos tablas con lo que hay guardado
function mostrarDocumentos() {
  const cuerpos = {
    COT: document.getElementById("listaCOT"),
    CC: document.getElementById("listaCC")
  };
  Object.values(cuerpos).forEach(cuerpo => cuerpo.innerHTML = "");

  Object.entries(leer()).forEach(([clave, doc]) => {
    const suma = doc.items.reduce((s, i) => s + i.cantidad * i.precio, 0);
    const fila = cuerpos[doc.tipo].insertRow();

    // textContent muestra el texto tal cual, sin interpretarlo como HTML
    [clave, doc.cliente || "Sin cliente", doc.fecha, formato.format(doc.tipo === "CC"
      ? repartir(suma, doc.anticipo ?? 50)[doc.cobrar || "total"]
      : suma)]
      .forEach(texto => fila.insertCell().textContent = texto);

    const acciones = fila.insertCell();
    // Solo las cotizaciones se pueden cobrar
    const botones = doc.tipo === "COT" ? ["Editar", "Cobrar", "Eliminar"] : ["Editar", "Eliminar"];
    botones.forEach(accion => {
      const boton = document.createElement("button");
      boton.type = "button";
      boton.textContent = accion;
      boton.dataset.accion = accion;
      boton.dataset.clave = clave;
      acciones.appendChild(boton);
    });
  });

  Object.values(cuerpos).forEach(cuerpo => {
    if (!cuerpo.rows.length) {
      const celda = cuerpo.insertRow().insertCell();
      celda.colSpan = 5;
      celda.textContent = "Todavía no hay documentos";
    }
  });
}

function eliminar(clave) {
  if (!confirm(`¿Eliminar ${clave}? No se puede deshacer.`)) return;

  const todos = leer();
  delete todos[clave];
  localStorage.setItem("vertriss", JSON.stringify(todos));
  listar();
  mostrarDocumentos();

  // Si era el documento abierto, se limpia la hoja
  if (abierto === clave) location.reload();
}

// ===== CATÁLOGO DE SERVICIOS =====
// Posición del servicio que se está editando (-1: ninguno)
let editando = -1;

function leerGuardado(clave, vacio) {
  try {
    return JSON.parse(localStorage.getItem(clave)) || vacio;
  } catch {
    return vacio;
  }
}

function leerServicios() {
  return leerGuardado("vertrissServicios", []);
}

function mostrarCatalogo() {
  const cuerpo = document.getElementById("listaCatalogo");
  const sugerencias = document.getElementById("listaServicios");
  cuerpo.innerHTML = "";
  sugerencias.innerHTML = "";

  leerServicios().forEach((servicio, posicion) => {
    sugerencias.appendChild(new Option(formato.format(servicio.precio), servicio.nombre));

    const fila = cuerpo.insertRow();
    fila.insertCell().textContent = servicio.nombre;
    fila.insertCell().textContent = formato.format(servicio.precio);

    const acciones = fila.insertCell();
    ["Editar", "Eliminar"].forEach(accion => {
      const boton = document.createElement("button");
      boton.type = "button";
      boton.textContent = accion;
      boton.dataset.accion = accion;
      boton.dataset.posicion = posicion;
      acciones.appendChild(boton);
    });
  });

  if (!cuerpo.rows.length) {
    const celda = cuerpo.insertRow().insertCell();
    celda.colSpan = 3;
    celda.textContent = "Todavía no hay servicios";
  }
}

function guardarServicio() {
  const nombre = document.getElementById("servNombre").value.trim();
  const precio = Number(document.getElementById("servPrecio").value);
  if (!nombre || precio <= 0) return alert("Escribe el nombre y un precio mayor que 0");

  const servicios = leerServicios();
  const repetido = servicios.findIndex(s => s.nombre === nombre);
  if (repetido !== -1 && repetido !== editando) return alert("Ese servicio ya existe");

  if (editando === -1) servicios.push({ nombre, precio });
  else servicios[editando] = { nombre, precio };

  localStorage.setItem("vertrissServicios", JSON.stringify(servicios));
  limpiarServicio();
  mostrarCatalogo();
}

function limpiarServicio() {
  editando = -1;
  document.getElementById("servNombre").value = "";
  document.getElementById("servPrecio").value = "";
}

document.getElementById("guardarServicio").addEventListener("click", guardarServicio);

document.getElementById("catalogo").addEventListener("click", evento => {
  const { accion, posicion } = evento.target.dataset;
  const servicios = leerServicios();

  if (accion === "Editar") {
    editando = Number(posicion);
    document.getElementById("servNombre").value = servicios[editando].nombre;
    document.getElementById("servPrecio").value = servicios[editando].precio;
  }
  if (accion === "Eliminar" && confirm(`¿Eliminar ${servicios[posicion].nombre}?`)) {
    servicios.splice(Number(posicion), 1);
    localStorage.setItem("vertrissServicios", JSON.stringify(servicios));
    limpiarServicio();
    mostrarCatalogo();
  }
});

// ===== COPIA DE SEGURIDAD =====
// Descarga documentos, servicios y mis datos en un archivo .json
function exportar() {
  const contenido = JSON.stringify({
    documentos: leer(),
    servicios: leerServicios(),
    misDatos: leerGuardado("vertrissDatos", {})
  }, null, 2);

  const enlace = document.createElement("a");
  enlace.href = URL.createObjectURL(new Blob([contenido], { type: "application/json" }));
  enlace.download = `copia-vertriss-${document.getElementById("fecha").value}.json`;
  enlace.click();
  URL.revokeObjectURL(enlace.href);
}

// Lee un archivo de copia y lo une con lo que ya está guardado
async function importar(archivo) {
  try {
    const copia = JSON.parse(await archivo.text());
    // Las copias anteriores solo tenían los documentos
    const documentos = copia.documentos || copia;
    const servicios = copia.servicios || [];

    const valida =
      Object.values(documentos).every(doc =>
        ["COT", "CC"].includes(doc.tipo) && Array.isArray(doc.items)) &&
      servicios.every(s => typeof s.nombre === "string" && typeof s.precio === "number");
    if (!valida) throw new Error("formato");

    const actuales = leer();
    const repetidos = Object.keys(documentos).filter(clave => actuales[clave]);
    if (repetidos.length &&
        !confirm(`Se reemplazarán: ${repetidos.join(", ")}. ¿Continuar?`)) return;

    localStorage.setItem("vertriss", JSON.stringify({ ...actuales, ...documentos }));

    // Une los servicios por nombre: manda lo que trae la copia
    const unidos = new Map(leerServicios().concat(servicios).map(s => [s.nombre, s]));
    localStorage.setItem("vertrissServicios", JSON.stringify([...unidos.values()]));

    if (copia.misDatos && Object.values(copia.misDatos).some(Boolean)) {
      localStorage.setItem("vertrissDatos", JSON.stringify(copia.misDatos));
    }

    alert("Copia importada");
    location.reload();
  } catch {
    alert("Ese archivo no es una copia válida");
  }
}

// ===== MIS DATOS =====
// Cada pareja: [campo en "Mis datos", campo en la cuenta de cobro]
const misDatos = [["miNombre", "emisor"], ["miCedula", "docEmisor"], ["miPago", "pago"]];

function cargarMisDatos() {
  let datos = {};
  try {
    datos = JSON.parse(localStorage.getItem("vertrissDatos")) || {};
  } catch {
    // si los datos están dañados, los campos quedan vacíos
  }

  misDatos.forEach(([mio, destino]) => {
    document.getElementById(mio).value = datos[mio] || "";
    const campo = document.getElementById(destino);
    if (!campo.value) campo.value = datos[mio] || ""; // no pisa lo ya escrito
  });
}

function guardarMisDatos() {
  const datos = {};
  misDatos.forEach(([mio]) => datos[mio] = document.getElementById(mio).value);
  localStorage.setItem("vertrissDatos", JSON.stringify(datos));
  cargarMisDatos();
  alert("Datos guardados");
}

// ===== COTIZACIÓN -> CUENTA DE COBRO =====
// Prepara la cuenta de cobro; no se guarda hasta pulsar "Guardar"
function convertir(clave) {
  const previa = Object.entries(leer()).find(([, doc]) => doc.origen === clave);
  if (previa && !confirm(`${clave} ya tiene la cuenta ${previa[0]}. ¿Crear otra?`)) return;

  abrir(clave);                       // carga cliente y servicios
  abierto = "";                       // es un documento nuevo
  tipo.value = "CC";
  numero.value = siguienteNumero();
  document.getElementById("fecha").value = fechaDeHoy();
  document.getElementById("origen").value = clave;
  // Primera cuenta: anticipo. Si ya se cobró el anticipo: saldo
  const hayAnticipo = Number(document.getElementById("anticipo").value) > 0;
  document.getElementById("cobrar").value =
    !hayAnticipo ? "total" : previa ? "saldo" : "anticipo";
  aplicarTipo();
  cargarMisDatos();
  irA("cotizar");
}

function fechaDeHoy() {
  const hoy = new Date();
  const mes = String(hoy.getMonth() + 1).padStart(2, "0");
  const dia = String(hoy.getDate()).padStart(2, "0");
  return `${hoy.getFullYear()}-${mes}-${dia}`;
}

// ===== 6. DESCARGAR PDF =====
function descargar() {
  const cliente = document.getElementById("cliente").value || "cliente";
  const tituloOriginal = document.title;

  document.title = `${numero.value} - ${cliente}`;
  window.print();
  document.title = tituloOriginal;
}

// ===== 7. EVENTOS =====
botonAgregar.addEventListener("click", () => agregarFila());
filas.addEventListener("input", evento => {
  // Si el nombre coincide con el catálogo, se llena el precio
  if (evento.target.classList.contains("nombre")) {
    const servicio = leerServicios().find(s => s.nombre === evento.target.value);
    if (servicio) {
      evento.target.closest("tr").querySelector(".precio").value = servicio.precio;
    }
  }
  calcular();
});
filas.addEventListener("click", evento => {
  if (evento.target.classList.contains("eliminar")) {
    evento.target.closest("tr").remove();
    calcular();
  }
});

tipo.addEventListener("change", () => {
  abierto = ""; // al cambiar de tipo es un documento nuevo
  aplicarTipo();
  numero.value = siguienteNumero();
});

buscador.addEventListener("input", () => {
  if (leer()[buscador.value]) {
    abrir(buscador.value);
    buscador.value = "";
  }
});

document.getElementById("descargar").addEventListener("click", descargar);
document.getElementById("guardar").addEventListener("click", guardar);
document.getElementById("nuevo").addEventListener("click", () => location.reload());

// Un solo evento para todos los botones Editar y Eliminar
document.getElementById("documentos").addEventListener("click", evento => {
  const { accion, clave } = evento.target.dataset;
  if (accion === "Editar") {
    abrir(clave);
    irA("cotizar");
  }
  if (accion === "Cobrar") convertir(clave);
  if (accion === "Eliminar") eliminar(clave);
});

const archivo = document.getElementById("archivo");
document.getElementById("exportar").addEventListener("click", exportar);
document.getElementById("importar").addEventListener("click", () => archivo.click());
archivo.addEventListener("change", () => {
  if (archivo.files[0]) importar(archivo.files[0]);
  archivo.value = ""; // permite elegir el mismo archivo otra vez
});

document.getElementById("guardarDatos").addEventListener("click", guardarMisDatos);

document.getElementById("anticipo").addEventListener("input", calcular);
document.getElementById("cobrar").addEventListener("change", calcular);

// ===== PESTAÑAS =====
const vistas = ["cotizar", "documentos", "catalogo", "datos"];

// Muestra una sección y oculta las demás
function irA(vista) {
  vistas.forEach(id =>
    document.getElementById(id).classList.toggle("oculta", id !== vista));

  document.querySelectorAll("#pestanas button").forEach(boton =>
    boton.classList.toggle("activa", boton.dataset.vista === vista));

  window.scrollTo(0, 0);
}

document.getElementById("pestanas").addEventListener("click", evento => {
  if (evento.target.dataset.vista) irA(evento.target.dataset.vista);
});

// ===== 8. AL ABRIR LA PÁGINA =====
document.getElementById("fecha").value = fechaDeHoy();

agregarFila("Landing page", 600000);
aplicarTipo();
listar();
mostrarDocumentos();
mostrarCatalogo();
numero.value = siguienteNumero();
cargarMisDatos();
