# 🗺️ ROADMAP - Navegador por Voz con Gemini AI + Playwright

## ✅ Modelo Confirmado: `gemini-2.0-flash`

Después de probar tu API key, el modelo que funciona es:
- **`gemini-2.0-flash`** - Rápido, eficiente y con cuota disponible ✅

---

## 🏗️ Arquitectura con Playwright (Versión Híbrida)

```
┌─────────────────────────────────────────────────────────────────┐
│                      USUARIO                                     │
│                   (Comando de Voz)                               │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│               EXTENSIÓN CHROME                                   │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  popup.js                                                        │
│  - Web Speech API (reconocimiento de voz)                        │
│  - Envía comando crudo al servidor                               │
│                                                                  │
│  content.js                                                      │
│  - Extrae contexto de la página actual                           │
│  - Elementos clickeables, inputs, URL, título                    │
│                                                                  │
└──────────────────┬──────────────────────────────────────────────┘
                   │ WebSocket
                   │ { comando: "navega a amazon", contexto: {...} }
                   │
                   ▼
┌─────────────────────────────────────────────────────────────────┐
│               SERVIDOR MCP (Node.js)                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  server.js                                                       │
│  - Recibe comando crudo + contexto                               │
│  - Coordina NLP → Playwright                                     │
│                                                                  │
│  ┌────────────────────────────────────────┐                      │
│  │   MÓDULO NLP (Gemini AI)              │                      │
│  ├────────────────────────────────────────┤                      │
│  │  gemini-service.js                    │                      │
│  │  - Cliente Gemini API                 │                      │
│  │  - Modelo: gemini-2.0-flash           │                      │
│  │                                        │                      │
│  │  nlp-processor.js                     │                      │
│  │  - Interpreta lenguaje natural        │                      │
│  │  - "navega a amazon" →                │                      │
│  │    {action: 'navigate',               │                      │
│  │     url: 'https://amazon.com'}        │                      │
│  └────────────────────────────────────────┘                      │
│                  │                                               │
│                  ▼                                               │
│  ┌────────────────────────────────────────┐                      │
│  │   MÓDULO PLAYWRIGHT                   │                      │
│  ├────────────────────────────────────────┤                      │
│  │  playwright-executor.js               │                      │
│  │  - Ejecuta acciones en Playwright     │                      │
│  │  - page.goto(url)                     │                      │
│  │  - page.click(selector)               │                      │
│  │  - page.fill(selector, text)          │                      │
│  │                                        │                      │
│  │  selector-finder.js                   │                      │
│  │  - Gemini ayuda a encontrar selectores│                      │
│  │  - "botón de comprar" →               │                      │
│  │    'button[aria-label="Comprar"]'     │                      │
│  └────────────────────────────────────────┘                      │
│                                                                  │
│  ┌────────────────────────────────────────┐                      │
│  │   MÓDULO CONTEXTO                    │                      │
│  ├────────────────────────────────────────┤                      │
│  │  context-manager.js                   │                      │
│  │  - Historial de comandos              │                      │
│  │  - Referencias ("haz click ahí")      │                      │
│  └────────────────────────────────────────┘                      │
│                                                                  │
│  ┌────────────────────────────────────────┐                      │
│  │   MÓDULO ERRORES                     │                      │
│  ├────────────────────────────────────────┤                      │
│  │  retry-handler.js                     │                      │
│  │  - Reintentos automáticos             │                      │
│  │  - Estrategias alternativas           │                      │
│  └────────────────────────────────────────┘                      │
│                                                                  │
└──────────────────┬──────────────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────────────┐
│            PLAYWRIGHT (Chromium)                                 │
├─────────────────────────────────────────────────────────────────┤
│  - Navegador real automatizado                                   │
│  - Ejecuta acciones complejas                                    │
│  - Mantiene sesión                                               │
└─────────────────────────────────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────────────┐
│            GOOGLE GEMINI API                                     │
├─────────────────────────────────────────────────────────────────┤
│  Modelo: gemini-2.0-flash                                        │
│  - Procesa lenguaje natural                                      │
│  - Encuentra selectores inteligentes                             │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🔄 Flujo de un Comando

### Ejemplo: "Navega a Amazon y busca laptops"

```
1. USUARIO dice: "Navega a Amazon y busca laptops"
   │
   ▼
