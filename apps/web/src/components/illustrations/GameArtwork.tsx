import React from 'react';
import type { GameKey } from '@game/protocol';

interface GameArtworkProps {
  gameKey: GameKey;
}

const BACKGROUNDS: Record<GameKey, string> = {
  'sumo-bumpers': 'linear-gradient(135deg, #49215f 0%, #b24e65 100%)',
  'memory-match': 'linear-gradient(135deg, #103c5c 0%, #166a8f 100%)',
  'water-sort': 'linear-gradient(135deg, #10493e 0%, #177861 100%)',
  jigsaw: 'linear-gradient(135deg, #3a206b 0%, #6838b8 100%)',
  'sliding-block': 'linear-gradient(135deg, #541d3b 0%, #8f2d56 100%)',
  mahjong: 'linear-gradient(135deg, #4f3117 0%, #8a541d 100%)',
  tangram: 'linear-gradient(135deg, #322266 0%, #5b3bbd 100%)',
  'flow-connect': 'linear-gradient(135deg, #123654 0%, #1c5b85 100%)',
  schulte: 'linear-gradient(135deg, #123a4c 0%, #18758b 100%)',
  unspool: 'linear-gradient(135deg, #3b211f 0%, #8b4039 100%)',
  'flappy-bird': 'linear-gradient(135deg, #165a74 0%, #2a9cb4 100%)',
  'twenty-four': 'linear-gradient(135deg, #ff7958 0%, #ea4f61 100%)',
  'mental-math': 'linear-gradient(135deg, #2148b7 0%, #5279e5 100%)',
  'game-2048': 'linear-gradient(135deg, #4b3915 0%, #856118 100%)',
  'bubble-shooter': 'linear-gradient(135deg, #521b41 0%, #8d2a64 100%)',
  sudoku: 'linear-gradient(135deg, #12453c 0%, #1d7362 100%)',
};

/**
 * 12 hình minh họa SVG độc bản cho danh mục 12 mini game của thương hiệu GAME.
 * Mỗi game có bảng màu nhận diện riêng và ký hiệu hỗ trợ nhận biết trực quan.
 */
