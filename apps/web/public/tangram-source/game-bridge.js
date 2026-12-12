/* Connect the original SVG game controls to the tournament's server state. */
(function () {
  // helpers.js defaults to generation mode, which caches polygon vertices.
  // During play anchors change on every mousemove, so vertices must be rebuilt.
  generating = false;
  var initialized = false;
  var locked = false;
  var renderedBoardKey = null;
  var pendingSend = null;
  var originalDeselect = deselectTan;
  var originalFlip = flipParallelogram;
  var parentOrigin = window.location.origin;

  function point(coord) {
    return new Point(
      new IntAdjoinSqrt2(coord.x[0], coord.x[1]),
      new IntAdjoinSqrt2(coord.y[0], coord.y[1])
    );
  }

  function sendPiece(index) {
    if (locked || index < 0) return;
    var piece = gameOutline[index];
    window.parent.postMessage({ channel: 'tangram-source', type: 'move', action: {
      type: 'tangram.setPiece', index: index, tanType: piece.tanType,
      anchor: {
        x: [piece.anchor.x.coeffInt, piece.anchor.x.coeffSqrt],
        y: [piece.anchor.y.coeffInt, piece.anchor.y.coeffSqrt]
      },
      orientation: piece.orientation, snapped: !!snapped[index]
    } }, parentOrigin);
  }

  // The original source performs a click rotation after mouseup. Send its
  // final state once both handlers have had a chance to run.
  deselectTan = function (event) {
    if (currentTan < 0 || locked) return;
    var index = currentTan;
    originalDeselect(event);
    if (pendingSend !== null) clearTimeout(pendingSend);
    pendingSend = setTimeout(function () {
      pendingSend = null;
      sendPiece(index);
    }, 0);
  };
  checkSolved = function () {}; // Tournament server decides completion.
  flipParallelogram = function () {
    if (locked || currentTan !== -1) return;
    originalFlip();
    snapped[6] = false;
    sendPiece(6);
  };

  function renderOutline(outline) {
    var rings = outline.map(function (ring) {
      return ring.map(function (coord, i) {
        var p = point(coord);
        return (i === 0 ? 'M ' : 'L ') + p.toFloatX() + ' ' + p.toFloatY();
      }).join(' ') + ' Z';
    }).join(' ');
    var shape = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    shape.setAttribute('d', rings);
    shape.setAttribute('fill', '#3299BB');
    shape.setAttribute('fill-rule', 'evenodd');
    document.getElementById('game').insertBefore(shape, document.getElementById('move'));
  }

  function setBoard(board) {
    var boardKey = JSON.stringify(board);
    if (boardKey === renderedBoardKey) return;
    renderedBoardKey = boardKey;
    generated = [{ outline: board.outline.map(function (ring) { return ring.map(point); }) }];
    chosen = 0;
    gameOutline = board.pieces.map(function (piece) {
      return new Tan(piece.tanType, point(piece.anchor), piece.orientation);
    });
    snapped = board.snapped.slice();
    if (!initialized) {
      renderOutline(board.outline);
      addTangramPieces();
      addFlipButton();
      initialized = true;
    } else {
      for (var i = 0; i < gameOutline.length; i++) updateTanPiece(i);
    }
    var pieces = document.getElementsByClassName('tan');
    for (var j = 0; j < pieces.length; j++) {
      pieces[j].setAttribute('fill', board.solved ? '#3299BB' : '#FF9900');
      pieces[j].setAttribute('opacity', board.solved ? '1' : '0.8');
    }
  }

  window.onload = function () {
    window.addEventListener('message', function (event) {
      if (event.origin !== parentOrigin || event.source !== window.parent ||
          !event.data || event.data.channel !== 'tangram-tournament') return;
      locked = !!event.data.locked;
      document.getElementById('game').style.pointerEvents = locked ? 'none' : 'auto';
      if (event.data.board) setBoard(event.data.board);
    });
    window.parent.postMessage({ channel: 'tangram-source', type: 'ready' }, parentOrigin);
  };
})();
