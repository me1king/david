const service = new URLSearchParams(window.location.search).get('service')?.trim();
const context = document.querySelector<HTMLElement>('[data-thank-you-context]');

if (service) {
  if (context) {
    context.textContent = `Thanks for enquiring about ${service}. While you’re here, explore our other services.`;
  }

  document.querySelectorAll<HTMLAnchorElement>('[data-thank-you-service]').forEach((link) => {
    if (link.dataset.thankYouService === service) link.remove();
  });
}
