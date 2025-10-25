const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');
const { chromium } = require('playwright');
const crypto = require('crypto');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(express.json());
app.use(cors({
  origin: 'http://localhost',
  credentials: true
}));

// Configuración
const PORT = 3000;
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

// Inicializar Playwright
async function inicializarPlaywright() {
  try {
    console.log('Inicializando Playwright...');
    browser = await chromium.launch({
      headless: false, // Mostrar navegador
      args: ['--disable-blink-features=AutomationControlled']
    });

    context = await browser.newContext();
    page = await context.newPage();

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

// Verificar token
function verificarToken(token) {
  return token === TOKEN;
}

// Ejecutar comando
async function ejecutarComando(comando, parametros) {
  if (!page) {
    throw new Error('Playwright no está inicializado');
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
      const { token, comando, parametros } = JSON.parse(mensaje);

      // Verificar autenticación
      if (!verificarToken(token)) {
        ws.send(JSON.stringify({
          status: 'error',
          error: 'Token inválido'
        }));
        return;
      }

      // Enviar "procesando"
      ws.send(JSON.stringify({
        status: 'procesando',
        mensaje: `Ejecutando: ${comando}`
      }));

      // Ejecutar comando
      const resultado = await ejecutarComando(comando, parametros);

      // Enviar resultado
      ws.send(JSON.stringify({
        status: 'completo',
        resultado
      }));

    } catch (error) {
      console.error('Error:', error);
      ws.send(JSON.stringify({
        status: 'error',
        error: error.message
      }));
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
