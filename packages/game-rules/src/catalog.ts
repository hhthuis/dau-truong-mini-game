import type { Difficulty, GameKey, GenericStageBoardView, RoundConfig } from '@game/protocol';
import { parseFlowRef } from './flowConnect';
import { UNSPOOL_POOL_REFS } from './unspool';

export type GameAccent = 'yellow' | 'cyan' | 'coral' | 'emerald' | 'violet' | 'amber';

export interface GameLevelOption {
  levelRef: string;
  label: string;
  sourceParameterNote: string;
  recommendedDurationSec: number;
  targetSteps: number;
}

export interface GameCatalogItem {
  key: GameKey;
  name: string;
  tagline: string;
  categoryBadge: string;
  accent: GameAccent;
  milestone: 'M2' | 'M4' | 'M5';
  objective: string;
  controlsSummary: string;
  howToPlay: string[];
  progressFormula: string;
  colorAccessibilityNote: string;
  defaultRestartAllowed: boolean;
  difficultyRuleNote: string;
  levelsByDifficulty: Record<Difficulty, GameLevelOption[]>;
}

export const GAME_CATALOG: GameCatalogItem[] = [
  {
    key: 'sumo-bumpers', name: 'Sumo Bumpers', tagline: 'Đẩy đối thủ khỏi sân, giành 3 điểm để thắng.',
    categoryBadge: 'Đối kháng', accent: 'coral', milestone: 'M4',
    objective: 'Người sống cuối mỗi lượt được 1 điểm. Ai đạt 3 điểm trước thắng trận.',
    controlsSummary: 'WASD / phím mũi tên để di chuyển, Space để Dash; điện thoại kéo và chạm DASH.',
    howToPlay: ['Tất cả người chơi đủ điều kiện cùng thi đấu trên một sân.', 'Đẩy đối thủ xuống nước và tránh các phần sàn đang sụp.', 'Người sống cuối lượt được 1 điểm; tất cả trở lại ở lượt kế tiếp. Ai đạt 3 điểm trước thắng.'],
    progressFormula: 'Điểm Sumo / 3', colorAccessibilityNote: 'Nhân vật có tên và màu riêng.',
    defaultRestartAllowed: false, difficultyRuleNote: 'Một sân cố định, tối đa 30 người, thắng ở 3 điểm.',
    levelsByDifficulty: Object.fromEntries(['easy', 'medium', 'hard'].map((difficulty) => [difficulty, [
      { levelRef: 'sumo-first-to-3', label: 'Đấu trường Sumo · 3 điểm', sourceParameterNote: '2–30 người cùng sân', recommendedDurationSec: 600, targetSteps: 3 },
    ]])) as Record<Difficulty, GameLevelOption[]>,
  },
  {
    key: 'memory-match',
    name: 'Lật thẻ nhớ',
    tagline: 'Lật mở từng đôi huy hiệu bí ẩn, ghi nhớ vị trí thần tốc.',
    categoryBadge: 'Trí nhớ',
    accent: 'cyan',
    milestone: 'M4',
    objective: 'Tìm và lật ngửa toàn bộ các cặp thẻ có biểu tượng giống nhau.',
    controlsSummary: 'Chạm mở lần lượt 2 thẻ mỗi lượt. Trùng hình giữ ngửa, khác hình tự úp sau nhịp nghỉ ngắn.',
    howToPlay: [
      'Chạm vào hai lá bài đang úp để xem biểu tượng bên dưới do máy chủ mở.',
      'Nếu hai lá trùng biểu tượng, cặp thẻ được khóa mở; nếu khác sẽ úp lại sau khoảng nghỉ cố định.',
      'Trong lúc đang so hai thẻ, lá thứ ba tạm khóa để đảm bảo công bằng.',
    ],
    progressFormula: 'Số cặp đã tìm / tổng số cặp',
    colorAccessibilityNote: 'Mỗi cặp thẻ có hình khối riêng biệt kết hợp màu nền tương phản.',
    defaultRestartAllowed: false,
    difficultyRuleNote: 'Dùng bộ thẻ và cách xáo Fisher–Yates của Memoria; ánh xạ 6/10/15 cặp trên lưới 3×4, 4×5, 5×6 để vừa màn 360 px.',
    levelsByDifficulty: {
      easy: [
        { levelRef: 'mem-easy-01', label: 'Source 3×4 #1 · 6 Cặp Huy Hiệu Arcade', sourceParameterNote: '12 lá (6 cặp)', recommendedDurationSec: 75, targetSteps: 6 },
        { levelRef: 'mem-easy-02', label: 'Source 3×4 #2 · 6 Cặp Kho Báu Sao', sourceParameterNote: '12 lá (6 cặp)', recommendedDurationSec: 75, targetSteps: 6 },
      ],
      medium: [
        { levelRef: 'mem-med-01', label: 'Source 4×5 #1 · 10 Cặp Cổ Vật', sourceParameterNote: '20 lá (10 cặp)', recommendedDurationSec: 120, targetSteps: 10 },
        { levelRef: 'mem-med-02', label: 'Source 4×5 #2 · 10 Cặp Hành Tinh', sourceParameterNote: '20 lá (10 cặp)', recommendedDurationSec: 120, targetSteps: 10 },
      ],
      hard: [
        { levelRef: 'mem-hard-01', label: 'Source 5×6 #1 · 15 Cặp Siêu Cấp', sourceParameterNote: '30 lá (15 cặp)', recommendedDurationSec: 180, targetSteps: 15 },
        { levelRef: 'mem-hard-02', label: 'Source 5×6 #2 · 15 Cặp Tinh Tú', sourceParameterNote: '30 lá (15 cặp)', recommendedDurationSec: 180, targetSteps: 15 },
      ],
    },
  },
  {
    key: 'water-sort',
    name: 'Water Sort',
    tagline: 'Chiết rót các tầng dung dịch màu kèm ký hiệu về đúng từng ống.',
    categoryBadge: 'Phân loại',
    accent: 'emerald',
    milestone: 'M4',
    objective: 'Gom mỗi màu nước vào đầy một ống riêng, các ống dự phòng để trống.',
    controlsSummary: 'Chạm chọn ống nguồn rồi chạm ống đích (chọn–chọn thân thiện với điện thoại).',
    howToPlay: [
      'Chạm ống thứ nhất để nhấc nhẹ ống nguồn, chạm ống thứ hai để rót lớp màu trên cùng sang.',
      'Chỉ rót được sang ống còn chỗ trống và có lớp màu trên đỉnh trùng nhau (hoặc ống hoàn toàn trống).',
      'Mỗi chai có tối đa bốn lớp nước; hai chai trống giúp chuyển màu khi sắp xếp.',
    ],
    progressFormula: 'Số ống đầy đúng một màu / tổng số màu',
    colorAccessibilityNote: 'Các màu nước của Decanta có sắc độ khác nhau; cần kiểm tra thêm với người chơi gặp khó khăn khi phân biệt màu.',
    defaultRestartAllowed: true,
    difficultyRuleNote: 'Rút ngẫu nhiên từ kho đề đã solver phân loại: 50 đề dễ (>5 lời giải tối ưu), 50 đề vừa (3–4), 25 đề khó (1); số màu, sức chứa và 2 chai trống giữ nguyên theo mức.',
    levelsByDifficulty: {
      easy: [
        { levelRef: 'ws-easy-bank', label: 'Kho 50 đề · hơn 5 lời giải tối ưu', sourceParameterNote: '6 chai · 4 màu · 4 lớp · 2 chai trống', recommendedDurationSec: 90, targetSteps: 12 },
      ],
      medium: [
        { levelRef: 'ws-med-bank', label: 'Kho 50 đề · 3–4 lời giải tối ưu', sourceParameterNote: '8 chai · 6 màu · 4 lớp · 2 chai trống', recommendedDurationSec: 150, targetSteps: 16 },
      ],
      hard: [
        { levelRef: 'ws-hard-bank', label: 'Kho 25 đề · 1 lời giải tối ưu', sourceParameterNote: '10 chai · 8 màu · 4 lớp · 2 chai trống', recommendedDurationSec: 240, targetSteps: 22 },
      ],
    },
  },
  {
    key: 'jigsaw',
    name: 'Ghép tranh Jigsaw',
    tagline: 'Kéo các mảnh ảnh thật lại gần nhau để chúng tự nối thành bức tranh.',
    categoryBadge: 'Ghép hình',
    accent: 'violet',
    milestone: 'M4',
    objective: 'Nối toàn bộ mảnh ghép thành một bức ảnh hoàn chỉnh.',
    controlsSummary: 'Kéo thả mảnh để ghép cạnh khớp; kéo nền để di chuyển bàn, chụm hai ngón để phóng to.',
    howToPlay: [
      'Các mảnh giữ nguyên hướng, không cần xoay.',
      'Kéo hai mảnh có cạnh đúng lại gần nhau; chúng sẽ tự nối thành một nhóm.',
      'Hoàn thành khi tất cả mảnh đã nối thành một bức ảnh.',
    ],
    progressFormula: 'Số mảnh trong nhóm lớn nhất / tổng số mảnh',
    colorAccessibilityNote: 'Viền khớp và họa tiết tranh rõ nét, có phản hồi sáng viền khi mảnh đã khóa đúng.',
    defaultRestartAllowed: false,
    difficultyRuleNote: 'Raketten1963/jigsawpuzzlegame cắt 7 ảnh người dùng cung cấp thành 20, 30 hoặc 60 mảnh; không xoay mảnh.',
    levelsByDifficulty: {
      easy: [
        { levelRef: 'jig-easy-01', label: 'Dễ · 20 mảnh · ảnh ngẫu nhiên', sourceParameterNote: '20 mảnh · không xoay', recommendedDurationSec: 150, targetSteps: 19 },
        { levelRef: 'jig-easy-02', label: 'Dễ · 20 mảnh · đề dự phòng', sourceParameterNote: '20 mảnh · không xoay', recommendedDurationSec: 150, targetSteps: 19 },
      ],
      medium: [
        { levelRef: 'jig-med-01', label: 'Vừa · 30 mảnh · ảnh ngẫu nhiên', sourceParameterNote: '30 mảnh · không xoay', recommendedDurationSec: 240, targetSteps: 29 },
        { levelRef: 'jig-med-02', label: 'Vừa · 30 mảnh · đề dự phòng', sourceParameterNote: '30 mảnh · không xoay', recommendedDurationSec: 240, targetSteps: 29 },
      ],
      hard: [
        { levelRef: 'jig-hard-01', label: 'Khó · 60 mảnh · ảnh ngẫu nhiên', sourceParameterNote: '60 mảnh · không xoay', recommendedDurationSec: 360, targetSteps: 59 },
        { levelRef: 'jig-hard-02', label: 'Khó · 60 mảnh · đề dự phòng', sourceParameterNote: '60 mảnh · không xoay', recommendedDurationSec: 360, targetSteps: 59 },
      ],
    },
  },
  {
    key: 'sliding-block',
    name: 'Trượt khối mở đường',
    tagline: 'Dịch chuyển các xe ngang dọc để đưa xe đỏ ra cửa thoát.',
    categoryBadge: 'Mở lối',
    accent: 'coral',
    milestone: 'M4',
    objective: 'Trượt các khối cản theo trục cho phép để đưa khối mục tiêu ra đúng cửa thoát.',
    controlsSummary: 'Kéo khối dọc hoặc ngang theo hướng mũi tên trên khối để mở đường tới cổng thoát.',
    howToPlay: [
      'Khối nằm ngang chỉ trượt trái/phải, khối nằm dọc chỉ trượt lên/xuống trong phạm vi ô trống.',
      'Các khối không thể đè lên nhau hoặc đi chéo.',
      'Đưa xe đỏ tới mép phải của bàn để chiến thắng.',
    ],
    progressFormula: 'Số lượt trượt và trạng thái thoát cửa',
    colorAccessibilityNote: 'Xe mục tiêu màu đỏ; các xe cản màu xanh ngọc và khác nhau theo chiều ngang/dọc.',
    defaultRestartAllowed: true,
    difficultyRuleNote: 'Chọn ngẫu nhiên từ 100 biến thể 6×6 có tường đã xác minh bằng solver: Dễ 9–16, Vừa 18–30, Khó 31–51 lượt trượt tối thiểu.',
    levelsByDifficulty: {
      easy: [
        { levelRef: 'rush-easy-01', label: 'Rush Hour · Bàn ngẫu nhiên 6×6', sourceParameterNote: 'Lời giải ngắn nhất 9–16 lượt', recommendedDurationSec: 90, targetSteps: 12 },
        { levelRef: 'rush-easy-02', label: 'Rush Hour · Bàn ngẫu nhiên 6×6', sourceParameterNote: 'Lời giải ngắn nhất 9–16 lượt', recommendedDurationSec: 90, targetSteps: 12 },
      ],
      medium: [
        { levelRef: 'rush-medium-01', label: 'Rush Hour · Bàn ngẫu nhiên 6×6', sourceParameterNote: 'Lời giải ngắn nhất 18–30 lượt', recommendedDurationSec: 150, targetSteps: 24 },
        { levelRef: 'rush-medium-02', label: 'Rush Hour · Bàn ngẫu nhiên 6×6', sourceParameterNote: 'Lời giải ngắn nhất 18–30 lượt', recommendedDurationSec: 150, targetSteps: 24 },
      ],
      hard: [
        { levelRef: 'rush-hard-01', label: 'Rush Hour · Bàn ngẫu nhiên 6×6', sourceParameterNote: 'Lời giải ngắn nhất 31–51 lượt', recommendedDurationSec: 240, targetSteps: 40 },
        { levelRef: 'rush-hard-02', label: 'Rush Hour · Bàn ngẫu nhiên 6×6', sourceParameterNote: 'Lời giải ngắn nhất 31–51 lượt', recommendedDurationSec: 240, targetSteps: 40 },
      ],
    },
  },
  {
    key: 'mahjong',
    name: 'Mahjong Solitaire',
    tagline: 'Ghép đôi các quân bài thoáng cạnh trên tháp nhiều tầng.',
    categoryBadge: 'Xếp gạch',
    accent: 'amber',
    milestone: 'M5',
    objective: 'Chọn từng cặp quân cùng ký hiệu đang thoáng để dọn sạch toàn bộ bàn.',
    controlsSummary: 'Chạm hai quân giống hình không bị quân khác đè lên và có ít nhất một cạnh trái hoặc phải trống.',
    howToPlay: [
      'Quân hợp lệ là quân không có lớp trên đè xuống và thoáng bên trái hoặc bên phải.',
      'Ghép đúng hai quân cùng bộ ký hiệu để thu hồi cả cặp khỏi bàn.',
      'Mỗi màn từ source đều được kiểm chứng có ít nhất một chuỗi nước đi dọn sạch bàn.',
    ],
    progressFormula: 'Số cặp đã dọn / tổng số cặp',
    colorAccessibilityNote: 'Quân bài dùng biểu tượng hình họa lớn + số góc, làm mờ nhẹ quân đang bị khóa.',
    defaultRestartAllowed: false,
    difficultyRuleNote: 'Không chọn độ khó. Tạo map ngẫu nhiên 144 quân từ ffalt/mah và cùng một đề cho cả lượt; không gợi ý, tối đa 2 lần hoàn tác.',
    levelsByDifficulty: {
      easy: [],
      medium: [
        { levelRef: 'mj-med-01', label: 'Mah · map ngẫu nhiên', sourceParameterNote: '144 quân · 72 cặp · seed chung', recommendedDurationSec: 600, targetSteps: 72 },
        { levelRef: 'mj-med-02', label: 'Mah · map ngẫu nhiên thi lại', sourceParameterNote: '144 quân · 72 cặp · seed mới', recommendedDurationSec: 600, targetSteps: 72 },
      ],
      hard: [],
    },
  },
  {
    key: 'tangram',
    name: 'Tangram',
    tagline: 'Xoay, lật và lắp khít 7 mảnh hình học cổ điển phủ kín bóng đích.',
    categoryBadge: 'Hình học',
    accent: 'violet',
    milestone: 'M5',
    objective: 'Dùng đủ 7 mảnh Tangram lắp kín khung hình mục tiêu mà không chồng lấn.',
    controlsSummary: 'Kéo mảnh để di chuyển; chạm/nhấp để xoay 45°; nhấp đúp hoặc chuột phải lên mảnh bình hành để lật mặt.',
    howToPlay: [
      'Kéo mảnh vào khung hình bóng đích, mảnh tự bắt dính khi gần khớp đỉnh.',
      'Chạm hoặc nhấp vào mảnh để xoay 45°; nhấp đúp (hoặc chuột phải) lên mảnh bình hành để lật mặt.',
      'Đặt đủ 7 mảnh nằm trọn trong biên hình bóng đích và không chồng diện tích lên nhau.',
    ],
    progressFormula: 'Số mảnh đã khớp / 7 mảnh',
    colorAccessibilityNote: '7 mảnh có hình dáng khác biệt và đường viền tương phản rõ trên bóng đích.',
    defaultRestartAllowed: false,
    difficultyRuleNote: 'Mỗi lượt máy chủ chọn theo seed một trong 100 hình Tangram được sinh từ Wiebke/TangramGenerator và kiểm tra trước.',
    levelsByDifficulty: {
      easy: [
        { levelRef: 'tg-easy-01', label: 'Source Mẫu Con Thuyền · Lưới Khớp Rõ', sourceParameterNote: '7 mảnh · Góc 90°/45° cơ bản', recommendedDurationSec: 120, targetSteps: 7 },
        { levelRef: 'tg-easy-02', label: 'Source Mẫu Ngôi Nhà · Lưới Khớp Rõ', sourceParameterNote: '7 mảnh · Góc 90°/45° cơ bản', recommendedDurationSec: 120, targetSteps: 7 },
      ],
      medium: [
        { levelRef: 'tg-med-01', label: 'Source Mẫu Thiên Nga · Bóng Liền Khối', sourceParameterNote: '7 mảnh · Cần xoay 45°', recommendedDurationSec: 180, targetSteps: 7 },
        { levelRef: 'tg-med-02', label: 'Source Mẫu Cáo Nhỏ · Bóng Liền Khối', sourceParameterNote: '7 mảnh · Cần xoay 45°', recommendedDurationSec: 180, targetSteps: 7 },
      ],
      hard: [
        { levelRef: 'tg-hard-01', label: 'Source Mẫu Hiệp Sĩ · Cần Lật Bình Hành', sourceParameterNote: '7 mảnh · Bóng phức hợp', recommendedDurationSec: 270, targetSteps: 7 },
        { levelRef: 'tg-hard-02', label: 'Source Mẫu Phượng Hoàng · Cần Lật Bình Hành', sourceParameterNote: '7 mảnh · Bóng phức hợp', recommendedDurationSec: 270, targetSteps: 7 },
      ],
    },
  },
  {
    key: 'flow-connect',
    name: 'Nối chấm cùng màu',
    tagline: 'Kéo các tuyến mạch neon không cắt nhau và phủ kín mọi ô lưới.',
    categoryBadge: 'Nối mạch',
    accent: 'cyan',
    milestone: 'M5',
    objective: 'Nối tất cả các cặp điểm cùng ký hiệu bằng đường ngang/dọc và lấp kín 100% ô trên bàn.',
    controlsSummary: 'Chạm và kéo qua các ô liền kề để vẽ đường nối; chạm vẽ lại bất cứ lúc nào để sửa nhánh.',
    howToPlay: [
      'Đường nối chỉ đi ngang hoặc dọc sang ô kề cạnh, không đi chéo và không cắt ngang đường màu khác.',
      'Hai đầu mút cùng cặp có chung màu và cùng chữ cái/ký hiệu (A, B, C, D…).',
      'Điều kiện thắng trong giải: nối đủ mọi cặp VÀ không để sót bất kỳ ô trống nào trên lưới.',
    ],
    progressFormula: 'Cặp đã nối / tổng cặp và số ô đã phủ / tổng ô',
    colorAccessibilityNote: 'Mỗi cặp đầu nối in chữ cái/biểu tượng riêng cùng kiểu nét mạch rõ ràng.',
    defaultRestartAllowed: false,
    difficultyRuleNote: 'Host chọn lưới 4×4 đến 20×20 và mức 1–5. Mỗi lượt chọn một đề có sẵn trong nhóm đó; mọi người cùng đề.',
    levelsByDifficulty: {
      easy: [
        { levelRef: 'fc:5:1', label: 'Lưới 5×5 · Mức 1', sourceParameterNote: 'Tsunagi · đề có sẵn', recommendedDurationSec: 120, targetSteps: 5 },
      ],
      medium: [
        { levelRef: 'fc:7:3', label: 'Lưới 7×7 · Mức 3', sourceParameterNote: 'Tsunagi · đề có sẵn', recommendedDurationSec: 180, targetSteps: 7 },
      ],
      hard: [
        { levelRef: 'fc:10:4', label: 'Lưới 10×10 · Mức 4', sourceParameterNote: 'Tsunagi · đề có sẵn', recommendedDurationSec: 300, targetSteps: 10 },
      ],
    },
  },
  {
    key: 'schulte',
    name: 'Schulte 1→100',
    tagline: 'Tìm và chạm đúng thứ tự trên bàn lưới Schulte.',
    categoryBadge: 'Tập trung',
    accent: 'cyan',
    milestone: 'M5',
    objective: 'Tìm và chọn hết các số theo thứ tự trước đối thủ.',
    controlsSummary: 'Chạm hoặc nhấp vào ô chứa số kế tiếp. Có thể bật Shuffle Numbers, Turn Numbers, Spin Numbers và Show 69 Dot.',
    howToPlay: [
      '\u0110\u1ed9 kh\u00f3 quy\u1ebft \u0111\u1ecbnh k\u00edch th\u01b0\u1edbc: D\u1ec5 5\u00d75 (1\u219225), V\u1eeba 7\u00d77 (1\u219249), Kh\u00f3 10\u00d710 (1\u2192100).',
      'Ch\u1ecdn s\u1ed1 theo th\u1ee9 t\u1ef1 t\u1eeb 1 \u0111\u1ebfn h\u1ebft b\u00e0n. Ch\u1ecdn sai kh\u00f4ng l\u00e0m \u0111\u1ed5i s\u1ed1 ti\u1ebfp theo.',
      'Host c\u00f3 th\u1ec3 b\u1eadt t\u00ednh n\u0103ng hi\u1ec3n th\u1ecb; ng\u01b0\u1eddi ch\u01a1i ch\u1ec9 ch\u01a1i tr\u00ean b\u00e0n.',
    ],
    progressFormula: 'Đã chọn / tổng số ô',
    colorAccessibilityNote: 'Mỗi ô luôn hiển thị số thật bằng chữ; 6 và 9 có thể thêm dấu chấm để tránh nhầm.',
    defaultRestartAllowed: true,
    difficultyRuleNote: 'Dễ: 5×5 (25 số). Vừa: 7×7 (49 số). Khó: 10×10 (100 số).',
    levelsByDifficulty: {
      easy: [{ levelRef: 'schulte-5x5', label: 'D\u1ec5 \u00b7 5\u00d75 \u00b7 1\u219225', sourceParameterNote: '25 \u00f4', recommendedDurationSec: 60, targetSteps: 25 }],
      medium: [{ levelRef: 'schulte-7x7', label: 'V\u1eeba \u00b7 7\u00d77 \u00b7 1\u219249', sourceParameterNote: '49 \u00f4', recommendedDurationSec: 120, targetSteps: 49 }],
      hard: [{ levelRef: 'schulte-10x10', label: 'Kh\u00f3 \u00b7 10\u00d710 \u00b7 1\u2192100', sourceParameterNote: '100 \u00f4', recommendedDurationSec: 180, targetSteps: 100 }],
    },
  },
  {
    key: 'unspool',
    name: 'UnSpool',
    tagline: 'Kéo các mũi tên theo hướng đầu mũi tên để dọn sạch bàn chơi.',
    categoryBadge: 'Mũi tên',
    accent: 'coral',
    milestone: 'M5',
    objective: 'Dọn sạch toàn bộ mũi tên trên bàn.',
    controlsSummary: 'Chạm vào mũi tên có đường thoát. Mỗi vòng dùng một bàn chung cho tất cả người chơi.',
    howToPlay: [
      'Chạm vào một mũi tên đang có đường trống theo hướng đầu mũi tên để kéo nó ra khỏi bàn.',
      'Mũi tên bị chặn không làm mất lượt; hãy thử lại cho đến khi dọn sạch toàn bộ bàn.',
      'Ai dọn sạch bàn trước sẽ thắng; tất cả người chơi trong vòng nhận cùng một board từ seed của server.',
    ],
    progressFormula: 'Số mũi tên còn lại',
    colorAccessibilityNote: 'Mũi tên có đường viền và hướng đầu rõ ràng; màu chỉ là dấu hiệu phụ.',
    defaultRestartAllowed: true,
    difficultyRuleNote: 'D\u1ec5: level 1-50. V\u1eeba: level 51-200. Kh\u00f3: level 201-500.',
    levelsByDifficulty: {
      easy: [{ levelRef: UNSPOOL_POOL_REFS.easy, label: '50 m\u00e0n \u00b7 level 1-50 \u00b7 D\u1ec5', sourceParameterNote: 'B\u1ed1c ng\u1eabu nhi\u00ean level 1-50', recommendedDurationSec: 180, targetSteps: 20 }],
      medium: [{ levelRef: UNSPOOL_POOL_REFS.medium, label: '150 m\u00e0n \u00b7 level 51-200 \u00b7 V\u1eeba', sourceParameterNote: 'B\u1ed1c ng\u1eabu nhi\u00ean level 51-200', recommendedDurationSec: 240, targetSteps: 45 }],
      hard: [{ levelRef: UNSPOOL_POOL_REFS.hard, label: '300 m\u00e0n \u00b7 level 201-500 \u00b7 Kh\u00f3', sourceParameterNote: 'B\u1ed1c ng\u1eabu nhi\u00ean level 201-500', recommendedDurationSec: 360, targetSteps: 80 }],
    },
  },
  {
    key: 'flappy-bird',
    name: 'Clumsy Bird',
    tagline: 'Điều khiển chú chim vượt ống trong game MelonJS nguyên bản.',
    categoryBadge: 'Phản xạ',
    accent: 'yellow',
    milestone: 'M5',
    objective: 'Đạt số điểm host đặt trước khi thời gian vòng thi kết thúc.',
    controlsSummary: 'Điều khiển bằng Space hoặc chạm theo cơ chế gốc Clumsy Bird.',
    howToPlay: [
      'Chơi bằng đúng hình ảnh, vật lý và điều khiển của Clumsy Bird.',
      'Sau khi thua, điểm của lượt đó được gửi tới máy chủ.',
      'Đạt điểm mục tiêu host nhập để hoàn thành vòng; nếu chưa đạt, có thể chơi lượt mới.',
    ],
    progressFormula: 'Điểm hiện tại / điểm mục tiêu',
    colorAccessibilityNote: 'Chướng ngại vật dùng hình ảnh và đường viền tương phản rõ ràng.',
    defaultRestartAllowed: true,
    difficultyRuleNote: 'Không có mức độ khó; host chỉ nhập điểm mục tiêu. Game source Clumsy Bird (GPL-3.0).',
    levelsByDifficulty: {
      easy: [{ levelRef: 'clumsy-bird-original', label: 'Clumsy Bird · màn gốc', sourceParameterNote: 'MelonJS source · điểm được xác nhận khi chết', recommendedDurationSec: 180, targetSteps: 10 }],
      medium: [{ levelRef: 'clumsy-bird-original', label: 'Clumsy Bird · màn gốc', sourceParameterNote: 'MelonJS source · điểm được xác nhận khi chết', recommendedDurationSec: 180, targetSteps: 10 }],
      hard: [{ levelRef: 'clumsy-bird-original', label: 'Clumsy Bird · màn gốc', sourceParameterNote: 'MelonJS source · điểm được xác nhận khi chết', recommendedDurationSec: 180, targetSteps: 10 }],
    },
  },
  {
    key: 'game-2048',
    name: '2048',
    tagline: 'Trượt gộp các khối số lũy thừa 2 với hạt giống công bằng tuyệt đối.',
    categoryBadge: 'Gộp số',
    accent: 'yellow',
    milestone: 'M5',
    objective: 'Gộp các ô số bằng nhau để tạo ra ô đạt mốc mục tiêu của vòng thi.',
    controlsSummary: 'Vuốt 4 hướng trên bàn chơi hoặc chạm cụm nút mũi tên điều hướng bên dưới.',
    howToPlay: [
      'Mỗi lượt trượt đẩy toàn bộ ô về một hướng; hai ô liền nhau cùng giá trị sẽ gộp làm một (tối đa 1 lần/lượt).',
      'Nước đi không làm thay đổi vị trí hay giá trị trên bảng sẽ không sinh thêm ô mới.',
      'Mọi người chơi dùng chung trạng thái đầu và hạt giống xác định để đua đạt mốc 128 / 256 / 512.',
    ],
    progressFormula: 'Giá trị ô lớn nhất hiện tại / ô mục tiêu',
    colorAccessibilityNote: 'Giá trị con số in cỡ lớn đậm nét kèm viền phân bậc rõ ràng.',
    defaultRestartAllowed: true,
    difficultyRuleNote: 'Phân mức theo ô mục tiêu cần đạt trên bàn 4×4 có hạt giống cố định (128, 256, 512).',
    levelsByDifficulty: {
      easy: [
        { levelRef: '2048-easy-01', label: 'Source 4×4 · Mục Tiêu Ô 128 (Seed #A1)', sourceParameterNote: 'Đạt ô 128 · Seed cố định', recommendedDurationSec: 120, targetSteps: 7 },
        { levelRef: '2048-easy-02', label: 'Source 4×4 · Mục Tiêu Ô 128 (Seed #A2)', sourceParameterNote: 'Đạt ô 128 · Seed cố định', recommendedDurationSec: 120, targetSteps: 7 },
      ],
      medium: [
        { levelRef: '2048-med-01', label: 'Source 4×4 · Mục Tiêu Ô 256 (Seed #B1)', sourceParameterNote: 'Đạt ô 256 · Seed cố định', recommendedDurationSec: 180, targetSteps: 9 },
        { levelRef: '2048-med-02', label: 'Source 4×4 · Mục Tiêu Ô 256 (Seed #B2)', sourceParameterNote: 'Đạt ô 256 · Seed cố định', recommendedDurationSec: 180, targetSteps: 9 },
      ],
      hard: [
        { levelRef: '2048-hard-01', label: 'Source 4×4 · Mục Tiêu Ô 512 (Seed #C1)', sourceParameterNote: 'Đạt ô 512 · Seed cố định', recommendedDurationSec: 300, targetSteps: 12 },
        { levelRef: '2048-hard-02', label: 'Source 4×4 · Mục Tiêu Ô 512 (Seed #C2)', sourceParameterNote: 'Đạt ô 512 · Seed cố định', recommendedDurationSec: 300, targetSteps: 12 },
      ],
    },
  },
  {
    key: 'bubble-shooter',
    name: 'Bắn bóng màu',
    tagline: 'Căn góc phản xạ chuẩn xác để phá vỡ từng chùm bóng treo trên trần.',
    categoryBadge: 'Ngắm bắn',
    accent: 'coral',
    milestone: 'M5',
    objective: 'Bắn ghép cụm từ 3 bóng cùng màu trở lên để làm rơi và dọn sạch toàn bộ bàn.',
    controlsSummary: 'Di chuyển chuột hoặc chạm giữ để căn tia nhắm, thả tay/nhấp để bắn theo góc chuẩn hóa.',
    howToPlay: [
      'Ngắm bắn bóng vào tường để bật phản xạ hoặc bắn thẳng vào nhóm bóng cùng màu/ký hiệu.',
      'Cụm từ 3 bóng cùng loại sẽ nổ; các bóng phía dưới mất liên kết với trần sẽ rơi xuống cùng lúc.',
      'Chuỗi màu bóng phát ra được đồng bộ giống hệt nhau cho toàn bộ người thi trong vòng.',
    ],
    progressFormula: 'Số bóng còn lại trên bàn và số lượt đã bắn',
    colorAccessibilityNote: 'Mỗi màu bóng mang biểu tượng riêng (★, ◆, ▲, ●, ♥) ở tâm quả bóng.',
    defaultRestartAllowed: false,
    difficultyRuleNote: 'Phân mức theo số màu bóng, số hàng treo ban đầu và cấu trúc chắn từ source.',
    levelsByDifficulty: {
      easy: [
        { levelRef: 'bs-easy-01', label: 'Source 4 Màu · 4 Hàng Cụm Lớn #1', sourceParameterNote: '4 màu · 4 hàng trần', recommendedDurationSec: 120, targetSteps: 6 },
        { levelRef: 'bs-easy-02', label: 'Source 4 Màu · 4 Hàng Cụm Lớn #2', sourceParameterNote: '4 màu · 4 hàng trần', recommendedDurationSec: 120, targetSteps: 6 },
      ],
      medium: [
        { levelRef: 'bs-med-01', label: 'Source 5 Màu · 6 Hàng So Le #1', sourceParameterNote: '5 màu · 6 hàng trần', recommendedDurationSec: 180, targetSteps: 9 },
        { levelRef: 'bs-med-02', label: 'Source 5 Màu · 6 Hàng So Le #2', sourceParameterNote: '5 màu · 6 hàng trần', recommendedDurationSec: 180, targetSteps: 9 },
      ],
      hard: [
        { levelRef: 'bs-hard-01', label: 'Source 6 Màu · 8 Hàng Phản Xạ #1', sourceParameterNote: '6 màu · 8 hàng trần', recommendedDurationSec: 240, targetSteps: 12 },
        { levelRef: 'bs-hard-02', label: 'Source 6 Màu · 8 Hàng Phản Xạ #2', sourceParameterNote: '6 màu · 8 hàng trần', recommendedDurationSec: 240, targetSteps: 12 },
      ],
    },
  },
  {
    key: 'sudoku',
    name: 'Sudoku',
    tagline: 'Điền kín bảng số kinh điển với lời giải duy nhất đã kiểm định.',
    categoryBadge: 'Số học',
    accent: 'emerald',
    milestone: 'M5',
    objective: 'Điền kín các ô trống sao cho mỗi hàng, cột và khối con đều đủ bộ số không trùng.',
    controlsSummary: 'Chạm chọn ô trống trên bảng rồi chạm dãy bàn phím số ảo cỡ lớn ngay bên dưới.',
    howToPlay: [
      'Các ô số đề cho ban đầu được khóa cố định với nền phân biệt rõ ràng.',
      'Chạm ô cần điền rồi chọn số trên bàn phím ảo trên màn hình (không cần bàn phím cứng).',
      'Bảng chỉ được tính là hoàn thành khi đã điền kín VÀ không có bất kỳ hàng, cột hay khối nào trùng số.',
    ],
    progressFormula: 'Số ô trống đã điền / tổng số ô trống ban đầu',
    colorAccessibilityNote: 'Đánh dấu trùng lặp bằng cả viền cảnh báo đậm và ký hiệu chấm góc.',
    defaultRestartAllowed: true,
    difficultyRuleNote: 'Phân mức từ bộ tạo/màn Sudoku source có kiểm chứng đúng một lời giải duy nhất.',
    levelsByDifficulty: {
      easy: [
        { levelRef: 'sdk-easy-01', label: 'Source Sudoku Dễ #1 · 32 Ô Trống (1 lời giải)', sourceParameterNote: '9×9 · 49 số gợi ý', recommendedDurationSec: 180, targetSteps: 8 },
        { levelRef: 'sdk-easy-02', label: 'Source Sudoku Dễ #2 · 34 Ô Trống (1 lời giải)', sourceParameterNote: '9×9 · 47 số gợi ý', recommendedDurationSec: 180, targetSteps: 8 },
      ],
      medium: [
        { levelRef: 'sdk-med-01', label: 'Source Sudoku Vừa #1 · 44 Ô Trống (1 lời giải)', sourceParameterNote: '9×9 · 37 số gợi ý', recommendedDurationSec: 270, targetSteps: 10 },
        { levelRef: 'sdk-med-02', label: 'Source Sudoku Vừa #2 · 46 Ô Trống (1 lời giải)', sourceParameterNote: '9×9 · 35 số gợi ý', recommendedDurationSec: 270, targetSteps: 10 },
      ],
      hard: [
        { levelRef: 'sdk-hard-01', label: 'Source Sudoku Khó #1 · 53 Ô Trống (1 lời giải)', sourceParameterNote: '9×9 · 28 số gợi ý', recommendedDurationSec: 360, targetSteps: 12 },
        { levelRef: 'sdk-hard-02', label: 'Source Sudoku Khó #2 · 55 Ô Trống (1 lời giải)', sourceParameterNote: '9×9 · 26 số gợi ý', recommendedDurationSec: 360, targetSteps: 12 },
      ],
    },
  },
  {
    key: 'twenty-four',
    name: '24 Điểm',
    tagline: 'Ghép bốn số bằng phép tính để tạo ra 24.',
    categoryBadge: 'Tính toán',
    accent: 'coral',
    milestone: 'M5',
    objective: 'Ghép cả bốn số để kết quả cuối cùng bằng 24.',
    controlsSummary: 'Chọn số thứ nhất, chọn phép tính, rồi chọn số thứ hai để ghép.',
    howToPlay: [
      'Mỗi đề gồm bốn số và luôn có ít nhất một cách ghép ra 24.',
      'Chọn hai thẻ số qua một phép tính; kết quả trở thành một thẻ mới.',
      'Ghép đến khi còn một thẻ. Máy chủ xác nhận chiến thắng khi giá trị chính xác bằng 24.',
    ],
    progressFormula: 'Số lần ghép / 3 · kết quả cuối phải bằng 24',
    colorAccessibilityNote: 'Mỗi phép tính có màu riêng và ký hiệu dễ nhận biết.',
    defaultRestartAllowed: true,
    difficultyRuleNote: 'Dễ: số 1–9, cộng/trừ/nhân, không có kết quả trung gian âm. Vừa: số 1–10, đủ bốn phép tính. Khó: số 1–13, đủ bốn phép tính.',
    levelsByDifficulty: {
      easy: [{ levelRef: 'twenty-four-easy', label: 'Dễ · số 1–9', sourceParameterNote: 'Cộng, trừ, nhân; kết quả trung gian không âm', recommendedDurationSec: 120, targetSteps: 3 }],
      medium: [{ levelRef: 'twenty-four-medium', label: 'Vừa · số 1–10', sourceParameterNote: 'Cộng, trừ, nhân, chia', recommendedDurationSec: 180, targetSteps: 3 }],
      hard: [{ levelRef: 'twenty-four-hard', label: 'Khó · số 1–13', sourceParameterNote: 'Cộng, trừ, nhân, chia', recommendedDurationSec: 240, targetSteps: 3 }],
    },
  },

  {
    key: 'mental-math',
    name: 'Mental Math',
    tagline: 'Answer 20 arithmetic questions using positive and negative numbers.',
    categoryBadge: 'Arithmetic',
    accent: 'cyan',
    milestone: 'M5',
    objective: 'Answer all 20 questions correctly.',
    controlsSummary: 'Type an integer and press Enter or Check. Incorrect answers stay on the same question.',
    howToPlay: [
      'The host chooses Add & Subtract, Multiply & Divide, or Mixed Challenge.',
      'The host also chooses Easy, Medium, or Hard number ranges.',
      'A wrong answer does not advance. Continue until all 20 questions are answered correctly.',
    ],
    progressFormula: 'Correct answers / 20',
    colorAccessibilityNote: 'The question, progress bar, and answer controls use text and shape in addition to color.',
    defaultRestartAllowed: true,
    difficultyRuleNote: 'Easy: Add/Subtract -20..20, Multiply -10..10, Divide divisor and quotient -10..10. Medium: Add/Subtract -30..30, Multiply -15..15, Divide unchanged. Hard: Add/Subtract -40..40, Multiply -20..20, Divide divisor and quotient -15..15.',
    levelsByDifficulty: {
      easy: [
        { levelRef: 'mental-math-addSub', label: 'Add & Subtract', sourceParameterNote: '20 questions; range -20..20', recommendedDurationSec: 180, targetSteps: 20 },
        { levelRef: 'mental-math-mulDiv', label: 'Multiply & Divide', sourceParameterNote: '20 questions; multiply -10..10; divide -10..10', recommendedDurationSec: 180, targetSteps: 20 },
        { levelRef: 'mental-math-mixed', label: 'Mixed Challenge', sourceParameterNote: '20 questions; all operations', recommendedDurationSec: 180, targetSteps: 20 },
      ],
      medium: [
        { levelRef: 'mental-math-addSub', label: 'Add & Subtract', sourceParameterNote: '20 questions; range -30..30', recommendedDurationSec: 210, targetSteps: 20 },
        { levelRef: 'mental-math-mulDiv', label: 'Multiply & Divide', sourceParameterNote: '20 questions; multiply -15..15; divide -10..10', recommendedDurationSec: 210, targetSteps: 20 },
        { levelRef: 'mental-math-mixed', label: 'Mixed Challenge', sourceParameterNote: '20 questions; all operations', recommendedDurationSec: 210, targetSteps: 20 },
      ],
      hard: [
        { levelRef: 'mental-math-addSub', label: 'Add & Subtract', sourceParameterNote: '20 questions; range -40..40', recommendedDurationSec: 240, targetSteps: 20 },
        { levelRef: 'mental-math-mulDiv', label: 'Multiply & Divide', sourceParameterNote: '20 questions; multiply -20..20; divide -15..15', recommendedDurationSec: 240, targetSteps: 20 },
        { levelRef: 'mental-math-mixed', label: 'Mixed Challenge', sourceParameterNote: '20 questions; all operations', recommendedDurationSec: 240, targetSteps: 20 },
      ],
    },
  },
];

