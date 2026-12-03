export function drawLiveChart(canvas, values) {
  if (!canvas) return;
  const context = canvas.getContext('2d');
  drawGrid(context, canvas.width, canvas.height);
  const median = values.length > 1 ? window.REVISED.median(values) : 0;
  drawLine(context, values.map((value) => value - median), '#ffd16c', canvas.width, canvas.height, 3);
}

export function drawComparison(canvas, reference, user) {
  if (!canvas) return;
  const context = canvas.getContext('2d');
  drawGrid(context, canvas.width, canvas.height);
  drawLine(context, reference || [], '#77b7ef', canvas.width, canvas.height, 3);
  drawLine(context, user || [], '#ffd16c', canvas.width, canvas.height, 3);
}

function drawGrid(context, width, height) {
  context.clearRect(0, 0, width, height);
  context.strokeStyle = 'rgba(255,255,255,.18)';
  context.lineWidth = 1;
  for (let index = 1; index <= 3; index++) {
    const y = (height * index) / 4;
    context.beginPath();
    context.moveTo(24, y);
    context.lineTo(width - 20, y);
    context.stroke();
  }
}

function drawLine(context, values, color, width, height, lineWidth) {
  if (values.length < 2) return;
  const max = Math.max(3, ...values.map((value) => Math.abs(value)));
  context.strokeStyle = color;
  context.lineWidth = lineWidth;
  context.lineJoin = 'round';
  context.lineCap = 'round';
  context.beginPath();
  values.forEach((value, index) => {
    const x = 24 + (index / (values.length - 1)) * (width - 44);
    const y = height / 2 - (value / max) * (height * .38);
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
  context.stroke();
}
