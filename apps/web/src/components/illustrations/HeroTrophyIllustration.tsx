import React from 'react';

/**
 * Minh họa thương hiệu riêng của GAME trên trang đầu:
 * Chiếc Cúp Quán Quân vàng kết hợp các mảnh Puzzle, khối Lights Out, Tangram và sao Arcade.
 */
export const HeroTrophyIllustration: React.FC = () => {
  return (
    <svg
      viewBox="0 0 460 340"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Minh họa cúp vô địch Đấu Trường Mini Game"
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      <defs>
        <radialGradient id="hero_aura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#8a5cff" stopOpacity="0.48" />
          <stop offset="60%" stopColor="#25e2f5" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#13102b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="cup_gold" x1="160" y1="68" x2="300" y2="235" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fff099" />
          <stop offset="45%" stopColor="#ffd23f" />
          <stop offset="100%" stopColor="#e59400" />
        </linearGradient>
        <linearGradient id="puzzle_cyan" x1="46" y1="70" x2="132" y2="154" gradientUnits="userSpaceOnUse">
          <stop stopColor="#5ff2ff" />
          <stop offset="1" stopColor="#00b4d8" />
        </linearGradient>
        <linearGradient id="puzzle_coral" x1="330" y1="75" x2="418" y2="165" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ff859d" />
          <stop offset="1" stopColor="#eb3460" />
        </linearGradient>
      </defs>

      {/* Glowing Arcade Stage Aura */}
      <ellipse cx="230" cy="180" rx="205" ry="145" fill="url(#hero_aura)" />
      <ellipse cx="230" cy="288" rx="150" ry="24" fill="#0b071d" opacity="0.55" />
      <ellipse cx="230" cy="284" rx="124" ry="16" fill="#25e2f5" opacity="0.2" />

      {/* Left Floating Cyan Jigsaw Puzzle Piece */}
      <g transform="rotate(-11 92 118)">
        <rect x="52" y="82" width="74" height="74" rx="16" fill="#007f99" transform="translate(0 6)" />
        <rect x="52" y="82" width="74" height="74" rx="16" fill="url(#puzzle_cyan)" stroke="#e6fcff" strokeWidth="3" />
        <circle cx="126" cy="119" r="13" fill="url(#puzzle_cyan)" />
        <circle cx="89" cy="82" r="12" fill="url(#puzzle_cyan)" />
        <path d="M76 118h26M89 105v26" stroke="#082436" strokeWidth="5" strokeLinecap="round" />
      </g>

      {/* Right Floating Coral Mini Lights-Out / 2048 Cube */}
      <g transform="rotate(10 374 118)">
        <rect x="334" y="80" width="78" height="78" rx="18" fill="#9c1839" transform="translate(0 6)" />
        <rect x="334" y="80" width="78" height="78" rx="18" fill="url(#puzzle_coral)" stroke="#ffe3e9" strokeWidth="3" />
        <rect x="346" y="92" width="23" height="23" rx="6" fill="#ffd23f" />
        <rect x="376" y="92" width="23" height="23" rx="6" fill="#2c1738" opacity="0.55" />
        <rect x="346" y="122" width="23" height="23" rx="6" fill="#2c1738" opacity="0.55" />
        <rect x="376" y="122" width="23" height="23" rx="6" fill="#ffd23f" />
      </g>

      {/* Bottom Left Emerald Tangram & Token Cluster */}
      <g transform="rotate(-6 88 238)">
        <polygon points="48,256 88,204 124,256" fill="#0e8f5b" transform="translate(0 5)" />
        <polygon points="48,256 88,204 124,256" fill="#2ee59d" stroke="#dcfff0" strokeWidth="2.5" />
        <circle cx="87" cy="239" r="7" fill="#073322" />
      </g>

      {/* Bottom Right Violet Arcade Controller Badge */}
      <g transform="rotate(8 375 236)">
        <rect x="334" y="208" width="84" height="54" rx="20" fill="#5226a8" transform="translate(0 5)" />
        <rect x="334" y="208" width="84" height="54" rx="20" fill="#9d6bff" stroke="#efe6ff" strokeWidth="2.5" />
        <circle cx="358" cy="235" r="8" fill="#ffd23f" />
        <circle cx="390" cy="229" r="5.5" fill="#25e2f5" />
        <circle cx="398" cy="242" r="5.5" fill="#ff5e7e" />
      </g>

      {/* Center Champion Trophy Handles */}
      <path
        d="M162 96H134c-6 0-11 5-10 12 4 31 23 50 48 54"
        stroke="#ffb800"
        strokeWidth="13"
        strokeLinecap="round"
      />
      <path
        d="M298 96h28c6 0 11 5 10 12-4 31-23 50-48 54"
        stroke="#ffb800"
        strokeWidth="13"
        strokeLinecap="round"
      />

      {/* Trophy Stem & Base */}
      <rect x="212" y="196" width="36" height="44" rx="8" fill="#d98a00" />
      <rect x="182" y="234" width="96" height="20" rx="10" fill="#f5aa00" />
      <rect x="164" y="252" width="132" height="34" rx="12" fill="#2b2260" stroke="#a695ff" strokeWidth="3" />
      <rect x="184" y="261" width="92" height="16" rx="8" fill="#ffd23f" />
      <text
        x="230"
        y="273"
        textAnchor="middle"
        fill="#1a1338"
        fontSize="11.5"
        fontWeight="900"
        fontFamily="Nunito, sans-serif"
      >
        ĐẤU TRƯỜNG
      </text>

      {/* Trophy Cup Body */}
      <path
        d="M158 72h144v54c0 44-32 76-72 76s-72-32-72-76V72Z"
        fill="url(#cup_gold)"
        stroke="#fff7cc"
        strokeWidth="4"
      />
      {/* Trophy Highlight Sheen */}
      <path
        d="M176 86h18v38c0 22 8 39 21 50-24-8-39-29-39-54V86Z"
        fill="#ffffff"
        opacity="0.38"
      />

      {/* Star Emblem Inside Trophy */}
      <polygon
        points="230,96 239,116 261,118 244,133 249,154 230,143 211,154 216,133 199,118 221,116"
        fill="#1b1440"
      />
      <polygon
        points="230,103 236,117 251,119 240,129 243,144 230,136 217,144 220,129 209,119 224,117"
        fill="#25e2f5"
      />

      {/* Crown / Sparkles Above Trophy */}
      <path d="M230 24l6 15 16 2-12 11 3 15-13-8-13 8 3-15-12-11 16-2 6-15Z" fill="#ffd23f" />
      <circle cx="145" cy="46" r="6" fill="#25e2f5" />
      <circle cx="318" cy="48" r="7" fill="#ff5e7e" />
      <circle cx="305" cy="188" r="5" fill="#2ee59d" />
      <circle cx="152" cy="192" r="5" fill="#ffd23f" />
    </svg>
  );
};