export const GAME_BY_KEY: Record<GameKey, GameCatalogItem> = Object.fromEntries(
  GAME_CATALOG.map((item) => [item.key, item]),
) as Record<GameKey, GameCatalogItem>;

/**
 * Các game đang được đưa vào danh sách chọn của giao diện.
 * Registry đầy đủ phía trên vẫn giữ game legacy để đọc lịch sử, nhưng picker
 * chỉ hiển thị các game đã tích hợp đầy đủ trong chế độ thi trực tuyến.
 */
export const GAME_SELECTION_CATALOG: GameCatalogItem[] = GAME_CATALOG.filter(
  (item) => ![
    'game-2048',
    'bubble-shooter',
    'sudoku',
  ].includes(item.key),
);

export function getGameInfo(gameKey: GameKey): GameCatalogItem {
  return GAME_BY_KEY[gameKey];
}

export function getDefaultLevelForDifficulty(gameKey: GameKey, difficulty: Difficulty): GameLevelOption {
  const game = getGameInfo(gameKey);
  return game.levelsByDifficulty[difficulty][0];
}

export function getAlternateLevelForRetry(
  gameKey: GameKey,
  difficulty: Difficulty,
  usedLevelRefs: readonly string[],
): GameLevelOption | null {
  const options = getGameInfo(gameKey).levelsByDifficulty[difficulty];
  const unused = options.find((opt) => !usedLevelRefs.includes(opt.levelRef));
  return unused ?? null;
}

