let tokens = [];

function agregar(t) {
  tokens.push(t);
  actualizarPantalla();
}

function borrarUltimo() {
  tokens.pop();
  actualizarPantalla();
}

function limpiar() {
  tokens = [];
  actualizarPantalla();
 
  document.getElementById('mensaje').textContent = '';
}

function actualizarPantalla() {
  const pantalla = document.getElementById('pantalla');
  pantalla.textContent = tokens.length ? tokens.join(' ') : '\u00A0';
}

let pos = 0;
let seq = [];

function parseIff() {
  let izq = parseImplica();
  while (seq[pos] === '↔') {
    pos++;
    izq = { type: 'binary', op: '↔', left: izq, right: parseImplica() };
  }
  return izq;
}

function parseImplica() {
  let izq = parseOr();
  while (seq[pos] === '→') {
    pos++;
    izq = { type: 'binary', op: '→', left: izq, right: parseOr() };
  }
  return izq;
}

function parseOr() {
  let izq = parseAnd();
  while (seq[pos] === '∨') {
    pos++;
    izq = { type: 'binary', op: '∨', left: izq, right: parseAnd() };
  }
  return izq;
}

function parseAnd() {
  let izq = parseNeg();
  while (seq[pos] === '∧') {
    pos++;
    izq = { type: 'binary', op: '∧', left: izq, right: parseNeg() };
  }
  return izq;
}

function parseNeg() {
  if (seq[pos] === '¬') {
    pos++;
    return { type: 'not', child: parseNeg() };
  }
  return parseAtomo();
}

function parseAtomo() {
  const t = seq[pos];
  if (t === 'p' || t === 'q' || t === 'r') {
    pos++;
    return { type: 'var', name: t };
  }
  if (t === '(') {
    pos++;
    const v = parseIff();
    if (seq[pos] !== ')') throw new Error('Falta un paréntesis ) de cierre');
    pos++;
    return v;
  }
  if (t === '[') {
    pos++;
    const v = parseIff();
    if (seq[pos] !== ']') throw new Error('Falta un corchete ] de cierre');
    pos++;
    return v;
  }
  throw new Error('Fórmula incompleta o mal escrita');
}

function construirArbol(tks) {
  seq = tks;
  pos = 0;
  const arbol = parseIff();
  if (pos !== seq.length) throw new Error('Sobran símbolos, revisa la fórmula');
  return arbol;
}

function envolver(nodo) {
  return nodo.type === 'var' ? nodoTexto(nodo) : '(' + nodoTexto(nodo) + ')';
}

function nodoTexto(nodo) {
  if (nodo.type === 'var') return nodo.name;
  if (nodo.type === 'not') return '¬' + envolver(nodo.child);
  return envolver(nodo.left) + ' ' + nodo.op + ' ' + envolver(nodo.right);
}

function recolectarPasos(nodo, pasos) {
  if (nodo.type === 'var') return;
  if (nodo.type === 'not') {
    recolectarPasos(nodo.child, pasos);
    pasos.push(nodo);
    return;
  }
  recolectarPasos(nodo.left, pasos);
  recolectarPasos(nodo.right, pasos);
  pasos.push(nodo);
}

function evaluarNodo(nodo, vals) {
  if (nodo.type === 'var') return vals[nodo.name];
  if (nodo.type === 'not') return !evaluarNodo(nodo.child, vals);
  const a = evaluarNodo(nodo.left, vals);
  const b = evaluarNodo(nodo.right, vals);
  switch (nodo.op) {
    case '∧': return a && b;
    case '∨': return a || b;
    case '→': return !a || b;
    case '↔': return a === b;
  }
}

function generarTabla() {
  const mensaje = document.getElementById('mensaje');
  const resultadoDiv = document.getElementById('resultado');
  mensaje.textContent = '';

  if (tokens.length === 0) {
    mensaje.textContent = 'Primero construye una fórmula usando los botones.';
    return;
  }

  const variables = ['p', 'q', 'r'].filter(v => tokens.includes(v));
  if (variables.length === 0) {
    mensaje.textContent = 'La fórmula debe usar al menos una proposición (p, q o r).';
    return;
  }

  let arbol, pasos;
  try {
    arbol = construirArbol(tokens);
    pasos = [];
    recolectarPasos(arbol, pasos);
  } catch (e) {
    mensaje.textContent = 'Error: ' + e.message;
    return;
  }

  const n = variables.length;
  const totalFilas = Math.pow(2, n);
  const combinaciones = [];
  for (let i = totalFilas - 1; i >= 0; i--) {
    const fila = [];
    for (let j = 0; j < n; j++) fila.push((i >> (n - 1 - j)) & 1);
    combinaciones.push(fila);
  }

  const etiquetasPasos = pasos.map(nodoTexto);
  const formulaFinal = nodoTexto(arbol);

  let filasHTML = '';
  const resultadosFinales = [];
  for (const fila of combinaciones) {
    const vals = {};
    variables.forEach((v, idx) => (vals[v] = fila[idx] === 1));

    const celdasVars = fila
      .map(bit => `<td class="${bit ? 'V' : 'F'}">${bit ? 'V' : 'F'}</td>`)
      .join('');

    const celdasPasos = pasos
      .map((nodo, idx) => {
        const val = evaluarNodo(nodo, vals);
        const esFinal = idx === pasos.length - 1;
        if (esFinal) resultadosFinales.push(val);
        return `<td class="${val ? 'V' : 'F'}${esFinal ? ' final-col' : ''}">${val ? 'V' : 'F'}</td>`;
      })
      .join('');

    const celdaFinalSolaVariable =
      pasos.length === 0
        ? `<td class="${vals[formulaFinal] ? 'V' : 'F'} final-col">${vals[formulaFinal] ? 'V' : 'F'}</td>`
        : '';
    if (pasos.length === 0) resultadosFinales.push(vals[formulaFinal]);

    filasHTML += `<tr>${celdasVars}${celdasPasos}${celdaFinalSolaVariable}</tr>`;
  }

  let tipoNombre, tipoClase;
  if (resultadosFinales.every(r => r === true)) {
    tipoNombre = 'Tautología';
    tipoClase = 'tautologia';
  } else if (resultadosFinales.every(r => r === false)) {
    tipoNombre = 'Contradicción';
    tipoClase = 'contradiccion';
  } else {
    tipoNombre = 'Contingencia';
    tipoClase = 'contingencia';
  }

  const encabezadoVars = variables.map(v => `<th class="var-col">${v}</th>`).join('');
  const encabezadoPasos = pasos
    .map((txt, idx) => {
      const esFinal = idx === pasos.length - 1;
      return `<th${esFinal ? ' class="final-col"' : ''}>${etiquetasPasos[idx]}</th>`;
    })
    .join('');
  const encabezadoFinalSolaVariable =
    pasos.length === 0 ? `<th class="final-col">${formulaFinal}</th>` : '';

  resultadoDiv.innerHTML = `
    <table>
      <tr>${encabezadoVars}${encabezadoPasos}${encabezadoFinalSolaVariable}</tr>
      ${filasHTML}
    </table>
    <div class="tipo-formula ${tipoClase}">
      <span class="tipo-nombre">${tipoNombre}</span>
    </div>
  `;
}

actualizarPantalla();
