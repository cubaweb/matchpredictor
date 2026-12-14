/* ============================================================
   TABLA DE POSICIONES — tabla.html
   Carga el ranking desde Supabase y permite a un administrador
   (contraseña local) editar o eliminar jugadores.
   ============================================================ */

const usuarioActivo = localStorage.getItem('fw_usuario_activo');
if (!usuarioActivo) window.location.href = 'index.html';
// Si el admin lo eliminó de la tabla, se cierra su sesión (y también al volver a la pestaña)
MP_verificarSesion();
document.addEventListener('visibilitychange', () => { if (!document.hidden) MP_verificarSesion(); });

const ADMIN_PASSWORD = 'slpt2020#';
let modoAdmin = false;
let tablaActual = [];

const aviso = document.getElementById('aviso-fuera');

// Cargar al inicio y refrescar cada 10 segundos
cargarTabla();
setInterval(cargarTabla, 10000);

async function cargarTabla() {
    try {
        const { data, error } = await db
            .from('tabla')
            .select('usuario, puntos')
            .order('puntos', { ascending: false })
            .order('usuario', { ascending: true });

        if (error) throw error;

        const todos = data || [];
        // Si el admin eliminó a este usuario de la tabla, se cierra su sesión
        // (las cuentas que no compiten, como la del admin, no dependen de la tabla)
        if (MP_apareceEnTabla(usuarioActivo) && !todos.some(u => u.usuario === usuarioActivo)) { MP_cerrarSesion(); return; }
        // Las cuentas que no compiten (p. ej. "rayc", la del admin) no salen en la clasificación
        tablaActual = todos.filter(u => MP_apareceEnTabla(u.usuario));
        renderTabla(tablaActual);
        aviso.hidden = MP_apareceEnTabla(usuarioActivo);
        if (window.MP_Avatares) window.MP_Avatares.sincronizar();

        // Indicador verde = conectado
        const sync = document.getElementById('sync-status');
        sync.classList.remove('sync-indicator--offline');
        sync.innerHTML = '<span class="sync-dot"></span> En vivo';

    } catch (err) {
        console.error('Error cargando tabla:', err);
        const sync = document.getElementById('sync-status');
        sync.classList.add('sync-indicator--offline');
        sync.innerHTML = '<span class="sync-dot sync-dot--offline"></span> Sin conexión';
    }
}

// Los nombres se escriben siempre como texto, nunca como HTML
function crear(etiqueta, clase, texto) {
    const el = document.createElement(etiqueta);
    if (clase) el.className = clase;
    if (texto != null) el.textContent = texto;
    return el;
}

// Avatar redondo: la foto de perfil si el jugador la tiene, si no su inicial
function crearAvatar(nombre) {
    const avatar = crear('span', 'avatar', (String(nombre).trim().charAt(0) || '?').toUpperCase());
    if (window.MP_Avatares) window.MP_Avatares.pintar(avatar, nombre);
    return avatar;
}

// Los tres primeros; se oculta mientras nadie vaya por delante
function renderPodio(tabla) {
    const podio = document.getElementById('podio');
    podio.textContent = '';
    const hayVentaja = tabla.length >= 3 && tabla[0].puntos !== tabla[tabla.length - 1].puntos;
    podio.hidden = !hayVentaja;
    if (!hayVentaja) return;

    tabla.slice(0, 3).forEach((jugador, i) => {
        const puesto = crear('li', 'podio-puesto podio-puesto--' + (i + 1));
        const nombre = crear('span', 'podio-nombre', jugador.usuario);
        nombre.title = jugador.usuario;
        const base = crear('div', 'podio-base');
        base.append(crear('strong', null, i + 1), crear('span', null, jugador.puntos + ' pts'));
        puesto.append(crearAvatar(jugador.usuario), nombre, base);
        podio.appendChild(puesto);
    });
}

