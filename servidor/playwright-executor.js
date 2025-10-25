class PlaywrightExecutor {
  constructor(page, geminiService) {
    this.page = page;
    this.gemini = geminiService;
  }

  async execute(action) {
    const { type, params } = action;

    try {
      console.log(`\n🎬 Ejecutando acción: ${type}`);
      console.log(`   Parámetros:`, params);

      let result;

      switch (type) {
        case 'navigate':
          result = await this.navigate(params.url);
          break;

        case 'click':
          result = await this.click(params.selector_desc);
          break;

        case 'fill':
          result = await this.fill(params.selector_desc, params.text);
          break;

        case 'fill_and_submit':
          result = await this.fillAndSubmit(params.selector_desc, params.text);
          break;

        case 'extract':
          result = await this.extract(params.selector_desc);
          break;

        case 'scroll':
          result = await this.scroll(params.pixels);
          break;

        case 'wait':
          result = await this.wait(params.selector_desc);
          break;

        case 'get_title':
          result = await this.getTitle();
          break;

        case 'get_url':
          result = await this.getURL();
          break;

        case 'go_back':
          result = await this.goBack();
          break;

        case 'reload':
          result = await this.reload();
          break;

        case 'screenshot':
          result = await this.screenshot();
          break;

        default:
          throw new Error(`Acción desconocida: ${type}`);
      }

      console.log(`✅ Acción completada:`, result.message || result);
      return result;

    } catch (error) {
      console.error(`❌ Error en ${type}:`, error.message);
      return {
        success: false,
        error: error.message,
        action: type
      };
    }
  }

  async navigate(url) {
    console.log(`   🌐 Navegando a: ${url}`);
    await this.page.goto(url, {
      waitUntil: 'networkidle',
      timeout: 30000
    });
    return { success: true, message: `Navegado a ${url}`, url };
  }

  async click(descripcion) {
    console.log(`   👆 Buscando elemento para click: "${descripcion}"`);
    const selector = await this.findElement(descripcion);

    // Esperar a que sea clickeable
    await this.page.waitForSelector(selector, { state: 'visible', timeout: 10000 });

    // Scroll al elemento si es necesario
    await this.page.locator(selector).first().scrollIntoViewIfNeeded();

    // Hacer click
    await this.page.click(selector);

    return { success: true, message: `Click en "${descripcion}"`, selector };
  }

  async fill(descripcion, text) {
    console.log(`   ✍️ Rellenando "${descripcion}" con: "${text}"`);
    const selector = await this.findElement(descripcion);

    await this.page.waitForSelector(selector, { state: 'visible', timeout: 10000 });
    await this.page.fill(selector, text);

    return { success: true, message: `Rellenado "${descripcion}" con "${text}"`, selector };
  }

  async fillAndSubmit(descripcion, text) {
    console.log(`   ✍️➤ Rellenando y enviando "${descripcion}" con: "${text}"`);
    const selector = await this.findElement(descripcion);

    await this.page.waitForSelector(selector, { state: 'visible', timeout: 10000 });
    await this.page.fill(selector, text);

    // Intentar presionar Enter
    try {
      await this.page.press(selector, 'Enter');
    } catch (e) {
      // Si falla, intentar encontrar y click en botón de submit
      try {
        await this.page.click('button[type="submit"]');
      } catch (e2) {
        console.log('   ⚠️ No se pudo enviar el formulario automáticamente');
      }
    }

    return { success: true, message: `Rellenado y enviado "${descripcion}" con "${text}"`, selector };
  }

  async extract(descripcion) {
    console.log(`   📦 Extrayendo elementos: "${descripcion}"`);
    const selector = await this.findElement(descripcion);

    const elementos = await this.page.$$eval(selector, els =>
      els.map(el => ({
        text: el.textContent?.trim(),
        html: el.outerHTML.substring(0, 200),
        href: el.href || null,
        src: el.src || null
      }))
    );

    console.log(`   📊 Encontrados ${elementos.length} elementos`);

    return { success: true, elementos, count: elementos.length };
  }

  async scroll(pixels) {
    console.log(`   📜 Scroll de ${pixels}px`);
    await this.page.evaluate((px) => window.scrollBy(0, px), pixels);

    return { success: true, message: `Scroll de ${pixels}px`, pixels };
  }

  async wait(descripcion) {
    console.log(`   ⏳ Esperando elemento: "${descripcion}"`);
    const selector = await this.findElement(descripcion);

    await this.page.waitForSelector(selector, { state: 'visible', timeout: 30000 });

    return { success: true, message: `Elemento "${descripcion}" encontrado`, selector };
  }

  async getTitle() {
    const title = await this.page.title();
    console.log(`   📄 Título: "${title}"`);
    return { success: true, title };
  }

  async getURL() {
    const url = this.page.url();
    console.log(`   🔗 URL: ${url}`);
    return { success: true, url };
  }

  async goBack() {
    console.log(`   ⬅️ Volviendo atrás`);
    await this.page.goBack({ waitUntil: 'networkidle' });
    return { success: true, message: 'Página anterior' };
  }

  async reload() {
    console.log(`   🔄 Recargando página`);
    await this.page.reload({ waitUntil: 'networkidle' });
    return { success: true, message: 'Página recargada' };
  }

  async screenshot() {
    console.log(`   📸 Capturando screenshot`);
    const path = `./screenshot-${Date.now()}.png`;
    await this.page.screenshot({ path });
    return { success: true, message: 'Screenshot capturado', path };
  }

  async findElement(descripcion) {
    console.log(`   🔍 Buscando selector para: "${descripcion}"`);

    // Estrategia 1: Buscar por texto visible (Playwright nativo)
    try {
      const textSelector = `text=${descripcion}`;
      const element = this.page.locator(textSelector).first();
      await element.waitFor({ timeout: 3000, state: 'visible' });
      console.log(`   ✅ Encontrado por texto: ${textSelector}`);
      return textSelector;
    } catch {}

    // Estrategia 2: Buscar por texto parcial (case insensitive)
    try {
      const textSelector = `text=/.*${descripcion}.*/i`;
      const element = this.page.locator(textSelector).first();
      await element.waitFor({ timeout: 3000, state: 'visible' });
      console.log(`   ✅ Encontrado por texto parcial: ${textSelector}`);
      return textSelector;
    } catch {}

    // Estrategia 3: Buscar por rol y nombre
    try {
      // Intentar con botones
      if (descripcion.toLowerCase().includes('botón') || descripcion.toLowerCase().includes('boton')) {
        const roleSelector = `button`;
        const buttons = await this.page.locator(roleSelector).all();

        for (let i = 0; i < buttons.length; i++) {
          const text = await buttons[i].textContent();
          if (text && text.toLowerCase().includes(descripcion.toLowerCase().replace(/botón|boton/g, '').trim())) {
            console.log(`   ✅ Encontrado botón por contenido: ${roleSelector}:nth-of-type(${i + 1})`);
            return `${roleSelector}:nth-of-type(${i + 1})`;
          }
        }
      }

      // Intentar con inputs/campos
      if (descripcion.toLowerCase().includes('campo') || descripcion.toLowerCase().includes('input') || descripcion.toLowerCase().includes('búsqueda')) {
        const inputTypes = ['input[type="text"]', 'input[type="search"]', 'input:not([type])', 'textarea'];

        for (const inputSelector of inputTypes) {
          try {
            await this.page.waitForSelector(inputSelector, { timeout: 2000 });
            console.log(`   ✅ Encontrado input: ${inputSelector}`);
            return inputSelector;
          } catch {}
        }
      }

      // Intentar con enlaces
      if (descripcion.toLowerCase().includes('enlace') || descripcion.toLowerCase().includes('link')) {
        const linkSelector = 'a';
        console.log(`   ✅ Usando selector de enlace: ${linkSelector}`);
        return linkSelector;
      }
    } catch {}

    // Estrategia 4: Usar Gemini para encontrar selector inteligente
    if (this.gemini) {
      console.log(`   🤖 Usando Gemini para encontrar selector...`);

      try {
        // Obtener contexto de la página
        const pageContext = await this.page.evaluate(() => {
          const elements = [];

          // Botones
          document.querySelectorAll('button').forEach((btn, i) => {
            if (i < 10) {
              elements.push({
                type: 'button',
                text: btn.textContent?.trim().substring(0, 50),
                id: btn.id,
                class: btn.className,
                ariaLabel: btn.getAttribute('aria-label')
              });
            }
          });

          // Inputs
          document.querySelectorAll('input, textarea').forEach((input, i) => {
            if (i < 10) {
              elements.push({
                type: input.tagName.toLowerCase(),
                inputType: input.type,
                placeholder: input.placeholder,
                name: input.name,
                id: input.id,
                ariaLabel: input.getAttribute('aria-label')
              });
            }
          });

          // Enlaces
          document.querySelectorAll('a').forEach((a, i) => {
            if (i < 10) {
              elements.push({
                type: 'a',
                text: a.textContent?.trim().substring(0, 50),
                href: a.href,
                id: a.id
              });
            }
          });

          return elements;
        });

        const selector = await this.gemini.findSelector(descripcion, pageContext);

        if (selector) {
          // Verificar que el selector existe
          try {
            await this.page.waitForSelector(selector, { timeout: 3000 });
            console.log(`   ✅ Selector de Gemini funciona: ${selector}`);
            return selector;
          } catch {
            console.log(`   ⚠️ Selector de Gemini no encontró elemento: ${selector}`);
          }
        }
      } catch (error) {
        console.log(`   ⚠️ Error usando Gemini:`, error.message);
      }
    }

    // Estrategia 5: Selectores genéricos como último recurso
    console.log(`   ⚠️ Usando selector genérico como fallback`);

    const genericSelectors = [
      'button:first-of-type',
      'input:first-of-type',
      'a:first-of-type',
      '*:first-child'
    ];

    for (const selector of genericSelectors) {
      try {
        await this.page.waitForSelector(selector, { timeout: 2000 });
        console.log(`   ⚠️ Usando selector genérico: ${selector}`);
        return selector;
      } catch {}
    }

    throw new Error(`No se pudo encontrar elemento: "${descripcion}"`);
  }
}

module.exports = PlaywrightExecutor;