/**
 * Các game sinh đề ngẫu nhiên theo seed mới ở mỗi lượt thi (levelRef chỉ đại diện cho kiểu đề).
 */
export function supportsSeededRetry(gameKey: GameKey): boolean {
  if (gameKey === 'sumo-bumpers') return true;
  return gameKey === 'water-sort' || gameKey === 'mahjong' || gameKey === 'tangram' || gameKey === 'flow-connect' || gameKey === 'schulte' || gameKey === 'unspool' || gameKey === 'flappy-bird' || gameKey === 'twenty-four' || gameKey === 'mental-math';
}

export function createPreviewStageBoard(
  gameKey: GameKey,
  difficulty: Difficulty,
  levelRef: string,
): GenericStageBoardView {
  const game = getGameInfo(gameKey);
  const option =
    game.levelsByDifficulty[difficulty].find((item) => item.levelRef === levelRef) ??
    game.levelsByDifficulty[difficulty][0];
  const total = option.targetSteps;
  return {
    kind: 'preview-stage',
    gameKey,
    difficulty,
    levelRef: option.levelRef,
    progressCurrent: 0,
    progressTotal: total,
    progressLabel: `0 / ${total} bước mục tiêu (${game.progressFormula})`,
    moveCount: 0,
    tokens: new Array<number>(total).fill(0),
  };
}

