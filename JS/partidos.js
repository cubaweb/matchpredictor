/* ============================================================
   PARTIDOS — partidos.html
   ------------------------------------------------------------
   Índice de este archivo:
     1. Deportes y partidos (se leen de la tabla `partidos` de Supabase)
     2. Estado de sesión y caché local de predicciones
     3. Predicciones del usuario (modal, guardado, quitar, botones)
     4. Estado de partidos (bloqueo / resultado) desde Supabase
     5. Modo admin (bloquear, resultado, crear/editar/quitar partidos, resetear)
     6. Resultado y cálculo de puntos
     7. Imágenes de equipos (subida y reducción de tamaño)
   ============================================================ */

/* ------------------------------------------------------------
   1. DEPORTES Y PARTIDOS
   Los partidos viven en Supabase (tabla `partidos`) y el admin los
   crea y edita desde la propia página. MATCHES_INICIALES solo se usa
   como respaldo si la tabla todavía no existe.
   ------------------------------------------------------------ */
const DEPORTES = {
    futbol:     { etiqueta: 'Fútbol',     titulo: 'Fútbol', maxMarcador: 20,  permiteEmpate: true  },
    baloncesto: { etiqueta: 'Baloncesto', titulo: 'Baloncesto',    maxMarcador: 250, permiteEmpate: false, porRangos: true },
    beisbol:    { etiqueta: 'Béisbol',    titulo: 'Béisbol',       maxMarcador: 50,  permiteEmpate: false },
};

const MATCHES_INICIALES = [
    { card_id: 'card-26', deporte: 'futbol', local: 'Brasil',     visitante: 'Japon',      local_logo: 'Imagenes/images 1.jpg',  visitante_logo: 'Imagenes/images 7.jpg',  hora: 'Lun, 1:00 p.m.',   orden: 1 },
    { card_id: 'card-27', deporte: 'futbol', local: 'Alemania',   visitante: 'Paraguay',   local_logo: 'Imagenes/images 2.jpg',  visitante_logo: 'Imagenes/images 20.jpg', hora: 'Lun, 4:00 p.m.',   orden: 2 },
    { card_id: 'card-28', deporte: 'futbol', local: 'Holanda',    visitante: 'Marruecos',  local_logo: 'Imagenes/images 17.jpg', visitante_logo: 'Imagenes/images 6.jpg',  hora: 'Lun, 4:30 p.m.',   orden: 3 },
    { card_id: 'card-29', deporte: 'futbol', local: 'Francia',    visitante: 'Suecia',     local_logo: 'Imagenes/images 16.jpg', visitante_logo: 'Imagenes/images 8.jpg',  hora: 'Mar, 5:00 p.m.',   orden: 4 },
    { card_id: 'card-30', deporte: 'futbol', local: 'Inglaterra', visitante: 'Congo',      local_logo: 'Imagenes/images 5.jpg',  visitante_logo: 'Imagenes/images 11.jpg', hora: 'Mier, 12:00 p.m.', orden: 5 },
    { card_id: 'card-31', deporte: 'futbol', local: 'Belgica',    visitante: 'Senegal',    local_logo: 'Imagenes/images 15.jpg', visitante_logo: 'Imagenes/images 9.jpg',  hora: 'Mier, 4:00 p.m.',  orden: 6 },
    { card_id: 'card-32', deporte: 'futbol', local: 'España',     visitante: 'Austria',    local_logo: 'Imagenes/images 19.jpg', visitante_logo: 'Imagenes/images 10.jpg', hora: 'Jue, 3:00 p.m.',   orden: 7 },
    { card_id: 'card-33', deporte: 'futbol', local: 'Portugal',   visitante: 'Croacia',    local_logo: 'Imagenes/images 4.jpg',  visitante_logo: 'Imagenes/images 13.jpg', hora: 'Jue, 7:00 p.m.',   orden: 8 },
    { card_id: 'card-34', deporte: 'futbol', local: 'Argentina',  visitante: 'Cabo Verde', local_logo: 'Imagenes/images 3.jpg',  visitante_logo: 'Imagenes/images 18.jpg', hora: 'Vie, 6:00 p.m.',   orden: 9 },
    { card_id: 'card-35', deporte: 'futbol', local: 'Colombia',   visitante: 'Ghana',      local_logo: 'Imagenes/images 12.jpg', visitante_logo: 'Imagenes/images 14.jpg', hora: 'Vie, 9:30 p.m.',   orden: 10 },
];

const PARTIDOS_CACHE_KEY = 'fw_partidos_cache';
const DEPORTE_KEY = 'fw_deporte_activo';

let partidos = [];                          // lista completa (todos los deportes)
let partidosCargadosDeSupabase = false;     // false = se está usando caché o respaldo
let deporteActivo = (() => {
    const guardado = localStorage.getItem(DEPORTE_KEY);
    return DEPORTES[guardado] ? guardado : 'futbol';
})();

function ordenarPartidos(lista) {
    return [...lista].sort((a, b) =>
        ((a.orden || 0) - (b.orden || 0)) ||
        String(a.created_at || '').localeCompare(String(b.created_at || '')));
}

function buscarPartido(cardId) {
    return partidos.find(p => p.card_id === cardId) || null;
}

function leerCachePartidos() {
    try {
        const c = JSON.parse(localStorage.getItem(PARTIDOS_CACHE_KEY));
        return Array.isArray(c) ? c : null;
    } catch (e) { return null; }
}

function guardarCachePartidos() {
    try { localStorage.setItem(PARTIDOS_CACHE_KEY, JSON.stringify(partidos)); } catch (e) { /* sin espacio: no pasa nada */ }
}

// Lee los partidos de Supabase. Devuelve true si algo cambió respecto a lo que ya se veía.
async function cargarPartidos() {
    const antes = JSON.stringify(partidos);
    try {
        const { data, error } = await db.from('partidos').select('*').order('orden', { ascending: true });
        if (error) throw error;
        partidos = ordenarPartidos(data || []);
        partidosCargadosDeSupabase = true;
        guardarCachePartidos();
    } catch (err) {
        console.error('Error cargando partidos de Supabase (se usa la caché o el respaldo):', err);
        partidosCargadosDeSupabase = false;
    }
    return JSON.stringify(partidos) !== antes;
}

/* ---------- Dibujo de pestañas y tarjetas ---------- */