export const GameArtwork: React.FC<GameArtworkProps> = ({ gameKey }) => {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: BACKGROUNDS[gameKey],
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <svg
        viewBox="0 0 320 200"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        style={{ width: '100%', height: '100%' }}
      >
        {/* Subtle arcade glow ring */}
        <circle cx="160" cy="100" r="82" fill="#ffffff" opacity="0.06" />
        {gameKey === 'sumo-bumpers' && <g>
          <ellipse cx="160" cy="145" rx="115" ry="30" fill="#f7dfb4" stroke="#eda06c" strokeWidth="8" />
          <circle cx="123" cy="100" r="37" fill="#ff4d6d" stroke="#fff" strokeWidth="3" />
          <circle cx="198" cy="100" r="37" fill="#4dabff" stroke="#fff" strokeWidth="3" />
          <path d="M89 112h68m7 0h68" stroke="#ffd23f" strokeWidth="10" />
          <circle cx="115" cy="89" r="5" fill="#241335" /><circle cx="132" cy="89" r="5" fill="#241335" />
          <circle cx="190" cy="89" r="5" fill="#241335" /><circle cx="207" cy="89" r="5" fill="#241335" />
        </g>}

        {gameKey === 'memory-match' && (
          <g>
            <g transform="rotate(-8 118 100)">
              <rect x="78" y="46" width="76" height="104" rx="14" fill="#25e2f5" stroke="#e6fcff" strokeWidth="3" />
              <polygon points="116,74 123,90 140,92 127,103 131,120 116,111 101,120 105,103 92,92 109,90" fill="#082436" />
            </g>
            <g transform="rotate(8 202 102)">
              <rect x="166" y="46" width="76" height="104" rx="14" fill="#ffd23f" stroke="#fff7cc" strokeWidth="3" />
              <polygon points="204,74 211,90 228,92 215,103 219,120 204,111 189,120 193,103 180,92 197,90" fill="#1a1338" />
            </g>
          </g>
        )}

        {gameKey === 'water-sort' && (
          <g>
            {/* Tube 1 */}
            <rect x="78" y="42" width="38" height="118" rx="18" fill="#0c2e28" stroke="#b9fff0" strokeWidth="3" />
            <rect x="82" y="120" width="30" height="35" rx="12" fill="#ff5e7e" />
            <circle cx="97" cy="137" r="5" fill="#fff" />
            <rect x="82" y="86" width="30" height="32" fill="#ffd23f" />
            <polygon points="97,96 104,109 90,109" fill="#1a1338" />
            {/* Tube 2 */}
            <rect x="141" y="34" width="38" height="118" rx="18" fill="#0c2e28" stroke="#ffd23f" strokeWidth="3" />
            <rect x="145" y="74" width="30" height="73" rx="12" fill="#25e2f5" />
            <rect x="154" y="103" width="12" height="12" rx="2" fill="#062130" />
            {/* Tube 3 empty */}
            <rect x="204" y="42" width="38" height="118" rx="18" fill="#0c2e28" stroke="#7fd8c4" strokeWidth="3" strokeDasharray="6 4" />
          </g>
        )}

        {gameKey === 'jigsaw' && (
          <g>
            <rect x="88" y="42" width="66" height="66" rx="12" fill="#25e2f5" stroke="#fff" strokeWidth="2.5" />
            <circle cx="154" cy="75" r="11" fill="#25e2f5" />
            <rect x="156" y="42" width="66" height="66" rx="12" fill="#ffd23f" opacity="0.25" stroke="#ffd23f" strokeWidth="2.5" strokeDasharray="6 4" />
            <rect x="88" y="110" width="66" height="54" rx="12" fill="#2ee59d" stroke="#fff" strokeWidth="2.5" />
            <g transform="translate(14 -10) rotate(9 189 135)">
              <rect x="156" y="110" width="66" height="54" rx="12" fill="#ff5e7e" stroke="#fff" strokeWidth="2.5" />
            </g>
          </g>
        )}

        {gameKey === 'sliding-block' && (
          <g>
            <rect x="82" y="34" width="148" height="132" rx="16" fill="#261021" stroke="#ff9db2" strokeWidth="3" />
            {/* Exit gate */}
            <rect x="226" y="84" width="14" height="34" rx="4" fill="#2ee59d" />
            {/* Blocks */}
            <rect x="94" y="46" width="34" height="68" rx="8" fill="#25e2f5" />
            <rect x="136" y="122" width="76" height="32" rx="8" fill="#a575ff" />
            {/* Target Gold Block */}
            <rect x="136" y="85" width="72" height="32" rx="8" fill="#ffd23f" stroke="#fff8cc" strokeWidth="2.5" />
            <path d="M162 101h24m-7-6 7 6-7 6" stroke="#1a1338" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}

        {gameKey === 'mahjong' && (
          <g>
            <rect x="76" y="62" width="56" height="78" rx="10" fill="#d9c6a3" transform="translate(0 7)" />
            <rect x="76" y="62" width="56" height="78" rx="10" fill="#fff9eb" stroke="#ffd23f" strokeWidth="3" />
            <circle cx="104" cy="101" r="14" fill="#ff5e7e" />
            <circle cx="104" cy="101" r="6" fill="#ffd23f" />

            <rect x="134" y="46" width="56" height="78" rx="10" fill="#bda882" transform="translate(0 7)" />
            <rect x="134" y="46" width="56" height="78" rx="10" fill="#e6dcc8" opacity="0.72" />

            <rect x="188" y="62" width="56" height="78" rx="10" fill="#d9c6a3" transform="translate(0 7)" />
            <rect x="188" y="62" width="56" height="78" rx="10" fill="#fff9eb" stroke="#ffd23f" strokeWidth="3" />
            <circle cx="216" cy="101" r="14" fill="#ff5e7e" />
            <circle cx="216" cy="101" r="6" fill="#ffd23f" />
          </g>
        )}

        {gameKey === 'tangram' && (
          <g>
            <polygon points="96,150 160,44 160,150" fill="#25e2f5" stroke="#fff" strokeWidth="2" />
            <polygon points="160,44 224,108 160,108" fill="#ffd23f" stroke="#fff" strokeWidth="2" />
            <polygon points="160,108 202,150 160,150" fill="#ff5e7e" stroke="#fff" strokeWidth="2" />
            <polygon points="202,108 232,108 232,150 202,150" fill="#2ee59d" stroke="#fff" strokeWidth="2" />
          </g>
        )}

        {gameKey === 'flow-connect' && (
          <g>
            <rect x="86" y="36" width="148" height="128" rx="16" fill="#0c2238" stroke="#6cc6f5" strokeWidth="2.5" />
            <path d="M112 64h64v72h32" stroke="#ffd23f" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M112 136h34V96h62" stroke="#25e2f5" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="112" cy="64" r="12" fill="#ffd23f" />
            <circle cx="208" cy="136" r="12" fill="#ffd23f" />
            <circle cx="112" cy="136" r="12" fill="#25e2f5" />
            <circle cx="208" cy="96" r="12" fill="#25e2f5" />
          </g>
        )}

        {gameKey === 'schulte' && (
          <g>
            {Array.from({ length: 25 }, (_, index) => {
              const x = 76 + (index % 5) * 34;
              const y = 38 + Math.floor(index / 5) * 30;
              return <rect key={index} x={x} y={y} width="28" height="24" rx="5" fill={index % 4 === 0 ? '#ffd23f' : '#25e2f5'} opacity={index % 4 === 0 ? 1 : .72} />;
            })}
            <text x="160" y="178" textAnchor="middle" fill="#fff" fontSize="18" fontWeight="900" fontFamily="Nunito, sans-serif">1 → 100</text>
          </g>
        )}

        {gameKey === 'unspool' && (
          <g stroke="#f08d7d" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M92 60h76l-14-12M168 60l-14 12" />
            <path d="M228 144V70l-12 14M228 70l12 14" />
            <path d="M78 138h76l-14-12M154 138l-14 12" />
          </g>
        )}

        {gameKey === 'flappy-bird' && (
          <g>
            <rect x="100" y="34" width="120" height="132" rx="18" fill="#83d8ec" stroke="#e8ffff" strokeWidth="3" />
            <path d="M102 126h116" stroke="#f8d26a" strokeWidth="20" />
            <rect x="122" y="54" width="22" height="72" rx="8" fill="#6cbb59" stroke="#214c42" strokeWidth="3" />
            <rect x="180" y="36" width="22" height="64" rx="8" fill="#6cbb59" stroke="#214c42" strokeWidth="3" />
            <circle cx="160" cy="102" r="18" fill="#ffd23f" stroke="#fff8d0" strokeWidth="3" />
            <path d="M153 109c10 7 18 0 20-6" stroke="#d56a35" strokeWidth="3" strokeLinecap="round" />
            <circle cx="166" cy="96" r="3" fill="#16253b" />
            <path d="M144 100 132 96l12-5" fill="#ff8c43" />
          </g>
        )}

        {gameKey === 'game-2048' && (
          <g>
            <rect x="88" y="38" width="64" height="58" rx="12" fill="#25e2f5" />
            <text x="120" y="75" textAnchor="middle" fill="#062130" fontSize="24" fontWeight="900" fontFamily="Nunito, sans-serif">
              64
            </text>
            <rect x="164" y="38" width="68" height="58" rx="12" fill="#a575ff" />
            <text x="198" y="75" textAnchor="middle" fill="#fff" fontSize="22" fontWeight="900" fontFamily="Nunito, sans-serif">
              128
            </text>
            <rect x="88" y="106" width="144" height="58" rx="14" fill="#ffd23f" stroke="#fff7cc" strokeWidth="3" />
            <text x="160" y="144" textAnchor="middle" fill="#1a1338" fontSize="28" fontWeight="900" fontFamily="Nunito, sans-serif">
              2048
            </text>
          </g>
        )}

        {gameKey === 'twenty-four' && (
          <g>
            {[0, 1, 2, 3].map((index) => <g key={index} transform={`rotate(${(index - 1.5) * 8} ${160 + (index - 1.5) * 35} 105)`}>
              <rect x={98 + index * 34} y={48 + (index % 2) * 12} width="66" height="104" rx="12" fill="#fffdf8" stroke="#ffe2d5" strokeWidth="3" />
              <text x={131 + index * 34} y={111 + (index % 2) * 12} textAnchor="middle" fill="#231c26" fontSize="36" fontWeight="900" fontFamily="Nunito, sans-serif">{[3, 5, 10, 3][index]}</text>
            </g>)}
            <circle cx="160" cy="168" r="19" fill="#2fb37b" stroke="#fff" strokeWidth="3" />
            <text x="160" y="176" textAnchor="middle" fill="#fff" fontSize="26" fontWeight="900">24</text>
          </g>
        )}

        {gameKey === 'mental-math' && (
          <g>
            <rect x="72" y="58" width="176" height="84" rx="18" fill="#fffdf8" stroke="#d9dfeb" strokeWidth="3" />
            <text x="160" y="116" textAnchor="middle" fill="#172036" fontSize="42" fontWeight="900" fontFamily="Arial, sans-serif">−8 + 13 = ?</text>
            <rect x="126" y="151" width="68" height="24" rx="12" fill="#3157d5" />
          </g>
        )}

        {gameKey === 'bubble-shooter' && (
          <g>
            <circle cx="116" cy="58" r="18" fill="#ff5e7e" />
            <circle cx="152" cy="58" r="18" fill="#ff5e7e" />
            <circle cx="188" cy="58" r="18" fill="#25e2f5" />
            <circle cx="134" cy="88" r="18" fill="#ffd23f" />
            <circle cx="170" cy="88" r="18" fill="#ff5e7e" />
            <path d="M160 162 122 122l44-30" stroke="#fff" strokeWidth="3" strokeDasharray="5 5" />
            <circle cx="160" cy="162" r="16" fill="#ff5e7e" stroke="#fff" strokeWidth="3" />
          </g>
        )}

        {gameKey === 'sudoku' && (
          <g>
            <rect x="96" y="36" width="128" height="128" rx="14" fill="#0d2e28" stroke="#7ef2d4" strokeWidth="3" />
            <path d="M139 36v128M181 36v128M96 79h128M96 121h128" stroke="#3aa38b" strokeWidth="2" />
            <text x="118" y="66" textAnchor="middle" fill="#ffd23f" fontSize="24" fontWeight="900" fontFamily="Nunito, sans-serif">
              7
            </text>
            <text x="160" y="108" textAnchor="middle" fill="#25e2f5" fontSize="24" fontWeight="900" fontFamily="Nunito, sans-serif">
              9
            </text>
            <text x="202" y="150" textAnchor="middle" fill="#2ee59d" fontSize="24" fontWeight="900" fontFamily="Nunito, sans-serif">
              4
            </text>
          </g>
        )}
      </svg>
    </div>
  );
};