export function applyPreviewStageStep(board: GenericStageBoardView, index: number): GenericStageBoardView {
  if (index < 0 || index >= board.tokens.length) return board;
  const nextTokens = [...board.tokens];
  nextTokens[index] = 1;
  const completed = nextTokens.filter((v) => v === 1).length;
  const game = getGameInfo(board.gameKey);
  return {
    ...board,
    tokens: nextTokens,
    progressCurrent: completed,
    moveCount: board.moveCount + 1,
    progressLabel: `${completed} / ${board.progressTotal} hoàn tất (${game.progressFormula})`,
  };
}

/**
 * Các mẫu cấu hình giải chuẩn theo docs/m0.md Mục 1.
 */
export function buildFiveRoundTemplate(capacity = 3000): RoundConfig[] {
  const cap1 = Math.max(2, Math.min(capacity, 1500));
  const cap2 = Math.max(2, Math.min(cap1, 750));
  const cap3 = Math.max(2, Math.min(cap2, 375));
  const cap4 = Math.max(2, Math.min(cap3, 188));
  return [
    {
      roundNumber: 1,
      gameKey: 'schulte',
      difficulty: 'medium',
      levelRef: 'schulte-7x7',
      durationMs: 120_000,
      qualifyingSlots: cap1,
      restartAllowed: false,
      schulteOptions: { shuffleNumbers: false, turnNumbers: false, spinNumbers: false, show69Dot: false },
    },
    {
      roundNumber: 2,
      gameKey: 'memory-match',
      difficulty: 'easy',
      levelRef: 'mem-easy-01',
      durationMs: 90_000,
      qualifyingSlots: cap2,
      restartAllowed: false,
    },
    {
      roundNumber: 3,
      gameKey: 'water-sort',
      difficulty: 'medium',
      levelRef: 'ws-med-01',
      durationMs: 150_000,
      qualifyingSlots: cap3,
      restartAllowed: true,
    },
    {
      roundNumber: 4,
      gameKey: 'jigsaw',
      difficulty: 'medium',
      levelRef: 'jig-med-01',
      durationMs: 150_000,
      qualifyingSlots: cap4,
      restartAllowed: false,
    },
    {
      roundNumber: 5,
      gameKey: 'sliding-block',
      difficulty: 'hard',
      levelRef: 'rush-hard-01',
      durationMs: 210_000,
      qualifyingSlots: 1,
      restartAllowed: true,
    },
  ];
}

