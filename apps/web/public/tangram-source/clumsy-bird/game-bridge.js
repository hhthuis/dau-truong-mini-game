// Integration bridge only: Clumsy Bird's game source and MelonJS loop stay intact.
(function () {
  function install() {
    if (!window.game || !window.game.GameOverScreen) {
      window.setTimeout(install, 0);
      return;
    }
    var prototype = window.game.GameOverScreen.prototype;
    if (prototype.__tournamentBridgeInstalled) return;
    var original = prototype.onResetEvent;
    Object.defineProperty(prototype, 'onResetEvent', {
      configurable: true,
      writable: true,
      value: function () {
        original.apply(this, arguments);
        window.parent.postMessage({
          source: 'clumsy-bird',
          type: 'game-over',
          score: Number(window.game.data.steps) || 0
        }, window.location.origin);
      }
    });
    prototype.__tournamentBridgeInstalled = true;
  }
  install();
})();
