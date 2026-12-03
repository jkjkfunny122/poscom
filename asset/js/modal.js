'use strict';

(() => {
  const openModals = [];
  let previousOverflow = '';

  window.createSiteModal = (element, onDismiss) => {
    let returnFocus = null;
    const controller = {
      open(focusTarget) {
        if (openModals.includes(controller)) return;
        if (!openModals.length) previousOverflow = document.body.style.overflow;
        returnFocus = document.activeElement;
        openModals.push(controller);
        element.classList.remove('hidden');
        element.classList.add('flex');
        element.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        focusTarget.focus();
      },
      close(restoreFocus = true) {
        const index = openModals.indexOf(controller);
        if (index === -1) return;
        openModals.splice(index, 1);
        element.classList.add('hidden');
        element.classList.remove('flex');
        element.setAttribute('aria-hidden', 'true');
        if (!openModals.length) document.body.style.overflow = previousOverflow;
        if (restoreFocus && returnFocus && returnFocus.isConnected) returnFocus.focus();
        returnFocus = null;
      },
      dismiss: onDismiss,
    };
    element.addEventListener('click', (event) => {
      if (event.target === element && openModals[openModals.length - 1] === controller) onDismiss();
    });
    return controller;
  };

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || event.defaultPrevented || !openModals.length
        || document.querySelector('.app-dialog-overlay')) return;
    event.preventDefault();
    openModals[openModals.length - 1].dismiss();
  });
})();