export function buildSevenRoundTemplate(capacity = 3000): RoundConfig[] {
  const cap1 = Math.max(2, Math.min(capacity, 1500));
  const cap2 = Math.max(2, Math.min(cap1, 750));
  const cap3 = Math.max(2, Math.min(cap2, 375));
  const cap4 = Math.max(2, Math.min(cap3, 188));
  const cap5 = Math.max(2, Math.min(cap4, 94));
  const cap6 = Math.max(2, Math.min(cap5, 47));
  return [
    {
      roundNumber: 1,
      gameKey: 'schulte',
      difficulty: 'medium',
      levelRef: 'schulte-7x7',
      durationMs: 120_000,
      qualifyingSlots: cap1,
      restartAllowed: false,
      schulteOptions: { shuffleNumbers: false, turnNumbers: false, spinNumbers: false, show69Dot: false },
    },
    {
      roundNumber: 2,
      gameKey: 'memory-match',
      difficulty: 'easy',
      levelRef: 'mem-easy-01',
      durationMs: 90_000,
      qualifyingSlots: cap2,
      restartAllowed: false,
    },
    {
      roundNumber: 3,
      gameKey: 'water-sort',
      difficulty: 'medium',
      levelRef: 'ws-med-01',
      durationMs: 150_000,
      qualifyingSlots: cap3,
      restartAllowed: true,
    },
    {
      roundNumber: 4,
      gameKey: 'jigsaw',
      difficulty: 'medium',
      levelRef: 'jig-med-01',
      durationMs: 150_000,
      qualifyingSlots: cap4,
      restartAllowed: false,
    },
    {
      roundNumber: 5,
      gameKey: 'sliding-block',
      difficulty: 'medium',
      levelRef: 'rush-medium-01',
      durationMs: 180_000,
      qualifyingSlots: cap5,
      restartAllowed: true,
    },
    {
      roundNumber: 6,
      gameKey: 'unspool',
      difficulty: 'hard',
      levelRef: UNSPOOL_POOL_REFS.hard,
      durationMs: 360_000,
      qualifyingSlots: cap6,
      restartAllowed: true,
    },
    {
      roundNumber: 7,
      gameKey: 'twenty-four',
      difficulty: 'hard',
      levelRef: 'twenty-four-hard',
      durationMs: 240_000,
      qualifyingSlots: 1,
      restartAllowed: true,
    },
  ];
}

