// Configuración
let SERVER_TOKEN = null;
let WS = null;
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

// Elementos del DOM
const statusSpan = document.getElementById('serverStatus');
const setupDiv = document.getElementById('setup');
const controlsDiv = document.getElementById('controls');
const tokenInput = document.getElementById('tokenInput');
const btnGuardarToken = document.getElementById('btnGuardarToken');
const btnOpenSetup = document.getElementById('btnOpenSetup');
const btnOpenSetupFromControls = document.getElementById('btnOpenSetupFromControls');
const tokenError = document.getElementById('tokenError');
const btnEscuchar = document.getElementById('btnEscuchar');
const btnDetener = document.getElementById('btnDetener');
const transcript = document.getElementById('transcript');
const interimText = document.getElementById('interimText');
const finalText = document.getElementById('finalText');
const processing = document.getElementById('processing');
const result = document.getElementById('result');
const resultContent = document.getElementById('resultContent');
const processingText = document.getElementById('processingText');

// Reconocimiento de voz
let recognition = null;
let isListening = false;
let finalTranscript = '';

// Solicitar permisos de micrófono
async function solicitarPermisoMicrofono() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    // Detener el stream inmediatamente, solo necesitamos el permiso
    stream.getTracks().forEach(track => track.stop());
    console.log('✓ Permiso de micrófono concedido');
    return true;
  } catch (error) {
    console.error('✗ Permiso de micrófono denegado:', error);

    // Mostrar mensaje de error
    resultContent.innerHTML = `
      <strong>❌ Necesitas permitir el micrófono</strong><br><br>
      <strong>Pasos:</strong><br>
      1. Haz clic en "Permitir" cuando Chrome lo solicite<br>
      2. O haz clic en el candado 🔒 de la barra de direcciones<br>
      3. Cambia "Micrófono" a "Permitir"<br><br>
      <small>Luego recarga esta extensión (cierra y abre el popup)</small>
    `;
    result.style.display = 'block';
    result.classList.add('error');
    return false;
  }
}

// Inicializar
window.addEventListener('load', async () => {
  cargarToken();
  inicializarReconocimiento();
  verificarServidor();

  // Solicitar permiso de micrófono al cargar
  await solicitarPermisoMicrofono();
});

// Cargar token guardado
function cargarToken() {
  chrome.storage.sync.get(['mcp_token'], (result) => {
    if (result.mcp_token) {
      SERVER_TOKEN = result.mcp_token;
      setupDiv.style.display = 'none';
      controlsDiv.style.display = 'block';
    } else {
      setupDiv.style.display = 'block';
      controlsDiv.style.display = 'none';
    }
  });
}

// Abrir página de configuración
function abrirPaginaConfiguracion() {
  chrome.tabs.create({ url: chrome.runtime.getURL('setup.html') });
}

btnOpenSetup.addEventListener('click', abrirPaginaConfiguracion);
btnOpenSetupFromControls.addEventListener('click', abrirPaginaConfiguracion);

// Guardar token
btnGuardarToken.addEventListener('click', () => {
  const token = tokenInput.value.trim();

  if (!token) {
    tokenError.textContent = 'Por favor, pega el token';
    return;
  }

  chrome.storage.sync.set({ mcp_token: token }, () => {
    SERVER_TOKEN = token;
    setupDiv.style.display = 'none';
    controlsDiv.style.display = 'block';
    verificarServidor();
  });
});

// Verificar servidor
function verificarServidor() {
  fetch('http://localhost:3000/health')
    .then(res => res.json())
    .then(data => {
      statusSpan.textContent = '✅ Conectado al servidor';
      statusSpan.parentElement.style.background = 'rgba(76, 175, 80, 0.2)';
      conectarWebSocket();
    })
    .catch(() => {
      statusSpan.textContent = '❌ Servidor no disponible (inicia: node server.js)';
      statusSpan.parentElement.style.background = 'rgba(244, 67, 54, 0.2)';
    });
}

// WebSocket
function conectarWebSocket() {
  if (WS && WS.readyState === WebSocket.OPEN) return;

  WS = new WebSocket('ws://localhost:3000');

  WS.addEventListener('message', (event) => {
    const data = JSON.parse(event.data);

    if (data.status === 'procesando') {
      processing.style.display = 'block';
      processingText.textContent = data.mensaje;
      result.style.display = 'none';
    } else if (data.status === 'completo') {
      processing.style.display = 'none';
      result.style.display = 'block';
      result.classList.remove('error');
      mostrarResultado(data.resultado);
    } else if (data.status === 'error') {
      processing.style.display = 'none';
      result.style.display = 'block';
      result.classList.add('error');
      resultContent.innerHTML = `<strong>Error:</strong> ${data.error}`;
    }
  });
}