2. Web Speech API
   - Transcribe: "Navega a Amazon y busca laptops"
   │
   ▼
3. Extensión → WebSocket → Servidor
   │
   ▼
4. nlp-processor.js + Gemini AI (gemini-2.0-flash)
   - Analiza comando
   - Identifica 2 acciones:
     [
       { action: 'navigate', url: 'https://amazon.com' },
       { action: 'fill_and_submit', selector_desc: 'campo de búsqueda', text: 'laptops' }
     ]
   │
   ▼
5. selector-finder.js (si necesita selector)
   - Gemini ayuda: "campo de búsqueda" → 'input[name="field-keywords"]'
   │
   ▼
6. playwright-executor.js
   ACCIÓN 1:
   - await page.goto('https://amazon.com')
   - await page.waitForLoadState('networkidle')
   │
   ▼
   ACCIÓN 2:
   - const selector = 'input[name="field-keywords"]'
   - await page.fill(selector, 'laptops')
   - await page.press(selector, 'Enter')
   │
   ▼
7. Servidor → WebSocket → Extensión
   - Retorna: { success: true, message: "2 acciones completadas" }
   │
   ▼
8. RESULTADO
   - Playwright muestra Amazon con resultados de "laptops"
   - Usuario ve feedback en el popup de la extensión
```

---

## 📁 Estructura de Archivos a Crear

### Servidor (8 archivos nuevos):

```
servidor/
├── gemini-service.js         [NUEVO] - Cliente Gemini AI (gemini-2.0-flash)
├── nlp-processor.js           [NUEVO] - Interpreta comandos con Gemini
├── playwright-executor.js     [NUEVO] - Ejecuta acciones en Playwright
├── selector-finder.js         [NUEVO] - Encuentra selectores con Gemini
├── context-manager.js         [NUEVO] - Gestión de contexto/historial
├── retry-handler.js           [NUEVO] - Reintentos y fallbacks
├── error-logger.js            [NUEVO] - Logging avanzado
├── .env                       [NUEVO] - API key de Gemini
├── .env.example               [NUEVO] - Template de configuración
└── server.js                  [MODIFICAR] - Integrar nuevos módulos
```

### Extensión (1 archivo a modificar):

```
extension/
├── content.js                 [MODIFICAR] - Extraer más contexto de página
└── popup.js                   [MODIFICAR] - Enviar contexto al servidor
```

---

## 📋 Fase 1: Base NLP con Gemini

### Archivos a Crear:

#### 1. `servidor/gemini-service.js`

```javascript
const { GoogleGenerativeAI } = require('@google/generative-ai');

class GeminiService {
  constructor(apiKey, model = 'gemini-2.0-flash') {
    this.client = new GoogleGenerativeAI(apiKey);
    this.model = model;
    this.cache = new Map();
  }

  async processCommand(comando, contexto = {}) {
    // Verificar caché
    const cacheKey = `${comando}_${JSON.stringify(contexto)}`;
    if (this.cache.has(cacheKey)) {
      console.log('✅ Usando respuesta en caché');
      return this.cache.get(cacheKey);
    }

    const prompt = this.buildPrompt(comando, contexto);

    try {
      const model = this.client.getGenerativeModel({ model: this.model });
      const result = await model.generateContent(prompt);
      const response = result.response;
      const text = response.text();

      // Limpiar y parsear JSON
      const cleaned = text
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();

      const parsed = JSON.parse(cleaned);

      // Guardar en caché
      this.cache.set(cacheKey, parsed);

      return parsed;
    } catch (error) {
      console.error('Error en Gemini:', error.message);
      throw error;
    }
  }

