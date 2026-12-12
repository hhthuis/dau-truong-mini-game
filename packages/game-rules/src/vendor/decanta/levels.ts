// Pinned four-layer fallback boards generated with Decanta at commit
// 4130d868bc5eeba65f5de8cf9aec3669c18c78cf and verified by its solver.
export const WATER_LEVELS: Record<string, { tubes: number[][]; optimalMoves: number }> = {
  'ws-easy-01': { tubes: [[2,2,0,3],[1,0,2,2],[3,1,3,3],[1,1,0,0],[],[]], optimalMoves: 9 },
  'ws-easy-02': { tubes: [[1,1,0,3],[2,0,3,3],[1,3,0,2],[2,1,2,0],[],[]], optimalMoves: 12 },
  'ws-med-01': { tubes: [[0,3,0,0],[1,2,4,0],[3,1,3,2],[2,2,5,4],[1,5,5,4],[1,4,3,5],[],[]], optimalMoves: 18 },
  'ws-med-02': { tubes: [[1,3,1,2],[0,3,5,4],[3,4,2,0],[4,5,3,1],[1,4,5,0],[0,5,2,2],[],[]], optimalMoves: 19 },
  'ws-hard-01': { tubes: [[7,4,4,3],[3,6,5,2],[1,4,7,5],[5,6,1,3],[1,6,0,2],[3,7,2,1],[2,5,0,0],[0,6,4,7],[],[]], optimalMoves: 25 },
  'ws-hard-02': { tubes: [[1,0,1,2],[0,5,7,4],[6,0,1,2],[1,2,4,5],[7,6,4,7],[3,5,2,3],[7,0,4,3],[3,6,6,5],[],[]], optimalMoves: 26 },
};