/** A short default template using currently integrated games only. */
export function buildTwoRoundTemplate(capacity = 12): RoundConfig[] {
  const cap1 = Math.max(2, Math.min(capacity, 6));
  return [
    {
      roundNumber: 1,
      gameKey: 'schulte',
      difficulty: 'medium',
      levelRef: 'schulte-7x7',
      durationMs: 120_000,
      qualifyingSlots: cap1,
      restartAllowed: false,
      schulteOptions: { shuffleNumbers: false, turnNumbers: false, spinNumbers: false, show69Dot: false },
    },
    {
      roundNumber: 2,
      gameKey: 'twenty-four',
      difficulty: 'easy',
      levelRef: 'twenty-four-easy',
      durationMs: 120_000,
      qualifyingSlots: 1,
      restartAllowed: true,
    },
  ];
}

export interface ConfigValidationResult {
  valid: boolean;
  fieldErrors: Record<string, string>;
}

/**
 * Kiểm tra cấu hình giải nghiêm ngặt theo docs/m0.md Mục 1.
 */
const LEGACY_WATER_SORT_LEVEL_REFS: Record<Difficulty, readonly string[]> = {
  easy: ['ws-easy-01', 'ws-easy-02'],
  medium: ['ws-med-01', 'ws-med-02'],
  hard: ['ws-hard-01', 'ws-hard-02'],
};

