const fs = require('node:fs');
const path = require('node:path');
const { PNG } = require('pngjs');

const scale = 4;
const size = 512;
const canvas = new PNG({ width: size * scale, height: size * scale, colorType: 6 });

function paint(x, y, color) {
  const index = (canvas.width * y + x) * 4;
  canvas.data[index] = color[0];
  canvas.data[index + 1] = color[1];
  canvas.data[index + 2] = color[2];
  canvas.data[index + 3] = color[3] ?? 255;
}

function roundedRect(left, top, width, height, radius, color, border = 0, borderColor = color) {
  left *= scale; top *= scale; width *= scale; height *= scale; radius *= scale; border *= scale;
  for (let y = Math.floor(top); y < Math.ceil(top + height); y += 1) {
    for (let x = Math.floor(left); x < Math.ceil(left + width); x += 1) {
      const dx = Math.max(left + radius - x, 0, x - (left + width - radius));
      const dy = Math.max(top + radius - y, 0, y - (top + height - radius));
      if (dx * dx + dy * dy > radius * radius) continue;
      if (border) {
        const innerRadius = Math.max(0, radius - border);
        const ix = Math.max(left + border + innerRadius - x, 0, x - (left + width - border - innerRadius));
        const iy = Math.max(top + border + innerRadius - y, 0, y - (top + height - border - innerRadius));
        const inside = x >= left + border && x < left + width - border && y >= top + border && y < top + height - border && ix * ix + iy * iy <= innerRadius * innerRadius;
        paint(x, y, inside ? color : borderColor);
      } else paint(x, y, color);
    }
  }
}

roundedRect(32, 32, 448, 448, 126, [15, 16, 20, 255], 5, [58, 61, 67, 255]);
roundedRect(112, 132, 235, 157, 38, [15, 16, 20, 255], 15, [236, 239, 234, 255]);
roundedRect(165, 203, 235, 157, 38, [15, 16, 20, 255], 15, [158, 201, 172, 255]);
roundedRect(234, 175, 48, 92, 18, [15, 16, 20, 255]);
roundedRect(350, 350, 58, 58, 29, [158, 201, 172, 255], 9, [15, 16, 20, 255]);

const output = new PNG({ width: size, height: size, colorType: 6 });
for (let y = 0; y < size; y += 1) {
  for (let x = 0; x < size; x += 1) {
    const totals = [0, 0, 0, 0];
    for (let sy = 0; sy < scale; sy += 1) for (let sx = 0; sx < scale; sx += 1) {
      const source = ((y * scale + sy) * canvas.width + x * scale + sx) * 4;
      for (let channel = 0; channel < 4; channel += 1) totals[channel] += canvas.data[source + channel];
    }
    const target = (y * size + x) * 4;
    for (let channel = 0; channel < 4; channel += 1) output.data[target + channel] = Math.round(totals[channel] / (scale * scale));
  }
}

const buildDirectory = path.join(__dirname, '..', 'build');
fs.mkdirSync(buildDirectory, { recursive: true });
fs.writeFileSync(path.join(buildDirectory, 'icon.png'), PNG.sync.write(output));
console.log('Ícone Screen Share criado em build/icon.png');
