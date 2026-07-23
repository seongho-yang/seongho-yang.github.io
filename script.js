const menuToggle = document.querySelector('.menu-toggle');
const siteNav = document.querySelector('#site-nav');

document.documentElement.dataset.siteReady = 'true';

menuToggle?.addEventListener('click', () => {
  const isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
  menuToggle.setAttribute('aria-expanded', String(!isOpen));
  siteNav?.classList.toggle('is-open', !isOpen);
});

siteNav?.addEventListener('click', (event) => {
  if (event.target instanceof HTMLAnchorElement && window.innerWidth < 768) {
    menuToggle?.setAttribute('aria-expanded', 'false');
    siteNav.classList.remove('is-open');
  }
});
