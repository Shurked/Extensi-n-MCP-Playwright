// Cargar variables de entorno
require('dotenv').config();

const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');
const { chromium } = require('playwright');
const crypto = require('crypto');

// Importar servicios de IA
const GeminiService = require('./gemini-service');
const NLPProcessor = require('./nlp-processor');
const PlaywrightExecutor = require('./playwright-executor');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(express.json());
app.use(cors({
  origin: 'http://localhost',
  credentials: true
}));

// Configuración
const PORT = process.env.PORT || 3000;
const TOKEN = crypto.randomBytes(32).toString('hex');

console.log('='.repeat(50));
console.log('TOKEN DE AUTENTICACIÓN:');
console.log(TOKEN);
console.log('='.repeat(50));
console.log('Guarda este token en la extensión Chrome');
console.log('='.repeat(50));

// Estado global
let browser = null;
let context = null;
let page = null;
let usingCDP = false; // Flag para saber si estamos usando CDP

// Servicios de IA
let geminiService = null;
let nlpProcessor = null;
let playwrightExecutor = null;

// Cambiar a la pestaña correcta basado en el contexto
async function cambiarAPestanaCorrecta(contexto) {
  if (!usingCDP || !browser || !contexto || !contexto.url) {
    return true; // No es CDP o no hay contexto, usar página actual
  }

  try {
    const targetURL = contexto.url;
    console.log(`🔍 Buscando pestaña con URL: ${targetURL}`);

    const contexts = browser.contexts();
    if (contexts.length === 0) return true;

    context = contexts[0];
    const pages = context.pages();

    // Buscar pestaña que coincida con la URL
    for (const p of pages) {
      try {
        const pageURL = p.url();
        if (pageURL === targetURL || pageURL.startsWith(targetURL.split('?')[0])) {
          page = p;
          console.log('✅ Cambiado a la pestaña correcta');
          console.log(`   URL: ${pageURL}`);

          // Actualizar la referencia en el PlaywrightExecutor
          if (playwrightExecutor) {
            playwrightExecutor.page = page;
          }

          // Traer la pestaña al frente
          await page.bringToFront();
          return true;
        }
      } catch (err) {
        // Página cerrada, continuar
        continue;
      }
    }

    // Si no se encontró, usar la primera pestaña disponible
    console.log('⚠️  No se encontró pestaña exacta, usando la primera disponible');
    if (pages.length > 0) {
      page = pages[0];
      if (playwrightExecutor) {
        playwrightExecutor.page = page;
      }
      await page.bringToFront();
    }

    return true;
  } catch (error) {
    console.error('❌ Error al cambiar de pestaña:', error.message);
    return true; // Continuar con la página actual
  }
}

// Verificar y reconectar página si es necesario
async function verificarYReconectarPagina() {
  try {
    // Verificar si la página está cerrada
    if (page && page.isClosed()) {
      console.log('⚠️  La página actual fue cerrada. Intentando reconectar...');

      if (usingCDP && browser) {
        // Si estamos usando CDP, intentar obtener una página existente
        const contexts = browser.contexts();

        if (contexts.length > 0) {
          context = contexts[0];
          const pages = context.pages();

          if (pages.length > 0) {
            page = pages[0];
            console.log('✅ Reconectado a una pestaña existente');
            console.log(`   URL: ${page.url()}`);

            // Actualizar la referencia en el PlaywrightExecutor
            if (playwrightExecutor) {
              playwrightExecutor.page = page;
            }

            return true;
          } else {
            // No hay páginas, crear una nueva
            page = await context.newPage();
            console.log('✅ Nueva pestaña creada');

            // Actualizar la referencia en el PlaywrightExecutor
            if (playwrightExecutor) {
              playwrightExecutor.page = page;
            }

            return true;
          }
        }
      }

      // Si no es CDP o no hay contextos, crear nueva página
      if (context) {
        page = await context.newPage();
        console.log('✅ Nueva página creada');

        // Actualizar la referencia en el PlaywrightExecutor
        if (playwrightExecutor) {
          playwrightExecutor.page = page;
        }

        return true;
      }
    }

    return true;
  } catch (error) {
    console.error('❌ Error al reconectar página:', error.message);
    return false;
  }
}

