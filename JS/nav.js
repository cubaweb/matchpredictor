/* ============================================================
   NAVBAR — compartida por partidos.html, tabla.html y perfil.html
   ------------------------------------------------------------
   Cada página solo tiene un <header id="site-nav-mount"></header>;
   aquí se construye el menú completo (logo, enlaces con iconos,
   usuario activo, cerrar sesión y menú hamburguesa en móvil).
   Para agregar una página al menú, suma un objeto a ENLACES.
   ============================================================ */
(function () {
    const mount = document.getElementById('site-nav-mount');
    if (!mount) return;

    const ENLACES = [
        { href: 'partidos.html', texto: 'Partidos', icono: 'partidos' },
        { href: 'tabla.html',    texto: 'Tabla',    icono: 'tabla' },
        { href: 'perfil.html',   texto: 'Perfil',   icono: 'perfil' },
    ];

    // Iconos de línea (estilo Feather), heredan el color del texto
    const svg = (contenido) =>
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
        'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + contenido + '</svg>';

    const ICONOS = {
        partidos: svg('<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>'),
        tabla:    svg('<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>'),
        perfil:   svg('<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'),
        salir:    svg('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>'),
        menu:     svg('<line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>'),
        cerrar:   svg('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'),
    };

    const usuario = localStorage.getItem('fw_usuario_activo') || '';
    const paginaActual = (location.pathname.split('/').pop() || 'index.html').toLowerCase();

    const enlacesHTML = ENLACES.map(e => `
            <a class="site-nav__link" href="${e.href}"${e.href === paginaActual ? ' aria-current="page"' : ''}>
                ${ICONOS[e.icono]}<span>${e.texto}</span>
            </a>`).join('');

    const header = document.createElement('header');
    header.className = 'site-nav';
    header.innerHTML = `
        <div class="site-nav__inner">
            <a class="site-nav__brand" href="partidos.html" aria-label="Match Predictor, ir a Partidos">
                <img class="site-nav__logo" src="Imagenes/Logo Principal.png" alt="" width="38" height="38">
                <span class="site-nav__name">Match<span>Predictor</span></span>
            </a>

            <button class="site-nav__toggle" id="site-nav-toggle" type="button"
                    aria-expanded="false" aria-controls="site-nav-links" aria-label="Abrir menú">
                <span class="icon-open">${ICONOS.menu}</span>
                <span class="icon-close">${ICONOS.cerrar}</span>
            </button>

            <nav class="site-nav__links" id="site-nav-links" aria-label="Principal">
                ${enlacesHTML}
                <span class="site-nav__spacer"></span>
                <div class="site-nav__user" title="Sesión iniciada">
                    <span class="site-nav__avatar" id="site-nav-avatar" aria-hidden="true"></span>
                    <span class="site-nav__username" id="site-nav-username"></span>
                </div>
                <button class="site-nav__logout" id="site-nav-logout" type="button" aria-label="Cerrar sesión" title="Cerrar sesión">
                    ${ICONOS.salir}<span>Cerrar sesión</span>
                </button>
            </nav>
        </div>`;
    mount.replaceWith(header);

    // El nombre se escribe como texto (nunca como HTML)
    document.getElementById('site-nav-username').textContent = usuario || 'Invitado';
    document.getElementById('site-nav-avatar').textContent = (usuario.trim().charAt(0) || '?').toUpperCase();

    const toggle = document.getElementById('site-nav-toggle');
    const panel = document.getElementById('site-nav-links');

    function abrir(abierto) {
        panel.classList.toggle('is-open', abierto);
        toggle.setAttribute('aria-expanded', String(abierto));
        toggle.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú');
    }

    toggle.addEventListener('click', () => abrir(toggle.getAttribute('aria-expanded') !== 'true'));

    // Se cierra al elegir un enlace, al tocar fuera, con Escape o al pasar a pantalla ancha
    panel.addEventListener('click', e => { if (e.target.closest('a')) abrir(false); });
    // Si el menú está abierto, tocar fuera solo lo cierra (no activa lo que haya debajo)
    document.addEventListener('click', e => {
        if (toggle.getAttribute('aria-expanded') === 'true' && !header.contains(e.target)) {
            e.preventDefault();
            e.stopPropagation();
            abrir(false);
        }
    }, true);
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
            abrir(false);
            toggle.focus();
        }
    });
    window.matchMedia('(min-width: 768px)').addEventListener('change', e => { if (e.matches) abrir(false); });

    document.getElementById('site-nav-logout').addEventListener('click', () => window.MP_cerrarSesion());

    // Sombra más marcada cuando la página se desplaza
    const alDesplazar = () => header.classList.toggle('is-scrolled', window.scrollY > 4);
    window.addEventListener('scroll', alDesplazar, { passive: true });
    alDesplazar();
})();
