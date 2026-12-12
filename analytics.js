// Keep the original analytics property restricted to the public host.
if (location.hostname === 'sohyunkim3.github.io') {
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', 'G-3KG1H16RN8');
  const tag = document.createElement('script');
  tag.async = true;
  tag.src = 'https://www.googletagmanager.com/gtag/js?id=G-3KG1H16RN8';
  document.head.append(tag);
}