  buildPrompt(comando, contexto) {
    return `
Eres un asistente que interpreta comandos de voz para automatización web con Playwright.

CONTEXTO DE LA PÁGINA ACTUAL:
- URL: ${contexto.url || 'no disponible'}
- Título: ${contexto.title || 'no disponible'}

COMANDO: "${comando}"

INSTRUCCIONES:
1. Identifica qué acciones quiere hacer el usuario
2. Para navegación: infiere la URL completa
   - "Amazon" → "https://amazon.com"
   - "YouTube" → "https://youtube.com"
3. Para clicks: describe el elemento a buscar
4. Para búsquedas: identifica el texto a buscar
5. Si son múltiples acciones, devuelve un array

RETORNA SOLO JSON con este formato:
{
  "actions": [
    {
      "type": "navigate|click|fill|extract|scroll|wait",
      "params": {
        "url": "...",           // para navigate
        "selector_desc": "...", // descripción humana del elemento
        "text": "...",          // para fill
        "pixels": 500           // para scroll
      },
      "confidence": 0.95
    }
  ]
}

EJEMPLOS:
- "Navega a Amazon" → { "actions": [{ "type": "navigate", "params": { "url": "https://amazon.com" }, "confidence": 0.99 }] }
- "Busca laptops" → { "actions": [{ "type": "fill", "params": { "selector_desc": "campo de búsqueda", "text": "laptops" }, "confidence": 0.95 }] }
- "Haz click en el botón de comprar" → { "actions": [{ "type": "click", "params": { "selector_desc": "botón que contiene el texto 'comprar' o 'añadir al carrito'" }, "confidence": 0.90 }] }
- "Navega a Amazon y busca laptops" → { "actions": [{ "type": "navigate", ... }, { "type": "fill", ... }] }

No agregues explicaciones fuera del JSON.
`;
  }

  async findSelector(descripcion, pageContext) {
    const prompt = `
Basándote en esta descripción: "${descripcion}"

Y en este contexto de la página:
${JSON.stringify(pageContext, null, 2)}

RETORNA SOLO el selector CSS más apropiado. Ejemplos:
- "campo de búsqueda" → input[type="search"]
- "botón de comprar" → button:has-text("Comprar")
- "primer enlace" → a:first-of-type

Selector CSS:`;

    try {
      const model = this.client.getGenerativeModel({ model: this.model });
      const result = await model.generateContent(prompt);
      const response = result.response;
      const selector = response.text().trim();

      return selector;
    } catch (error) {
      console.error('Error encontrando selector:', error.message);
      return null;
    }
  }
}

module.exports = GeminiService;
```

#### 2. `servidor/nlp-processor.js`

```javascript
class NLPProcessor {
  constructor(geminiService) {
    this.gemini = geminiService;
  }

  async interpret(comando, contexto = {}) {
    try {
      console.log(`📝 Interpretando: "${comando}"`);

      const result = await this.gemini.processCommand(comando, contexto);

      console.log(`✅ Interpretación:`);
      console.log(JSON.stringify(result, null, 2));

      return result;
    } catch (error) {
      console.error('❌ Error en NLP:', error.message);

      // Fallback a interpretación simple
      return this.fallbackInterpretation(comando);
    }
  }

  fallbackInterpretation(comando) {
    console.log('⚠️ Usando interpretación fallback');

    const lower = comando.toLowerCase();

    // Navegación simple
    if (lower.includes('navega') || lower.includes('ir a')) {
      const url = this.extractURL(comando);
      if (url) {
        return {
          actions: [{
            type: 'navigate',
            params: { url },
            confidence: 0.5
          }]
        };
      }
    }

    // Scroll
    if (lower.includes('scroll')) {
      const direction = lower.includes('arriba') ? -500 : 500;
      return {
        actions: [{
          type: 'scroll',
          params: { pixels: direction },
          confidence: 0.8
        }]
      };
    }

    // Título
    if (lower.includes('título')) {
      return {
        actions: [{
          type: 'get_title',
          params: {},
          confidence: 0.9
        }]
      };
    }

    return {
      actions: [],
      error: 'No se pudo interpretar el comando'
    };
  }

  extractURL(comando) {
    const urlPatterns = {
      'amazon': 'https://amazon.com',
      'youtube': 'https://youtube.com',
      'google': 'https://google.com',
      'facebook': 'https://facebook.com',
      'twitter': 'https://twitter.com',
      'instagram': 'https://instagram.com',
    };

    for (const [keyword, url] of Object.entries(urlPatterns)) {
      if (comando.toLowerCase().includes(keyword)) {
        return url;
      }
    }

    return null;
  }
}

module.exports = NLPProcessor;
```

#### 3. `servidor/playwright-executor.js`

```javascript
class PlaywrightExecutor {
  constructor(page, geminiService) {
    this.page = page;
    this.gemini = geminiService;
  }

