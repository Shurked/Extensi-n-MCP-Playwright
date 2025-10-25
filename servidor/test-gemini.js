require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function listAvailableModels() {
  console.log('🔍 Listando modelos disponibles en tu API key...\n');

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${process.env.GEMINI_API_KEY}`
    );

    const data = await response.json();

    if (data.models) {
      console.log('Modelos disponibles:');
      data.models.forEach(model => {
        const supportsGenerate = model.supportedGenerationMethods?.includes('generateContent');
        console.log(`  ${supportsGenerate ? '✅' : '❌'} ${model.name}`);
      });

      // Buscar modelos preferidos en orden (más eficientes primero)
      const preferredModels = [
        'gemini-2.0-flash',           // Más rápido y eficiente
        'gemini-flash-latest',        // Alias al más reciente
        'gemini-2.5-flash',
        'gemini-2.0-flash-lite',
      ];

      // Intentar con modelos preferidos primero
      for (const preferred of preferredModels) {
        const found = data.models.find(m =>
          m.name === `models/${preferred}` &&
          m.supportedGenerationMethods?.includes('generateContent')
        );
        if (found) {
          console.log(`\n✅ Modelo preferido encontrado: ${preferred}`);
          return preferred;
        }
      }

      // Si no, usar el primero que soporte generateContent
      const available = data.models.find(m =>
        m.supportedGenerationMethods?.includes('generateContent')
      );

      return available ? available.name.replace('models/', '') : null;
    }
  } catch (error) {
    console.error('Error listando modelos:', error.message);
  }

  return null;
}

async function testModels() {
  console.log('\n🧪 Probando modelo encontrado...\n');

  const modelName = await listAvailableModels();

  if (!modelName) {
    console.error('❌ No se encontró ningún modelo compatible');
    return null;
  }

  console.log(`\n📝 Usando modelo: ${modelName}\n`);

  try {
    const model = genAI.getGenerativeModel({ model: modelName });

    const prompt = 'Responde solo con: "API funcionando correctamente"';
    const result = await model.generateContent(prompt);
    const response = result.response;
    const text = response.text();

    console.log(`✅ ${modelName} - FUNCIONA`);
    console.log(`   Respuesta: ${text.trim()}\n`);

    return modelName;
  } catch (error) {
    console.log(`❌ ${modelName} - ERROR`);
    console.log(`   Error: ${error.message}\n`);
    return null;
  }
}

async function testNLP(modelName) {
  console.log(`\n🧪 Probando interpretación de comandos con ${modelName}...\n`);

  try {
    const model = genAI.getGenerativeModel({ model: modelName });

    const prompt = `
Eres un asistente que interpreta comandos de voz para automatización web.

COMANDO: "Navega a Amazon"

RETORNA SOLO un objeto JSON con este formato:
{
  "action": "navigate",
  "url": "https://amazon.com",
  "confidence": 0.95
}

No agregues explicaciones, solo el JSON.
`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    console.log('Respuesta de Gemini:');
    console.log(text);

    // Intentar parsear JSON
    try {
      const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const parsed = JSON.parse(cleaned);
      console.log('\n✅ JSON parseado correctamente:');
      console.log(JSON.stringify(parsed, null, 2));
    } catch (e) {
      console.log('\n⚠️ La respuesta no es JSON puro, pero Gemini funciona');
    }

  } catch (error) {
    console.error('❌ Error en test NLP:', error.message);
  }
}

async function main() {
  console.log('='.repeat(60));
  console.log('   TEST DE GOOGLE GEMINI API');
  console.log('='.repeat(60));
  console.log('');

  if (!process.env.GEMINI_API_KEY) {
    console.error('❌ ERROR: GEMINI_API_KEY no está configurada en .env');
    console.error('\nPasos:');
    console.error('1. Crea un archivo .env en la carpeta servidor/');
    console.error('2. Agrega: GEMINI_API_KEY=tu_api_key_aquí');
    console.error('3. Vuelve a ejecutar: node test-gemini.js');
    return;
  }

  console.log('✅ API Key encontrada\n');

  const workingModel = await testModels();

  if (workingModel) {
    console.log('='.repeat(60));
    console.log(`\n📝 MODELO RECOMENDADO: ${workingModel}\n`);
    await testNLP(workingModel);
  } else {
    console.error('\n❌ Ningún modelo está disponible. Verifica tu API key.');
  }

  console.log('\n' + '='.repeat(60));
  console.log('   FIN DEL TEST');
  console.log('='.repeat(60));
}

main();