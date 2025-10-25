class NLPProcessor {
  constructor(geminiService) {
    this.gemini = geminiService;
  }

  async interpret(comando, contexto = {}) {
    try {
      console.log(`\n${'='.repeat(60)}`);
      console.log(`📝 Interpretando comando: "${comando}"`);
      console.log(`📍 Contexto: ${contexto.url || 'N/A'}`);
      console.log('='.repeat(60));

      const result = await this.gemini.processCommand(comando, contexto);

      console.log(`✅ Interpretación completada:`);
      console.log(JSON.stringify(result, null, 2));
      console.log('='.repeat(60) + '\n');

      // Validar resultado
      if (!result.actions || !Array.isArray(result.actions)) {
        throw new Error('Respuesta de Gemini inválida: falta campo "actions"');
      }

      // Validar cada acción
      for (const action of result.actions) {
        if (!action.type) {
          throw new Error('Acción sin campo "type"');
        }
        if (!action.params) {
          action.params = {};
        }
        if (action.confidence === undefined) {
          action.confidence = 0.5;
        }
      }

      return result;
    } catch (error) {
      console.error('❌ Error en NLP:', error.message);

      // Fallback a interpretación simple
      console.log('⚠️ Usando interpretación fallback...');
      return this.fallbackInterpretation(comando, contexto);
    }
  }

  fallbackInterpretation(comando, contexto) {
    const lower = comando.toLowerCase().trim();
    const actions = [];

    // Navegación
    if (lower.includes('navega') || lower.includes('ir a') || lower.includes('abre')) {
      const url = this.extractURL(comando);
      if (url) {
        actions.push({
          type: 'navigate',
          params: { url },
          confidence: 0.7
        });
      }
    }

    // Scroll
    else if (lower.includes('scroll')) {
      let pixels = 500;

      if (lower.includes('arriba') || lower.includes('sube')) {
        pixels = -500;
      } else if (lower.includes('abajo') || lower.includes('baja')) {
        pixels = 500;
      }

      if (lower.includes('mucho') || lower.includes('bastante')) {
        pixels *= 2;
      }

      actions.push({
        type: 'scroll',
        params: { pixels },
        confidence: 0.9
      });
    }

    // Título
    else if (lower.includes('título')) {
      actions.push({
        type: 'get_title',
        params: {},
        confidence: 0.95
      });
    }

    // URL
    else if (lower.includes('url') || lower.includes('dirección')) {
      actions.push({
        type: 'get_url',
        params: {},
        confidence: 0.95
      });
    }

    // Atrás
    else if (lower.includes('atrás') || lower.includes('vuelve')) {
      actions.push({
        type: 'go_back',
        params: {},
        confidence: 0.9
      });
    }

    // Recargar
    else if (lower.includes('recarga') || lower.includes('actualiza')) {
      actions.push({
        type: 'reload',
        params: {},
        confidence: 0.9
      });
    }

    // Click genérico
    else if (lower.includes('click') || lower.includes('haz clic') || lower.includes('presiona')) {
      actions.push({
        type: 'click',
        params: {
          selector_desc: 'elemento clickeable'
        },
        confidence: 0.3
      });
    }

    // Buscar/Escribir
    else if (lower.includes('busca') || lower.includes('escribe')) {
      // Intentar extraer texto a buscar
      const text = this.extractSearchText(comando);
      if (text) {
        actions.push({
          type: 'fill_and_submit',
          params: {
            selector_desc: 'campo de búsqueda',
            text
          },
          confidence: 0.6
        });
      }
    }

    if (actions.length === 0) {
      return {
        actions: [],
        error: 'No se pudo interpretar el comando. Intenta ser más específico.'
      };
    }

    return { actions };
  }

  extractURL(comando) {
    // Patrones comunes de sitios web
    const urlPatterns = {
      'amazon': 'https://amazon.com',
      'youtube': 'https://youtube.com',
      'google': 'https://google.com',
      'facebook': 'https://facebook.com',
      'twitter': 'https://twitter.com',
      'instagram': 'https://instagram.com',
      'wikipedia': 'https://wikipedia.org',
      'reddit': 'https://reddit.com',
      'github': 'https://github.com',
      'linkedin': 'https://linkedin.com',
      'netflix': 'https://netflix.com',
      'mercadolibre': 'https://mercadolibre.com',
      'ebay': 'https://ebay.com',
    };

    const lower = comando.toLowerCase();

    // Buscar en patrones
    for (const [keyword, url] of Object.entries(urlPatterns)) {
      if (lower.includes(keyword)) {
        return url;
      }
    }

    // Intentar extraer URL directa
    const urlMatch = comando.match(/https?:\/\/[^\s]+/);
    if (urlMatch) {
      return urlMatch[0];
    }

    // Intentar extraer dominio (example.com)
    const domainMatch = comando.match(/([a-z0-9-]+\.(com|org|net|io|es|mx))/i);
    if (domainMatch) {
      return `https://${domainMatch[0]}`;
    }

    return null;
  }

  extractSearchText(comando) {
    const lower = comando.toLowerCase();

    // Patrones de búsqueda
    const patterns = [
      /busca\s+['""](.+?)['"]/i,
      /busca\s+(.+)/i,
      /escribe\s+['""](.+?)['"]/i,
      /escribe\s+(.+)/i,
    ];

    for (const pattern of patterns) {
      const match = comando.match(pattern);
      if (match && match[1]) {
        return match[1].trim();
      }
    }

    return null;
  }
}

module.exports = NLPProcessor;