  async execute(action) {
    const { type, params } = action;

    try {
      console.log(`🎬 Ejecutando: ${type}`);

      switch (type) {
        case 'navigate':
          return await this.navigate(params.url);

        case 'click':
          return await this.click(params.selector_desc);

        case 'fill':
          return await this.fill(params.selector_desc, params.text);

        case 'extract':
          return await this.extract(params.selector_desc);

        case 'scroll':
          return await this.scroll(params.pixels);

        case 'get_title':
          return await this.getTitle();

        case 'get_url':
          return await this.getURL();

        default:
          throw new Error(`Acción desconocida: ${type}`);
      }
    } catch (error) {
      console.error(`❌ Error en ${type}:`, error.message);
      throw error;
    }
  }

  async navigate(url) {
    await this.page.goto(url, { waitUntil: 'networkidle' });
    return { success: true, message: `Navegado a ${url}` };
  }

  async click(descripcion) {
    // Intentar múltiples estrategias
    const selector = await this.findElement(descripcion);

    await this.page.click(selector);
    return { success: true, message: `Click en ${descripcion}` };
  }

  async fill(descripcion, text) {
    const selector = await this.findElement(descripcion);

    await this.page.fill(selector, text);
    return { success: true, message: `Rellenado ${descripcion} con "${text}"` };
  }

  async extract(descripcion) {
    const selector = await this.findElement(descripcion);

    const elementos = await this.page.$$eval(selector, els =>
      els.map(el => ({
        text: el.textContent?.trim(),
        html: el.outerHTML.substring(0, 200)
      }))
    );

    return { success: true, elementos };
  }

  async scroll(pixels) {
    await this.page.evaluate((px) => window.scrollBy(0, px), pixels);
    return { success: true, message: `Scroll de ${pixels}px` };
  }

  async getTitle() {
    const title = await this.page.title();
    return { success: true, title };
  }

  async getURL() {
    const url = this.page.url();
    return { success: true, url };
  }

  async findElement(descripcion) {
    // Estrategia 1: Buscar por texto visible (Playwright nativo)
    try {
      await this.page.getByText(descripcion).first().waitFor({ timeout: 2000 });
      return `text=${descripcion}`;
    } catch {}

    // Estrategia 2: Buscar por rol
    try {
      await this.page.getByRole('button', { name: new RegExp(descripcion, 'i') }).first().waitFor({ timeout: 2000 });
      return `button:has-text("${descripcion}")`;
    } catch {}

    // Estrategia 3: Usar Gemini para encontrar selector
    console.log('🤖 Usando Gemini para encontrar selector...');

    const pageContent = await this.page.content();
    const selector = await this.gemini.findSelector(descripcion, { html: pageContent.substring(0, 5000) });

    if (selector) {
      return selector;
    }

    throw new Error(`No se pudo encontrar elemento: ${descripcion}`);
  }
}

module.exports = PlaywrightExecutor;
```

#### 4. `servidor/.env.example`

```env
# Google Gemini API
GEMINI_API_KEY=tu_api_key_aquí
GEMINI_MODEL=gemini-2.0-flash

# Servidor MCP
PORT=3000
LOG_LEVEL=debug

# Configuración de caché y reintentos
CACHE_TTL=3600
MAX_RETRIES=3
RETRY_DELAY=1000
```

---

## 📋 Integración con server.js Existente

### Modificar `servidor/server.js`:

```javascript
// Al inicio, después de las importaciones existentes:
const GeminiService = require('./gemini-service');
const NLPProcessor = require('./nlp-processor');
const PlaywrightExecutor = require('./playwright-executor');

// Inicializar servicios (después de inicializar Playwright)
let geminiService = null;
let nlpProcessor = null;
let playwrightExecutor = null;

async function inicializarServicios() {
  try {
    // Gemini
    if (!process.env.GEMINI_API_KEY) {
      console.error('⚠️ GEMINI_API_KEY no configurada. NLP no estará disponible.');
      return;
    }

    geminiService = new GeminiService(process.env.GEMINI_API_KEY);
    nlpProcessor = new NLPProcessor(geminiService);

    console.log('✅ Servicios Gemini inicializados');
  } catch (error) {
    console.error('✗ Error inicializando servicios:', error);
  }
}

// Modificar la función inicializarPlaywright():
async function inicializarPlaywright() {
  try {
    console.log('Inicializando Playwright...');
    browser = await chromium.launch({
      headless: false,
      args: ['--disable-blink-features=AutomationControlled']
    });

    context = await browser.newContext();
    page = await context.newPage();

    // Inicializar executor con Gemini
    if (geminiService) {
      playwrightExecutor = new PlaywrightExecutor(page, geminiService);
    }

    console.log('✓ Playwright inicializado correctamente');
    return true;
  } catch (error) {
    // ... (manejo de errores existente)
  }
}