// Inicializar Playwright conectando al Chrome del usuario
async function inicializarPlaywright() {
  try {
    console.log('Inicializando Playwright...');
    console.log('🔍 Intentando conectar al Chrome del usuario vía CDP...\n');

    // OPCIÓN 1: Intentar conectar a Chrome con debugging habilitado
    const CDP_PORT = process.env.CDP_PORT || 9222;
    const CDP_URL = `http://localhost:${CDP_PORT}`;

    try {
      // Intentar conectar al Chrome del usuario
      browser = await chromium.connectOverCDP(CDP_URL);

      // Obtener contextos existentes
      const contexts = browser.contexts();

      if (contexts.length > 0) {
        context = contexts[0];
        const pages = context.pages();

        if (pages.length > 0) {
          page = pages[0];
          console.log('✅ Conectado al Chrome del usuario exitosamente!');
          console.log(`   Pestaña actual: ${await page.title()}`);
          console.log(`   URL: ${page.url()}\n`);
        } else {
          // Si no hay páginas, crear una nueva
          page = await context.newPage();
          console.log('✅ Conectado al Chrome del usuario - Nueva pestaña creada\n');
        }
      } else {
        // Si no hay contextos, crear uno
        context = await browser.newContext();
        page = await context.newPage();
        console.log('✅ Conectado al Chrome del usuario - Nuevo contexto creado\n');
      }

      usingCDP = true; // Marcamos que estamos usando CDP

    } catch (cdpError) {
      // Si falla la conexión CDP, avisar al usuario y usar modo separado
      console.error('⚠️  No se pudo conectar al Chrome del usuario vía CDP');
      console.error(`   Error: ${cdpError.message}\n`);

      console.log('📝 Para conectar al Chrome del usuario:');
      console.log('   1. Cierra TODAS las ventanas de Chrome');
      console.log('   2. Abre Chrome con debugging:');
      console.log('      Windows:');
      console.log('        "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --remote-debugging-port=9222');
      console.log('      Mac:');
      console.log('        /Applications/Google\\ Chrome.app/Contents/MacOS/Google\\ Chrome --remote-debugging-port=9222');
      console.log('   3. Reinicia este servidor\n');

      console.log('🔄 Usando modo SEPARADO (Chromium independiente)...\n');

      // OPCIÓN 2: Abrir Chromium separado (modo actual)
      browser = await chromium.launch({
        headless: false,
        args: ['--disable-blink-features=AutomationControlled']
      });

      context = await browser.newContext();
      page = await context.newPage();

      console.log('✅ Chromium separado inicializado');
      console.log('   ⚠️  Nota: Este es un navegador separado, no tu Chrome actual\n');
    }

    // Inicializar servicios de IA después de Playwright
    await inicializarServiciosIA();

    console.log('✓ Playwright inicializado correctamente');
    return true;

  } catch (error) {
    console.error('\n' + '='.repeat(70));
    console.error('✗ ERROR AL INICIALIZAR PLAYWRIGHT');
    console.error('='.repeat(70));

    if (error.message.includes("Executable doesn't exist")) {
      console.error('\n🔴 Los navegadores de Playwright no están instalados.');
      console.error('\n📝 SOLUCIÓN: Ejecuta el siguiente comando:');
      console.error('   npm run install-browsers');
      console.error('   o');
      console.error('   npx playwright install chromium');
    } else {
      console.error('\nError:', error.message);
    }

    console.error('\n' + '='.repeat(70));
    console.error('⚠️  El servidor continuará ejecutándose, pero los comandos fallarán.');
    console.error('='.repeat(70) + '\n');
    return false;
  }
}

// Inicializar servicios de IA
async function inicializarServiciosIA() {
  try {
    // Verificar API key
    if (!process.env.GEMINI_API_KEY) {
      console.error('\n' + '⚠️'.repeat(25));
      console.error('⚠️  GEMINI_API_KEY no configurada en .env');
      console.error('⚠️  El sistema usará interpretación básica (fallback)');
      console.error('⚠️  Para habilitar IA:');
      console.error('⚠️    1. Crea archivo .env en servidor/');
      console.error('⚠️    2. Agrega: GEMINI_API_KEY=tu_api_key');
      console.error('⚠️'.repeat(25) + '\n');
      return;
    }

    console.log('Inicializando servicios de IA...');

    // Inicializar Gemini
    const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
    geminiService = new GeminiService(process.env.GEMINI_API_KEY, model);

    // Inicializar NLP Processor
    nlpProcessor = new NLPProcessor(geminiService);

    // Inicializar Playwright Executor con Gemini
    playwrightExecutor = new PlaywrightExecutor(page, geminiService);

    console.log('✓ Servicios de IA inicializados correctamente');
    console.log(`  Modelo: ${model}`);
  } catch (error) {
    console.error('✗ Error inicializando servicios de IA:', error.message);
    console.error('  El sistema continuará con interpretación básica');
  }
}

// Verificar token
function verificarToken(token) {
  return token === TOKEN;
}

// Ejecutar comando
async function ejecutarComando(comando, parametros) {
  if (!page) {
    throw new Error('Playwright no está inicializado');
  }

  // Verificar y reconectar la página si fue cerrada
  const reconectado = await verificarYReconectarPagina();
  if (!reconectado) {
    throw new Error('No se pudo reconectar a la página. Reinicia el servidor.');
  }

  switch (comando) {
    case 'navigate':
      await page.goto(parametros.url, { waitUntil: 'networkidle' });
      return { success: true, mensaje: `Navegado a ${parametros.url}` };

    case 'click':
      await page.click(parametros.selector);
      return { success: true, mensaje: `Click en ${parametros.selector}` };

    case 'fill':
      await page.fill(parametros.selector, parametros.text);
      return { success: true, mensaje: `Rellenado ${parametros.selector}` };

    case 'wait':
      await page.waitForSelector(parametros.selector, { timeout: 10000 });
      return { success: true, mensaje: `Elemento encontrado: ${parametros.selector}` };

    case 'extract':
      const elementos = await page.$$eval(parametros.selector, els =>
        els.map(el => ({
          text: el.textContent?.trim(),
          html: el.outerHTML.substring(0, 200),
          classes: el.className
        }))
      );
      return { success: true, elementos };

    case 'get_text':
      const text = await page.textContent(parametros.selector);
      return { success: true, text };

    case 'screenshot':
      const imagePath = './screenshot.png';
      await page.screenshot({ path: imagePath });
      return { success: true, path: imagePath };

    case 'get_url':
      const url = page.url();
      return { success: true, url };

    case 'get_title':
      const title = await page.title();
      return { success: true, title };

    case 'execute_script':
      const resultado = await page.evaluate((script) => eval(script), parametros.script);
      return { success: true, resultado };

    case 'scroll':
      await page.evaluate((pixels) => window.scrollBy(0, pixels), parametros.pixels);
      return { success: true, mensaje: `Scroll de ${parametros.pixels}px` };

    default:
      throw new Error(`Comando desconocido: ${comando}`);
  }
}

