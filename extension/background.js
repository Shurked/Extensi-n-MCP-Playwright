// Service Worker de la extensión

chrome.runtime.onInstalled.addListener(() => {
  console.log('Extensión instalada');
});

// Actualizar conexión WebSocket periódicamente
setInterval(() => {
  chrome.storage.sync.get(['mcp_token'], (result) => {
    if (result.mcp_token) {
      // Verificar que el servidor siga disponible
      fetch('http://localhost:3000/health').catch(() => {
        // Servidor no disponible
      });
    }
  });
}, 30000); // Cada 30 segundos