function renderPestanas() {
    const cont = document.getElementById('sport-tabs');
    cont.textContent = '';
    Object.entries(DEPORTES).forEach(([clave, dep]) => {
        const cantidad = partidos.filter(p => p.deporte === clave).length;
        const tab = document.createElement('button');
        tab.type = 'button';
        tab.id = 'tab-' + clave;
        tab.className = 'sport-tab' + (clave === deporteActivo ? ' active' : '');
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-selected', String(clave === deporteActivo));

        const nombre = document.createElement('span');
        nombre.textContent = dep.etiqueta;
        const total = document.createElement('span');
        total.className = 'sport-tab-count';
        total.textContent = cantidad;

        tab.append(nombre, total);
        tab.addEventListener('click', () => cambiarDeporte(clave));
        cont.appendChild(tab);
    });
}

function cambiarDeporte(clave) {
    if (!DEPORTES[clave] || clave === deporteActivo) return;
    deporteActivo = clave;
    try { localStorage.setItem(DEPORTE_KEY, clave); } catch (e) { /* ignorar */ }
    renderTodo();
}

// Fondo de imagen de un equipo (ruta o imagen subida); se limpian comillas para no romper el CSS
function aplicarLogo(elemento, logo) {
    elemento.style.backgroundImage = logo ? 'url("' + String(logo).replace(/["\\\r\n]/g, '') + '")' : '';
}

function esDeJugadores(m) {
    return !!m && m.tipo === 'jugadores';
}

function crearEquipo(nombre, logo, esJugador) {
    const equipo = document.createElement('div');
    equipo.className = 'team';
    const imagen = document.createElement('div');
    imagen.className = 'team-logo' + (esJugador ? ' team-logo--jugador' : '');
    aplicarLogo(imagen, logo);
    const texto = document.createElement('span');
    texto.textContent = nombre;
    equipo.append(imagen, texto);
    return equipo;
}

function crearBotonPredecir(cardId) {
    const boton = document.createElement('button');
    boton.className = 'predict-btn';
    boton.id = 'btn-' + cardId;
    boton.textContent = 'Predecir';
    boton.addEventListener('click', () => abrirModal(cardId));
    return boton;
}

function crearTarjeta(m) {
    const tarjeta = document.createElement('div');
    const jugadores = esDeJugadores(m);
    tarjeta.className = 'match-card' + (jugadores ? ' match-card--jugadores' : '');
    tarjeta.id = m.card_id;

    const info = document.createElement('div');
    info.className = 'match-info';
    if (jugadores) {
        const categoria = document.createElement('div');
        categoria.className = 'match-categoria';
        categoria.textContent = 'Más ' + textoCategoria(m.categoria);
        info.appendChild(categoria);
    }
    const vs = document.createElement('div');
    vs.className = 'vs';
    vs.textContent = 'VS';
    const hora = document.createElement('div');
    hora.className = 'match-time';
    hora.textContent = m.hora || '';
    info.append(vs, hora, crearBotonPredecir(m.card_id));

    tarjeta.append(crearEquipo(m.local, m.local_logo, jugadores), info, crearEquipo(m.visitante, m.visitante_logo, jugadores));
    return tarjeta;
}

function renderPartidos() {
    const dep = DEPORTES[deporteActivo];
    document.getElementById('titulo-seccion').textContent = dep.titulo;

    const grid = document.getElementById('matches-grid');
    grid.textContent = '';

    const lista = partidos.filter(p => p.deporte === deporteActivo);
    if (!lista.length) {
        const vacio = document.createElement('div');
        vacio.className = 'empty-state';
        vacio.id = 'sin-partidos';
        vacio.textContent = 'Todavía no hay partidos de ' + dep.etiqueta.toLowerCase() + '.' +
            (modoAdminPartidos ? ' Usa “Nuevo partido” para agregar el primero.' : '');
        grid.appendChild(vacio);
        return;
    }
    lista.forEach(m => grid.appendChild(crearTarjeta(m)));
}

// Dibuja todo y vuelve a pintar predicciones, bloqueos y puntos sobre las tarjetas
function renderTodo() {
    renderPestanas();
    renderPartidos();
    repintarEstadoTarjetas();
}

// Aplica sobre las tarjetas lo que ya se sabe: predicciones, bloqueos, insignias y controles admin
function repintarEstadoTarjetas() {
    document.querySelectorAll('.match-card').forEach(tarjeta => {
        const cardId = tarjeta.id;
        const pred = prediccionesGuardadas[cardId];
        if (pred) marcarPrediccionEnBoton(cardId, pred.marcador);
        else restaurarBotonPredecir(cardId);

        aplicarBloqueoCard(cardId);

        if (puntosMios[cardId] != null) renderBadge(cardId, puntosMios[cardId]);
        else quitarBadge(cardId);
    });
    if (modoAdminPartidos) renderControlesAdminTodasLasCards();
}

/* ------------------------------------------------------------
   2. ESTADO DE SESIÓN Y CACHÉ LOCAL DE PREDICCIONES
   ------------------------------------------------------------ */
const ADMIN_PASSWORD_PARTIDOS = 'slpt2020#';
let modoAdminPartidos = false;
let estadoPartidos = {}; // card_id -> { bloqueado, resuelto, resultado_local, resultado_visitante }
let puntosMios = {};     // card_id -> puntos que gané o perdí en ese partido

const usuarioActivo = localStorage.getItem('fw_usuario_activo');
if (!usuarioActivo) window.location.href = 'index.html';
// Si el admin lo eliminó de la tabla, se cierra su sesión (y también al volver a la pestaña)
MP_verificarSesion();
document.addEventListener('visibilitychange', () => { if (!document.hidden) MP_verificarSesion(); });

const STORAGE_KEY = 'fw_predicciones_' + usuarioActivo;
let prediccionesGuardadas = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');

let cardActual = null;
let localActual = '';
let visitanteActual = '';
let esCambio = false;

document.addEventListener('DOMContentLoaded', async () => {
    // Se pinta enseguida con la caché local (funciona sin conexión) y luego se actualiza
    partidos = leerCachePartidos() || MATCHES_INICIALES.slice();
    renderTodo();
    configurarSubidaDeImagenes();
    configurarSelectorTipo();

    configurarRangos();

    cargarEstadoPartidos();
    cargarMisResultados();
    cargarMisPredicciones();
    if (await cargarPartidos()) renderTodo();
});

/* ------------------------------------------------------------
   3. PREDICCIONES DEL USUARIO
   ------------------------------------------------------------ */

// Última predicción del usuario por partido (desde Supabase)
async function cargarMisPredicciones() {
    try {
        const { data, error } = await db
            .from('predicciones')
            .select('card_id, local, visitante, marcador, gl, gv')
            .eq('usuario', usuarioActivo);
        if (error) throw error;

        // Supabase es la fuente de verdad: lo que no esté allí ya no es una predicción
        // (por ejemplo, si la quitaste desde otro dispositivo o el admin la reseteó)
        const enServidor = {};
        (data || []).forEach(row => {
            const marcador = row.marcador || (row.gl + ' - ' + row.gv);
            enServidor[row.card_id] = {
                marcador: marcador,
                local: row.local,
                visitante: row.visitante
            };
        });
        prediccionesGuardadas = enServidor;

        // Sincronizar caché local para que funcione offline la próxima vez
        localStorage.setItem(STORAGE_KEY, JSON.stringify(prediccionesGuardadas));
        repintarEstadoTarjetas();
    } catch (err) {
        console.error('Error cargando mis predicciones:', err);
    }
}

function abrirModal(cardId) {
    const m = buscarPartido(cardId);
    if (!m) return;
    if (estadoPartidos[cardId]?.bloqueado) {
        mostrarToast('Las predicciones para este partido están cerradas.', true);
        return;
    }
    cardActual = cardId;
    localActual = m.local;
    visitanteActual = m.visitante;

    document.getElementById('modal-titulo').textContent = m.local + ' vs ' + m.visitante;
    document.getElementById('nombre-local').textContent = m.local;
    document.getElementById('nombre-visitante').textContent = m.visitante;

    const dep = DEPORTES[m.deporte] || DEPORTES.futbol;
    document.getElementById('goles-local').max = dep.maxMarcador;
    document.getElementById('goles-visitante').max = dep.maxMarcador;

    // Jugadores: se elige uno de los dos. Baloncesto usa rangos; los demás deportes, marcador exacto
    const jugadores = esDeJugadores(m);
    const porRangos = !jugadores && !!dep.porRangos;
    document.getElementById('entrada-jugador').hidden = !jugadores;
    document.getElementById('entrada-marcador').hidden = jugadores || porRangos;
    document.getElementById('entrada-rangos').hidden = !porRangos;
    document.getElementById('modal-subtitulo').textContent = jugadores
        ? 'Elige quién hará más ' + textoCategoria(m.categoria)
        : porRangos
            ? 'Elige el rango de puntos de cada equipo'
            : 'Ingresa tu predicción de marcador';
    if (porRangos) prepararRangos(m, prediccionesGuardadas[cardId]?.marcador);
    if (jugadores) prepararJugadores(m, prediccionesGuardadas[cardId]?.marcador);

    // Verificar si ya hay predicción previa
    const predAnterior = prediccionesGuardadas[cardId];
    const divAnterior = document.getElementById('prediccion-anterior');
    const btnConfirmar = document.getElementById('btn-confirmar');

    if (predAnterior) {
        esCambio = true;
        divAnterior.classList.add('show');
        const texto = describirPrediccion(predAnterior.marcador, m.local, m.visitante);
        document.getElementById('texto-anterior').textContent =
            texto.detalle ? texto.principal + ' (' + texto.detalle + ')' : texto.principal;
        btnConfirmar.textContent = 'Actualizar';
        // Pre-llenar con valores anteriores (los marcadores exactos; los jugadores ya se marcaron arriba)
        if (!jugadores && !porRangos) {
            const partes = predAnterior.marcador.split('-');
            document.getElementById('goles-local').value = partes[0]?.trim() || 0;
            document.getElementById('goles-visitante').value = partes[1]?.trim() || 0;
        }
    } else {
        esCambio = false;
        divAnterior.classList.remove('show');
        btnConfirmar.textContent = 'Confirmar';
        document.getElementById('goles-local').value = 0;
        document.getElementById('goles-visitante').value = 0;
    }

    // El botón "Quitar predicción" solo aparece si ya hay una predicción hecha
    document.getElementById('btn-quitar').classList.toggle('show', esCambio);

    document.getElementById('modal').classList.add('show');
}

function cerrarModal() {
    document.getElementById('modal').classList.remove('show');
}

/* ---------- Partidos de jugadores: elegir uno de los dos ---------- */
function prepararJugadores(partido, marcadorAnterior) {
    const anterior = leerJugador(marcadorAnterior);
    document.getElementById('jugador-nombre-local').textContent = partido.local;
    document.getElementById('jugador-nombre-visitante').textContent = partido.visitante;
    aplicarLogo(document.getElementById('jugador-foto-local'), partido.local_logo);
    aplicarLogo(document.getElementById('jugador-foto-visitante'), partido.visitante_logo);
    document.querySelectorAll('input[name="jugador"]').forEach(radio => {
        radio.checked = anterior?.ganador === radio.value;
    });
}

/* ---------- Baloncesto: predicción por rangos ---------- */
function configurarRangos() {
    ['rango-local', 'rango-visitante'].forEach(id => {
        const select = document.getElementById(id);
        select.add(new Option('Elegir', ''));
        for (let n = RANGO_MINIMO; n <= RANGO_MAXIMO; n += ANCHO_RANGO) {
            select.add(new Option(textoRango(n), String(n)));
        }
        select.addEventListener('change', actualizarGanador);
    });
}

function prepararRangos(partido, marcadorAnterior) {
    const anterior = leerRangos(marcadorAnterior);
    document.getElementById('rango-nombre-local').textContent = partido.local;
    document.getElementById('rango-nombre-visitante').textContent = partido.visitante;
    document.getElementById('ganador-nombre-local').textContent = partido.local;
    document.getElementById('ganador-nombre-visitante').textContent = partido.visitante;
    document.getElementById('rango-local').value = anterior ? String(anterior.gl) : '';
    document.getElementById('rango-visitante').value = anterior ? String(anterior.gv) : '';
    document.querySelectorAll('input[name="ganador"]').forEach(radio => {
        radio.checked = anterior?.ganador === radio.value;
    });
    actualizarGanador();
}

// Si los dos rangos coinciden hay que elegir ganador; si no, gana el rango más alto
function actualizarGanador() {
    const local = document.getElementById('rango-local').value;
    const visitante = document.getElementById('rango-visitante').value;
    const completo = local !== '' && visitante !== '';
    const iguales = completo && local === visitante;
    document.getElementById('elegir-ganador').hidden = !iguales;

    const aviso = document.getElementById('ganador-automatico');
    aviso.hidden = !completo || iguales;
    if (!aviso.hidden) {
        const id = Number(local) > Number(visitante) ? 'rango-nombre-local' : 'rango-nombre-visitante';
        aviso.textContent = 'Gana ' + document.getElementById(id).textContent;
    }
}

function leerEleccionRangos() {
    const local = document.getElementById('rango-local').value;
    const visitante = document.getElementById('rango-visitante').value;
    if (local === '' || visitante === '') return { error: 'Elige el rango de los dos equipos.' };

    const gl = Number(local);
    const gv = Number(visitante);
    if (gl !== gv) return { gl, gv, ganador: gl > gv ? 'L' : 'V' };

    const marcado = document.querySelector('input[name="ganador"]:checked');
    if (!marcado) return { error: 'Los rangos son iguales: elige quién gana.' };
    return { gl, gv, ganador: marcado.value };
}

// Cuadro de "guardando..." mientras se habla con Supabase
function mostrarCargando(texto) {
    document.getElementById('sending-text').textContent = texto;
    document.getElementById('sending-overlay').classList.add('show');
}

function ocultarCargando() {
    document.getElementById('sending-overlay').classList.remove('show');
}

async function confirmarPrediccion() {
    const m = buscarPartido(cardActual);
    const dep = DEPORTES[m?.deporte] || DEPORTES.futbol;
    // Validar antes de cerrar el modal para que el usuario pueda corregir
    let gl, gv, marcador;
    if (esDeJugadores(m)) {
        const marcado = document.querySelector('input[name="jugador"]:checked');
        if (!marcado) {
            mostrarToast('Elige a uno de los dos jugadores.', true);
            return;
        }
        gl = marcado.value === 'L' ? 1 : 0;
        gv = marcado.value === 'V' ? 1 : 0;
        marcador = codificarJugador(marcado.value, m.categoria);
    } else if (dep.porRangos) {
        const eleccion = leerEleccionRangos();
        if (eleccion.error) {
            mostrarToast('' + eleccion.error, true);
            return;
        }
        ({ gl, gv } = eleccion);
        marcador = codificarRangos(gl, gv, eleccion.ganador);
    } else {
        gl = parseInt(document.getElementById('goles-local').value);
        gv = parseInt(document.getElementById('goles-visitante').value);
        const fueraDeRango = v => isNaN(v) || v < 0 || v > dep.maxMarcador;
        if (fueraDeRango(gl) || fueraDeRango(gv)) {
            mostrarToast('Ingresa un marcador válido (0 a ' + dep.maxMarcador + ').', true);
            return;
        }
        if (!dep.permiteEmpate && gl === gv) {
            mostrarToast('En ' + dep.etiqueta.toLowerCase() + ' no hay empates.', true);
            return;
        }
        marcador = gl + ' - ' + gv;
    }

    cerrarModal();
    mostrarCargando('Realizando predicción...');

    try {
        // Guardar/actualizar predicción en Supabase (para que el admin pueda calificarla)
        const { error } = await db.from('predicciones').upsert({
            usuario: usuarioActivo,
            card_id: cardActual,
            local: localActual,
            visitante: visitanteActual,
            gl: gl,
            gv: gv,
            marcador: marcador,
            puntos: null
        }, { onConflict: 'usuario,card_id' });
        if (error) throw error;

        // Guardar predicción localmente (caché para cuando no haya conexión)
        prediccionesGuardadas[cardActual] = {
            marcador: marcador,
            local: localActual,
            visitante: visitanteActual
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(prediccionesGuardadas));

        // Actualizar botón visualmente
        marcarPrediccionEnBoton(cardActual, marcador);

        mostrarToast(esCambio ? 'Predicción Actualizada' : 'Predicción Realizada');

    } catch (error) {
        console.error('Error guardando predicción en Supabase:', error);
        mostrarToast('Error al guardar la predicción.', true);
    } finally {
        ocultarCargando();
    }
}

// Quitar una predicción ya hecha (borra en Supabase y en la caché local)
async function quitarPrediccion() {
    const cardId = cardActual;
    if (!cardId) return;

    if (estadoPartidos[cardId]?.bloqueado) {
        cerrarModal();
        mostrarToast('Las predicciones para este partido están cerradas.', true);
        return;
    }
    // Si el partido ya fue calificado (tiene puntos), no se puede quitar
    if (puntosMios[cardId] != null) {
        cerrarModal();
        mostrarToast('Este partido ya fue calificado.', true);
        return;
    }
    if (!confirm('¿Quitar tu predicción de ' + localActual + ' vs ' + visitanteActual + '?')) return;

    cerrarModal();
    mostrarCargando('Quitando predicción...');

    try {
        const { error } = await db
            .from('predicciones')
            .delete()
            .eq('usuario', usuarioActivo)
            .eq('card_id', cardId)
            .is('puntos', null);
        if (error) throw error;

        delete prediccionesGuardadas[cardId];
        localStorage.setItem(STORAGE_KEY, JSON.stringify(prediccionesGuardadas));
        restaurarBotonPredecir(cardId);

        mostrarToast('Predicción quitada');
    } catch (error) {
        console.error('Error quitando predicción en Supabase:', error);
        mostrarToast('Error al quitar la predicción.', true);
    } finally {
        ocultarCargando();
    }
}

// Vuelve a poner el botón "Predecir" en lugar del marcador y el botón "Cambiar"
function restaurarBotonPredecir(cardId) {
    const area = document.getElementById('btn-area-' + cardId);
    if (!area) return;
    area.replaceWith(crearBotonPredecir(cardId));
    aplicarBloqueoCard(cardId);
}

function marcarPrediccionEnBoton(cardId, marcador) {
    if (!document.getElementById(cardId)) return;

    const m = buscarPartido(cardId);
    const bloqueado = !!estadoPartidos[cardId]?.bloqueado;

    // Si todavía no existe el área de predicción, reemplaza el botón original "Predecir"
    let area = document.getElementById('btn-area-' + cardId);
    if (!area) {
        const btnOriginal = document.getElementById('btn-' + cardId);
        if (!btnOriginal) return;
        area = document.createElement('div');
        area.className = 'btns-prediccion';
        area.id = 'btn-area-' + cardId;
        btnOriginal.replaceWith(area);
    }

    const predicho = document.createElement('span');
    predicho.className = 'btn-predicho';
    const texto = describirPrediccion(marcador, m?.local, m?.visitante);
    predicho.textContent = texto.principal;
    predicho.title = m ? m.local + ' ' + texto.principal + ' ' + m.visitante : texto.principal;
    if (texto.detalle) {
        const detalle = document.createElement('small');
        detalle.textContent = texto.detalle;
        predicho.appendChild(detalle);
    }

    const cambiar = document.createElement('button');
    cambiar.className = 'btn-cambiar';
    cambiar.disabled = bloqueado;
    cambiar.textContent = bloqueado ? 'Cerrado' : 'Cambiar';
    cambiar.addEventListener('click', () => abrirModal(cardId));

    area.textContent = '';
    area.append(predicho, cambiar);
}

function mostrarToast(mensaje = 'Predicción enviada', esError = false) {
    const toast = document.getElementById('toast');
    toast.textContent = mensaje;
    toast.style.background = esError ? 'var(--danger)' : 'var(--success)';
    toast.style.color = esError ? '#fff' : 'var(--primary-bg)';
    toast.classList.add('show');
    setTimeout(() => { toast.classList.remove('show'); }, 3500);
}

function cerrarSesion() {
    MP_cerrarSesion();
}

/* ------------------------------------------------------------
   4. ESTADO DE PARTIDOS (bloqueo / resultado) — Supabase
   ------------------------------------------------------------ */
async function cargarEstadoPartidos() {
    try {
        const { data, error } = await db.from('partidos_estado').select('*');
        if (error) throw error;
        estadoPartidos = {};
        (data || []).forEach(row => { estadoPartidos[row.card_id] = row; });
        repintarEstadoTarjetas();
    } catch (err) {
        console.error('Error cargando estado de partidos:', err);
    }
}

function aplicarBloqueoCard(cardId) {
    const estado = estadoPartidos[cardId];
    const bloqueado = !!estado?.bloqueado;

    const btnPredecir = document.getElementById('btn-' + cardId);
    if (btnPredecir) {
        btnPredecir.disabled = bloqueado;
        btnPredecir.textContent = bloqueado ? 'Cerrado' : 'Predecir';
    }
    const areaPred = document.getElementById('btn-area-' + cardId);
    if (areaPred) {
        const btnCambiar = areaPred.querySelector('.btn-cambiar');
        if (btnCambiar) {
            btnCambiar.disabled = bloqueado;
            btnCambiar.textContent = bloqueado ? 'Cerrado' : 'Cambiar';
        }
    }

    // Resultado final, justo debajo de "Cerrado"
    const card = document.getElementById(cardId);
    const matchInfo = card ? card.querySelector('.match-info') : null;
    if (matchInfo) {
        let resultadoEl = document.getElementById('resultado-final-' + cardId);
        const tieneResultado = bloqueado && estado?.resuelto &&
            estado?.resultado_local != null && estado?.resultado_visitante != null;

        if (tieneResultado) {
            if (!resultadoEl) {
                resultadoEl = document.createElement('div');
                resultadoEl.id = 'resultado-final-' + cardId;
                resultadoEl.className = 'resultado-final';
                matchInfo.appendChild(resultadoEl);
            }
            resultadoEl.textContent = estado.resultado_local + ' - ' + estado.resultado_visitante;
        } else if (resultadoEl) {
            resultadoEl.remove();
        }
    }

    // Refrescar controles de admin si están visibles
    const btnLock = document.getElementById('lock-card-' + cardId);
    if (btnLock) {
        btnLock.textContent = bloqueado ? 'Desbloquear' : 'Bloquear';
        btnLock.classList.toggle('locked', bloqueado);
    }
}

async function cargarMisResultados() {
    try {
        const { data, error } = await db
            .from('predicciones')
            .select('card_id, puntos')
            .eq('usuario', usuarioActivo)
            .not('puntos', 'is', null);
        if (error) throw error;
        puntosMios = {};
        (data || []).forEach(row => { puntosMios[row.card_id] = row.puntos; });
        repintarEstadoTarjetas();
    } catch (err) {
        console.error('Error cargando resultados del usuario:', err);
    }
}

function renderBadge(cardId, puntos) {
    const card = document.getElementById(cardId);
    if (!card) return;
    const matchInfo = card.querySelector('.match-info');
    if (!matchInfo) return;

    let clase = 'badge-menos1', texto = '−1';
    if (puntos === 3) { clase = 'badge-mas3'; texto = '+3'; }
    else if (puntos === 1) { clase = 'badge-mas1'; texto = '+1'; }
    else if (puntos === 0) { clase = 'badge-cero'; texto = '0'; }

    let badge = document.getElementById('badge-' + cardId);
    if (!badge) {
        badge = document.createElement('div');
        badge.id = 'badge-' + cardId;
        matchInfo.appendChild(badge);
    }
    badge.className = 'badge-puntos ' + clase;
    badge.textContent = texto;
}

function quitarBadge(cardId) {
    const badge = document.getElementById('badge-' + cardId);
    if (badge) badge.remove();
}

/* ------------------------------------------------------------
   5. MODO ADMIN (partidos.html)
   ------------------------------------------------------------ */
function pedirAdminPartidos() {
    if (!MP_esAdmin()) return;   // solo la sesión del administrador (rayc)
    document.getElementById('admin-pass-partidos').value = '';
    document.getElementById('admin-error-partidos').classList.remove('show');
    document.getElementById('admin-modal-partidos').classList.add('show');
    setTimeout(() => document.getElementById('admin-pass-partidos').focus(), 100);
}

function cerrarModalAdminPartidos() {
    document.getElementById('admin-modal-partidos').classList.remove('show');
}

function verificarAdminPartidos() {
    if (!MP_esAdmin()) return;
    const pass = document.getElementById('admin-pass-partidos').value;
    if (pass === ADMIN_PASSWORD_PARTIDOS) {
        modoAdminPartidos = true;
        cerrarModalAdminPartidos();
        document.getElementById('admin-bar-partidos').classList.add('show');
        document.getElementById('admin-btn-partidos').style.display = 'none';
        renderTodo();
    } else {
        document.getElementById('admin-error-partidos').classList.add('show');
    }
}

function salirAdminPartidos() {
    modoAdminPartidos = false;
    document.getElementById('admin-bar-partidos').classList.remove('show');
    document.getElementById('admin-btn-partidos').style.display = '';
    renderTodo();
}

function botonAdmin(id, texto, clase, alHacerClic) {
    const b = document.createElement('button');
    if (id) b.id = id;
    b.type = 'button';
    b.className = 'btn-admin-mini ' + clase;
    b.textContent = texto;
    b.addEventListener('click', alHacerClic);
    return b;
}

// Fila de botones de admin debajo de cada partido
function renderControlesAdminTodasLasCards() {
    document.querySelectorAll('.match-card').forEach(card => {
        const cardId = card.id;
        if (document.getElementById('admin-controls-' + cardId)) return;

        const controles = document.createElement('div');
        controles.id = 'admin-controls-' + cardId;
        controles.className = 'admin-card-controls show';
        controles.append(
            botonAdmin('lock-card-' + cardId, 'Bloquear', 'btn-lock', () => toggleBloqueoCard(cardId)),
            botonAdmin(null, 'Resultado', 'btn-resultado', () => abrirModalResultado(cardId)),
            botonAdmin(null, 'Editar', 'btn-editar-partido', () => abrirModalPartido(cardId)),
            botonAdmin(null, 'Quitar', 'btn-quitar-partido', () => eliminarPartido(cardId))
        );
        card.appendChild(controles);
        aplicarBloqueoCard(cardId);
    });
}

async function toggleBloqueoCard(cardId) {
    const actual = !!estadoPartidos[cardId]?.bloqueado;
    try {
        const { error } = await db.from('partidos_estado').upsert({
            card_id: cardId,
            bloqueado: !actual
        }, { onConflict: 'card_id' });
        if (error) throw error;
        estadoPartidos[cardId] = { ...(estadoPartidos[cardId] || {}), card_id: cardId, bloqueado: !actual };
        aplicarBloqueoCard(cardId);
    } catch (err) {
        console.error('Error actualizando bloqueo:', err);
        mostrarToast('Error al actualizar el bloqueo.', true);
    }
}

/* ---------- Crear y editar partidos (nombres, hora e imágenes) ---------- */
let partidoEnEdicion = null;

function avisarFaltaSQL() {
    mostrarToast('No se pudo leer la tabla “partidos”. Ejecuta el SQL nuevo en Supabase (supabase_setup.sql).', true);
}

/* ---------- Tipo de partido en el formulario del admin: equipos o jugadores ---------- */
function categoriaPorDefecto(deporte) {
    return (CATEGORIAS_JUGADOR[deporte] || CATEGORIAS_JUGADOR.futbol)[0].clave;
}

// Ajusta textos, etiquetas y selector de categoría según el tipo elegido
function actualizarFormularioPartido() {
    const p = partidoEnEdicion;
    if (!p) return;
    const jugadores = p.tipo === 'jugadores';
    const deporte = DEPORTES[p.deporte];

    document.getElementById('pm-tipo-equipos').setAttribute('aria-pressed', String(!jugadores));
    document.getElementById('pm-tipo-jugadores').setAttribute('aria-pressed', String(jugadores));
    document.getElementById('pm-categoria-fila').hidden = !jugadores;

    const selector = document.getElementById('pm-categoria');
    selector.textContent = '';
    (CATEGORIAS_JUGADOR[p.deporte] || []).forEach(c => selector.add(new Option(c.etiqueta.charAt(0).toUpperCase() + c.etiqueta.slice(1), c.clave)));
    if (jugadores) selector.value = p.categoria || categoriaPorDefecto(p.deporte);

    document.getElementById('pm-subtitulo').textContent = jugadores
        ? 'Dos jugadores de ' + deporte.etiqueta.toLowerCase() + ': el usuario elige quién hará más'
        : 'Cambia los nombres y las imágenes de los equipos';
    document.getElementById('pm-local-etiqueta').textContent = jugadores ? 'Primer jugador' : 'Equipo local';
    document.getElementById('pm-visitante-etiqueta').textContent = jugadores ? 'Segundo jugador' : 'Equipo visitante';
    document.getElementById('pm-local-nombre').placeholder = jugadores ? 'Nombre del jugador' : 'Nombre del equipo';
    document.getElementById('pm-visitante-nombre').placeholder = jugadores ? 'Nombre del jugador' : 'Nombre del equipo';
    const textoImagen = jugadores ? 'Cambiar foto' : 'Cambiar imagen';
    document.getElementById('pm-local-imagen').textContent = textoImagen;
    document.getElementById('pm-visitante-imagen').textContent = textoImagen;
    document.getElementById('pm-local-preview').classList.toggle('team-logo--jugador', jugadores);
    document.getElementById('pm-visitante-preview').classList.toggle('team-logo--jugador', jugadores);
}

function elegirTipoPartido(tipo) {
    if (!partidoEnEdicion) return;
    partidoEnEdicion.tipo = tipo;
    if (tipo === 'jugadores' && !partidoEnEdicion.categoria) partidoEnEdicion.categoria = categoriaPorDefecto(partidoEnEdicion.deporte);
    actualizarFormularioPartido();
}

function pintarVistaPrevia(idElemento, logo) {
    aplicarLogo(document.getElementById(idElemento), logo);
}

function mostrarErrorPartido(texto) {
    const e = document.getElementById('pm-error');
    e.textContent = texto || '';
    e.classList.toggle('show', !!texto);
}

// cardId = null partido nuevo del deporte que se está viendo
function abrirModalPartido(cardId) {
    if (!partidosCargadosDeSupabase) { avisarFaltaSQL(); return; }

    const existente = cardId ? buscarPartido(cardId) : null;
    partidoEnEdicion = existente
        ? { ...existente }
        : { card_id: null, deporte: deporteActivo, tipo: 'equipos', categoria: null, local: '', visitante: '', local_logo: null, visitante_logo: null, hora: '' };
    if (!partidoEnEdicion.tipo) partidoEnEdicion.tipo = 'equipos';

    document.getElementById('partido-modal-titulo').textContent = existente
        ? 'Editar partido'
        : 'Nuevo partido de ' + DEPORTES[partidoEnEdicion.deporte].etiqueta.toLowerCase();
    document.getElementById('pm-hora').value = partidoEnEdicion.hora || '';
    document.getElementById('pm-local-nombre').value = partidoEnEdicion.local || '';
    document.getElementById('pm-visitante-nombre').value = partidoEnEdicion.visitante || '';
    pintarVistaPrevia('pm-local-preview', partidoEnEdicion.local_logo);
    pintarVistaPrevia('pm-visitante-preview', partidoEnEdicion.visitante_logo);
    actualizarFormularioPartido();
    mostrarErrorPartido('');
    document.getElementById('modal-partido').classList.add('show');
}

function cerrarModalPartido() {
    document.getElementById('modal-partido').classList.remove('show');
    partidoEnEdicion = null;
}

async function guardarPartido() {
    const p = partidoEnEdicion;
    if (!p) return;

    const local = document.getElementById('pm-local-nombre').value.trim();
    const visitante = document.getElementById('pm-visitante-nombre').value.trim();
    const hora = document.getElementById('pm-hora').value.trim();
    const jugadores = p.tipo === 'jugadores';
    const sujeto = jugadores ? 'jugadores' : 'equipos';
    if (!local || !visitante) { mostrarErrorPartido('Escribe el nombre de los dos ' + sujeto + '.'); return; }
    if (local.toLowerCase() === visitante.toLowerCase()) { mostrarErrorPartido('Los dos ' + sujeto + ' deben ser distintos.'); return; }
    if (jugadores) p.categoria = document.getElementById('pm-categoria').value || categoriaPorDefecto(p.deporte);

    const esNuevo = !p.card_id;
    const fila = {
        card_id: p.card_id || ('m-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)),
        deporte: p.deporte,
        local: local,
        visitante: visitante,
        local_logo: p.local_logo || null,
        visitante_logo: p.visitante_logo || null,
        hora: hora,
        orden: esNuevo ? (Math.max(0, ...partidos.map(x => x.orden || 0)) + 1) : (p.orden || 0)
    };
    // Las columnas tipo/categoria las crea supabase_jugadores.sql; solo se envían si hacen falta o ya existen
    if (jugadores || partidos.some(x => 'tipo' in x)) {
        fila.tipo = p.tipo;
        fila.categoria = jugadores ? p.categoria : null;
    }

    const btn = document.getElementById('btn-guardar-partido');
    btn.disabled = true;
    btn.textContent = 'Guardando...';
    try {
        const { error } = await db.from('partidos').upsert(fila, { onConflict: 'card_id' });
        if (error) throw error;

        const i = partidos.findIndex(x => x.card_id === fila.card_id);
        if (i >= 0) partidos[i] = { ...partidos[i], ...fila }; else partidos.push(fila);
        partidos = ordenarPartidos(partidos);
        guardarCachePartidos();

        // Si se creó en un deporte, se muestra en ese deporte
        if (esNuevo && fila.deporte !== deporteActivo) deporteActivo = fila.deporte;
        cerrarModalPartido();
        renderTodo();
        mostrarToast(esNuevo ? 'Partido creado' : 'Partido actualizado');
    } catch (err) {
        console.error('Error guardando partido:', err);
        const faltaSQL = /tipo|categoria/i.test(String(err.message || ''));
        mostrarErrorPartido(faltaSQL
            ? 'Falta crear las columnas de jugadores. Ejecuta supabase_jugadores.sql en Supabase (SQL Editor).'
            : 'No se pudo guardar: ' + (err.message || err));
    } finally {
        btn.disabled = false;
        btn.textContent = 'Guardar';
    }
}

// Quita un partido con sus predicciones y su estado; opcionalmente resta los puntos que dio
async function eliminarPartido(cardId) {
    if (!partidosCargadosDeSupabase) { avisarFaltaSQL(); return; }
    const m = buscarPartido(cardId);
    if (!m) return;

    if (!confirm('¿Quitar el partido ' + m.local + ' vs ' + m.visitante + '?\n\nSe borrarán también las predicciones de todos para este partido.')) return;

    let restarPuntos = false;
    if (estadoPartidos[cardId]?.resuelto) {
        restarPuntos = confirm('Este partido ya tenía resultado y repartió puntos.\n\n¿Restar también esos puntos de la tabla de posiciones?\n\nAceptar = restar los puntos\nCancelar = dejar los puntos como están');
    }

    mostrarCargando('Quitando partido...');
    try {
        if (restarPuntos) await restarPuntosDePartido(cardId);

        const { error: e1 } = await db.from('predicciones').delete().eq('card_id', cardId);
        if (e1) throw e1;
        const { error: e2 } = await db.from('partidos_estado').delete().eq('card_id', cardId);
        if (e2) throw e2;
        const { error: e3 } = await db.from('partidos').delete().eq('card_id', cardId);
        if (e3) throw e3;

        partidos = partidos.filter(x => x.card_id !== cardId);
        guardarCachePartidos();
        delete estadoPartidos[cardId];
        delete prediccionesGuardadas[cardId];
        delete puntosMios[cardId];
        localStorage.setItem(STORAGE_KEY, JSON.stringify(prediccionesGuardadas));
        renderTodo();
        mostrarToast('Partido quitado');
    } catch (err) {
        console.error('Error quitando partido:', err);
        mostrarToast('Error al quitar el partido.', true);
    } finally {
        ocultarCargando();
    }
}

/* ---------- Resetear las predicciones de todos ---------- */
async function resetearPredicciones() {
    let total = 0, jugadores = 0;
    try {
        const { data, error } = await db.from('predicciones').select('usuario');
        if (error) throw error;
        total = (data || []).length;
        jugadores = new Set((data || []).map(r => r.usuario)).size;
    } catch (err) {
        console.error('Error contando predicciones:', err);
        mostrarToast('No se pudo leer las predicciones.', true);
        return;
    }

    if (!confirm('¿Resetear las predicciones de TODOS?\n\nSe borrarán ' + total + ' predicciones de ' + jugadores +
        ' jugadores (todos los deportes) y se reabrirán todos los partidos, sin bloqueo ni resultado.\n\nEsto no se puede deshacer.')) return;

    const puntosACero = confirm('¿También quieres poner en 0 los puntos de la tabla de posiciones?\n\nAceptar = puntos de todos a 0\nCancelar = conservar los puntos');

    mostrarCargando('Reseteando predicciones...');
    try {
        const { error: e1 } = await db.from('predicciones').delete().not('card_id', 'is', null);
        if (e1) throw e1;
        const { error: e2 } = await db.from('partidos_estado').delete().not('card_id', 'is', null);
        if (e2) throw e2;
        if (puntosACero) {
            const { error: e3 } = await db.from('tabla').update({ puntos: 0 }).not('usuario', 'is', null);
            if (e3) throw e3;
        }

        prediccionesGuardadas = {};
        localStorage.setItem(STORAGE_KEY, JSON.stringify(prediccionesGuardadas));
        estadoPartidos = {};
        puntosMios = {};
        repintarEstadoTarjetas();
        mostrarToast('Predicciones reseteadas' + (puntosACero ? ' y puntos en 0' : ''));
    } catch (err) {
        console.error('Error reseteando predicciones:', err);
        mostrarToast('Error al resetear. Revisa la conexión e inténtalo de nuevo.', true);
    } finally {
        ocultarCargando();
    }
}

/* ------------------------------------------------------------
   6. RESULTADO Y CÁLCULO DE PUNTOS
   ------------------------------------------------------------ */
let cardResultadoActual = null;

function abrirModalResultado(cardId) {
    const m = buscarPartido(cardId);
    if (!m) return;
    cardResultadoActual = cardId;
    const max = (DEPORTES[m.deporte] || DEPORTES.futbol).maxMarcador;
    document.getElementById('resultado-titulo').textContent = m.local + ' vs ' + m.visitante;
    document.getElementById('resultado-nombre-local').textContent = m.local;
    document.getElementById('resultado-nombre-visitante').textContent = m.visitante;
    const estado = estadoPartidos[cardId];
    const inputLocal = document.getElementById('resultado-goles-local');
    const inputVisitante = document.getElementById('resultado-goles-visitante');
    const jugadores = esDeJugadores(m);
    inputLocal.max = jugadores ? 150 : max;
    inputVisitante.max = jugadores ? 150 : max;
    document.getElementById('resultado-subtitulo').textContent = jugadores
        ? 'Ingresa cuántos ' + textoCategoria(m.categoria) + ' hizo cada jugador'
        : 'Ingresa el resultado final';
    inputLocal.value = estado?.resultado_local ?? 0;
    inputVisitante.value = estado?.resultado_visitante ?? 0;
    document.getElementById('modal-resultado').classList.add('show');
}

function cerrarModalResultado() {
    document.getElementById('modal-resultado').classList.remove('show');
}

// Suma (o resta, si es negativo) puntos a un jugador de la tabla de posiciones
async function sumarPuntos(usuario, delta) {
    if (!delta) return;
    const { data: jugador, error: errSel } = await db
        .from('tabla')
        .select('puntos')
        .eq('usuario', usuario)
        .maybeSingle();
    if (errSel) throw errSel;

    const { error: errTabla } = await db
        .from('tabla')
        .upsert({ usuario: usuario, puntos: (jugador?.puntos || 0) + delta }, { onConflict: 'usuario' });
    if (errTabla) throw errTabla;
}

// Resta de la tabla los puntos que repartió un partido ya calificado
async function restarPuntosDePartido(cardId) {
    const { data, error } = await db
        .from('predicciones')
        .select('usuario, puntos')
        .eq('card_id', cardId)
        .not('puntos', 'is', null);
    if (error) throw error;
    for (const p of (data || [])) await sumarPuntos(p.usuario, -p.puntos);
}

async function confirmarResultado() {
    const cardId = cardResultadoActual;
    const m = buscarPartido(cardId);
    const dep = DEPORTES[m?.deporte] || DEPORTES.futbol;
    const gl = parseInt(document.getElementById('resultado-goles-local').value);
    const gv = parseInt(document.getElementById('resultado-goles-visitante').value);
    if (isNaN(gl) || isNaN(gv) || gl < 0 || gv < 0) { mostrarToast('Ingresa un resultado válido.', true); return; }
    // En partidos de jugadores sí se permite igualdad: nadie suma ni resta
    if (!esDeJugadores(m) && !dep.permiteEmpate && gl === gv) { mostrarToast('En ' + dep.etiqueta.toLowerCase() + ' no hay empates.', true); return; }

    const btn = document.getElementById('btn-confirmar-resultado');
    btn.disabled = true;
    btn.textContent = 'Guardando...';

    try {
        // 1. Traer todas las predicciones de este partido
        const { data: predicciones, error: errPred } = await db
            .from('predicciones')
            .select('*')
            .eq('card_id', cardId);
        if (errPred) throw errPred;

        // 2. Calcular puntos por usuario y actualizar cada predicción
        for (const pred of (predicciones || [])) {
            const pts = calcularPuntos(pred, gl, gv);

            const { error: errUpd } = await db
                .from('predicciones')
                .update({ puntos: pts })
                .eq('id', pred.id);
            if (errUpd) throw errUpd;

            // 3. Sumar a la tabla de posiciones solo la diferencia, para que corregir
            //    un resultado ya cargado no cuente los puntos dos veces
            await sumarPuntos(pred.usuario, pts - (pred.puntos ?? 0));
        }

        // 4. Guardar resultado y bloquear el partido
        const { error: errEstado } = await db.from('partidos_estado').upsert({
            card_id: cardId,
            bloqueado: true,
            resuelto: true,
            resultado_local: gl,
            resultado_visitante: gv
        }, { onConflict: 'card_id' });
        if (errEstado) throw errEstado;

        estadoPartidos[cardId] = { card_id: cardId, bloqueado: true, resuelto: true, resultado_local: gl, resultado_visitante: gv };
        aplicarBloqueoCard(cardId);
        cerrarModalResultado();
        mostrarToast('Resultado guardado y puntos actualizados');
        cargarMisResultados();

    } catch (err) {
        console.error('Error guardando resultado:', err);
        mostrarToast('Error al guardar el resultado.', true);
    } finally {
        btn.disabled = false;
        btn.textContent = 'Guardar resultado';
    }
}

/* ------------------------------------------------------------
   7. IMÁGENES DE EQUIPOS
   El admin elige una foto; se reduce a 256×256 (se ve completa, sin recortar)
   y se guarda como texto en la tabla `partidos`, sin servicios extra.
   256 px se ve nítido en pantallas de alta densidad con el logo a 64–88 px;
   con 128 px se veía borroso al agrandar el contenedor.
   ------------------------------------------------------------ */
function reducirImagen(archivo, lado = 256) {
    return new Promise((resolve, reject) => {
        if (!archivo || !String(archivo.type).startsWith('image/')) {
            reject(new Error('El archivo no es una imagen.'));
            return;
        }
        const url = URL.createObjectURL(archivo);
        const img = new Image();
        img.onload = () => {
            URL.revokeObjectURL(url);
            const lienzo = document.createElement('canvas');
            lienzo.width = lienzo.height = lado;
            const ctx = lienzo.getContext('2d');
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            const escala = Math.min(lado / img.naturalWidth, lado / img.naturalHeight);
            const w = img.naturalWidth * escala, h = img.naturalHeight * escala;
            ctx.drawImage(img, (lado - w) / 2, (lado - h) / 2, w, h);
            resolve(lienzo.toDataURL('image/webp', 0.9));
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('No se pudo leer la imagen.'));
        };
        img.src = url;
    });
}

function configurarSelectorTipo() {
    document.getElementById('pm-tipo-equipos').addEventListener('click', () => elegirTipoPartido('equipos'));
    document.getElementById('pm-tipo-jugadores').addEventListener('click', () => elegirTipoPartido('jugadores'));
}

function configurarSubidaDeImagenes() {
    [['local', 'pm-local-file'], ['visitante', 'pm-visitante-file']].forEach(([lado, idInput]) => {
        const input = document.getElementById(idInput);
        if (!input) return;
        input.addEventListener('change', async () => {
            const archivo = input.files[0];
            input.value = '';
            if (!archivo || !partidoEnEdicion) return;
            try {
                const dataUrl = await reducirImagen(archivo);
                partidoEnEdicion[lado + '_logo'] = dataUrl;
                pintarVistaPrevia('pm-' + lado + '-preview', dataUrl);
                mostrarErrorPartido('');
            } catch (err) {
                mostrarErrorPartido(err.message || 'No se pudo usar esa imagen.');
            }
        });
    });
}

