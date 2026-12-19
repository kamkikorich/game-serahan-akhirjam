import * as THREE from 'three';

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawPaperIcon(ctx, cx, cy, scale, accent) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.08);
  ctx.fillStyle = 'rgba(255,252,240,.88)';
  ctx.strokeStyle = 'rgba(255,255,255,.22)';
  ctx.lineWidth = 3 * scale;
  roundedRect(ctx, -42 * scale, -54 * scale, 84 * scale, 108 * scale, 7 * scale);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(16,19,22,.58)';
  ctx.lineWidth = 4 * scale;
  for (const y of [-26, -6, 14]) {
    ctx.beginPath();
    ctx.moveTo(-24 * scale, y * scale);
    ctx.lineTo(24 * scale, y * scale);
    ctx.stroke();
  }
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(25 * scale, 32 * scale, 13 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStaplerIcon(ctx, cx, cy, scale, accent) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(255,252,240,.84)';
  ctx.strokeStyle = 'rgba(255,255,255,.18)';
  ctx.lineWidth = 3 * scale;
  ctx.beginPath();
  ctx.moveTo(-58 * scale, 20 * scale);
  ctx.lineTo(44 * scale, 20 * scale);
  ctx.quadraticCurveTo(60 * scale, 20 * scale, 56 * scale, 4 * scale);
  ctx.lineTo(32 * scale, -22 * scale);
  ctx.quadraticCurveTo(24 * scale, -31 * scale, 8 * scale, -24 * scale);
  ctx.lineTo(-48 * scale, 2 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = accent;
  roundedRect(ctx, -52 * scale, 24 * scale, 108 * scale, 12 * scale, 5 * scale);
  ctx.fill();
  ctx.restore();
}

function drawPunchIcon(ctx, cx, cy, scale, accent) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(255,252,240,.86)';
  ctx.lineWidth = 7 * scale;
  ctx.beginPath();
  ctx.arc(0, -12 * scale, 32 * scale, Math.PI * 0.1, Math.PI * 1.55);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,252,240,.84)';
  roundedRect(ctx, -18 * scale, -8 * scale, 36 * scale, 58 * scale, 8 * scale);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(0, -12 * scale, 10 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function createSignAtlas() {
  const size = 1536;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const entries = {};

  const plate = (key, x, y, w, h, title, subtitle = '', icon = 'paper') => {
    entries[key] = { x: x / size, y: y / size, w: w / size, h: h / size };
    ctx.save();
    roundedRect(ctx, x, y, w, h, 16);
    ctx.fillStyle = 'rgba(9,12,15,.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.18)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#eeeeea';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = `500 ${Math.min(52, h * 0.23)}px Barlow, Bahnschrift, sans-serif`;
    ctx.letterSpacing = '7px';
    ctx.fillText(title, x + 34, y + h * 0.39, w - 150);
    if (subtitle) {
      ctx.fillStyle = 'rgba(255,252,240,.72)';
      ctx.font = `450 ${Math.min(34, h * 0.16)}px Barlow, Bahnschrift, sans-serif`;
      ctx.letterSpacing = '5px';
      ctx.fillText(subtitle, x + 34, y + h * 0.68, w - 150);
    }
    ctx.fillStyle = '#ffbf31';
    ctx.fillRect(x, y, 8, h);
    ctx.restore();

    if (icon === 'paper') drawPaperIcon(ctx, x + w - 74, y + h / 2, 0.58, '#ffbf31');
    if (icon === 'stapler') drawStaplerIcon(ctx, x + w - 78, y + h / 2, 0.55, '#ffbf31');
    if (icon === 'punch') drawPunchIcon(ctx, x + w - 74, y + h / 2, 0.56, '#ffbf31');
  };

  const iconCell = (key, x, y, w, h, label, icon) => {
    entries[key] = { x: x / size, y: y / size, w: w / size, h: h / size };
    ctx.save();
    roundedRect(ctx, x, y, w, h, 18);
    ctx.fillStyle = 'rgba(16,19,22,.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.2)';
    ctx.lineWidth = 3;
    ctx.stroke();
    if (icon === 'paper') drawPaperIcon(ctx, x + w / 2, y + h * 0.42, 0.9, '#ffbf31');
    if (icon === 'stapler') drawStaplerIcon(ctx, x + w / 2, y + h * 0.42, 0.86, '#ffbf31');
    if (icon === 'punch') drawPunchIcon(ctx, x + w / 2, y + h * 0.42, 0.84, '#ffbf31');
    ctx.fillStyle = '#eeeeea';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '450 26px Barlow, Bahnschrift, sans-serif';
    ctx.letterSpacing = '5px';
    ctx.fillText(label, x + w / 2, y + h * 0.82, w - 24);
    ctx.restore();
  };

  plate('inspection', 24, 24, 720, 218, 'PEMERIKSAAN MAJIKAN', 'SEMAKAN REKOD PEKERJA', 'paper');
  plate('zombie-active', 768, 24, 744, 218, 'ZOMBIE AKTIF', 'JANGAN SERAH TUNAI', 'paper');
  plate('submission', 24, 268, 480, 190, 'e-SUBMISSION', 'KAUNTER DIGITAL', 'paper');
  plate('records', 528, 268, 480, 190, 'REKOD CARUMAN', 'KABINET UTARA', 'paper');
  plate('canteen', 1032, 268, 480, 190, 'RUANG REHAT', '20 SAAT SAHAJA', 'paper');
  plate('audit-door', 24, 482, 480, 178, 'SIASATAN ADUAN', 'PINTU UTARA', 'punch');
  plate('counter', 528, 482, 480, 178, 'KAUNTER SERAHAN', 'FAIL PEMERIKSAAN', 'stapler');
  plate('exit', 1032, 482, 480, 178, 'LALUAN EVAKUASI', 'JANGAN BERLARI', 'paper');

  iconCell('icon-paper', 24, 696, 228, 228, 'BORANG', 'paper');
  iconCell('icon-stapler', 276, 696, 228, 228, 'STEMPEL', 'stapler');
  iconCell('icon-punch', 528, 696, 228, 228, 'PUNCH', 'punch');
  iconCell('icon-files', 780, 696, 228, 228, 'FAIL', 'paper');
  iconCell('icon-ot', 1032, 696, 228, 228, 'OT', 'punch');

  entries['floor-arrow'] = { x: 24 / size, y: 960 / size, w: 480 / size, h: 190 / size };
  ctx.save();
  ctx.fillStyle = 'rgba(255,191,49,.84)';
  ctx.beginPath();
  ctx.moveTo(54, 1055);
  ctx.lineTo(330, 1055);
  ctx.lineTo(330, 1010);
  ctx.lineTo(468, 1078);
  ctx.lineTo(330, 1146);
  ctx.lineTo(330, 1101);
  ctx.lineTo(54, 1101);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  entries['hazard-stripes'] = { x: 528 / size, y: 960 / size, w: 480 / size, h: 190 / size };
  ctx.save();
  ctx.beginPath();
  ctx.rect(528, 960, 480, 190);
  ctx.clip();
  ctx.fillStyle = 'rgba(16,19,22,.9)';
  ctx.fillRect(528, 960, 480, 190);
  ctx.strokeStyle = 'rgba(255,191,49,.8)';
  ctx.lineWidth = 28;
  for (let x = 500; x < 1040; x += 76) {
    ctx.beginPath();
    ctx.moveTo(x, 1160);
    ctx.lineTo(x + 120, 950);
    ctx.stroke();
  }
  ctx.restore();

  entries['stamp-mark'] = { x: 1032 / size, y: 960 / size, w: 260 / size, h: 260 / size };
  ctx.save();
  ctx.strokeStyle = 'rgba(255,191,49,.88)';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(1162, 1090, 96, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(238,238,234,.92)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '500 34px Barlow, Bahnschrift, sans-serif';
  ctx.letterSpacing = '6px';
  ctx.fillText('SERAH', 1162, 1068);
  ctx.fillText('AKHIR', 1162, 1110);
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return { texture, entries, size, canvas };
}
