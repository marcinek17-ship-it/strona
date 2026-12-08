window.addEventListener('message', event => {
  if (event.source !== window.parent || event.data?.type !== 'gierki:fullscreen') return;
  document.body.classList.toggle('embedded-fullscreen', Boolean(event.data.active));
  window.dispatchEvent(new Event('resize'));
});