function renderTabla(tabla) {
    tabla = [...tabla].sort((a, b) => b.puntos - a.puntos);
    const tbody = document.getElementById('tabla-body');
    tbody.textContent = '';

    document.getElementById('col-acciones').style.display = modoAdmin ? '' : 'none';
    document.getElementById('total-jugadores').textContent =
        tabla.length === 1 ? '1 jugador' : tabla.length + ' jugadores';
    renderPodio(tabla);

    if (tabla.length === 0) {
        const celda = crear('td', 'table-empty-state', 'No hay jugadores aún.');
        celda.colSpan = modoAdmin ? 5 : 4;
        const fila = crear('tr');
        fila.appendChild(celda);
        tbody.appendChild(fila);
        return;
    }

    const lider = tabla[0].puntos;
    tabla.forEach((jugador, index) => {
        const esActivo = jugador.usuario === usuarioActivo;
        const tr = crear('tr', esActivo ? 'row--active' : '');

        const puesto = crear('td', 'col-pos');
        puesto.appendChild(crear('span', 'rank rank--' + (index + 1), index + 1));

        const celdaNombre = crear('td');
        const persona = crear('div', 'persona');
        persona.append(crearAvatar(jugador.usuario), crear('span', 'persona-nombre', jugador.usuario));
        if (esActivo) persona.appendChild(crear('span', 'player-name-tag', 'Tú'));
        celdaNombre.appendChild(persona);

        const puntos = crear('td', 'col-num');
        puntos.appendChild(crear('span', 'points', jugador.puntos));

        const dif = jugador.puntos - lider;
        tr.append(puesto, celdaNombre, puntos, crear('td', 'col-num col-dif', dif === 0 ? '—' : '−' + Math.abs(dif)));

        if (modoAdmin) {
            const acciones = crear('td', 'col-acciones');
            const editar = crear('button', 'btn-edit', 'Editar');
            editar.addEventListener('click', () => editarPuntos(jugador.usuario));
            const eliminar = crear('button', 'btn-delete', 'Eliminar');
            eliminar.addEventListener('click', () => eliminarJugador(jugador.usuario));
            acciones.append(editar, eliminar);
            tr.appendChild(acciones);
        }
        tbody.appendChild(tr);
    });
}

// Editar puntos guarda en Supabase recarga tabla
async function editarPuntos(usuario) {
    const jugador = tablaActual.find(u => u.usuario === usuario);
    if (!jugador) return;

    const nuevoPts = prompt(`Nuevos puntos para "${usuario}":`, jugador.puntos);
    if (nuevoPts === null) return;
    const num = parseInt(nuevoPts);
    if (isNaN(num)) { alert('Ingresa un número válido.'); return; }

    try {
        const { error } = await db
            .from('tabla')
            .update({ puntos: num })
            .eq('usuario', usuario);

        if (error) throw error;
        cargarTabla();
    } catch (err) {
        alert('Error al guardar. Verifica tu conexión.');
        console.error(err);
    }
}

// Eliminar jugador borra de Supabase recarga tabla
async function eliminarJugador(usuario) {
    if (!confirm(`¿Seguro que quieres eliminar a "${usuario}" de la tabla?`)) return;
    try {
        const { error } = await db
            .from('tabla')
            .delete()
            .eq('usuario', usuario);

        if (error) throw error;
        // También se borra su foto de perfil (si la tabla de fotos no existe, no pasa nada)
        try { await db.from('perfiles').delete().eq('usuario', usuario); } catch (e) { /* ignorar */ }
        cargarTabla();
    } catch (err) {
        alert('Error al eliminar.');
        console.error(err);
    }
}

function pedirAdmin() {
    if (!MP_esAdmin()) return;   // solo la sesión del administrador (rayc)
    document.getElementById('admin-pass').value = '';
    document.getElementById('admin-error').classList.remove('show');
    document.getElementById('admin-modal').classList.add('show');
    setTimeout(() => document.getElementById('admin-pass').focus(), 100);
}

function cerrarModal() {
    document.getElementById('admin-modal').classList.remove('show');
}

function verificarAdmin() {
    if (!MP_esAdmin()) return;
    const pass = document.getElementById('admin-pass').value;
    if (pass === ADMIN_PASSWORD) {
        modoAdmin = true;
        cerrarModal();
        document.getElementById('admin-bar').classList.add('show');
        document.getElementById('admin-btn').style.display = 'none';
        renderTabla(tablaActual);
    } else {
        document.getElementById('admin-error').classList.add('show');
    }
}

function bloquearAdmin() {
    modoAdmin = false;
    document.getElementById('admin-bar').classList.remove('show');
    document.getElementById('admin-btn').style.display = '';
    renderTabla(tablaActual);
}

function cerrarSesion() {
    MP_cerrarSesion();
}
