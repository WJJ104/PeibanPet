'use strict';

// 可复用的团子猫 SVG。主界面、悬浮窗、庆祝层、小组件共用同一套造型与状态类。
(function () {
  const markup = `
  <svg class="pet-svg" viewBox="0 0 240 240" role="img" aria-label="奶油橘团子猫">
    <ellipse class="pet-shadow" cx="120" cy="220" rx="58" ry="9" fill="rgba(112,72,44,.16)"/>

    <g class="pet-breathe">
      <g class="pet-tail">
        <path d="M162 190 C196 188 206 166 198 148 C194 140 184 142 184 151 C185 165 174 171 160 170 Z"
              fill="#FFB86B" stroke="#8A5A3B" stroke-width="3" stroke-linejoin="round"/>
        <path d="M190 154 C194 160 193 168 188 173" fill="none" stroke="#E59452" stroke-width="4" stroke-linecap="round"/>
      </g>

      <ellipse class="pet-body" cx="120" cy="178" rx="50" ry="46" fill="#FFB86B" stroke="#8A5A3B" stroke-width="3"/>
      <ellipse class="pet-belly" cx="120" cy="188" rx="29" ry="27" fill="#FFF0D8"/>
      <ellipse class="paw paw-left" cx="91" cy="211" rx="19" ry="10" fill="#FFD39B" stroke="#8A5A3B" stroke-width="3"/>
      <ellipse class="paw paw-right" cx="149" cy="211" rx="19" ry="10" fill="#FFD39B" stroke="#8A5A3B" stroke-width="3"/>

      <g class="pet-head">
        <path class="ear ear-left" d="M58 82 L50 34 Q50 25 59 29 L101 57 Z"
              fill="#FFB86B" stroke="#8A5A3B" stroke-width="3" stroke-linejoin="round"/>
        <path class="ear ear-right" d="M182 82 L190 34 Q190 25 181 29 L139 57 Z"
              fill="#FFB86B" stroke="#8A5A3B" stroke-width="3" stroke-linejoin="round"/>
        <path d="M61 63 L58 41 L82 58 Z" fill="#FF9F9F"/>
        <path d="M179 63 L182 41 L158 58 Z" fill="#FF9F9F"/>

        <path class="head-shape" d="M120 48 C166 48 190 76 190 113 C190 151 163 173 120 173 C77 173 50 151 50 113 C50 76 74 48 120 48 Z"
              fill="#FFB86B" stroke="#8A5A3B" stroke-width="3"/>
        <path d="M76 78 C88 62 106 56 120 56" fill="none" stroke="#FFD8A6" stroke-width="7" stroke-linecap="round" opacity=".8"/>

        <g class="eyes">
          <ellipse class="eye eye-left" cx="93" cy="112" rx="8" ry="11" fill="#4A342A"/>
          <ellipse class="eye eye-right" cx="147" cy="112" rx="8" ry="11" fill="#4A342A"/>
          <circle class="eye-shine" cx="90" cy="108" r="2.6" fill="#fff"/>
          <circle class="eye-shine" cx="144" cy="108" r="2.6" fill="#fff"/>
        </g>

        <ellipse class="blush blush-left" cx="73" cy="132" rx="13" ry="7" fill="#FF8F8F" opacity=".58"/>
        <ellipse class="blush blush-right" cx="167" cy="132" rx="13" ry="7" fill="#FF8F8F" opacity=".58"/>
        <path class="nose" d="M114 128 Q120 124 126 128 Q120 135 114 128 Z" fill="#D9675B"/>
        <path class="mouth" d="M120 134 L120 139 M120 139 C115 145 108 143 107 138 M120 139 C125 145 132 143 133 138"
              fill="none" stroke="#6B4636" stroke-width="2.6" stroke-linecap="round"/>
        <g class="whiskers" fill="none" stroke="#9A6A4B" stroke-width="2" stroke-linecap="round" opacity=".7">
          <path d="M62 122 L42 118 M62 130 L40 132"/>
          <path d="M178 122 L198 118 M178 130 L200 132"/>
        </g>
        <path class="forehead-star" d="M120 74 L123 82 L131 85 L123 88 L120 96 L117 88 L109 85 L117 82 Z" fill="#FFF3CF" opacity=".95"/>
      </g>

      <ellipse class="arm arm-left" cx="78" cy="174" rx="13" ry="22" fill="#FFC17F" stroke="#8A5A3B" stroke-width="3" transform="rotate(18 78 174)"/>
      <ellipse class="arm arm-right" cx="162" cy="174" rx="13" ry="22" fill="#FFC17F" stroke="#8A5A3B" stroke-width="3" transform="rotate(-18 162 174)"/>
    </g>

    <g class="fx fx-hearts" fill="#E97786">
      <path class="heart heart-1" d="M58 74 C48 62 32 70 38 83 C42 92 58 101 58 101 C58 101 74 92 78 83 C84 70 68 62 58 74 Z"/>
      <path class="heart heart-2" d="M181 58 C174 50 163 55 167 65 C170 72 181 78 181 78 C181 78 192 72 195 65 C199 55 188 50 181 58 Z"/>
      <path class="heart heart-3" d="M196 112 C190 105 181 109 184 117 C186 123 196 128 196 128 C196 128 206 123 208 117 C211 109 202 105 196 112 Z"/>
    </g>

    <g class="fx fx-sparkles" fill="#F4B942">
      <path class="sparkle sparkle-1" d="M42 102 L45 111 L54 114 L45 117 L42 126 L39 117 L30 114 L39 111 Z"/>
      <path class="sparkle sparkle-2" d="M198 86 L201 94 L209 97 L201 100 L198 108 L195 100 L187 97 L195 94 Z"/>
      <path class="sparkle sparkle-3" d="M83 42 L85 48 L91 50 L85 52 L83 58 L81 52 L75 50 L81 48 Z"/>
    </g>

    <g class="fx fx-food">
      <path d="M82 196 L158 196 L150 218 L90 218 Z" fill="#E97786" stroke="#8A5A3B" stroke-width="3" stroke-linejoin="round"/>
      <ellipse cx="120" cy="196" rx="38" ry="9" fill="#FFD7DC" stroke="#8A5A3B" stroke-width="3"/>
      <circle class="kibble k1" cx="105" cy="192" r="5" fill="#B97842"/>
      <circle class="kibble k2" cx="120" cy="189" r="5" fill="#B97842"/>
      <circle class="kibble k3" cx="135" cy="192" r="5" fill="#B97842"/>
      <circle class="crumb crumb-1" cx="76" cy="180" r="3" fill="#B97842"/>
      <circle class="crumb crumb-2" cx="164" cy="184" r="2.5" fill="#B97842"/>
    </g>

    <g class="fx fx-water" fill="#77B7D9">
      <path class="drop drop-1" d="M70 74 C64 84 62 89 66 94 C70 99 78 97 79 91 C80 85 75 79 70 74 Z"/>
      <path class="drop drop-2" d="M176 92 C171 100 169 105 173 109 C177 113 184 111 185 106 C186 101 181 96 176 92 Z"/>
      <path class="drop drop-3" d="M154 52 C150 59 148 63 151 67 C155 71 161 69 162 64 C163 60 158 56 154 52 Z"/>
    </g>

    <g class="fx fx-play">
      <path class="yarn-string" d="M193 202 C210 210 220 196 213 185" fill="none" stroke="#C85F38" stroke-width="3" stroke-linecap="round"/>
      <circle class="yarn-ball" cx="190" cy="196" r="22" fill="#C85F38" stroke="#8A5A3B" stroke-width="3"/>
      <path d="M174 184 C184 178 198 182 204 194 M172 196 C182 188 200 190 207 202 M178 210 C188 200 198 200 208 204"
            fill="none" stroke="#F6B08C" stroke-width="3" stroke-linecap="round"/>
    </g>

    <g class="fx fx-bath">
      <circle class="bubble bubble-1" cx="58" cy="150" r="12" fill="rgba(255,255,255,.72)" stroke="#8FC7D9" stroke-width="2"/>
      <circle class="bubble bubble-2" cx="188" cy="136" r="9" fill="rgba(255,255,255,.72)" stroke="#8FC7D9" stroke-width="2"/>
      <circle class="bubble bubble-3" cx="176" cy="72" r="7" fill="rgba(255,255,255,.72)" stroke="#8FC7D9" stroke-width="2"/>
      <circle class="bubble bubble-4" cx="70" cy="92" r="6" fill="rgba(255,255,255,.72)" stroke="#8FC7D9" stroke-width="2"/>
      <circle class="bubble bubble-5" cx="204" cy="176" r="5" fill="rgba(255,255,255,.72)" stroke="#8FC7D9" stroke-width="2"/>
      <g class="duck" transform="translate(150 188)">
        <ellipse cx="0" cy="10" rx="18" ry="11" fill="#F6C945" stroke="#8A5A3B" stroke-width="2.5"/>
        <circle cx="10" cy="0" r="9" fill="#F6C945" stroke="#8A5A3B" stroke-width="2.5"/>
        <path d="M18 0 L27 3 L18 6 Z" fill="#E98B3A"/>
        <circle cx="12" cy="-2" r="1.5" fill="#4A342A"/>
      </g>
    </g>

    <g class="fx fx-walk" fill="#7FA86B">
      <path class="leaf leaf-1" d="M42 176 C28 160 38 146 54 150 C58 166 52 174 42 176 Z"/>
      <path class="leaf leaf-2" d="M198 154 C212 138 202 124 186 128 C182 144 188 152 198 154 Z"/>
      <path class="leaf leaf-3" d="M64 86 C52 74 58 62 70 64 C75 76 71 83 64 86 Z"/>
      <path class="walk-line" d="M30 196 L16 196 M38 206 L20 206" fill="none" stroke="#B9C9A8" stroke-width="3" stroke-linecap="round"/>
    </g>
  </svg>`;

  window.PetAvatar = {
    markup,
    mount(id, options) {
      const host = document.getElementById(id);
      if (!host) return null;
      host.innerHTML = markup;
      if (window.Pet3D) {
        window.Pet3D.mount(host, Object.assign({ variant: id === 'w-pet-avatar' ? 'mini' : 'full' }, options || {}));
      }
      return host;
    },
    setAccessories(id, equipped, shop) {
      const host = document.getElementById(id);
      const instance = host && window.Pet3D ? window.Pet3D.get(host) : null;
      if (instance) instance.setAccessories(equipped, shop);
    }
  };
})();
