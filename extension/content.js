// Para obtener información del DOM del pa página actual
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
