// Este script se ejecuta en el contexto de la página
// Permite obtener información del DOM

console.log('Content script cargado');

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getDOMInfo') {
    sendResponse({
      url: window.location.href,
      title: document.title,
      html: document.documentElement.outerHTML
    });
  }
});
