const { GoogleGenerativeAI } = require('@google/generative-ai');

class GeminiService {
  constructor(apiKey, model = 'gemini-2.0-flash') {
    this.client = new GoogleGenerativeAI(apiKey);
    this.model = model;
    this.cache = new Map();
    console.log(`✅ Gemini Service inicializado con modelo: ${model}`);
  }

  async processCommand(comando, contexto = {}) {
    // Verificar caché
    const cacheKey = `${comando}_${contexto.url || ''}`;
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

      console.log('📝 Respuesta de Gemini:');
      console.log(text);

      // Limpiar y parsear JSON
      const cleaned = text
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();

      const parsed = JSON.parse(cleaned);

      // Guardar en caché
      this.cache.set(cacheKey, parsed);

      // Limpiar caché si es muy grande
      if (this.cache.size > 100) {
        const firstKey = this.cache.keys().next().value;
        this.cache.delete(firstKey);
      }

      return parsed;
    } catch (error) {
      console.error('❌ Error en Gemini:', error.message);
      throw error;
    }
  }

  buildPrompt(comando, contexto) {
    return `
Eres un asistente que interpreta comandos de voz para automatización web con Playwright.

CONTEXTO DE LA PÁGINA ACTUAL:
- URL: ${contexto.url || 'no disponible'}
- Título: ${contexto.title || 'no disponible'}

COMANDO DEL USUARIO: "${comando}"

INSTRUCCIONES:
1. Identifica qué acciones quiere hacer el usuario
2. Para navegación: infiere la URL completa
   - "Amazon" → "https://amazon.com"
   - "YouTube" → "https://youtube.com"
   - "Google" → "https://google.com"
3. Para clicks: describe el elemento a buscar en lenguaje natural
4. Para búsquedas/inputs: identifica el texto a escribir
5. Si son múltiples acciones en secuencia, devuelve un array ordenado

TIPOS DE ACCIONES DISPONIBLES:
- navigate: ir a una URL
- click: hacer click en un elemento
- fill: rellenar un input con texto
- fill_and_submit: rellenar y presionar Enter
- extract: extraer información de elementos
- scroll: desplazar la página (pixels positivos=abajo, negativos=arriba)
- wait: esperar a que aparezca un elemento
- get_title: obtener título de la página
- get_url: obtener URL actual

RETORNA SOLO JSON con este formato exacto:
{
  "actions": [
    {
      "type": "navigate",
      "params": {
        "url": "https://example.com"
      },
      "confidence": 0.95
    }
  ]
}

EJEMPLOS:

Comando: "Navega a Amazon"
Respuesta:
{
  "actions": [{
    "type": "navigate",
    "params": { "url": "https://amazon.com" },
    "confidence": 0.99
  }]
}

Comando: "Busca laptops"
Respuesta:
{
  "actions": [{
    "type": "fill_and_submit",
    "params": {
      "selector_desc": "campo de búsqueda o input de búsqueda",
      "text": "laptops"
    },
    "confidence": 0.95
  }]
}

Comando: "Haz click en el botón de comprar"
Respuesta:
{
  "actions": [{
    "type": "click",
    "params": {
      "selector_desc": "botón que contiene el texto 'comprar' o 'añadir al carrito'"
    },
    "confidence": 0.90
  }]
}

Comando: "Navega a Amazon y busca laptops"
Respuesta:
{
  "actions": [
    {
      "type": "navigate",
      "params": { "url": "https://amazon.com" },
      "confidence": 0.99
    },
    {
      "type": "fill_and_submit",
      "params": {
        "selector_desc": "campo de búsqueda",
        "text": "laptops"
      },
      "confidence": 0.95
    }
  ]
}

Comando: "Scroll hacia abajo"
Respuesta:
{
  "actions": [{
    "type": "scroll",
    "params": { "pixels": 500 },
    "confidence": 0.99
  }]
}

Comando: "Muéstrame el título"
Respuesta:
{
  "actions": [{
    "type": "get_title",
    "params": {},
    "confidence": 0.99
  }]
}

IMPORTANTE:
- NO agregues explicaciones fuera del JSON
- NO uses comillas simples, solo dobles
- SIEMPRE incluye el campo "confidence" entre 0 y 1
- Para descripciones de selectores, sé específico pero natural
`;
  }

  async findSelector(descripcion, pageContext) {
    const prompt = `
Eres un experto en selectores CSS para Playwright.

DESCRIPCIÓN DEL ELEMENTO: "${descripcion}"

CONTEXTO DE LA PÁGINA (primeros elementos):
${JSON.stringify(pageContext, null, 2).substring(0, 3000)}

INSTRUCCIONES:
1. Analiza la descripción y el contexto
2. Genera el selector CSS más específico y robusto
3. Preferir selectores por atributos (id, name, aria-label) sobre clases
4. Usar text= para búsqueda por texto si es apropiado

EJEMPLOS:
- "campo de búsqueda" → input[name="q"], input[type="search"], o input[aria-label*="search"]
- "botón de comprar" → button:has-text("Comprar"), button[aria-label*="comprar"]
- "primer enlace" → a:first-of-type
- "input de email" → input[type="email"], input[name="email"]

RETORNA SOLO el selector CSS, sin explicaciones.

Selector CSS:`;

    try {
      const model = this.client.getGenerativeModel({ model: this.model });
      const result = await model.generateContent(prompt);
      const response = result.response;
      const selector = response.text().trim().replace(/```/g, '');

      console.log(`🎯 Selector encontrado por Gemini: ${selector}`);
      return selector;
    } catch (error) {
      console.error('❌ Error encontrando selector:', error.message);
      return null;
    }
  }
}

module.exports = GeminiService;
