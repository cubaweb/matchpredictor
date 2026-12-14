/* ============================================================
   PERFIL — perfil.html
   Muestra la posición del usuario activo, sus estadísticas y sus
   predicciones, refrescando cada 15 segundos.
   ============================================================ */

const usuarioActivo = localStorage.getItem('fw_usuario_activo');
if (!usuarioActivo) window.location.href = 'index.html';
// Si el admin lo eliminó de la tabla, se cierra su sesión (y también al volver a la pestaña)
MP_verificarSesion();
document.addEventListener('visibilitychange', () => { if (!document.hidden) MP_verificarSesion(); });

const poner = (id, texto) => { document.getElementById(id).textContent = texto; };

// Las cuentas que no compiten (p. ej. la del admin) no tienen puesto en la tabla
const compite = MP_apareceEnTabla(usuarioActivo);

poner('nombre-perfil', usuarioActivo);
if (!compite) poner('subtitulo-perfil', 'Cuenta de administrador');
MP_Avatares.pintar(document.getElementById('avatar-perfil'), usuarioActivo);

/* ---------- Foto de perfil ---------- */
const entradaFoto = document.getElementById('foto-input');
const botonQuitarFoto = document.getElementById('quitar-foto');
const mensajeFoto = document.getElementById('foto-mensaje');
let temporizadorMensaje = null;

function avisarFoto(texto, esError) {
    clearTimeout(temporizadorMensaje);
    mensajeFoto.hidden = !texto;
    mensajeFoto.textContent = texto || '';
    mensajeFoto.classList.toggle('foto-mensaje--error', !!esError);
    if (texto && !esError) temporizadorMensaje = setTimeout(() => { mensajeFoto.hidden = true; }, 4000);
}

function ocupadoFoto(ocupado) {
    entradaFoto.disabled = ocupado;
    botonQuitarFoto.disabled = ocupado;
    document.getElementById('foto-perfil').classList.toggle('is-busy', ocupado);
    document.getElementById('cambiar-foto').classList.toggle('is-busy', ocupado);
}

// El botón "Quitar foto" solo aparece si ya hay una foto
function actualizarBotonQuitar() {
    botonQuitarFoto.hidden = !MP_Avatares.foto(usuarioActivo);
}
document.addEventListener('mp-avatares', actualizarBotonQuitar);
actualizarBotonQuitar();

entradaFoto.addEventListener('change', async () => {
    const archivo = entradaFoto.files[0];
    entradaFoto.value = '';
    if (!archivo) return;
    ocupadoFoto(true);
    avisarFoto('Guardando tu foto...');
    try {
        await MP_Avatares.subir(usuarioActivo, archivo);
        avisarFoto('Foto actualizada.');
    } catch (err) {
        console.error('Error guardando la foto:', err);
        avisarFoto(MP_Avatares.mensajeDeError(err), true);
    } finally {
        ocupadoFoto(false);
    }
});

botonQuitarFoto.addEventListener('click', async () => {
    if (!confirm('¿Quitar tu foto de perfil?')) return;
    ocupadoFoto(true);
    avisarFoto('Quitando tu foto...');
    try {
        await MP_Avatares.quitar(usuarioActivo);
        avisarFoto('Foto quitada.');
    } catch (err) {
        console.error('Error quitando la foto:', err);
        avisarFoto(MP_Avatares.mensajeDeError(err), true);
    } finally {
        ocupadoFoto(false);
    }
});

async function cargarPerfil() {
    try {
        const { data, error } = await db
            .from('tabla')
            .select('usuario, puntos')
            .order('puntos', { ascending: false })
            .order('usuario', { ascending: true });

        if (error) throw error;

        const todos = data || [];
        const miData = todos.find(u => u.usuario === usuarioActivo);
        if (!miData && compite) { MP_cerrarSesion(); return; }   // el admin lo eliminó de la tabla

        // El puesto se cuenta solo entre quienes compiten (la cuenta del admin no entra)
        const tabla = todos.filter(u => MP_apareceEnTabla(u.usuario));
        const miPosicion = compite ? tabla.findIndex(u => u.usuario === usuarioActivo) + 1 : 0;

        poner('puntos-display', miData ? miData.puntos : 0);
        poner('posicion-display', miPosicion > 0 ? '#' + miPosicion : '—');
        poner('total-display', miPosicion > 0 ? 'de ' + tabla.length : (compite ? 'en la tabla' : 'fuera de la tabla'));

    } catch (err) {
        console.error('Error cargando perfil:', err);
        poner('puntos-display', 'Error');
        poner('posicion-display', 'Error');
    }
}

