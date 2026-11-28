// Avatar ilustrado (SVG). A boca anima enquanto o avatar fala.
// Mais tarde pode ser trocado por vídeo ou por um avatar 3D sem mudar o resto da app.
const Avatar = (() => {
  let root = null;

  function mount(container, { name = 'Avatar', skin = '#f1c7a5', hair = '#6b4226' } = {}) {
    container.innerHTML = `
      <div class="avatar">
        <svg class="avatar-svg" viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r="92" fill="#e8f1ff"/>
          <path d="M30 200 Q100 118 170 200 Z" fill="#4c7bd9"/>
          <rect x="88" y="130" width="24" height="26" fill="${skin}"/>
          <ellipse cx="100" cy="92" rx="48" ry="56" fill="${skin}"/>
          <path d="M50 88 Q46 36 100 34 Q154 36 150 88 Q140 60 100 60 Q62 60 50 88 Z" fill="${hair}"/>
          <ellipse cx="82" cy="95" rx="6" ry="7" fill="#2b2b2b"/>
          <ellipse cx="118" cy="95" rx="6" ry="7" fill="#2b2b2b"/>
          <path class="mouth closed" d="M84 118 Q100 124 116 118" fill="none" stroke="#8a3b3b" stroke-width="4" stroke-linecap="round"/>
          <ellipse class="mouth open" cx="100" cy="120" rx="10" ry="6" fill="#8a3b3b"/>
        </svg>
        <div class="avatar-name">${name}</div>
      </div>`;
    root = container.querySelector('.avatar');
  }

  function setSpeaking(on) {
    if (root) root.classList.toggle('speaking', on);
  }

  return { mount, setSpeaking };
})();
