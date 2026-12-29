// The browser and the tests share these pure functions. No DOM or network access.
"use strict";
function pulseInteraction(gap, beta) {
  const rho = Math.exp(-1 / 60);
  const pulse = t => t >= 0 && t < 120 ? Math.sin(Math.PI * t / 120) ** 2 : 0;
  let a = 0, b = 0;
  const values = [];
  for (let t = -gap - 120; t <= 300; t++) {
    // For y = x + beta * x², the double difference equals 2 * beta * xA * xB.
    if (t >= 0) values.push(2 * beta * a * b);
    a = rho * a + (1 - rho) * pulse(t + gap + 120);
    b = rho * b + (1 - rho) * pulse(t);
  }
  return values;
}

function meanError(pred, actual, start = 0, n = actual.length) {
  let total = 0;
  for (let j = start; j < start + n; j++) total += Math.abs(pred[j] - actual[j]);
  return total / n;
}

function changes(delta, strength) {
  return delta.map(v => v * strength / 2);
}

if (typeof module !== "undefined") {
  module.exports = {pulseInteraction, meanError, changes};
}