export function validateTournamentConfig(input: {
  name: string;
  capacity: number;
  rounds: RoundConfig[];
}): ConfigValidationResult {
  const fieldErrors: Record<string, string> = {};
  const trimmedName = input.name.trim();

  if (!trimmedName) {
    fieldErrors['name'] = 'Vui lòng nhập tên giải đấu.';
  } else if (trimmedName.length > 80) {
    fieldErrors['name'] = 'Tên giải tối đa 80 ký tự.';
  }

  if (!Number.isInteger(input.capacity) || input.capacity < 2 || input.capacity > 3000) {
    fieldErrors['capacity'] = 'Sức chứa phải là số nguyên từ 2 đến 3.000 người chơi.';
  }

  if (input.rounds.length < 1 || input.rounds.length > 12) {
    fieldErrors['rounds'] = 'Số vòng thi phải nằm trong khoảng từ 1 đến 12 vòng.';
  }

  input.rounds.forEach((round, index) => {
    const isFinal = index === input.rounds.length - 1;
    const prefix = `round.${index}`;
    const game = GAME_BY_KEY[round.gameKey];

    if (!game) {
      fieldErrors[`${prefix}.gameKey`] = 'Game chưa hợp lệ.';
      return;
    }

    if (round.gameKey === 'mahjong' && (round.difficulty !== 'medium' || round.restartAllowed)) {
      fieldErrors[`${prefix}.difficulty`] = 'Mahjong dùng một mức cố định và không cho đặt lại bàn.';
    }
    if (round.gameKey === 'sumo-bumpers') {
      if (round.difficulty !== 'medium' || round.restartAllowed) fieldErrors[`${prefix}.difficulty`] = 'Sumo dùng sân cố định và không cho người chơi đặt lại trận.';
      const entrants = index === 0 ? input.capacity : input.rounds[index - 1].qualifyingSlots;
      if (entrants > 30) fieldErrors[`${prefix}.gameKey`] = 'Sumo tối đa 30 người: giảm sức chứa hoặc số suất của vòng trước xuống 30.';
    }
    if (round.gameKey === 'tangram' && (round.difficulty !== 'medium' || round.restartAllowed)) {
      fieldErrors[`${prefix}.difficulty`] = 'Tangram chọn một trong 100 hình theo seed, có một mức cố định và không cho đặt lại bàn.';
    }

    if (round.gameKey === 'flappy-bird') {
      if (round.difficulty !== 'medium') {
        fieldErrors[`${prefix}.difficulty`] = 'Flappy Bird must use the fixed difficulty.';
      }
      if (!round.flappyBirdOptions || !Number.isSafeInteger(round.flappyBirdOptions.targetScore) || round.flappyBirdOptions.targetScore < 1 || round.flappyBirdOptions.targetScore > 999) {
        fieldErrors[`${prefix}.targetScore`] = 'Target score must be an integer from 1 to 999.';
      }
    }

    const levelExists = round.gameKey === 'flow-connect' ? Boolean(parseFlowRef(round.levelRef)) :
      round.gameKey === 'water-sort' && LEGACY_WATER_SORT_LEVEL_REFS[round.difficulty]?.includes(round.levelRef) ? true :
      round.gameKey === 'flappy-bird' && round.levelRef === 'flappy-bird-classic' ? true :
      game.levelsByDifficulty[round.difficulty]?.some(
        (opt) => opt.levelRef === round.levelRef,
      );
    if (!levelExists) {
      fieldErrors[`${prefix}.levelRef`] = 'Màn đã chọn không thuộc mức độ khó tương ứng của game.';
    }

    if (!Number.isInteger(round.durationMs) || round.durationMs < 10_000 || round.durationMs > 3_600_000) {
      fieldErrors[`${prefix}.durationMs`] = 'Thời lượng vòng cần từ 10 giây đến 3.600 giây.';
    }

    if (!Number.isInteger(round.qualifyingSlots) || round.qualifyingSlots < 1) {
      fieldErrors[`${prefix}.qualifyingSlots`] = 'Số suất đi tiếp phải là số nguyên dương.';
    } else if (isFinal && round.qualifyingSlots !== 1) {
      fieldErrors[`${prefix}.qualifyingSlots`] = 'Vòng chung kết cuối cùng bắt buộc lấy đúng 1 Quán quân.';
    } else if (!isFinal && round.qualifyingSlots < 2) {
      fieldErrors[`${prefix}.qualifyingSlots`] = 'Vòng loại trước chung kết phải có tối thiểu 2 suất đi tiếp.';
    } else if (index === 0 && Number.isInteger(input.capacity) && round.qualifyingSlots > input.capacity) {
      fieldErrors[`${prefix}.qualifyingSlots`] = `Số suất vòng 1 không được vượt quá sức chứa phòng (${input.capacity}).`;
    } else if (index > 0) {
      const prevSlots = input.rounds[index - 1].qualifyingSlots;
      if (Number.isInteger(prevSlots) && round.qualifyingSlots > prevSlots) {
        fieldErrors[`${prefix}.qualifyingSlots`] = `Số suất vòng ${index + 1} không được vượt quá số suất vòng ${index} (${prevSlots}).`;
      }
    }
  });

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}