// WebSocket conexión
wss.on('connection', (ws) => {
  console.log('✓ Cliente WebSocket conectado');

  ws.on('message', async (mensaje) => {
    try {
      const { token, comando, parametros, contexto } = JSON.parse(mensaje);

      // Verificar autenticación
      if (!verificarToken(token)) {
        ws.send(JSON.stringify({
          status: 'error',
          error: 'Token inválido'
        }));
        return;
      }

      // NUEVO: Si hay NLP disponible y es comando en lenguaje natural
      if (nlpProcessor && playwrightExecutor && comando && typeof comando === 'string' && !parametros) {
        console.log('\n🤖 Usando NLP para interpretar comando...');

        ws.send(JSON.stringify({
          status: 'procesando',
          mensaje: `Interpretando: "${comando}"`
        }));

        try {
          // NUEVO: Cambiar a la pestaña correcta basado en el contexto
          await cambiarAPestanaCorrecta(contexto);

          // Interpretar comando con NLP
          const interpretation = await nlpProcessor.interpret(comando, contexto || {});

          if (interpretation.error) {
            ws.send(JSON.stringify({
              status: 'error',
              error: interpretation.error
            }));
            return;
          }

          if (!interpretation.actions || interpretation.actions.length === 0) {
            ws.send(JSON.stringify({
              status: 'error',
              error: 'No se pudo interpretar el comando'
            }));
            return;
          }

          // Ejecutar cada acción interpretada
          const results = [];
          for (let i = 0; i < interpretation.actions.length; i++) {
            const action = interpretation.actions[i];

            ws.send(JSON.stringify({
              status: 'procesando',
              mensaje: `Ejecutando acción ${i + 1}/${interpretation.actions.length}: ${action.type}`
            }));

            const result = await playwrightExecutor.execute(action);
            results.push(result);

            // Si alguna acción falla, detener
            if (!result.success) {
              ws.send(JSON.stringify({
                status: 'error',
                error: result.error,
                completedActions: results.length
              }));
              return;
            }
          }

          // Todas las acciones completadas
          ws.send(JSON.stringify({
            status: 'completo',
            resultado: {
              success: true,
              actionsCount: results.length,
              actions: results
            }
          }));

        } catch (error) {
          console.error('Error en NLP/Executor:', error);

          // Manejo especial para errores de página cerrada
          if (error.message.includes('Target page, context or browser has been closed')) {
            ws.send(JSON.stringify({
              status: 'error',
              error: 'La pestaña fue cerrada. Se reconectará en el próximo comando.'
            }));
          } else {
            ws.send(JSON.stringify({
              status: 'error',
              error: error.message
            }));
          }
        }
      }
      // EXISTENTE: Ejecución directa con comandos antiguos
      else {
        ws.send(JSON.stringify({
          status: 'procesando',
          mensaje: `Ejecutando: ${comando}`
        }));

        const resultado = await ejecutarComando(comando, parametros);

        ws.send(JSON.stringify({
          status: 'completo',
          resultado
        }));
      }

    } catch (error) {
      console.error('Error:', error);

      // Manejo especial para errores de página cerrada
      if (error.message.includes('Target page, context or browser has been closed')) {
        ws.send(JSON.stringify({
          status: 'error',
          error: 'La pestaña fue cerrada. Se reconectará en el próximo comando.'
        }));
      } else {
        ws.send(JSON.stringify({
          status: 'error',
          error: error.message
        }));
      }
    }
  });

  ws.on('close', () => {
    console.log('✗ Cliente WebSocket desconectado');
  });
});

// Health check HTTP
app.get('/health', (req, res) => {
  res.json({ status: 'ok', servidor: 'MCP con Playwright' });
});

// Iniciar servidor
inicializarPlaywright().then(() => {
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`\n🚀 Servidor escuchando en ws://localhost:${PORT}`);
    console.log(`📝 Guarda el TOKEN en la extensión\n`);
  });
});

// Limpieza al cerrar
process.on('SIGINT', async () => {
  console.log('\nCerrando servidor...');
  if (browser) {
    await browser.close();
  }
  process.exit(0);
});
