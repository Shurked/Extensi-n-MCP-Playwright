// Elementos del DOM
const btnRequestMic = document.getElementById('btnRequestMic');
const btnSaveToken = document.getElementById('btnSaveToken');
const btnTestVoice = document.getElementById('btnTestVoice');
const btnClose = document.getElementById('btnClose');
const micStatus = document.getElementById('micStatus');
const serverStatus = document.getElementById('serverStatus');
const testResult = document.getElementById('testResult');
const tokenInput = document.getElementById('tokenInput');
const finalInstructions = document.getElementById('finalInstructions');

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let micPermissionGranted = false;
let tokenSaved = false;

// Estado
let recognition = null;

// PASO 1: Solicitar permiso de micrófono
btnRequestMic.addEventListener('click', async () => {
  micStatus.style.display = 'block';
  micStatus.className = 'status pending';
  micStatus.innerHTML = '⏳ Solicitando permiso... (Haz clic en "Permitir" cuando aparezca)';

  try {
    // Solicitar permiso
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

    // Detener el stream inmediatamente
    stream.getTracks().forEach(track => track.stop());

    // Éxito
    micStatus.className = 'status success';
    micStatus.innerHTML = '✅ Permiso de micrófono concedido correctamente';
    btnRequestMic.disabled = true;
    btnRequestMic.textContent = '✅ Micrófono Permitido';
    micPermissionGranted = true;

    // Habilitar siguiente paso
    checkProgress();

  } catch (error) {
    micStatus.className = 'status error';

    if (error.name === 'NotAllowedError') {
      micStatus.innerHTML = `
        ❌ Permiso denegado<br><br>
        <strong>Solución:</strong><br>
        1. Haz clic en el candado 🔒 en la barra de direcciones<br>
        2. Cambia "Micrófono" a "Permitir"<br>
        3. Recarga esta página (F5)<br>
        4. Intenta de nuevo
      `;
    } else if (error.name === 'NotFoundError') {
      micStatus.innerHTML = '❌ No se encontró un micrófono. Conecta un micrófono e intenta de nuevo.';
    } else {
      micStatus.innerHTML = `❌ Error: ${error.message}`;
    }
  }
});

// PASO 2: Guardar token
btnSaveToken.addEventListener('click', async () => {
  const token = tokenInput.value.trim();

  if (!token) {
    serverStatus.style.display = 'block';
    serverStatus.className = 'status error';
    serverStatus.innerHTML = '❌ Por favor, pega el token del servidor';
    return;
  }

  serverStatus.style.display = 'block';
  serverStatus.className = 'status pending';
  serverStatus.innerHTML = '⏳ Guardando token y verificando conexión...';

  // Guardar token
  chrome.storage.sync.set({ mcp_token: token }, async () => {
    // Verificar conexión al servidor
    try {
      const response = await fetch('http://localhost:3000/health');
      const data = await response.json();

      if (data.status === 'ok') {
        serverStatus.className = 'status success';
        serverStatus.innerHTML = `✅ Token guardado y servidor conectado: ${data.servidor}`;
        btnSaveToken.disabled = true;
        btnSaveToken.textContent = '✅ Token Guardado';
        tokenSaved = true;
        checkProgress();
      } else {
        throw new Error('Respuesta inesperada del servidor');
      }
    } catch (error) {
      serverStatus.className = 'status error';
      serverStatus.innerHTML = `
        ❌ Token guardado pero servidor no disponible<br><br>
        <strong>Verifica que el servidor esté corriendo:</strong><br>
        1. Abre una terminal en la carpeta "servidor/"<br>
        2. Ejecuta: <code>npm start</code><br>
        3. O haz doble clic en <code>start.bat</code>
      `;
    }
  });
});

// PASO 3: Probar reconocimiento de voz
btnTestVoice.addEventListener('click', () => {
  if (!SpeechRecognition) {
    testResult.style.display = 'block';
    testResult.className = 'status error';
    testResult.innerHTML = '❌ Tu navegador no soporta reconocimiento de voz. Usa Chrome o Edge.';
    return;
  }

  testResult.style.display = 'block';
  testResult.className = 'status pending';
  testResult.innerHTML = '⏳ Escuchando... Di algo (por ejemplo: "Hola mundo")';

  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = 'es-ES';

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    testResult.className = 'status success';
    testResult.innerHTML = `
      ✅ <strong>Reconocimiento exitoso!</strong><br><br>
      Escuché: "<strong>${transcript}</strong>"
    `;

    // Mostrar instrucciones finales
    setTimeout(() => {
      finalInstructions.style.display = 'block';
      finalInstructions.scrollIntoView({ behavior: 'smooth' });
    }, 1000);
  };

  recognition.onerror = (event) => {
    testResult.className = 'status error';

    switch(event.error) {
      case 'not-allowed':
        testResult.innerHTML = `
          ❌ Permiso de micrófono bloqueado<br><br>
          Recarga la página y completa el Paso 1 de nuevo.
        `;
        break;
      case 'no-speech':
        testResult.innerHTML = '❌ No se detectó voz. Habla más cerca del micrófono e intenta de nuevo.';
        break;
      case 'audio-capture':
        testResult.innerHTML = '❌ No se puede acceder al micrófono. Cierra otras aplicaciones que lo estén usando.';
        break;
      default:
        testResult.innerHTML = `❌ Error: ${event.error}`;
    }
  };

  recognition.onend = () => {
    console.log('Reconocimiento finalizado');
  };

  recognition.start();
});

// Verificar progreso
function checkProgress() {
  if (micPermissionGranted && tokenSaved) {
    btnTestVoice.disabled = false;
  }
}

// Cerrar pestaña
btnClose.addEventListener('click', () => {
  window.close();
});

// Cargar token guardado si existe
window.addEventListener('load', () => {
  chrome.storage.sync.get(['mcp_token'], (result) => {
    if (result.mcp_token) {
      tokenInput.value = result.mcp_token;
      tokenInput.type = 'text'; // Mostrar token
    }
  });
});
