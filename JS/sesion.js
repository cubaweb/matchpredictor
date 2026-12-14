/* ============================================================
   SESIÓN — compartida por todas las páginas
   ------------------------------------------------------------
   El usuario entra una sola vez: su nombre se guarda en el
   dispositivo (localStorage + cookie de respaldo, 1 año) y se
   conserva hasta que:
     - cierre sesión, o
     - el administrador lo elimine de la tabla de posiciones.
   Este archivo se carga ANTES que nav.js y que el resto de JS.
   ============================================================ */
(function () {
    const CLAVE = 'fw_usuario_activo';
    const COOKIE = 'mp_usuario';
    const UN_ANIO = 60 * 60 * 24 * 365;

    // Cuenta del administrador: la que crea los partidos. Solo ella ve los botones
    // "Partidos" (en Partidos) y "Predicciones" (en Tabla) que llevan al acceso admin.
    const CUENTA_ADMIN = 'rayc';

    // Cuentas que pueden entrar pero NO compiten: no salen en la tabla de posiciones ni cuentan
    // para el puesto de nadie. Para ocultar otra cuenta, agrega su nombre en minúsculas a esta lista.
    const FUERA_DE_TABLA = [CUENTA_ADMIN];

    function leerCookie() {
        const m = document.cookie.split('; ').find(c => c.startsWith(COOKIE + '='));
        if (!m) return '';
        try { return decodeURIComponent(m.slice(COOKIE.length + 1)); } catch (e) { return ''; }
    }

    function escribirCookie(valor) {
        const base = COOKIE + '=' + encodeURIComponent(valor) + '; path=/; SameSite=Lax';
        document.cookie = valor ? base + '; max-age=' + UN_ANIO : base + '; max-age=0';
    }

    // Si el navegador borró localStorage pero la cookie sigue, se recupera la sesión
    if (!localStorage.getItem(CLAVE)) {
        const respaldo = leerCookie();
        if (respaldo) { try { localStorage.setItem(CLAVE, respaldo); } catch (e) { /* ignorar */ } }
    }

    // true solo si la sesión activa es la del administrador
    window.MP_esAdmin = function () {
        return String(localStorage.getItem(CLAVE) || '').trim().toLowerCase() === CUENTA_ADMIN;
    };
    // El CSS usa esta clase para mostrar los botones de acceso admin solo a esa cuenta
    document.documentElement.classList.toggle('es-admin', window.MP_esAdmin());

    // false = esa cuenta no compite (no se muestra en la tabla de posiciones)
    window.MP_apareceEnTabla = function (usuario) {
        return !FUERA_DE_TABLA.includes(String(usuario || '').trim().toLowerCase());
    };

    window.MP_guardarSesion = function (usuario) {
        try { localStorage.setItem(CLAVE, usuario); } catch (e) { /* ignorar */ }
        escribirCookie(usuario);
    };

    window.MP_limpiarSesion = function () {
        try { localStorage.removeItem(CLAVE); } catch (e) { /* ignorar */ }
        escribirCookie('');
    };

    window.MP_cerrarSesion = function () {
        window.MP_limpiarSesion();
        window.location.href = 'index.html';
    };

    // true = sigue en la tabla (o no se pudo comprobar), false = el admin lo eliminó. No redirige.
    window.MP_usuarioSigueEnTabla = async function (usuario) {
        if (!window.MP_apareceEnTabla(usuario)) return true;   // la cuenta de admin no depende de la tabla
        if (typeof db === 'undefined') return true;
        try {
            const { data, error } = await db.from('tabla').select('usuario').eq('usuario', usuario).maybeSingle();
            if (error) return true;
            return !!data;
        } catch (e) { return true; }
    };

    // Comprueba que el usuario sigue en la tabla. Si el admin lo eliminó, se cierra su sesión.
    // Si no hay conexión (o falla la consulta) se conserva la sesión: nunca se expulsa por un error de red.
    // Devuelve true si la sesión sigue siendo válida.
    window.MP_verificarSesion = async function () {
        const usuario = localStorage.getItem(CLAVE);
        if (!usuario) return false;
        if (!(await window.MP_usuarioSigueEnTabla(usuario))) { window.MP_cerrarSesion(); return false; }
        return true;
    };
})();
