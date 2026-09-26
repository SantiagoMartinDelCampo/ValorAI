/*
 * Landing i18n layer.
 *
 * The landing (landing/App.jsx) is prerendered in Spanish and then mounted by
 * React into #root. This script walks the rendered text
 * nodes and swaps Spanish → English on demand, then keeps applying via a
 * MutationObserver as React (re)renders. A floating toggle persists the choice.
 */
(function () {
  'use strict';

  // Keys are the Spanish copy with whitespace collapsed to single spaces.
  var DICT = {
    'Nuevo: valuaciones ancladas a comparables reales': 'New: valuations anchored to real comparables',
    'Valúa cualquier propiedad en minutos.': 'Value any property in minutes.',
    'No en días.': 'Not days.',
    'Precio con IA, CRM de leads, descripciones y reportes PDF con tu marca. Todo lo que un agente inmobiliario necesita, en un solo lugar.': 'AI pricing, lead CRM, listing descriptions and branded PDF reports. Everything a real estate agent needs, in one place.',
    'Ver funciones': 'See features',
    'Ver planes': 'See plans',
    '14 días gratis': '14 days free',
    'Sin tarjeta': 'No card required',
    'Cancela cuando quieras': 'Cancel anytime',
    'Casa · 3 rec · 2.5 baños · 180 m²': 'House · 3 bed · 2.5 bath · 180 m²',
    'confianza': 'confidence',
    '3 comparables a menos de 800 m respaldan el rango.': '3 comparables within 800 m back this range.',
    'WhatsApp · ahora': 'WhatsApp · now',
    '¿Sigue disponible el depto en Polanco? Me interesa agendar visita.': 'Is the Polanco apartment still available? I’d like to schedule a visit.',
    'Todo tu negocio inmobiliario,': 'Your entire real estate business,',
    'en un solo lugar.': 'in one place.',
    'Deja de saltar entre Excel, WhatsApp y cinco portales. ValorAI conecta la valuación con el seguimiento del cliente.': 'Stop jumping between Excel, WhatsApp and five listing sites. ValorAI connects the valuation with client follow-up.',
    'Valuación anclada a comparables': 'Valuations anchored to comparables',
    'La IA pondera propiedades reales de la zona y te dice por qué llegó a ese precio.': 'The AI weighs real properties in the area and tells you why it reached that price.',
    'Descripciones que venden': 'Descriptions that sell',
    'Listas para portales y redes, en tu tono.': 'Ready for listing sites and social media, in your voice.',
    'Un CRM que se mueve contigo': 'A CRM that moves with you',
    'Arrastra, puntúa y da seguimiento sin perder un lead.': 'Drag, score and follow up without losing a lead.',
    'WhatsApp que responde 24/7': 'WhatsApp that answers 24/7',
    'El bot atiende y tú recibes el lead calificado.': 'The bot handles it and you get the qualified lead.',
    'Reportes PDF con tu marca': 'Branded PDF reports',
    'Lo que tu cliente firma, se ve profesional.': 'What your client signs looks professional.',
    'Tu propiedad': 'Your property',
    'Mediana zona': 'Area median',
    'Descripción · generando': 'Description · generating',
    'Visita': 'Visit',
    'Cierre': 'Closing',
    'Hola, ¿tiene estacionamiento?': 'Hi, does it have parking?',
    'Sí, 2 lugares techados. ¿Quieres verla el sábado?': 'Yes, 2 covered spots. Want to see it on Saturday?',
    'Follow-up automático por email': 'Automatic email follow-up',
    'Reportes PDF profesionales (50/mes)': 'Professional PDF reports (50/month)',
    'Emails de seguimiento personalizados según el contexto del lead, generados y enviados automáticamente para mantener viva cada conversación.': 'Personalized follow-up emails based on each lead\'s context, generated and sent automatically to keep every conversation alive.',
    '12 herramientas de IA': '12 AI tools',
    '3 descripciones con fotos': '3 descriptions with photos',
    '8 descripciones con fotos': '8 descriptions with photos',
    'Al capturar la propiedad, el campo de dirección se autocompleta con Google Places: eliges la dirección exacta de una lista, sin errores de dedo ni ambigüedad. Una ubicación bien capturada es la base de una valuación confiable.': 'When capturing the property, the address field autocompletes with Google Places: you pick the exact address from a list, with no typos or ambiguity. A well-captured location is the foundation of a reliable valuation.',
    'El comprador ofrece 10% menos. La IA responde: "Margen promedio en esta zona: 7%. Sugiero contra-oferta al 5% con estos argumentos…"': 'The buyer offers 10% less. The AI responds: "Average margin in this area: 7%. I suggest a counter-offer at 5% with these arguments…"',
    'Margen promedio en esta zona: 7%. Sugiero contra-oferta al 5% con estos argumentos…': 'Average margin in this area: 7%. I suggest a counter-offer at 5% with these arguments…',
    'Follow-up automático': 'Automatic follow-up',
    'Follow-up automático (WhatsApp / email)': 'Automatic follow-up (WhatsApp / email)',
    'Lead scoring automático': 'Automatic lead scoring',
    'Sube escrituras, prediales o contratos y la IA extrae automáticamente superficies, linderos, valor catastral y adeudos. Cero captura manual.': 'Upload deeds, property tax bills or contracts and the AI automatically extracts areas, boundaries, cadastral value and outstanding debts. Zero manual data entry.',
    'Valuación automática': 'Automatic valuation',
    'de captura ni typos': 'data-entry errors or typos',
    'de formulario a resultado': 'from form to result',
    'direcciones reales de Google': 'real Google addresses',
    'optimizadas para SEO': 'SEO-optimized',
    // - Nav, planes, demos y estados (auditoria total) -
    'Funciones': 'Features',
    'Testimonios': 'Testimonials',
    'Precios': 'Pricing',
    'Cómo funciona': 'How it works',
    'Producto': 'Product',
    'Empresa': 'Company',
    'Legal': 'Legal',
    'Contacto': 'Contact',
    'Sobre nosotros': 'About us',
    'Aviso de Privacidad': 'Privacy Notice',
    'Aviso de privacidad': 'Privacy notice',
    'Cambios al aviso': 'Changes to this notice',
    'Datos personales recabados': 'Personal data collected',
    'Base confiable': 'Reliable foundation',
    'Bot 24/7 con IA': '24/7 AI bot',
    'Bot WhatsApp 24/7': '24/7 WhatsApp bot',
    'Bot WhatsApp 24/7 con IA': '24/7 AI WhatsApp bot',
    'CRM de leads': 'Lead CRM',
    'CRM integrado': 'Built-in CRM',
    'CRM siempre activo': 'Always-on CRM',
    'CRM y Leads': 'CRM & Leads',
    'Cobertura nacional': 'Nationwide coverage',
    'Contenido e inteligencia': 'Content & intelligence',
    'Descripciones SEO en 5 segundos.': 'SEO descriptions in 5 seconds.',
    'Descripciones pobres': 'Poor descriptions',
    'Direcciones precisas': 'Accurate addresses',
    'Explorar CRM →': 'Explore the CRM →',
    'Gemini Vision analiza la propiedad': 'Gemini Vision analyzes the property',
    'Google Places en direcciones': 'Google Places for addresses',
    'Lead scoring IA': 'AI lead scoring',
    'Lead scoring con IA': 'AI lead scoring',
    'Leads activos': 'Active leads',
    'Matching inteligente': 'Smart matching',
    'OCR de documentos': 'Document OCR',
    'OCR de documentos (escrituras / predial)': 'Document OCR (deeds / property tax)',
    'OCR de documentos + Google Places': 'Document OCR + Google Places',
    'Pipeline Kanban': 'Kanban pipeline',
    'Posts para redes sociales': 'Social media posts',
    'Precio estimado en segundos.': 'Estimated price in seconds.',
    'Predictiva': 'Predictive',
    'Publica en Facebook e Instagram': 'Publish to Facebook and Instagram',
    'Publica en redes + soporte prioritario': 'Publish to social + priority support',
    'Publicar en Facebook e Instagram': 'Publish to Facebook and Instagram',
    'Rango de precio': 'Price range',
    'Reportes PDF profesionales': 'Professional PDF reports',
    'Reportes avanzados + BI': 'Advanced reports + BI',
    'Riesgo legal': 'Legal risk',
    'Sin errores': 'Error-free',
    'Venta o renta': 'Sale or rent',
    'Un clic': 'One click',
    'Exporta': 'Export',
    'GENERANDO · 4.2s': 'GENERATING · 4.2s',
    'Esta cocina con granito sube el valor un 8%.': 'This granite kitchen raises the value by 8%.',
    'Tienes 3 clientes que buscan exactamente esto.': 'You have 3 clients looking for exactly this.',
    'Sube fotos del interior y la IA detecta acabados, estado de conservación y ajusta el precio. "Esta cocina con granito sube el valor un 8%."': 'Upload interior photos and the AI detects finishes, state of repair, and adjusts the price. "This granite kitchen raises the value by 8%."',
    'La IA analiza el comportamiento de cada lead y te dice "este tiene 85% de probabilidad de cerrar esta semana — llámalo hoy."': 'The AI analyzes each lead\'s behavior and tells you "this one has an 85% chance of closing this week — call them today."',
    'este tiene 85% de probabilidad de cerrar esta semana — llámalo hoy.': 'this one has an 85% chance of closing this week — call them today.',
    'La IA monitorea el mercado y te alerta: "Hay una propiedad en tu zona que bajó precio 15% y lleva 90 días. Contacta al dueño — puede necesitar un agente nuevo."': 'The AI monitors the market and alerts you: "A property in your area dropped its price 15% and has been listed for 90 days. Contact the owner — they may need a new agent."',
    'Hay una propiedad en tu zona que bajó precio 15% y lleva 90 días. Contacta al dueño — puede necesitar un agente nuevo.': 'A property in your area dropped its price 15% and has been listed for 90 days. Contact the owner — they may need a new agent.',
    '"En Colonia Roma, los deptos de 2 rec. subieron 12% este trimestre. Tiempo promedio de venta: 28 días." Datos accionables que nadie tiene sin investigar.': '"In Colonia Roma, 2-bedroom apartments went up 12% this quarter. Average time to sell: 28 days." Actionable data nobody has without digging.',
    'En Colonia Roma, los deptos de 2 rec. subieron 12% este trimestre. Tiempo promedio de venta: 28 días.': 'In Colonia Roma, 2-bedroom apartments went up 12% this quarter. Average time to sell: 28 days.',
    'Valuaciones inteligentes para agentes inmobiliarios en México. IA que ahorra horas, no que te suplanta.': 'Smart valuations for real estate agents in Mexico. AI that saves you hours — it doesn\'t replace you.',
    'Agencia': 'Agency',
    'Plan Agencia': 'Agency plan',
    'Plan Pro': 'Pro plan',
    'MXN / mes': 'MXN / month',
    'MXN / mes · facturado anual': 'MXN / month · billed yearly',
    'Mensual': 'Monthly',
    'CRM 200 leads + WhatsApp (500/mes)': 'CRM 200 leads + WhatsApp (500/month)',
    'CRM 30 leads + WhatsApp (100/mes)': 'CRM 30 leads + WhatsApp (100/month)',
    'WhatsApp (2,000/mes) + bot 24/7': 'WhatsApp (2,000/month) + 24/7 bot',
    'Descripciones IA / mes': 'AI descriptions / month',
    'Valuaciones (venta o renta) / mes': 'Valuations (sale or rent) / month',
    'Valuaciones': 'Valuations',
    'Hasta 4': 'Up to 4',
    'Hasta 4 usuarios incluidos': 'Up to 4 users included',
    'Usuarios del equipo': 'Team users',
    'Para agentes': 'For agents',
    'Para equipos y agencias inmobiliarias.': 'For teams and real estate agencies.',
    'Soporte': 'Support',
    'Soporte por email': 'Email support',
    'Soporte prioritario': 'Priority support',
    'Soporte dedicado + onboarding': 'Dedicated support + onboarding',
    'Cancelable en 1 clic': 'Cancel in 1 click',
    'Comenzar ahora': 'Start now',
    'Empezar gratis': 'Start free',
    'Solicitar acceso': 'Request access',
    'Agendar demo': 'Book a demo',
    'Acceso anticipado · plazas limitadas': 'Early access · limited spots',
    'Equipos': 'Teams',
    'Transferencias': 'Bank transfers',
    'Modo claro': 'Light mode',
    'Modo oscuro': 'Dark mode',
    'Cerrar': 'Close',
    'Cerrado': 'Closed',
    'Contactado': 'Contacted',
    'Nuevo': 'New',
    'Error desconocido': 'Unknown error',
    // - Features, planes y demos (auditoria exhaustiva) -
    '40 predictivas + análisis por foto': '40 predictive + photo analysis',
    '5 predictivas + valuación por foto': '5 predictive + photo valuation',
    'Acceso a todas las funciones': 'Access to all features',
    'Agentes gastan 3 horas a la semana en valuación manual. Menos tiempo para vender, más tiempo en hojas de cálculo.': 'Agents spend 3 hours a week on manual valuation. Less time selling, more time in spreadsheets.',
    'Análisis de mercado por zona': 'Market analysis by area',
    'Asistente de negociación': 'Negotiation assistant',
    'Asistente de negociación IA': 'AI negotiation assistant',
    'Asistente de negociación con datos': 'Data-driven negotiation assistant',
    'Autocompletado de direcciones con Google Places integrado en la captura.': 'Address autocomplete with Google Places built into the form.',
    'Baños': 'Bathrooms',
    'Cada valuación parte de la ubicación correcta.': 'Every valuation starts from the right location.',
    'Conoce la plataforma sin compromiso.': 'Get to know the platform with no commitment.',
    'Descripciones manuales = menos leads, menos ventas. El SEO importa, pero escribir 200 palabras por propiedad agota.': 'Manual descriptions = fewer leads, fewer sales. SEO matters, but writing 200 words per property is draining.',
    'Descripción IA': 'AI description',
    'Desde tus fotos': 'From your photos',
    'Detección de oportunidades': 'Opportunity detection',
    'Detección de oportunidades de mercado': 'Market opportunity detection',
    'Dirección': 'Address',
    'Documentos manuales = errores costosos. Un error en un contrato puede costar más que una comisión completa.': 'Manual paperwork = costly mistakes. One contract error can cost more than a full commission.',
    'Espectacular departamento en Cuauhtémoc, ubicado en una zona privilegiada con acceso inmediato al Paseo de la Reforma. 124 m² de construcción que ofrecen 3 amplias recámaras, 2.5 baños completos y cocina integral con acabados de lujo. La propiedad cuenta con iluminación natural abundante, pisos de madera, y vista panorámica.': 'Spectacular apartment in Cuauhtémoc, located in a prime area with immediate access to Paseo de la Reforma. 124 m² of construction offering 3 spacious bedrooms, 2.5 full bathrooms and a fitted kitchen with luxury finishes. The property features abundant natural light, wooden floors, and panoramic views.',
    'Gemini Vision analiza tus fotos y genera texto profesional listo para publicar.': 'Gemini Vision analyzes your photos and generates professional copy ready to publish.',
    'Genera el mensaje de WhatsApp o email personalizado según el contexto del lead. El agente solo aprueba y envía — ValorAI hace el redactado.': 'Generates the personalized WhatsApp or email message based on the lead\'s context. The agent just approves and sends — ValorAI does the writing.',
    'Generación de contenido': 'Content generation',
    'Gestiona tus leads en un pipeline visual y conversa con ellos por WhatsApp sin salir de la app.': 'Manage your leads in a visual pipeline and chat with them on WhatsApp without leaving the app.',
    'Gratis 14 días': 'Free for 14 days',
    'IA especializada en el mercado inmobiliario mexicano que analiza tu zona y tipo de propiedad.': 'AI specialized in the Mexican real estate market that analyzes your area and property type.',
    'Ingresa dirección, m², recámaras y baños. ValorAI analiza el tipo de propiedad, la zona y las condiciones del mercado mexicano para estimar un precio realista con su rango mínimo y máximo — y hasta proyectar su valor a 6 y 12 meses.': 'Enter address, m², bedrooms and bathrooms. ValorAI analyzes the property type, the area and Mexican market conditions to estimate a realistic price with its minimum and maximum range — and even project its value at 6 and 12 months.',
    'Ingresa un email válido': 'Enter a valid email',
    'Más popular': 'Most popular',
    'Para el agente activo que cierra más.': 'For the active agent who closes more.',
    'Perfecto para el agente independiente.': 'Perfect for the independent agent.',
    'Pipeline estilo Kanban para mover leads por etapas, chat de WhatsApp integrado en cada lead, y un bot con IA (Pro+) que responde y califica prospectos 24/7 mientras tú no estás.': 'Kanban-style pipeline to move leads through stages, WhatsApp chat built into each lead, and an AI bot (Pro+) that replies and qualifies prospects 24/7 while you\'re away.',
    'Política de Cookies': 'Cookie Policy',
    'Política de Privacidad': 'Privacy Policy',
    'Política de cookies': 'Cookie policy',
    'Política de privacidad': 'Privacy policy',
    'Proyección del valor a 6 y 12 meses basada en tendencias reales de la zona. Llega a tu cita con datos que ningún competidor puede generar.': 'Value projection at 6 and 12 months based on real area trends. Show up to your appointment with data no competitor can generate.',
    'Recámaras': 'Bedrooms',
    'Reporte PDF para el cliente': 'PDF report for the client',
    'Reporte con valuación, comparables, análisis de zona, recomendaciones de mejora y proyección de tiempo de venta. El agente llega a la cita armado.': 'Report with valuation, comparables, area analysis, improvement recommendations and time-to-sell projection. The agent shows up to the appointment armed.',
    'Sin acceso al CRM': 'No CRM access',
    'Sin tarjeta de crédito': 'No credit card',
    'Sube 10 fotos y en 30 segundos tienes descripción profesional + posts para redes sociales con copy optimizado. Listo para copiar a Inmuebles24.': 'Upload 10 photos and in 30 seconds you get a professional description + social media posts with optimized copy. Ready to paste into Inmuebles24.',
    'Sube una foto, ValorAI analiza la propiedad — estilo, condición, ubicación — y escribe una descripción optimizada para SEO. Tono profesional pero cálido, 180 palabras, lista para copiar a Inmuebles24 o Vivanuncios.': 'Upload a photo, ValorAI analyzes the property — style, condition, location — and writes an SEO-optimized description. Professional yet warm tone, 180 words, ready to paste into Inmuebles24 or Vivanuncios.',
    'Sube una propiedad y la IA cruza contra todos tus leads: "Tienes 3 clientes que buscan exactamente esto." O al revés: llega un lead y te sugiere las 5 propiedades perfectas.': 'Upload a property and the AI cross-checks it against all your leads: "You have 3 clients looking for exactly this." Or the reverse: a lead comes in and it suggests the 5 perfect properties.',
    'Todo lo de Pro, con más volumen': 'Everything in Pro, with more volume',
    'Tono cálido': 'Warm tone',
    'Tu pipeline, en un solo lugar.': 'Your pipeline, in one place.',
    'Términos y Condiciones': 'Terms and Conditions',
    'Términos y condiciones': 'Terms and conditions',
    'Valuación con IA': 'AI valuation',
    'Valuación por foto': 'Photo valuation',
    'Valuación por foto con IA': 'AI photo valuation',
    'Valuación predictiva': 'Predictive valuation',
    'Valuación predictiva (6/12 meses)': 'Predictive valuation (6/12 months)',
    'Valuación predictiva 6/12 meses': 'Predictive valuation 6/12 months',
    'Ver demo de descripción →': 'See description demo →',
    'Ver demo de ubicación →': 'See location demo →',
    'Ver demo de valuación →': 'See valuation demo →',
    'WhatsApp en el CRM': 'WhatsApp in the CRM',
    'accuracy en valuación': 'valuation accuracy',
    'conversa desde cada lead': 'chat from every lead',
    'mínimo, estimado y máximo': 'minimum, estimate and maximum',
    'para una mejor estimación': 'for a better estimate',
    'prioriza a quién llamar': 'prioritize who to call',
    'profesional, no robótico': 'professional, not robotic',
    'proyección a 6 y 12 meses': '6 and 12 month projection',
    'sin tarjeta de crédito': 'no credit card',
    'todo México': 'all of Mexico',
    '¿El depto en Polanco sigue disponible?': 'Is the apartment in Polanco still available?',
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


  var ATTRS = ['placeholder', 'title', 'alt', 'aria-label'];
  var attrOriginals = new WeakMap();

  function translateAttrs(toEn) {
    var els = document.body.querySelectorAll('[placeholder],[title],[alt],[aria-label]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      for (var j = 0; j < ATTRS.length; j++) {
        var a = ATTRS[j];
        var val = el.getAttribute(a);
        if (!val) continue;
        if (toEn) {
          var en = DICT[norm(val)];
          if (en && val !== en) {
            if (!attrOriginals.has(el)) attrOriginals.set(el, {});
            var store = attrOriginals.get(el);
            if (!(a in store)) store[a] = val;
            el.setAttribute(a, en);
          }
        } else if (attrOriginals.has(el)) {
          var st = attrOriginals.get(el);
          if (a in st) el.setAttribute(a, st[a]);
        }
      }
    }
  }

  function walk(toEn) {
    var tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = tw.nextNode())) {
      if (n.parentNode && /^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) continue;
      translateNode(n, toEn);
    }
    translateAttrs(toEn);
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
    // Mutations inside [data-i18n-skip] (animated counters, typewriter) are
    // ignored, and a max wait keeps continuous animations from starving the walk.
    var debounce, maxWait;
    function flush() {
      clearTimeout(debounce); clearTimeout(maxWait);
      debounce = maxWait = null;
      if (current === 'en') walk(true);
      mountToggle();
    }
    function inSkipZone(node) {
      var el = node.nodeType === 1 ? node : node.parentElement;
      return !!(el && el.closest && el.closest('[data-i18n-skip]'));
    }
    var obs = new MutationObserver(function (mutations) {
      var relevant = mutations.some(function (m) { return !inSkipZone(m.target); });
      if (!relevant) return;
      clearTimeout(debounce);
      debounce = setTimeout(flush, 60);
      if (!maxWait) maxWait = setTimeout(flush, 250);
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
