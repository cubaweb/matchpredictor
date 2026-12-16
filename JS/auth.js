/* ============================================================
   LOGIN — index.html
   Las contraseñas ya NO están en el navegador: el login llama a la
   función iniciar_sesion de Supabase, que las comprueba cifradas y
   entrega un token de sesión (ver sesion.js).
   ============================================================ */

window.iniciarSesion = async function () {
    const user = document.getElementById('username').value.trim();
    const pass = document.getElementById('password').value;
    const errorMsg = document.getElementById('error-msg');
    const btn = document.getElementById('btn-login');

    errorMsg.classList.remove('show');

    if (!user || !pass) {
        errorMsg.textContent = 'Escribe tu usuario y tu contraseña.';
        errorMsg.classList.add('show');
        return;
    }

    btn.textContent = 'Entrando...';
    btn.disabled = true;

    const r = await MP_rpc('iniciar_sesion', { p_usuario: user, p_password: pass });
    if (r.ok && r.data && r.data.token) {
        MP_guardarSesion(r.data.usuario, r.data.token, !!r.data.es_admin);   // queda guardada hasta cerrar sesión o ser eliminado
        window.location.href = 'partidos.html';
        return;
    }

    if (!r.ok && r.error === 'error') console.error('Error de inicio de sesión:', r.mensaje);
    errorMsg.textContent = MP_textoError(r.error);
    errorMsg.classList.add('show');
    btn.textContent = 'Iniciar Sesión';
    btn.disabled = false;
};

document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.id !== 'ver-pass') window.iniciarSesion();
});

// Mostrar u ocultar la contraseña
document.getElementById('ver-pass').addEventListener('click', e => {
    const campo = document.getElementById('password');
    const mostrar = campo.type === 'password';
    campo.type = mostrar ? 'text' : 'password';
    e.currentTarget.textContent = mostrar ? 'Ocultar' : 'Ver';
    e.currentTarget.setAttribute('aria-pressed', String(mostrar));
});

// Si ya inició sesión antes, entra directo (salvo que el administrador lo haya eliminado)
(async function () {
    if (!MP_token()) { document.body.classList.remove('comprobando'); return; }
    const sesion = await MP_verificarSesion();
    if (sesion) { window.location.replace('partidos.html'); return; }
    document.body.classList.remove('comprobando');   // MP_verificarSesion ya cerró la sesión si no valía
})();
