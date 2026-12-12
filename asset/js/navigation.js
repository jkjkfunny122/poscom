(() => {
  const icon = (path) => `<svg class="side-nav-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
  const iconPaths = {
  'writes-off': '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 12H5" />',
  dashboard: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z" />',
  products: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 3l9 5-9 5-9-5 9-5zm-9 9l9 5 9-5m-18 5l9 5 9-5M12 13v9" />',
  repair: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14.7 6.3a5 5 0 00-6.4 6.4L3 18l3 3 5.3-5.3a5 5 0 006.4-6.4L14 12l-2-2 2.7-3.7z" />',
  warranty: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z" /><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4" />',
  sentForm: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />',
  inventory: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 7l9-4 9 4-9 4-9-4zm0 0v10l9 4 9-4V7M12 11v10" />',
  lots: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 5h16v14H4zM7 8v8m3-8v8m4-8v8m3-8v8" />',
  movements: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 3v12m0 0l-4-4m4 4l4-4m6 10V9m0 0l-4 4m4-4l4 4" />',
  customers: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2m16 0v-2a4 4 0 00-3-3.87M10 11a4 4 0 100-8 4 4 0 000 8zm7-7.87a4 4 0 010 7.75" />',
  finance: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 3v18h18M7 14l4-4 4 4 6-7" />',
  profile: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />',
  settings: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.3 4.3c.4-1.7 2.9-1.7 3.4 0a1.7 1.7 0 002.5 1.1c1.6-.9 3.3.8 2.4 2.4a1.7 1.7 0 001 2.5c1.8.4 1.8 2.9 0 3.4a1.7 1.7 0 00-1 2.5c.9 1.5-.8 3.3-2.4 2.4a1.7 1.7 0 00-2.5 1c-.5 1.8-3 1.8-3.4 0a1.7 1.7 0 00-2.5-1c-1.6.9-3.3-.9-2.4-2.4a1.7 1.7 0 00-1.1-2.5c-1.7-.5-1.7-3 0-3.4a1.7 1.7 0 001.1-2.5c-.9-1.6.8-3.3 2.4-2.4a1.7 1.7 0 002.5-1.1z" /><circle cx="12" cy="12" r="3" stroke-width="2" />',
  logout: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 17l5-5-5-5m5 5H3m9-9h6a2 2 0 012 2v14a2 2 0 01-2 2h-6" />',
  bills: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 3h10l3 3v15H4V3h3zm3 6h4m-4 4h7m-7 4h7M14 3v4h6" />',
};

const createIcon = (name) => icon(iconPaths[name]);

const sharedLinks = [
  { href: '/public/products.html', label: 'สินค้า', icon: createIcon('products') },
  { href: '/public/bills.html', label: 'จัดการบิล', icon: createIcon('bills') },
  { href: '/public/repair.html', label: 'งานซ่อม', icon: createIcon('repair') },
  { href: '/public/warranty.html', label: 'การรับประกัน', icon: createIcon('warranty') },
  { href: '/public/sent-form.html', label: 'ใบส่งมอบสินค้า', icon: createIcon('sentForm') },
  { href: '/public/inventory.html', label: 'คลังสินค้า', icon: createIcon('inventory') },
  { href: '/public/lots.html', label: 'จัดการล็อตสินค้า', icon: createIcon('lots') },
  { href: '/public/customers.html', label: 'ข้อมูลสมาชิก', icon: createIcon('customers') },
];
  const adminStartLinks = [
    { href: '/public/index.html', label: 'แดชบอร์ด', icon: createIcon('dashboard') },
    { href: '/public/stock-movements.html', label: 'ประวัติสต็อก', icon: createIcon('movements') },
    { href: '/public/writes-off.html', label: 'การตัดจ่าย',       icon: createIcon('writes-off') },
  ];
  // const adminEndLinks = [{ href: '/public/finance.html', label: 'จัดการเงิน', icon: createIcon('finance') }];
  const adminEndLinks = [];
  const currentPage = window.location.pathname.split('/').pop();
  const profileIsActive = currentPage === 'profile.html';
  const settingsIsActive = currentPage === 'settings.html';
  const feedbackDialogQueue = [];
  let feedbackDialogOpen = false;
  let toastRegion;
  const nativeSelectDropdowns = new WeakMap();
  const enhancedSelectForms = new WeakSet();
  let generatedSelectId = 0;

  function syncNativeSelectDropdown(select) {
    const dropdown = nativeSelectDropdowns.get(select);
    if (!dropdown) return false;
    dropdown.sync();
    return true;
  }

  window.syncNativeSelectDropdown = syncNativeSelectDropdown;

  function enhanceNativeSelect(select) {
    if (
      select.multiple
      || select.classList.contains('stock-movement-type-native')
      || select.classList.contains('site-native-select')
      || select.getAttribute('aria-hidden') === 'true'
    ) return;

    if (!select.id) {
      do {
        generatedSelectId += 1;
        select.id = `site-select-${generatedSelectId}`;
      } while (document.getElementById(select.id));
    }
    const selectId = select.id;
    const triggerId = `${selectId}-custom-trigger`;
    const menuId = `${selectId}-custom-options`;
    const labels = Array.from(select.labels || []);
    const previousLabel = select.previousElementSibling?.tagName === 'LABEL'
      ? select.previousElementSibling
      : null;
    if (labels.length === 0 && previousLabel) labels.push(previousLabel);

    const wrapper = document.createElement('div');
    wrapper.className = 'category-select-wrap site-native-select-wrap';

    const trigger = document.createElement('button');
    trigger.id = triggerId;
    trigger.type = 'button';
    trigger.className = 'category-select-control';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', menuId);

    const valueElement = document.createElement('span');
    const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    arrow.setAttribute('class', 'category-select-arrow');
    arrow.setAttribute('fill', 'none');
    arrow.setAttribute('stroke', 'currentColor');
    arrow.setAttribute('viewBox', '0 0 24 24');
    arrow.setAttribute('aria-hidden', 'true');
    const arrowPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    arrowPath.setAttribute('stroke-linecap', 'round');
    arrowPath.setAttribute('stroke-linejoin', 'round');
    arrowPath.setAttribute('stroke-width', '2');
    arrowPath.setAttribute('d', 'M6 9l6 6 6-6');
    arrow.append(arrowPath);
    trigger.append(valueElement, arrow);

    const menu = document.createElement('div');
    menu.id = menuId;
    menu.className = 'category-select-menu';
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('tabindex', '-1');
    menu.setAttribute('aria-labelledby', triggerId);
    menu.setAttribute('aria-hidden', 'true');

    const wasRequired = select.required;
    select.classList.add('site-native-select');
    select.dataset.siteCustomSelect = 'true';
    select.dataset.siteCustomRequired = String(wasRequired);
    select.setAttribute('aria-hidden', 'true');
    select.tabIndex = -1;
    select.required = false;
    select.before(wrapper);
    wrapper.append(trigger, menu, select);

    if (labels.length > 0) {
      labels.forEach((label, index) => {
        if (!label.id) label.id = `${selectId}-label${index ? `-${index + 1}` : ''}`;
        label.htmlFor = triggerId;
      });
      trigger.setAttribute('aria-labelledby', labels.map((label) => label.id).join(' '));
    } else {
      trigger.setAttribute('aria-label', select.getAttribute('aria-label') || selectId.replace(/-/g, ' '));
    }
    if (wasRequired) trigger.setAttribute('aria-required', 'true');

    let activeOptionIndex = -1;
    let invalid = false;

    function getOptionElements() {
      return Array.from(menu.querySelectorAll('[role="option"]'));
    }

    function setActiveOption(index) {
      const enabledOptions = getOptionElements().filter((option) => option.getAttribute('aria-disabled') !== 'true');
      if (enabledOptions.length === 0) return;
      const activeIndex = Math.max(0, Math.min(index, enabledOptions.length - 1));
      const activeOption = enabledOptions[activeIndex];
      activeOptionIndex = Number(activeOption.dataset.optionIndex);
      getOptionElements().forEach((option) => {
        option.classList.toggle('is-active', option === activeOption);
      });
      menu.setAttribute('aria-activedescendant', activeOption.id);
      activeOption.scrollIntoView({ block: 'nearest' });
    }

    function sync() {
      const options = Array.from(select.options);
      menu.replaceChildren();
      options.forEach((option, index) => {
        const optionElement = document.createElement('div');
        optionElement.id = `${menuId}-option-${index}`;
        optionElement.className = 'category-select-option';
        optionElement.setAttribute('role', 'option');
        optionElement.setAttribute('aria-selected', String(option.selected));
        optionElement.dataset.optionIndex = String(index);
        optionElement.textContent = option.label || option.textContent.trim();
        if (option.disabled) {
          optionElement.setAttribute('aria-disabled', 'true');
          optionElement.classList.add('is-disabled');
        }
        menu.append(optionElement);
      });

      const selectedOption = select.selectedOptions[0];
      valueElement.textContent = selectedOption
        ? (selectedOption.label || selectedOption.textContent.trim())
        : 'เลือก...';
      trigger.disabled = select.disabled || !options.some((option) => !option.disabled);
      if (invalid && select.value) {
        invalid = false;
        trigger.removeAttribute('aria-invalid');
      }
      if (trigger.disabled) close();
    }

    function open() {
      if (trigger.disabled) return;
      wrapper.classList.add('is-open');
      menu.classList.add('is-open');
      menu.setAttribute('aria-hidden', 'false');
      trigger.setAttribute('aria-expanded', 'true');
      const enabledOptions = getOptionElements().filter((option) => option.getAttribute('aria-disabled') !== 'true');
      const selectedIndex = enabledOptions.findIndex((option) => Number(option.dataset.optionIndex) === select.selectedIndex);
      setActiveOption(selectedIndex < 0 ? 0 : selectedIndex);
      menu.focus();
    }

    function close(returnFocus = false) {
      wrapper.classList.remove('is-open');
      menu.classList.remove('is-open');
      menu.setAttribute('aria-hidden', 'true');
      trigger.setAttribute('aria-expanded', 'false');
      menu.removeAttribute('aria-activedescendant');
      activeOptionIndex = -1;
      getOptionElements().forEach((option) => option.classList.remove('is-active'));
      if (returnFocus) trigger.focus();
    }

    function choose(optionElement) {
      const option = select.options[Number(optionElement.dataset.optionIndex)];
      if (!option || option.disabled || select.disabled) return;
      const previousValue = select.value;
      select.selectedIndex = Number(optionElement.dataset.optionIndex);
      sync();
      close(true);
      if (select.value !== previousValue) {
        select.dispatchEvent(new Event('input', { bubbles: true }));
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }

    trigger.addEventListener('click', () => {
      if (trigger.getAttribute('aria-expanded') === 'true') close();
      else open();
    });

    trigger.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      if (trigger.getAttribute('aria-expanded') !== 'true') {
        open();
        return;
      }
      const enabledOptions = getOptionElements().filter((option) => option.getAttribute('aria-disabled') !== 'true');
      const activeIndex = enabledOptions.findIndex((option) => Number(option.dataset.optionIndex) === activeOptionIndex);
      setActiveOption(activeIndex + (event.key === 'ArrowDown' ? 1 : -1));
      menu.focus();
    });

    menu.addEventListener('click', (event) => {
      const option = event.target instanceof Element ? event.target.closest('[role="option"]') : null;
      if (option && option.getAttribute('aria-disabled') !== 'true') choose(option);
    });

    menu.addEventListener('keydown', (event) => {
      const enabledOptions = getOptionElements().filter((option) => option.getAttribute('aria-disabled') !== 'true');
      const activeIndex = enabledOptions.findIndex((option) => Number(option.dataset.optionIndex) === activeOptionIndex);
      if (event.key === 'Escape') {
        event.preventDefault();
        close(true);
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveOption(activeIndex + (event.key === 'ArrowDown' ? 1 : -1));
      } else if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        setActiveOption(event.key === 'Home' ? 0 : enabledOptions.length - 1);
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        const activeOption = getOptionElements().find((option) => Number(option.dataset.optionIndex) === activeOptionIndex);
        if (activeOption) choose(activeOption);
      } else if (event.key === 'Tab') {
        close();
      }
    });

    document.addEventListener('click', (event) => {
      if (!wrapper.contains(event.target)) close();
    });

    select.addEventListener('change', sync);
    if (select.form && !enhancedSelectForms.has(select.form)) {
      const form = select.form;
      enhancedSelectForms.add(form);
      form.addEventListener('submit', (event) => {
        const invalidSelect = Array.from(form.querySelectorAll('select[data-site-custom-select="true"]'))
          .find((item) => item.dataset.siteCustomRequired === 'true' && !item.disabled && !item.value);
        if (!invalidSelect) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        const invalidDropdown = nativeSelectDropdowns.get(invalidSelect);
        if (invalidDropdown) {
          invalidDropdown.setInvalid();
          invalidDropdown.trigger.focus();
        }
      }, true);
      form.addEventListener('reset', () => {
        window.setTimeout(() => {
          form.querySelectorAll('select[data-site-custom-select="true"]').forEach(syncNativeSelectDropdown);
        }, 0);
      });
    }

    nativeSelectDropdowns.set(select, {
      sync,
      setInvalid() {
        invalid = true;
        trigger.setAttribute('aria-invalid', 'true');
      },
      trigger,
    });

    const optionsObserver = new MutationObserver(sync);
    optionsObserver.observe(select, {
      attributes: true,
      attributeFilter: ['disabled', 'label', 'selected', 'value'],
      childList: true,
      subtree: true,
    });
    sync();
  }

  function initializeNativeSelectDropdowns(root = document) {
    if (root instanceof Element && root.matches('select')) enhanceNativeSelect(root);
    if (typeof root.querySelectorAll === 'function') {
      root.querySelectorAll('select').forEach(enhanceNativeSelect);
    }
  }

  function observeNativeSelectDropdowns() {
    initializeNativeSelectDropdowns();
    const observer = new MutationObserver((records) => {
      records.forEach((record) => {
        record.addedNodes.forEach((node) => {
          if (node instanceof Element) initializeNativeSelectDropdowns(node);
        });
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', observeNativeSelectDropdowns, { once: true });
  } else {
    observeNativeSelectDropdowns();
  }

  function getToastRegion() {
    if (toastRegion) return toastRegion;
    toastRegion = document.createElement('div');
    toastRegion.className = 'app-toast-region';
    toastRegion.setAttribute('aria-live', 'polite');
    toastRegion.setAttribute('aria-relevant', 'additions');
    document.body.append(toastRegion);
    return toastRegion;
  }

  window.showAppToast = (message, type = 'info') => {
    const allowedTypes = ['info', 'success', 'warning', 'error'];
    const toastType = allowedTypes.includes(type) ? type : 'info';
    const toast = document.createElement('div');
    toast.className = `app-toast app-toast-${toastType}`;
    toast.setAttribute('role', toastType === 'error' ? 'alert' : 'status');

    const content = document.createElement('span');
    content.className = 'app-toast-message';
    content.textContent = String(message);

    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'app-toast-close';
    closeButton.setAttribute('aria-label', 'ปิดการแจ้งเตือน');
    closeButton.textContent = '×';
    toast.append(content, closeButton);
    getToastRegion().append(toast);

    const dismiss = () => {
      window.clearTimeout(timer);
      toast.classList.add('is-leaving');
      window.setTimeout(() => toast.remove(), 180);
    };
    const timer = window.setTimeout(dismiss, toastType === 'error' ? 6000 : 4000);
    closeButton.addEventListener('click', dismiss);
  };

  function presentFeedbackDialog(config, resolve) {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    const overlay = document.createElement('div');
    overlay.className = 'app-dialog-overlay';
    overlay.setAttribute('role', 'presentation');

    const dialog = document.createElement('section');
    dialog.className = 'app-dialog';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');

    const title = document.createElement('h2');
    title.className = 'app-dialog-title';
    title.id = `app-dialog-title-${Date.now()}`;
    title.textContent = config.title;
    dialog.setAttribute('aria-labelledby', title.id);

    const message = document.createElement('p');
    message.className = 'app-dialog-message';
    message.textContent = String(config.message);
    dialog.append(title, message);

    let input;
    if (config.mode === 'prompt') {
      input = document.createElement('textarea');
      input.className = 'app-dialog-input';
      input.rows = 3;
      input.value = String(config.defaultValue ?? '');
      input.setAttribute('aria-label', config.inputLabel || 'รายละเอียด');
      if (config.placeholder) input.placeholder = config.placeholder;
      dialog.append(input);
    }

    const actions = document.createElement('div');
    actions.className = 'app-dialog-actions';
    const cancelButton = document.createElement('button');
    cancelButton.type = 'button';
    cancelButton.className = 'app-dialog-cancel';
    cancelButton.textContent = config.cancelLabel;
    const confirmButton = document.createElement('button');
    confirmButton.type = 'button';
    confirmButton.className = `app-dialog-confirm${config.danger ? ' is-danger' : ''}`;
    confirmButton.textContent = config.confirmLabel;
    actions.append(cancelButton, confirmButton);
    dialog.append(actions);
    overlay.append(dialog);

    let finished = false;
    function finish(result) {
      if (finished) return;
      finished = true;
      document.removeEventListener('keydown', onKeydown);
      overlay.remove();
      document.body.style.overflow = previousOverflow;
      feedbackDialogOpen = false;
      resolve(result);
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
      presentNextFeedbackDialog();
    }

    function cancel() {
      finish(config.mode === 'prompt' ? null : false);
    }

    function confirm() {
      finish(config.mode === 'prompt' ? input.value : true);
    }

    function onKeydown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        cancel();
      } else if (event.key === 'Enter' && config.mode === 'confirm') {
        event.preventDefault();
        confirm();
      } else if (event.key === 'Enter' && config.mode === 'prompt' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        confirm();
      }
    }

    cancelButton.addEventListener('click', cancel);
    confirmButton.addEventListener('click', confirm);
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) cancel();
    });
    document.addEventListener('keydown', onKeydown);
    document.body.append(overlay);
    document.body.style.overflow = 'hidden';
    (input || cancelButton).focus();
  }

  function presentNextFeedbackDialog() {
    if (feedbackDialogOpen || feedbackDialogQueue.length === 0) return;
    feedbackDialogOpen = true;
    const { config, resolve } = feedbackDialogQueue.shift();
    presentFeedbackDialog(config, resolve);
  }

  function enqueueFeedbackDialog(config) {
    return new Promise((resolve) => {
      feedbackDialogQueue.push({ config, resolve });
      presentNextFeedbackDialog();
    });
  }

  window.showAppConfirm = (message, options = {}) => enqueueFeedbackDialog({
    mode: 'confirm',
    title: options.title || 'ยืนยันการดำเนินการ',
    message,
    confirmLabel: options.confirmLabel || 'ยืนยัน',
    cancelLabel: options.cancelLabel || 'ยกเลิก',
    danger: options.danger === true,
  });

  window.showAppPrompt = (message, defaultValue = '', options = {}) => enqueueFeedbackDialog({
    mode: 'prompt',
    title: options.title || 'กรอกข้อมูล',
    message,
    defaultValue,
    inputLabel: options.inputLabel || 'รายละเอียด',
    placeholder: options.placeholder || '',
    confirmLabel: options.confirmLabel || 'ยืนยัน',
    cancelLabel: options.cancelLabel || 'ยกเลิก',
  });

  function renderLink(link) {
    const active = currentPage === link.href.split('/').pop();
    return `<a href="${link.href}" title="${link.label}" aria-label="${link.label}" class="side-nav-link${active ? ' is-active' : ''}"${active ? ' aria-current="page"' : ''}>${link.icon}<span>${link.label}</span></a>`;
  }

  function renderUtilityLink({ href, label, icon: linkIcon, active = false, hidden = false, id = '' }) {
    return `<a${id ? ` id="${id}"` : ''} href="${href}" title="${label}" class="side-nav-link side-nav-utility-link${active ? ' is-active' : ''}${hidden ? ' hidden' : ''}" aria-label="${label}"${active ? ' aria-current="page"' : ''}>${linkIcon}<span>${label}</span></a>`;
  }

  const appVersion = 'BETA 1.4.5 RELEVANT UPDATE';
  document.body.classList.add('has-side-navigation');
  document.body.insertAdjacentHTML('afterbegin', `
    <div class="side-nav-mobile-bar">
      <button id="mobile-toggle-btn" type="button" class="side-nav-toggle" aria-label="เปิดเมนู" aria-controls="side-navigation" aria-expanded="false">
        <svg id="icon-open" class="side-nav-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16" /></svg>
        <svg id="icon-close" class="side-nav-icon hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
      </button>
      <span class="side-nav-mobile-title">POSCOM</span>
      <span class="side-nav-mobile-version">${appVersion}</span>
    </div>
    <div id="side-navigation-backdrop" class="side-navigation-backdrop"></div>
    <aside id="side-navigation" class="side-navigation" aria-label="เมนูหลัก" aria-hidden="true">
      <div class="side-nav-brand" title="${appVersion}">
        <img src="/favicon.ico?v=2" alt="">
        <div><strong>POSCOM</strong><span>ระบบจัดการร้าน</span><span class="side-nav-version">${appVersion}</span></div>
      </div>
      <button id="desktop-collapse-btn" type="button" class="side-nav-collapse-control" aria-label="ย่อเมนู" aria-expanded="true" title="ย่อเมนู">
        <svg id="desktop-collapse-icon" class="side-nav-collapse-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 18l-6-6 6-6" /></svg>
        <span id="desktop-collapse-label" class="side-nav-collapse-label">ย่อเมนู</span>
      </button>
      <p class="side-nav-section-label">เมนูหลัก</p>
      <nav id="navigation-links" class="side-nav-links" aria-label="เมนูหลัก"></nav>
      <div class="side-nav-footer">
        ${renderUtilityLink({ href: '/public/profile.html', label: 'โปรไฟล์', icon: createIcon('profile'), active: profileIsActive })}
        ${renderUtilityLink({ id: 'settings-link', href: '/public/settings.html', label: 'ตั้งค่า', icon: createIcon('settings'), active: settingsIsActive, hidden: true })}
        ${renderUtilityLink({ href: '/logout', label: 'ออกจากระบบ', icon: createIcon('logout') })}
      </div>
      <div id="navigation-error" class="navigation-error hidden" role="alert"></div>
    </aside>
  `);

  const navigationLinks = document.getElementById('navigation-links');
  const sideNavigation = document.getElementById('side-navigation');
  const toggleButton = document.getElementById('mobile-toggle-btn');
  const backdrop = document.getElementById('side-navigation-backdrop');
  const iconOpen = document.getElementById('icon-open');
  const iconClose = document.getElementById('icon-close');
  const desktopCollapseButton = document.getElementById('desktop-collapse-btn');
  const desktopCollapseIcon = document.getElementById('desktop-collapse-icon');
  const desktopCollapseLabel = document.getElementById('desktop-collapse-label');

  function setDesktopCollapsed(isCollapsed, persist = false) {
    const collapsed = window.innerWidth >= 1024 && isCollapsed;
    sideNavigation.classList.toggle('is-collapsed', collapsed);
    document.body.classList.toggle('side-navigation-collapsed', collapsed);
    desktopCollapseIcon.classList.toggle('is-reversed', collapsed);
    desktopCollapseButton.setAttribute('aria-expanded', String(!collapsed));
    desktopCollapseButton.setAttribute('aria-label', collapsed ? 'ขยายเมนู' : 'ย่อเมนู');
    desktopCollapseButton.title = collapsed ? 'ขยายเมนู' : 'ย่อเมนู';
    desktopCollapseLabel.textContent = collapsed ? 'ขยายเมนู' : 'ย่อเมนู';
    if (persist) localStorage.setItem('side_navigation_collapsed', String(collapsed));
  }

  function setSidebarOpen(isOpen) {
    sideNavigation.classList.toggle('is-open', isOpen);
    backdrop.classList.toggle('is-visible', isOpen);
    iconOpen.classList.toggle('hidden', isOpen);
    iconClose.classList.toggle('hidden', !isOpen);
    toggleButton.setAttribute('aria-expanded', String(isOpen));
    toggleButton.setAttribute('aria-label', isOpen ? 'ปิดเมนู' : 'เปิดเมนู');
    sideNavigation.setAttribute('aria-hidden', String(!isOpen && window.innerWidth < 1024));
    document.body.classList.toggle('side-nav-drawer-open', isOpen && window.innerWidth < 1024);
  }

  setSidebarOpen(false);
  setDesktopCollapsed(localStorage.getItem('side_navigation_collapsed') === 'true');
  navigationLinks.innerHTML = sharedLinks.map(renderLink).join('');
  desktopCollapseButton.addEventListener('click', () => {
    setDesktopCollapsed(!sideNavigation.classList.contains('is-collapsed'), true);
  });
  toggleButton.addEventListener('click', () => {
    setSidebarOpen(!sideNavigation.classList.contains('is-open'));
  });
  backdrop.addEventListener('click', () => setSidebarOpen(false));
  sideNavigation.addEventListener('click', (event) => {
    if (event.target.closest('a')) setSidebarOpen(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') setSidebarOpen(false);
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth >= 1024) setSidebarOpen(false);
    sideNavigation.setAttribute('aria-hidden', String(window.innerWidth < 1024 && !sideNavigation.classList.contains('is-open')));
  });

  fetch('/api/user/check')
    .then(async (response) => {
      if (response.status === 401) {
        window.location.href = '/login.html';
        return null;
      }
      const data = await response.json();
      if (!response.ok || !data.success || !data.user) {
        throw new Error(data.message || 'ไม่สามารถตรวจสอบสิทธิ์เมนูได้');
      }
      return data.user;
    })
    .then((user) => {
      if (!user || user.role !== 'admin') return;
      navigationLinks.innerHTML = [...adminStartLinks, ...sharedLinks, ...adminEndLinks].map(renderLink).join('');
      document.getElementById('settings-link').classList.remove('hidden');
    })
    .catch((error) => {
      console.error('Navigation permission check failed:', error);
      const errorElement = document.getElementById('navigation-error');
      errorElement.textContent = error.message;
      errorElement.classList.remove('hidden');
    });
})();