// Mostrar resultado
function mostrarResultado(data) {
  let html = '';

  if (data.success) {
    html = `<strong>✓ Éxito</strong><br>${data.mensaje || JSON.stringify(data)}`;

    if (data.elementos) {
      html += '<br><strong>Elementos encontrados:</strong><ul>';
      data.elementos.forEach((el, i) => {
        html += `<li>${i + 1}. ${el.text || 'sin texto'}</li>`;
      });
      html += '</ul>';
    }

    if (data.text) {
      html += `<br><strong>Texto:</strong><br>${data.text}`;
    }
  } else {
    html = `<strong>Error:</strong> ${data.error || 'Error desconocido'}`;
  }

  resultContent.innerHTML = html;
}

// Inicializar reconocimiento de voz
function inicializarReconocimiento() {
  if (!SpeechRecognition) {
    alert('Tu navegador no soporta reconocimiento de voz');
    return;
  }

  recognition = new SpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = 'es-ES';

  recognition.onstart = () => {
    isListening = true;
    btnEscuchar.style.display = 'none';
    btnDetener.style.display = 'block';
    transcript.style.display = 'block';
    finalTranscript = '';
  };

  recognition.onresult = (event) => {
    let interimTranscript = '';

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const transcript = event.results[i][0].transcript;

      if (event.results[i].isFinal) {
        finalTranscript += transcript + ' ';
      } else {
        interimTranscript += transcript;
      }
    }

    interimText.textContent = interimTranscript;
    finalText.textContent = finalTranscript;

    if (event.results[event.results.length - 1].isFinal) {
      procesarComando(finalTranscript.trim());
      recognition.stop();
    }
  };

  recognition.onerror = (event) => {
    let errorMsg = '';

    switch(event.error) {
      case 'not-allowed':
        errorMsg = `
          <strong>❌ Permiso de micrófono denegado</strong><br><br>
          <strong>Solución:</strong><br>
          1. Haz clic en el ícono del candado 🔒 en la barra de direcciones<br>
          2. Permite el acceso al micrófono<br>
          3. Recarga la extensión (cierra y abre el popup)<br><br>
          <em>O prueba abriendo la extensión en una pestaña normal (no funciona en chrome://)</em>
        `;
        break;
      case 'no-speech':
        errorMsg = '🔇 No se detectó voz. Intenta hablar más cerca del micrófono.';
        break;
      case 'audio-capture':
        errorMsg = '🎤 No se puede acceder al micrófono. Verifica que esté conectado.';
        break;
      case 'network':
        errorMsg = '🌐 Error de red. El reconocimiento de voz necesita conexión a internet.';
        break;
      case 'aborted':
        errorMsg = '⏹️ Reconocimiento cancelado.';
        break;
      default:
        errorMsg = `❌ Error de voz: ${event.error}`;
    }

    resultContent.innerHTML = errorMsg;
    result.style.display = 'block';
    result.classList.add('error');
  };

  recognition.onend = () => {
    isListening = false;
    btnEscuchar.style.display = 'block';
    btnDetener.style.display = 'none';
  };
}

// Botones
btnEscuchar.addEventListener('click', () => {
  if (recognition && !isListening) {
    recognition.start();
  }
});

btnDetener.addEventListener('click', () => {
  if (recognition) {
    recognition.stop();
  }
});

// Procesar comando de voz
function procesarComando(comando) {
  if (!comando) return;

  // Obtener página actual
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0];

    // ENVIAR COMANDO RAW al servidor para que Gemini lo interprete
    if (WS && WS.readyState === WebSocket.OPEN) {
      WS.send(JSON.stringify({
        token: SERVER_TOKEN,
        comando: comando, // Enviar texto RAW
        contexto: {
          url: tab.url,
          title: tab.title,
          tabId: tab.id
        }
      }));
      return;
    }

    // FALLBACK: Parsing básico solo si el servidor no está disponible
    let mcp_comando = null;
    let parametros = {};

    if (comando.includes('navega') || comando.includes('ir a')) {
      mcp_comando = 'navigate';
      // Extrae URL del comando
      const url = tab.url; // Por ahora usa la actual
      parametros = { url };
    } else if (comando.includes('click') || comando.includes('hace click')) {
      mcp_comando = 'click';
      parametros = { selector: 'button' }; // Selector genérico
    } else if (comando.includes('extrae') || comando.includes('muestra')) {
      mcp_comando = 'extract';
      parametros = { selector: '*' };
    } else if (comando.includes('título')) {
      mcp_comando = 'get_title';
    } else if (comando.includes('url')) {
      mcp_comando = 'get_url';
    }

    if (mcp_comando && WS && WS.readyState === WebSocket.OPEN) {
      WS.send(JSON.stringify({
        token: SERVER_TOKEN,
        comando: mcp_comando,
        parametros
      }));
    } else {
      resultContent.innerHTML = '⚠️ No se pudo procesar el comando';
      result.style.display = 'block';
    }
  });
}
