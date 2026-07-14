(function () {
  "use strict";

  var els = {
    text: document.getElementById("qr-text"),
    error: document.getElementById("qr-error"),
    dotColor: document.getElementById("dot-color"),
    bgColor: document.getElementById("bg-color"),
    borderColor: document.getElementById("border-color"),
    borderWidth: document.getElementById("border-width"),
    borderOut: document.getElementById("border-out"),
    squareSize: document.getElementById("square-size"),
    squareOut: document.getElementById("square-out"),
    dotDensity: document.getElementById("dot-density"),
    densityOut: document.getElementById("density-out"),
    ecLevel: document.getElementById("ec-level"),
    exportSize: document.getElementById("export-size"),
    canvas: document.getElementById("qr-canvas"),
    downloadPng: document.getElementById("download-png"),
    downloadSvg: document.getElementById("download-svg"),
  };

  var ctx = els.canvas.getContext("2d");
  var currentScene = null;

  function strHash(s) {
    var h = 5381;
    for (var i = 0; i < s.length; i++) {
      h = ((h << 5) + h) + s.charCodeAt(i);
      h |= 0;
    }
    return h;
  }

  function cellChance(seed, r, c) {
    return Math.abs(strHash(seed + ":" + r + ":" + c)) % 100;
  }

  function buildQrMatrix(text, ecLevel) {
    var qr = qrcode(0, ecLevel);
    qr.addData(text);
    qr.make();
    var count = qr.getModuleCount();
    var modules = [];
    for (var r = 0; r < count; r++) {
      var row = [];
      for (var c = 0; c < count; c++) row.push(qr.isDark(r, c));
      modules.push(row);
    }
    return { count: count, modules: modules };
  }

  function buildScene(opts) {
    var qrData = buildQrMatrix(opts.text, opts.ecLevel);
    var size = opts.size;
    var cx = size / 2, cy = size / 2;
    var borderWidth = size * (opts.borderPct / 100);
    var radius = size / 2 - borderWidth / 2;
    var maxSide = radius * Math.SQRT2 * 0.98; // keep the square's corners safely inside the circle so finder patterns never get clipped
    var side = Math.min(size * (opts.squarePct / 100), maxSide);
    var ox = cx - side / 2, oy = cy - side / 2;
    var cell = side / qrData.count;

    var dots = [];
    if (opts.densityPct > 0) {
      var M = 40;
      var dotCell = size / M;
      var dotRadius = dotCell * 0.32;
      var quietZone = cell * 4;
      var margin = Math.max(dotCell * 0.5, quietZone);
      for (var r = 0; r < M; r++) {
        for (var c = 0; c < M; c++) {
          var px = c * dotCell + dotCell / 2;
          var py = r * dotCell + dotCell / 2;
          if (px > ox - margin && px < ox + side + margin && py > oy - margin && py < oy + side + margin) continue;
          var d = Math.hypot(px - cx, py - cy);
          if (d > radius - dotCell * 0.4) continue;
          if (cellChance(opts.text, r, c) >= opts.densityPct) continue;
          dots.push({ x: px, y: py, r: dotRadius });
        }
      }
    }

    return {
      size: size, cx: cx, cy: cy, borderWidth: borderWidth, radius: radius,
      bg: opts.bg, dot: opts.dot, border: opts.border,
      square: { ox: ox, oy: oy, side: side, cell: cell, count: qrData.count, modules: qrData.modules },
      dots: dots,
    };
  }

  function renderCanvas(scene) {
    var size = scene.size;
    els.canvas.width = size;
    els.canvas.height = size;
    ctx.clearRect(0, 0, size, size);

    ctx.save();
    ctx.beginPath();
    ctx.arc(scene.cx, scene.cy, scene.radius, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = scene.bg;
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = scene.dot;
    scene.dots.forEach(function (d) {
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    });

    var sq = scene.square;
    for (var r = 0; r < sq.count; r++) {
      for (var c = 0; c < sq.count; c++) {
        if (sq.modules[r][c]) {
          ctx.fillRect(sq.ox + c * sq.cell, sq.oy + r * sq.cell, sq.cell + 0.5, sq.cell + 0.5);
        }
      }
    }
    ctx.restore();

    if (scene.borderWidth > 0) {
      ctx.strokeStyle = scene.border;
      ctx.lineWidth = scene.borderWidth;
      ctx.beginPath();
      ctx.arc(scene.cx, scene.cy, scene.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function buildSvg(scene) {
    var size = scene.size;
    var parts = [];
    parts.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '">');
    var clipId = "circleClip";
    parts.push('<defs><clipPath id="' + clipId + '"><circle cx="' + scene.cx + '" cy="' + scene.cy + '" r="' + scene.radius + '"/></clipPath></defs>');
    parts.push('<g clip-path="url(#' + clipId + ')">');
    parts.push('<rect x="0" y="0" width="' + size + '" height="' + size + '" fill="' + scene.bg + '"/>');
    scene.dots.forEach(function (d) {
      parts.push('<circle cx="' + d.x.toFixed(2) + '" cy="' + d.y.toFixed(2) + '" r="' + d.r.toFixed(2) + '" fill="' + scene.dot + '"/>');
    });
    var sq = scene.square;
    for (var r = 0; r < sq.count; r++) {
      for (var c = 0; c < sq.count; c++) {
        if (sq.modules[r][c]) {
          parts.push('<rect x="' + (sq.ox + c * sq.cell).toFixed(2) + '" y="' + (sq.oy + r * sq.cell).toFixed(2) + '" width="' + (sq.cell + 0.5).toFixed(2) + '" height="' + (sq.cell + 0.5).toFixed(2) + '" fill="' + scene.dot + '"/>');
        }
      }
    }
    parts.push("</g>");
    if (scene.borderWidth > 0) {
      parts.push('<circle cx="' + scene.cx + '" cy="' + scene.cy + '" r="' + scene.radius + '" fill="none" stroke="' + scene.border + '" stroke-width="' + scene.borderWidth + '"/>');
    }
    parts.push("</svg>");
    return parts.join("");
  }

  function setError(message) {
    if (message) {
      els.error.textContent = message;
      els.error.hidden = false;
    } else {
      els.error.hidden = true;
    }
    els.downloadPng.disabled = !!message;
    els.downloadSvg.disabled = !!message;
  }

  function update() {
    var borderPct = parseFloat(els.borderWidth.value);
    var squarePct = parseInt(els.squareSize.value, 10);
    var densityPct = parseInt(els.dotDensity.value, 10);
    els.borderOut.textContent = borderPct + "%";
    els.squareOut.textContent = squarePct + "%";
    els.densityOut.textContent = densityPct + "%";

    var size = parseInt(els.exportSize.value, 10) || 1024;
    var text = els.text.value.trim();

    if (!text) {
      setError("Enter a URL or some text to encode.");
      currentScene = null;
      return;
    }

    try {
      currentScene = buildScene({
        text: text,
        ecLevel: els.ecLevel.value,
        size: size,
        bg: els.bgColor.value,
        dot: els.dotColor.value,
        border: els.borderColor.value,
        borderPct: borderPct,
        squarePct: squarePct,
        densityPct: densityPct,
      });
    } catch (err) {
      setError("That text is too long to encode, even at the lowest error-correction level. Try a shorter URL.");
      currentScene = null;
      return;
    }

    setError(null);
    renderCanvas(currentScene);
  }

  function download(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  els.downloadPng.addEventListener("click", function () {
    if (!currentScene) return;
    els.canvas.toBlob(function (blob) {
      download(blob, "circular-qr.png");
    }, "image/png");
  });

  els.downloadSvg.addEventListener("click", function () {
    if (!currentScene) return;
    var svg = buildSvg(currentScene);
    download(new Blob([svg], { type: "image/svg+xml" }), "circular-qr.svg");
  });

  [
    els.text, els.dotColor, els.bgColor, els.borderColor,
    els.borderWidth, els.squareSize, els.dotDensity, els.ecLevel, els.exportSize,
  ].forEach(function (el) {
    el.addEventListener("input", update);
  });

  update();
})();
