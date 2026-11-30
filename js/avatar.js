// Avatar das conversas: uma personagem desenhada à mão (SVG), no estilo "caderno de casa":
// traço a tinta, papel, casaco escuro e um lenço argila. É a mesma personagem em todos os idiomas.
//
// Estados (classes no elemento .avatar):
//   speaking  - fala: a boca mexe e o olhar desvia-se ligeiramente
//   listening - ouve o microfone: ondas junto à orelha, olhar para o aluno
//   happy     - reação a uma resposta aceite: sorriso e olhos semicerrados
//   doubt     - reação a uma resposta não reconhecida: sobrancelha levantada
// Pestaneja sozinho de vez em quando (não pestaneja com "movimento reduzido").
const Avatar = (() => {
  let root = null;
  let blinkTimer = null;
  let reactTimer = null;

  const reducedMotion = () =>
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  const INK = 'var(--ink)';
  const SKIN = '#f1cfb4';
  const HAIR = '#3a2a1f';

  let mounts = 0;
  // O id do recorte é único em cada montagem (pode haver mais do que um avatar na página).
  const svg = (clip) => `
    <svg class="avatar-svg" viewBox="0 0 200 200" aria-hidden="true" focusable="false">
      <defs><clipPath id="${clip}"><circle cx="100" cy="100" r="93"/></clipPath></defs>
      <circle cx="100" cy="100" r="94" fill="var(--card)" stroke="var(--line)" stroke-width="2"/>
      <!-- casaco escuro e lenço argila, recortados pelo círculo -->
      <path d="M34 200 Q42 150 76 140 L124 140 Q158 150 166 200 Z" fill="var(--dark)" clip-path="url(#${clip})"/>
      <path d="M80 140 Q100 162 120 140 L116 136 Q100 150 84 136 Z" fill="var(--clay)"/>
      <path d="M100 152 l-7 22 l7 -4 l7 4 Z" fill="var(--clay)" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
      <!-- pescoço -->
      <path d="M88 118 L88 140 Q100 146 112 140 L112 118 Z" fill="${SKIN}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
      <g class="head">
        <!-- cabelo de trás (carrapito) -->
        <circle cx="100" cy="30" r="15" fill="${HAIR}" stroke="${INK}" stroke-width="2"/>
        <!-- orelhas -->
        <ellipse cx="55" cy="90" rx="7" ry="11" fill="${SKIN}" stroke="${INK}" stroke-width="2"/>
        <ellipse cx="145" cy="90" rx="7" ry="11" fill="${SKIN}" stroke="${INK}" stroke-width="2"/>
        <!-- rosto -->
        <path d="M56 82 Q56 40 100 40 Q144 40 144 82 Q144 128 100 134 Q56 128 56 82 Z" fill="${SKIN}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
        <!-- franja -->
        <path d="M55 84 Q52 42 100 38 Q148 42 145 84 Q138 62 118 58 Q104 70 78 64 Q62 68 55 84 Z" fill="${HAIR}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
        <!-- sobrancelhas -->
        <path class="brow brow-l" d="M72 76 Q80 71 89 75" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
        <path class="brow brow-r" d="M111 75 Q120 71 128 76" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
        <!-- olhos: as pupilas movem-se (olhar), o grupo fecha (pestanejar) -->
        <g class="eyes">
          <ellipse cx="81" cy="89" rx="7.5" ry="6.5" fill="#fffdf8" stroke="${INK}" stroke-width="1.8"/>
          <ellipse cx="119" cy="89" rx="7.5" ry="6.5" fill="#fffdf8" stroke="${INK}" stroke-width="1.8"/>
          <g class="pupils">
            <circle cx="81" cy="89.5" r="3.6" fill="${INK}"/>
            <circle cx="119" cy="89.5" r="3.6" fill="${INK}"/>
          </g>
        </g>
        <!-- olhos sorridentes (só na reação "happy") -->
        <g class="eyes-happy" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round">
          <path d="M74 91 Q81 84 88 91"/>
          <path d="M112 91 Q119 84 126 91"/>
        </g>
        <!-- nariz e bochechas -->
        <path d="M100 95 Q97 106 102 108" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
        <ellipse cx="72" cy="107" rx="7" ry="4" fill="var(--clay-soft)"/>
        <ellipse cx="128" cy="107" rx="7" ry="4" fill="var(--clay-soft)"/>
        <!-- bocas: uma por estado -->
        <path class="mouth m-rest" d="M88 117 Q100 124 112 117" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse class="mouth m-talk" cx="100" cy="119" rx="8" ry="5.5" fill="#6e2a1a" stroke="${INK}" stroke-width="2"/>
        <path class="mouth m-happy" d="M86 115 Q100 132 114 115 Z" fill="#6e2a1a" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
        <path class="mouth m-doubt" d="M89 120 Q96 116 102 119 Q107 121 112 117" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
      </g>
      <!-- ondas de som junto à orelha (estado "listening") -->
      <g class="listen-waves" fill="none" stroke="var(--clay)" stroke-width="2.6" stroke-linecap="round">
        <path class="w1" d="M160 82 Q166 90 160 98"/>
        <path class="w2" d="M167 76 Q177 90 167 104"/>
        <path class="w3" d="M174 70 Q188 90 174 110"/>
      </g>
    </svg>`;

  function stopBlinking() {
    if (blinkTimer) clearTimeout(blinkTimer);
    blinkTimer = null;
  }

  // Pestaneja a intervalos irregulares (2,5 a 6 s). Para sozinho quando o avatar sai do ecrã.
  function scheduleBlink() {
    stopBlinking();
    if (reducedMotion()) return;
    blinkTimer = setTimeout(() => {
      if (!root || !root.isConnected) return stopBlinking();
      root.classList.add('blink');
      setTimeout(() => root && root.classList.remove('blink'), 140);
      scheduleBlink();
    }, 2500 + Math.random() * 3500);
  }

  // "partner" traz o nome da personagem em cada curso.
  function mount(container, { name = 'Avatar' } = {}) {
    container.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'avatar';
    wrap.innerHTML = svg('avatar-clip-' + ++mounts);
    const label = document.createElement('div');
    label.className = 'avatar-name';
    label.textContent = name;
    wrap.appendChild(label);
    container.appendChild(wrap);
    root = wrap;
    scheduleBlink();
  }

  function setSpeaking(on) {
    if (root) root.classList.toggle('speaking', on);
  }

  function setListening(on) {
    if (root) root.classList.toggle('listening', on);
  }

  // Reação curta a uma resposta: 'happy' (aceite) ou 'doubt' (não reconhecida).
  function react(kind) {
    if (!root) return;
    root.classList.remove('happy', 'doubt');
    if (reactTimer) clearTimeout(reactTimer);
    root.classList.add(kind);
    reactTimer = setTimeout(() => root && root.classList.remove(kind), 1800);
  }

  return { mount, setSpeaking, setListening, react };
})();