async function cargarEstadisticas() {
    try {
        const [preds, estados] = await Promise.all([
            db.from('predicciones').select('card_id, local, visitante, marcador, gl, gv, puntos').eq('usuario', usuarioActivo),
            db.from('partidos_estado').select('*')
        ]);
        if (preds.error) throw preds.error;

        const lista = preds.data || [];
        const resultados = {};
        (estados.data || []).forEach(e => { resultados[e.card_id] = e; });

        // Las igualdades en partidos de jugadores (0 puntos) no cuentan como acierto ni como fallo
        const calificadas = lista.filter(p => p.puntos != null && p.puntos !== 0);
        const cuenta = valor => calificadas.filter(p => p.puntos === valor).length;
        const totales = { mas3: cuenta(3), mas1: cuenta(1), menos1: cuenta(-1) };

        poner('predicciones-display', lista.length);
        poner('efectividad-display', calificadas.length
            ? Math.round(100 * (totales.mas3 + totales.mas1) / calificadas.length) + '%'
            : '—');

        Object.entries(totales).forEach(([clave, n]) => {
            poner('n-' + clave, n);
            document.querySelector('#barra-rendimiento .barra-' + clave).style.flexGrow = n;
        });

        renderHistorial(lista, resultados);
    } catch (err) {
        console.error('Error cargando estadísticas:', err);
        renderMensaje('No se pudieron cargar tus predicciones. Revisa la conexión.');
    }
}

function renderMensaje(texto) {
    const li = document.createElement('li');
    li.className = 'historial-vacio';
    li.textContent = texto;
    document.getElementById('historial').replaceChildren(li);
}

// Pendientes primero; los textos se escriben con textContent
function renderHistorial(lista, resultados) {
    if (!lista.length) {
        renderMensaje('Aún no tienes predicciones. Ve a Partidos y haz la primera.');
        return;
    }
    const crear = (etiqueta, clase, texto) => {
        const el = document.createElement(etiqueta);
        el.className = clase;
        if (texto != null) el.textContent = texto;
        return el;
    };
    const ordenada = [...lista].sort((a, b) => Number(a.puntos != null) - Number(b.puntos != null));

    document.getElementById('historial').replaceChildren(...ordenada.map(p => {
        const texto = describirPrediccion(p.marcador || (p.gl + ' - ' + p.gv), p.local, p.visitante);
        const final = resultados[p.card_id];
        let detalle = 'Tu predicción: ' + texto.principal;
        if (texto.detalle) detalle += ', ' + texto.detalle.replace('Gana', 'gana');
        if (p.puntos != null && final?.resultado_local != null) {
            detalle += '. Final: ' + final.resultado_local + ' - ' + final.resultado_visitante;
        }

        const li = crear('li', 'historial-item');
        const info = crear('div', 'historial-info');
        info.append(crear('strong', '', p.local + ' vs ' + p.visitante), crear('span', '', detalle));

        let clase = 'badge-pendiente', marca = 'Pendiente';
        if (p.puntos != null) {
            clase = p.puntos === 3 ? 'badge-mas3' : p.puntos === 1 ? 'badge-mas1' : p.puntos === 0 ? 'badge-cero' : 'badge-menos1';
            marca = p.puntos > 0 ? '+' + p.puntos : p.puntos === 0 ? '0' : '−1';
        }
        li.append(info, crear('span', 'badge-puntos ' + clase, marca));
        return li;
    }));
}

function refrescar() {
    cargarPerfil();
    cargarEstadisticas();
    MP_Avatares.sincronizar();   // por si cambiaste la foto desde otro dispositivo
}

refrescar();
setInterval(refrescar, 15000);

function cerrarSesion() {
    MP_cerrarSesion();
}