// Modificar el manejo de mensajes WebSocket:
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

    ws.send(JSON.stringify({
      status: 'procesando',
      mensaje: `Interpretando: ${comando}`
    }));

    // NUEVO: Interpretar con NLP si está disponible
    if (nlpProcessor && comando && !parametros) {
      const interpretation = await nlpProcessor.interpret(comando, contexto);

      // Ejecutar cada acción interpretada
      const results = [];
      for (const action of interpretation.actions) {
        const result = await playwrightExecutor.execute(action);
        results.push(result);
      }

      ws.send(JSON.stringify({
        status: 'completo',
        resultado: {
          success: true,
          actions: results.length,
          details: results
        }
      }));
    } else {
      // EXISTENTE: Ejecución directa (mantener para compatibilidad)
      const resultado = await ejecutarComando(comando, parametros);
      ws.send(JSON.stringify({
        status: 'completo',
        resultado
      }));
    }

  } catch (error) {
    console.error('Error:', error);
    ws.send(JSON.stringify({
      status: 'error',
      error: error.message
    }));
  }
});

// En el inicio del servidor:
inicializarServicios().then(() => {
  inicializarPlaywright().then(() => {
    server.listen(PORT, '127.0.0.1', () => {
      console.log(`\n🚀 Servidor escuchando en ws://localhost:${PORT}`);
      console.log(`📝 Guarda el TOKEN en la extensión\n`);
    });
  });
});
```

---

## ⏱️ Plan de Implementación

### Paso 1: Preparación (10 minutos)
- [x] ✅ Probar API key de Gemini
- [x] ✅ Confirmar modelo: `gemini-2.0-flash`
- [ ] Crear archivo `.env` con API key
- [ ] Instalar dependencia: `npm install dotenv`

### Paso 2: Implementar NLP (1-2 horas)
- [ ] Crear `gemini-service.js`
- [ ] Crear `nlp-processor.js`
- [ ] Probar interpretación de comandos básicos

### Paso 3: Integrar con Playwright (1 hora)
- [ ] Crear `playwright-executor.js`
- [ ] Modificar `server.js` para usar NLP
- [ ] Probar flujo completo: voz → NLP → Playwright

### Paso 4: Selector Inteligente (1 hora)
- [ ] Implementar `findElement()` con Gemini
- [ ] Probar con descripciones complejas

### Paso 5: Extras (opcional)
- [ ] Context manager
- [ ] Retry handler
- [ ] Error logger

---

## 🎯 Comandos que Funcionarán

Después de implementar Fase 1-3:

### Básicos:
- ✅ "Navega a Amazon"
- ✅ "Muéstrame el título de la página"
- ✅ "¿Cuál es la URL actual?"
- ✅ "Scroll abajo"

### Intermedios:
- ✅ "Haz click en el botón de comprar"
- ✅ "Busca laptops" (si hay un campo de búsqueda visible)
- ✅ "Escribe 'hola' en el input"

### Avanzados (con selector inteligente):
- ✅ "Haz click en el primer enlace"
- ✅ "Rellena el campo de email con test@example.com"
- ✅ "Presiona el botón que dice 'Continuar'"

### Compuestos:
- ✅ "Navega a Amazon y busca laptops"
- ✅ "Ve a Google y busca Python"

---

## 💰 Costo

**GRATIS** - Tu API key tiene acceso a `gemini-2.0-flash`:
- Rápido y eficiente
- Límites generosos para uso personal
- Perfect para este proyecto

---

## 🚀 Próximos Pasos INMEDIATOS

1. **Crear archivo `.env`:**
   ```bash
   cd servidor
   # Copiar .env.example a .env
   cp .env.example .env
   # Editar .env y pegar tu GEMINI_API_KEY
   ```

2. **Instalar dependencias:**
   ```bash
   npm install dotenv
   ```

3. **Crear los archivos:**
   - `gemini-service.js`
   - `nlp-processor.js`
   - `playwright-executor.js`

4. **Modificar `server.js`** para integrar

5. **Probar:**
   ```bash
   npm start
   # Decir: "Navega a Amazon"
   ```

¿Quieres que empiece a crear los archivos?
