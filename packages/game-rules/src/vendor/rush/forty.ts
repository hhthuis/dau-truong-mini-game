// Boards from fogleman/rush, cmd/forty/main.go, commit 3e3b8396891d1802b30cb3129ae31fdedb319480.
// MIT license: vendor/rush/LICENSE.md. shortestMoves verified by solveSlidingPuzzle.
export const RUSH_PUZZLES: ReadonlyArray<{ layout: readonly string[]; shortestMoves: number }> = [
  {
    "layout": [
      "..B.CC",
      "..B...",
      "AAB...",
      "DDD..E",
      ".....E",
      ".....E"
    ],
    "shortestMoves": 9
  },
  {
    "layout": [
      "..B...",
      "..B..C",
      "..BAAC",
      "DDDE.C",
      "...EFF",
      "......"
    ],
    "shortestMoves": 16
  },
  {
    "layout": [
      "BCDDE.",
      "BCFFE.",
      "AAGH..",
      "..GHI.",
      "..JHI.",
      "..J..."
    ],
    "shortestMoves": 16
  },
  {
    "layout": [
      "......",
      "..B.C.",
      "AAB.CD",
      "EEE.CD",
      "FGH.II",
      "FGH.JJ"
    ],
    "shortestMoves": 15
  },
  {
    "layout": [
      "..BBB.",
      "CCC.D.",
      "AA..DE",
      "FFF.DE",
      "G.H.II",
      "G.H.JJ"
    ],
    "shortestMoves": 15
  },
  {
    "layout": [
      "......",
      "..B..C",
      "AAB..C",
      "D.BEEF",
      "DGGHIF",
      "JJJHIF"
    ],
    "shortestMoves": 15
  },
  {
    "layout": [
      "..BBC.",
      ".DDDCE",
      "..AACE",
      "..FGGG",
      "..FHII",
      "...HJJ"
    ],
    "shortestMoves": 15
  },
  {
    "layout": [
      "BBCDEE",
      "FFCDGH",
      ".IAAGH",
      ".I....",
      ".I.JJJ",
      "......"
    ],
    "shortestMoves": 15
  },
  {
    "layout": [
      "BCCD..",
      "B.ED.F",
      "AAE..F",
      "GGHHHI",
      "..J..I",
      "..J..."
    ],
    "shortestMoves": 15
  },
  {
    "layout": [
      ".BCCDD",
      ".B...E",
      ".B.AAE",
      ".F.GHH",
      ".F.GIJ",
      ".KKKIJ"
    ],
    "shortestMoves": 15
  },
  {
    "layout": [
      "BBBC.D",
      "..EC.D",
      "AAE..F",
      "..EGGF",
      "HHH.I.",
      ".JJ.I."
    ],
    "shortestMoves": 20
  },
  {
    "layout": [
      "BBCDE.",
      "F.CDE.",
      "FAADEG",
      ".....G",
      ".HII.G",
      ".H.JJJ"
    ],
    "shortestMoves": 20
  },
  {
    "layout": [
      ".BBCCC",
      "DDDEFG",
      "AAHEFG",
      "I.HJJK",
      "ILL..K",
      "MMNNNK"
    ],
    "shortestMoves": 32
  },
  {
    "layout": [
      "BBC...",
      "D.CEEE",
      "D.AAF.",
      "....F.",
      "GGHHHI",
      ".....I"
    ],
    "shortestMoves": 18
  },
  {
    "layout": [
      "BCDDEE",
      "BC.FFF",
      "BG.AAH",
      "IG.JJH",
      "IKKKLM",
      "NNN.LM"
    ],
    "shortestMoves": 15
  },
  {
    "layout": [
      "...BCC",
      "...BDD",
      "AAEFGH",
      "IIEFGH",
      "JKKKLM",
      "JNNNLM"
    ],
    "shortestMoves": 38
  },
  {
    "layout": [
      "BBBCCD",
      "EEFGGD",
      "AAFH.I",
      "...HJI",
      "KLLHJ.",
      "KMMMNN"
    ],
    "shortestMoves": 31
  },
  {
    "layout": [
      ".BCCCD",
      ".B...D",
      ".AAEFG",
      "HHIEFG",
      "J.IKKG",
      "J.ILLL"
    ],
    "shortestMoves": 40
  },
  {
    "layout": [
      "..BCCC",
      "..B..D",
      "AAE..D",
      "FFE.GH",
      ".IJJGH",
      ".IKKKH"
    ],
    "shortestMoves": 41
  },
  {
    "layout": [
      "...BCC",
      "...B..",
      "AADE.F",
      "..DEGF",
      "HIIIGK",
      "H....K"
    ],
    "shortestMoves": 27
  },
  {
    "layout": [
      "BBCD..",
      "E.CD..",
      "EAAD..",
      "E..FFF",
      "GGG.HI",
      "JJ..HI"
    ],
    "shortestMoves": 28
  },
  {
    "layout": [
      ".BCCDE",
      ".BFGDE",
      "AAFGHI",
      "J.KLHI",
      "J.KL.I",
      "JMMMNN"
    ],
    "shortestMoves": 34
  },
  {
    "layout": [
      "B.C.DD",
      "B.CEEE",
      "FAAG.H",
      "FI.G.H",
      "FIJJKL",
      "MMNNKL"
    ],
    "shortestMoves": 30
  },
  {
    "layout": [
      "B.CDDD",
      "B.CE..",
      "BAAE..",
      "FFGG.H",
      ".....H",
      "IIJJ.H"
    ],
    "shortestMoves": 32
  },
  {
    "layout": [
      "BB.CDE",
      "...CDE",
      "FAAC.G",
      "F.HIIG",
      "JJH..G",
      "KKH..."
    ],
    "shortestMoves": 36
  },
  {
    "layout": [
      "B..C..",
      "B..CDD",
      "BAAE..",
      "..FEGG",
      "..FHHI",
      "..F..I"
    ],
    "shortestMoves": 23
  },
  {
    "layout": [
      "BBC.DD",
      "E.C...",
      "E.AAF.",
      "EGGGFH",
      "...IFH",
      "...IJJ"
    ],
    "shortestMoves": 31
  },
  {
    "layout": [
      "BBCCCD",
      "E..FFD",
      "E..AAG",
      "HHIIJG",
      "KKL.JG",
      "..LMMM"
    ],
    "shortestMoves": 42
  },
  {
    "layout": [
      "BBC.DE",
      "..C.DE",
      "..CAAE",
      "...FGG",
      "HIIF..",
      "H..F.."
    ],
    "shortestMoves": 34
  },
  {
    "layout": [
      "B.CCC.",
      "BDDDEF",
      "AAGHEF",
      "IIGHEF",
      "...JKK",
      ".LLJ.."
    ],
    "shortestMoves": 45
  },
  {
    "layout": [
      "BCDDEF",
      "BC..EF",
      "GAAH.I",
      "GJJH.I",
      "G.KLLL",
      "MMKNNN"
    ],
    "shortestMoves": 31
  },
  {
    "layout": [
      "BBBCDE",
      "FGGCDE",
      "F.AADE",
      "HHI...",
      ".JIKK.",
      ".JLLMM"
    ],
    "shortestMoves": 49
  },
  {
    "layout": [
      "BBCCCD",
      "E.FFGD",
      "E.AAGH",
      "IIJKKH",
      "LLJM..",
      "NNNM.."
    ],
    "shortestMoves": 35
  },
  {
    "layout": [
      "BCCD.E",
      "B.FD.E",
      "AAFD.G",
      "HHIIJG",
      "..K.J.",
      "..KLLL"
    ],
    "shortestMoves": 45
  },
  {
    "layout": [
      "BB.C.D",
      "EF.C.D",
      "EFAAGH",
      "IJJKGH",
      "I.LKG.",
      "I.LMM."
    ],
    "shortestMoves": 41
  },
  {
    "layout": [
      "BCCD..",
      "B..DEE",
      "BAAF..",
      "..GFHH",
      "..GIIJ",
      "..G..J"
    ],
    "shortestMoves": 28
  },
  {
    "layout": [
      "BBBCDE",
      "FGGCDE",
      "F.AAD.",
      "HHI...",
      ".JI.KK",
      ".JLLMM"
    ],
    "shortestMoves": 48
  },
  {
    "layout": [
      "BCDDE.",
      "BCF.EG",
      "B.FAAG",
      "HHHI.G",
      "..JIKK",
      "LLJMM."
    ],
    "shortestMoves": 51
  },
  {
    "layout": [
      "..BCCC",
      "..BDEE",
      "FAADGH",
      "FI..GH",
      "JIKKGL",
      "JMMNNL"
    ],
    "shortestMoves": 33
  },
  {
    "layout": [
      "BCCDDD",
      "B.EEF.",
      "AAG.F.",
      "HHGIIJ",
      ".KKL.J",
      "MMML.J"
    ],
    "shortestMoves": 44
  }
];
