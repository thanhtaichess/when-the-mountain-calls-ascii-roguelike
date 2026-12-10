// input.js — keyboard turns: WASD/arrows move, . waits, 1-5 choose in an
// encounter, R restarts with a new seed. Mouse clicks mirror the same verbs.

export function bindInput(handlers) {
  const moves = {
    ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
    w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
    W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
    k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  };
  document.addEventListener('keydown', (event) => {
    if (event.target && event.target.id === 'seed-input') {
      if (event.key === 'Enter') handlers.newSeed(event.target.value);
      return;
    }
    if (moves[event.key]) { event.preventDefault(); handlers.move(...moves[event.key]); }
    else if (event.key === '.' || event.key === ' ') { event.preventDefault(); handlers.wait(); }
    else if (['1', '2', '3', '4', '5'].includes(event.key)) handlers.choose(event.key);
    else if (event.key === 'r' || event.key === 'R') handlers.restart();
  });
  document.addEventListener('click', (event) => {
    const choice = event.target.closest('[data-choice]');
    if (choice) { handlers.chooseId(choice.dataset.choice); return; }
    if (event.target.id === 'seed-go') {
      handlers.newSeed(document.getElementById('seed-input').value);
    }
  });
}
