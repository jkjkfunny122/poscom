(() => {
  const sharedLinks = [
    { href: '/public/products.html', label: 'สินค้า' },
    { href: '/public/repair.html', label: 'งานซ่อม' },
    { href: '/public/warranty.html', label: 'การรับประกัน' },
    { href: '/public/inventory.html', label: 'คลังสินค้า' },
    { href: '/public/stock-movements.html', label: 'ประวัติสต็อก' },
    { href: '/public/customers.html', label: 'ข้อมูลสมาชิก' },
  ];
  const adminStartLinks = [{ href: '/public/index.html', label: 'แดชบอร์ด' }];
  const adminEndLinks = [{ href: '/public/finance.html', label: 'จัดการเงิน' }];
  const currentPage = window.location.pathname.split('/').pop();
  const profileIsActive = currentPage === 'profile.html';
  const settingsIsActive = currentPage === 'settings.html';

  function renderLink(link, mobile = false) {
    const active = currentPage === link.href.split('/').pop();
    const classes = mobile
      ? active
        ? 'block px-3 py-2 rounded-lg text-white bg-slate-700/50 font-medium'
        : 'block px-3 py-2 rounded-lg text-gray-300 hover:bg-slate-700 hover:text-white transition'
      : active
        ? 'text-white font-medium hover:text-blue-400 transition'
        : 'text-gray-300 hover:text-blue-400 transition';
    const currentAttribute = active ? ' aria-current="page"' : '';
    return `<a href="${link.href}" class="${classes}"${currentAttribute}>${link.label}</a>`;
  }

  document.body.insertAdjacentHTML('afterbegin', `
    <nav class="relative bg-slate-900 text-white shadow-md border-b border-slate-800">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="flex justify-between items-center h-16">
          <div class="hidden lg:flex items-center space-x-5" id="desktop-navigation-links"></div>
          <div class="hidden lg:flex items-center space-x-3">
            <a href="/public/profile.html" title="โปรไฟล์ผู้ใช้" class="p-2 rounded-full ${profileIsActive ? 'text-white bg-slate-800' : 'text-gray-300'} hover:text-white hover:bg-slate-800 transition" aria-label="โปรไฟล์ผู้ใช้"${profileIsActive ? ' aria-current="page"' : ''}>
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
            </a>
            <a id="desktop-settings-link" href="/public/settings.html" title="ตั้งค่าระบบ" class="hidden p-2 rounded-full ${settingsIsActive ? 'text-white bg-slate-800' : 'text-gray-300'} hover:text-white hover:bg-slate-800 transition" aria-label="ตั้งค่าระบบ"${settingsIsActive ? ' aria-current="page"' : ''}>
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
            </a>
            <a href="/logout" class="px-3 py-2 rounded-lg text-xs text-gray-300 hover:text-white hover:bg-slate-800 transition">ออกจากระบบ</a>
          </div>
          <div class="lg:hidden ml-auto flex items-center">
            <button id="mobile-toggle-btn" type="button" class="p-2 rounded-lg text-gray-300 hover:text-white hover:bg-slate-800 focus:outline-none" aria-label="เปิดเมนู" aria-expanded="false">
              <svg id="icon-open" class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16" /></svg>
              <svg id="icon-close" class="w-6 h-6 hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
        </div>
      </div>
      <div id="mobile-popup-menu" class="hidden lg:hidden absolute right-4 top-16 mt-2 w-64 bg-slate-800 border border-slate-700 rounded-xl shadow-2xl z-50 overflow-hidden">
        <div id="mobile-navigation-links" class="p-2 space-y-1"></div>
        <div class="border-t border-slate-700 bg-slate-900/50 p-2 flex justify-around items-center">
          <a href="/public/profile.html" class="px-3 py-2 rounded-lg ${profileIsActive ? 'text-white bg-slate-700' : 'text-gray-300'} hover:text-white hover:bg-slate-700 transition text-sm"${profileIsActive ? ' aria-current="page"' : ''}>โปรไฟล์</a>
          <a id="mobile-settings-link" href="/public/settings.html" class="hidden px-3 py-2 rounded-lg ${settingsIsActive ? 'text-white bg-slate-700' : 'text-gray-300'} hover:text-white hover:bg-slate-700 transition text-sm"${settingsIsActive ? ' aria-current="page"' : ''}>ตั้งค่า</a>
          <a href="/logout" class="px-3 py-2 rounded-lg text-gray-300 hover:text-white hover:bg-slate-700 transition text-sm">ออกจากระบบ</a>
        </div>
      </div>
      <div id="navigation-error" class="hidden px-4 py-2 text-center text-xs text-rose-300"></div>
    </nav>
  `);

  const desktopNavigationLinks = document.getElementById('desktop-navigation-links');
  const mobileNavigationLinks = document.getElementById('mobile-navigation-links');
  desktopNavigationLinks.innerHTML = sharedLinks.map((link) => renderLink(link)).join('');
  mobileNavigationLinks.innerHTML = sharedLinks.map((link) => renderLink(link, true)).join('');

  const toggleButton = document.getElementById('mobile-toggle-btn');
  const mobileMenu = document.getElementById('mobile-popup-menu');
  const iconOpen = document.getElementById('icon-open');
  const iconClose = document.getElementById('icon-close');

  toggleButton.addEventListener('click', (event) => {
    event.stopPropagation();
    const isOpen = mobileMenu.classList.toggle('hidden') === false;
    iconOpen.classList.toggle('hidden', isOpen);
    iconClose.classList.toggle('hidden', !isOpen);
    toggleButton.setAttribute('aria-expanded', String(isOpen));
  });

  document.addEventListener('click', (event) => {
    if (!mobileMenu.contains(event.target) && !toggleButton.contains(event.target)) {
      mobileMenu.classList.add('hidden');
      iconOpen.classList.remove('hidden');
      iconClose.classList.add('hidden');
      toggleButton.setAttribute('aria-expanded', 'false');
    }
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
      const allLinks = [...adminStartLinks, ...sharedLinks, ...adminEndLinks];
      desktopNavigationLinks.innerHTML = allLinks.map((link) => renderLink(link)).join('');
      mobileNavigationLinks.innerHTML = allLinks.map((link) => renderLink(link, true)).join('');
      document.getElementById('desktop-settings-link').classList.remove('hidden');
      document.getElementById('mobile-settings-link').classList.remove('hidden');
    })
    .catch((error) => {
      console.error('Navigation permission check failed:', error);
      const errorElement = document.getElementById('navigation-error');
      errorElement.textContent = error.message;
      errorElement.classList.remove('hidden');
    });
})();
