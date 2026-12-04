const buttons = document.querySelectorAll('[data-language]');
const sections = document.querySelectorAll('[data-document]');

function showLanguage(language) {
  document.documentElement.lang = language;
  for (const section of sections) section.hidden = section.dataset.document !== language;
  for (const button of buttons) {
    button.setAttribute('aria-pressed', String(button.dataset.language === language));
  }
  const heading = document.querySelector('article:not([hidden]) h1');
  const title = heading.textContent;
  document.title = title.includes('CLAIRE & CO.') ? title : title + ' · CLAIRE & CO.';
}

for (const button of buttons) {
  button.addEventListener('click', () => {
    const language = button.dataset.language;
    localStorage.setItem('claire-language', language);
    showLanguage(language);
  });
}
showLanguage(localStorage.getItem('claire-language') === 'en' ? 'en' : 'vi');
