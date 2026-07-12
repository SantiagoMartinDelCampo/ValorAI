/*
 * Landing i18n layer.
 *
 * The landing renders JSX in-browser via Babel into #root, so the copy only
 * exists as real DOM after React mounts. This script walks the rendered text
 * nodes and swaps Spanish → English on demand, then keeps applying via a
 * MutationObserver as React (re)renders. A floating toggle persists the choice.
 */
(function () {
  'use strict';

  // Keys are the Spanish copy with whitespace collapsed to single spaces.
  var DICT = {
    // ─ Hero, CTA y legales (auditoría i18n) ─
    'Plataforma completa para el agente moderno': 'The complete platform for the modern agent',
    'Vende más.': 'Sell more.',
    'Valuaciones en segundos, lead scoring automático, matching inteligente, OCR de documentos y análisis de mercado — todo en una sola plataforma de IA para agentes inmobiliarios en México.': 'Valuations in seconds, automatic lead scoring, smart matching, document OCR and market analysis — all in one AI platform for real estate agents in Mexico.',
    '¿Listo para vender más': 'Ready to sell more',
    'Únete a los agentes que ya están cerrando más ventas con ValorAI. Sin tarjeta de crédito, sin permanencia.': 'Join the agents already closing more sales with ValorAI. No credit card, no commitment.',
    'Valuaciones inteligentes para agentes inmobiliarios en México. IA que ahorra horas de trabajo en cada operación.': 'Smart valuations for real estate agents in Mexico. AI that saves hours of work on every deal.',
    'Menú': 'Menu',
    '"¿El depto en Polanco sigue disponible?"': '"Is the apartment in Polanco still available?"',
    '📍 Tu propiedad': '📍 Your property',
    'Guadalajara, Jalisco, México': 'Guadalajara, Jalisco, Mexico',
    'ValorAI Technologies, S.A. de C.V.': 'ValorAI Technologies, S.A. de C.V.',
    '1. Aceptación de los términos': '1. Acceptance of the terms',
    '2. Descripción del servicio': '2. Description of the service',
    '3. Uso de la plataforma': '3. Use of the platform',
    '5. Precisión de las valuaciones': '5. Accuracy of valuations',
    '7. Limitación de responsabilidad': '7. Limitation of liability',
    '1. Responsable del tratamiento': '1. Data controller',
    '2. Datos que recopilamos': '2. Data we collect',
    '3. Finalidad del tratamiento': '3. Purpose of processing',
    '4. Terceros que reciben datos': '4. Third parties receiving data',
    '6. Retención de datos': '6. Data retention',
    'Identidad del responsable': 'Identity of the controller',
    'Finalidades del tratamiento': 'Purposes of processing',
    'Ejercicio de derechos ARCO': 'Exercise of ARCO rights',
    '¿Qué son las cookies?': 'What are cookies?',
    'Cookies que usamos': 'Cookies we use',
    'Cómo controlar las cookies': 'How to control cookies',
    'ValorAI — Valuaciones IA para Agentes Inmobiliarios': 'ValorAI — AI Valuations for Real Estate Agents',
    'Nueva valuación': 'New valuation',
    'Valuar propiedad →': 'Value property →',
    'VALUACIÓN COMPLETA · 1.8s': 'VALUATION COMPLETE · 1.8s',
    'Valor estimado': 'Estimated value',
    'Confianza · 92%': 'Confidence · 92%',
    'Comparables': 'Comparables',
    'foto propiedad': 'property photo',
    'Departamento moderno en Reforma': 'Modern apartment in Reforma',
    'Copiar → Inmuebles24': 'Copy → Inmuebles24',
    'Regenerar': 'Regenerate',
    'Google Maps': 'Google Maps',
    'Entorno analizado por IA': 'Surroundings analyzed by AI',
    'Confianza de valuación': 'Valuation confidence',
    'Entrar': 'Sign in',
    'Prueba gratis': 'Free trial',
    'Prueba Gratis': 'Free trial',
    'Probar gratis →': 'Try it free →',
    'Ver planes →': 'View plans →',
    'Ver todas las funciones →': 'See all features →',
    'LEAD ENTRANTE': 'INCOMING LEAD',
    'WhatsApp · hace 30s': 'WhatsApp · 30s ago',
    'El problema': 'The problem',
    'Tu tiempo se va en lo que no vende.': 'Your time goes to what doesn’t sell.',
    'Cada hora frente a una hoja de cálculo es una hora menos frente a un cliente. Hoy, los agentes mexicanos pierden semanas enteras en procesos que la IA resuelve en segundos.':
      'Every hour in front of a spreadsheet is an hour less in front of a client. Today, Mexican agents lose entire weeks on processes that AI solves in seconds.',
    'Con menos esfuerzo.': 'With less effort.',
    'Cada herramienta que necesita': 'Every tool you need',
    'Cómo funciona': 'How it works',
    'De foto a lead cualificado en 2 minutos.': 'From photo to qualified lead in 2 minutes.',
    'Cuatro pasos. Tú haces el primero, ValorAI hace los otros tres. Mientras tomas un café, ya tienes valuación, descripción y un bot atendiendo a tus prospectos.':
      'Four steps. You do the first one, ValorAI does the other three. While you grab a coffee, you already have a valuation, a description and a bot attending your prospects.',
    'Plataforma completa': 'Complete platform',
    'Más allá de la valuación. ValorAI cubre todo el ciclo: captación, negociación, cierre y seguimiento — con IA en cada paso.':
      'Beyond valuation. ValorAI covers the whole cycle: prospecting, negotiation, closing and follow-up — with AI at every step.',
    'Herramientas pensadas para que cierres más rápido — incluidas según tu plan.':
      'Tools designed to help you close faster — included according to your plan.',
    'Todo incluido': 'All included',
    'Y mucho más, sin costos ocultos.': 'And much more, with no hidden costs.',
    'Precios': 'Pricing',
    'Planes simples, precios justos.': 'Simple plans, fair prices.',
    'Sin sorpresas. Sin permanencia. Cancela cuando quieras.': 'No surprises. No lock-in. Cancel anytime.',
    'MÁS POPULAR': 'MOST POPULAR',
    '14 días gratis · Sin permanencia · Cancela cuando quieras': '14 days free · No lock-in · Cancel anytime',
    'un agente top.': 'a top agent.',
    'Hecho en Guadalajara, Jalisco 🇲🇽': 'Made in Guadalajara, Jalisco 🇲🇽',
    '¡Bienvenido a la lista!': 'Welcome to the list!',
    'Te escribimos en menos de 24h con tus credenciales.': 'We’ll write to you within 24h with your credentials.',
    '© 2026 ValorAI Technologies, S.A. de C.V. Todos los derechos reservados.':
      '© 2026 ValorAI Technologies, S.A. de C.V. All rights reserved.',
    'Última actualización: 1 de junio de 2026': 'Last updated: June 1, 2026',
    'Para consultas sobre estos términos:': 'For questions about these terms:',

    // ── Terms / legal ──
    'Al acceder y utilizar ValorAI (valorai.mx), operado por ValorAI Technologies, S.A. de C.V., usted acepta quedar vinculado por estos Términos y Condiciones. Si no está de acuerdo con alguna parte de estos términos, no podrá acceder al servicio.':
      'By accessing and using ValorAI (valorai.mx), operated by ValorAI Technologies, S.A. de C.V., you agree to be bound by these Terms and Conditions. If you do not agree with any part of these terms, you may not access the service.',
    'ValorAI es una plataforma SaaS de valuación inmobiliaria asistida por inteligencia artificial, dirigida a agentes y profesionales del sector inmobiliario en México. El servicio incluye valuaciones automatizadas, generación de descripciones y un CRM básico.':
      'ValorAI is a SaaS platform for AI-assisted real estate valuation, aimed at agents and professionals in the Mexican real estate sector. The service includes automated valuations, description generation and a basic CRM.',
    'Las valuaciones generadas por ValorAI son estimaciones basadas en datos del mercado y modelos de inteligencia artificial. No constituyen una valuación oficial, pericial o certificada. ValorAI no se hace responsable de decisiones financieras tomadas con base en estas estimaciones. Para operaciones que requieran valuación oficial, consulte a un perito valuador certificado.':
      'Valuations generated by ValorAI are estimates based on market data and artificial intelligence models. They do not constitute an official, expert or certified appraisal. ValorAI is not responsible for financial decisions made based on these estimates. For transactions requiring an official appraisal, consult a certified appraiser.',
    'Usted se compromete a utilizar la plataforma únicamente para fines lícitos y de conformidad con estos términos. Está prohibido: (a) usar el servicio para actividades fraudulentas, (b) intentar acceder a cuentas de otros usuarios, (c) realizar ingeniería inversa del software, (d) revender el servicio sin autorización escrita.':
      'You agree to use the platform only for lawful purposes and in accordance with these terms. It is prohibited to: (a) use the service for fraudulent activities, (b) attempt to access other users’ accounts, (c) reverse-engineer the software, (d) resell the service without written authorization.',
    'Los precios están expresados en pesos mexicanos (MXN) e incluyen IVA. Los planes de suscripción se renuevan automáticamente al final de cada período. Puede cancelar en cualquier momento desde su panel de configuración; el acceso se mantiene hasta el fin del período pagado.':
      'Prices are expressed in Mexican pesos (MXN) and include VAT. Subscription plans renew automatically at the end of each period. You may cancel at any time from your settings panel; access remains until the end of the paid period.',
    'Todo el contenido, diseño, código fuente y marca de ValorAI son propiedad exclusiva de ValorAI Technologies, S.A. de C.V. Los datos ingresados por el usuario permanecen como propiedad del usuario.':
      'All content, design, source code and the ValorAI brand are the exclusive property of ValorAI Technologies, S.A. de C.V. Data entered by the user remains the property of the user.',
    'En ningún caso ValorAI será responsable por daños indirectos, incidentales, especiales o consecuentes derivados del uso o imposibilidad de uso del servicio. La responsabilidad máxima de ValorAI se limita al monto pagado por el usuario en los últimos 3 meses.':
      'In no event shall ValorAI be liable for indirect, incidental, special or consequential damages arising from the use of or inability to use the service. ValorAI’s maximum liability is limited to the amount paid by the user in the last 3 months.',
    'Nos reservamos el derecho de modificar estos términos en cualquier momento. Notificaremos cambios materiales por correo electrónico con al menos 15 días de anticipación.':
      'We reserve the right to modify these terms at any time. We will notify material changes by email at least 15 days in advance.',
    'Estos términos se rigen por las leyes de los Estados Unidos Mexicanos. Cualquier controversia se someterá a la jurisdicción de los tribunales competentes de Guadalajara, Jalisco.':
      'These terms are governed by the laws of the United Mexican States. Any dispute shall be submitted to the jurisdiction of the competent courts of Guadalajara, Jalisco.',

    // ── Privacy / legal ──
    'ValorAI Technologies, S.A. de C.V., con domicilio en Guadalajara, Jalisco, México, es el responsable del tratamiento de sus datos personales conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP).':
      'ValorAI Technologies, S.A. de C.V., domiciled in Guadalajara, Jalisco, Mexico, is responsible for processing your personal data in accordance with the Federal Law on Protection of Personal Data Held by Private Parties (LFPDPPP).',
    'Recopilamos los siguientes datos:': 'We collect the following data:',
    'Datos de cuenta:': 'Account data:',
    'nombre, correo electrónico, contraseña (cifrada con bcrypt), teléfono, empresa y ciudad.':
      'name, email, password (encrypted with bcrypt), phone, company and city.',
    'Datos de uso:': 'Usage data:',
    'valuaciones realizadas, propiedades ingresadas, fotos subidas, leads del CRM.':
      'valuations performed, properties entered, photos uploaded, CRM leads.',
    'Datos técnicos:': 'Technical data:',
    'dirección IP, tipo de navegador, sistema operativo, páginas visitadas y duración de sesión.':
      'IP address, browser type, operating system, pages visited and session duration.',
    'Nombre completo, correo electrónico, número de teléfono, empresa o razón social, ciudad de operación, información de propiedades ingresadas para valuación, imágenes de propiedades subidas a la plataforma.':
      'Full name, email, phone number, company or legal name, city of operation, information about properties entered for valuation, property images uploaded to the platform.',
    'Sus datos se usan para: (a) proveer el servicio de valuación y CRM, (b) mejorar los modelos de IA con datos anonimizados, (c) enviar comunicaciones transaccionales (confirmaciones, facturas), (d) soporte técnico, (e) cumplimiento de obligaciones legales y fiscales.':
      'Your data is used to: (a) provide the valuation and CRM service, (b) improve AI models with anonymized data, (c) send transactional communications (confirmations, invoices), (d) technical support, (e) compliance with legal and tax obligations.',
    'Creación y gestión de cuenta, prestación del servicio de valuación inmobiliaria con IA, gestión del CRM de leads, emisión de facturas y comprobantes.':
      'Account creation and management, provision of the AI real estate valuation service, management of the lead CRM, issuance of invoices and receipts.',
    'Envío de comunicaciones promocionales y novedades del producto, mejora de modelos de IA con datos anonimizados.':
      'Sending promotional communications and product news, improving AI models with anonymized data.',
    'Primarias (necesarias para el servicio):': 'Primary (necessary for the service):',
    'Secundarias (puede oponerse):': 'Secondary (you may object):',
    'Sus datos pueden ser transferidos a proveedores tecnológicos (Supabase, Google Cloud, Vercel) únicamente para la prestación del servicio y bajo estrictas medidas de confidencialidad. No vendemos ni compartimos sus datos con terceros con fines comerciales.':
      'Your data may be transferred to technology providers (Supabase, Google Cloud, Vercel) solely for the provision of the service and under strict confidentiality measures. We do not sell or share your data with third parties for commercial purposes.',
    'Supabase': 'Supabase',
    '(base de datos y almacenamiento) ·': '(database and storage) ·',
    'Google Cloud / Gemini API': 'Google Cloud / Gemini API',
    '(procesamiento de IA) ·': '(AI processing) ·',
    'Google Maps Platform': 'Google Maps Platform',
    '(datos de ubicación) ·': '(location data) ·',
    'Vercel': 'Vercel',
    '(infraestructura) ·': '(infrastructure) ·',
    'Resend': 'Resend',
    '(correos transaccionales). Todos bajo contratos de confidencialidad y protección de datos.':
      '(transactional emails). All under confidentiality and data protection agreements.',
    'Implementamos cifrado TLS en tránsito, cifrado AES-256 en reposo, autenticación segura con NextAuth.js, y políticas de acceso mínimo (Row Level Security en base de datos). Realizamos revisiones de seguridad periódicas.':
      'We implement TLS encryption in transit, AES-256 encryption at rest, secure authentication with NextAuth.js, and least-privilege access policies (Row Level Security in the database). We perform periodic security reviews.',
    'Conservamos sus datos mientras su cuenta esté activa y hasta 3 años después de la cancelación, o el tiempo que exijan las leyes fiscales mexicanas.':
      'We retain your data while your account is active and for up to 3 years after cancellation, or as required by Mexican tax law.',
    'Usted tiene derecho a Acceder, Rectificar, Cancelar u Oponerse al tratamiento de sus datos. Envíe su solicitud a':
      'You have the right to Access, Rectify, Cancel or Object to the processing of your data. Send your request to',
    'Para ejercer sus derechos de Acceso, Rectificación, Cancelación u Oposición, envíe un correo a':
      'To exercise your rights of Access, Rectification, Cancellation or Objection, send an email to',
    'con: nombre completo, copia de identificación oficial y descripción de su solicitud.':
      'with: full name, a copy of official ID and a description of your request.',
    'con identificación oficial. Responderemos en un plazo máximo de 20 días hábiles.':
      'with official ID. We will respond within a maximum of 20 business days.',
    'Las cookies son pequeños archivos de texto que se almacenan en su dispositivo cuando visita un sitio web. Nos permiten recordar sus preferencias y mejorar su experiencia.':
      'Cookies are small text files stored on your device when you visit a website. They allow us to remember your preferences and improve your experience.',
    'Estrictamente necesarias:': 'Strictly necessary:',
    'Cookies de sesión para mantenerle autenticado (next-auth.session-token). No se pueden desactivar.':
      'Session cookies to keep you authenticated (next-auth.session-token). They cannot be disabled.',
    'Funcionales:': 'Functional:',
    'Recuerdan sus preferencias de tema (claro/oscuro) y configuración de la app.':
      'They remember your theme preferences (light/dark) and app settings.',
    'Analíticas:': 'Analytics:',
    'Datos anonimizados de uso para mejorar la plataforma (páginas visitadas, tiempo en sesión). No contienen información personal identificable.':
      'Anonymized usage data to improve the platform (pages visited, session time). They contain no personally identifiable information.',
    'Google Maps:': 'Google Maps:',
    'Google puede establecer cookies propias cuando se carga el mapa interactivo. Consulte la política de privacidad de Google para más información.':
      'Google may set its own cookies when the interactive map loads. See Google’s privacy policy for more information.',
    'Puede configurar su navegador para rechazar o eliminar cookies. Sin embargo, desactivar cookies estrictamente necesarias impedirá el funcionamiento correcto de la aplicación. Para Chrome, Firefox o Safari, acceda a Configuración → Privacidad → Cookies.':
      'You can configure your browser to reject or delete cookies. However, disabling strictly necessary cookies will prevent the application from working correctly. For Chrome, Firefox or Safari, go to Settings → Privacy → Cookies.',
    'Conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares':
      'In accordance with the Federal Law on Protection of Personal Data Held by Private Parties',
    'Cualquier modificación a este aviso de privacidad será notificada a través del correo registrado en su cuenta con al menos 15 días de anticipación.':
      'Any modification to this privacy notice will be communicated through the email registered in your account at least 15 days in advance.'
  };

  var STORE_KEY = 'valorai-lang';
  var originals = new WeakMap();

  function norm(s) { return s.replace(/\s+/g, ' ').trim(); }

  function translateNode(node, toEn) {
    var raw = node.nodeValue;
    if (!raw || !raw.trim()) return;
    if (toEn) {
      var key = norm(raw);
      var en = DICT[key];
      if (en) {
        if (!originals.has(node)) originals.set(node, raw);
        var lead = /^\s/.test(raw) ? ' ' : '';
        var trail = /\s$/.test(raw) ? ' ' : '';
        if (norm(node.nodeValue) !== en) node.nodeValue = lead + en + trail;
      }
    } else if (originals.has(node)) {
      node.nodeValue = originals.get(node);
    }
  }

  function walk(toEn) {
    var tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = tw.nextNode())) {
      if (n.parentNode && /^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) continue;
      translateNode(n, toEn);
    }
    document.documentElement.lang = toEn ? 'en' : 'es';
    if (toEn && DICT[document.title]) document.title = DICT[document.title];
  }

  var current = 'es';
  function apply(lang) {
    current = lang;
    walk(lang === 'en');
    try { localStorage.setItem(STORE_KEY, lang); } catch (e) {}
    // Comparte la preferencia con la app Next.js (la lee _app.tsx)
    document.cookie = 'NEXT_LOCALE=' + lang + '; path=/; max-age=31536000; samesite=lax';
    var btn = document.getElementById('lang-toggle');
    if (btn) btn.textContent = lang === 'en' ? 'ES' : 'EN';
  }

  function mountToggle() {
    if (document.getElementById('lang-toggle')) return;
    var btn = document.createElement('button');
    btn.id = 'lang-toggle';
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Toggle language');
    btn.style.cssText =
      'position:fixed;right:16px;bottom:16px;z-index:9999;padding:8px 12px;' +
      'font:600 13px system-ui,sans-serif;color:#fff;background:#047857;border:none;' +
      'border-radius:9999px;cursor:pointer;box-shadow:0 4px 14px rgba(4,120,87,.35)';
    btn.textContent = current === 'en' ? 'ES' : 'EN';
    btn.onclick = function () { apply(current === 'en' ? 'es' : 'en'); };
    document.body.appendChild(btn);
  }

  function init() {
    var saved;
    try { saved = localStorage.getItem(STORE_KEY); } catch (e) {}
    var param = new URLSearchParams(location.search).get('lang');
    current = param === 'en' || param === 'es' ? param : saved === 'en' ? 'en' : 'es';

    mountToggle();
    if (current === 'en') apply('en');

    // React mounts asynchronously and may re-render; keep applying.
    var debounce;
    var obs = new MutationObserver(function () {
      clearTimeout(debounce);
      debounce = setTimeout(function () {
        if (current === 'en') walk(true);
        mountToggle();
      }, 60);
    });
    var root = document.getElementById('root') || document.body;
    obs.observe(root, { childList: true, subtree: true, characterData: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
