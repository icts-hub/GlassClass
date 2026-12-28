/**
 * GlassClass Offline Pure-JS QR Code Decoder (ISO/IEC 18004, Versions 1–10, EC L/M/Q/H)
 * Zero external dependencies — serves as offline fallback on non-GMS Android WebViews
 * that lack Chromium BarcodeDetector (e.g. Huawei/Honor/HarmonyOS/stock AOSP).
 */
(function (root) {
  'use strict';

  // --- GF(256) arithmetic (primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 = 0x11D) ---
  var GF_EXP = new Uint8Array(512);
  var GF_LOG = new Uint8Array(256);
  (function initGF() {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11D;
    }
    for (var j = 255; j < 512; j++) GF_EXP[j] = GF_EXP[j - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }
  function gfInv(a) {
    if (a === 0) return 0;
    return GF_EXP[255 - GF_LOG[a]];
  }

  // Reed-Solomon error correction (Euclidean algorithm + Chien search + Forney)
  function rsCorrect(bytes, ecCount) {
    var n = bytes.length;
    var syn = new Uint8Array(ecCount);
    var hasErr = false;
    for (var i = 0; i < ecCount; i++) {
      var val = 0;
      var root = GF_EXP[i];
      for (var j = 0; j < n; j++) val = gfMul(val, root) ^ bytes[j];
      syn[i] = val;
      if (val !== 0) hasErr = true;
    }
    if (!hasErr) return bytes.slice(0, n - ecCount);

    // Berlekamp-Massey for error locator polynomial C(x)
    var C = new Uint8Array(ecCount + 1);
    var B = new Uint8Array(ecCount + 1);
    C[0] = 1; B[0] = 1;
    var L = 0, m = 1, b = 1;
    for (var r = 0; r < ecCount; r++) {
      var d = syn[r];
      for (var k = 1; k <= L; k++) d ^= gfMul(C[k], syn[r - k]);
      if (d === 0) {
        m++;
      } else {
        var T = C.slice();
        var coef = gfMul(d, gfInv(b));
        for (var idx = 0; idx + m <= ecCount; idx++) {
          if (B[idx]) C[idx + m] ^= gfMul(coef, B[idx]);
        }
        if (2 * L <= r) {
          L = r + 1 - L;
          B = T;
          b = d;
          m = 1;
        } else {
          m++;
        }
      }
    }
    if (L === 0 || L * 2 > ecCount) return null;

    // Chien search for error positions
    var errPos = [];
    for (var pos = 0; pos < n; pos++) {
      var xInv = GF_EXP[(255 - pos) % 255]; // alpha^(-pos)
      var evalC = C[0];
      var pow = xInv;
      for (var ci = 1; ci <= L; ci++) {
        evalC ^= gfMul(C[ci], pow);
        pow = gfMul(pow, xInv);
      }
      if (evalC === 0) errPos.push(pos);
    }
    if (errPos.length !== L) return null;

    // Error evaluator Omega(x) = S(x) * C(x) mod x^ecCount
    var omega = new Uint8Array(ecCount);
    for (var oi = 0; oi < ecCount; oi++) {
      var s = 0;
      for (var oj = 0; oj <= L && oj <= oi; oj++) {
        s ^= gfMul(C[oj], syn[oi - oj]);
      }
      omega[oi] = s;
    }

    var out = bytes.slice();
    for (var ei = 0; ei < errPos.length; ei++) {
      var p = errPos[ei]; // power of alpha: byte index from right is p -> index = n - 1 - p
      var byteIdx = n - 1 - p;
      if (byteIdx < 0 || byteIdx >= n) return null;
      var xiInv = GF_EXP[(255 - p) % 255];
      var num = 0;
      var xPow = 1;
      for (var wi = 0; wi < L; wi++) {
        num ^= gfMul(omega[wi], xPow);
        xPow = gfMul(xPow, xiInv);
      }
      // Formal derivative C'(x) in GF(2^m): odd-index terms only
      var den = 0;
      var x2Pow = 1;
      for (var di = 1; di <= L; di += 2) {
        den ^= gfMul(C[di], x2Pow);
        x2Pow = gfMul(x2Pow, gfMul(xiInv, xiInv));
      }
      if (den === 0) return null;
      var mag = gfMul(gfMul(GF_EXP[p % 255], num), gfInv(den));
      out[byteIdx] ^= mag;
    }

    // Re-verify syndromes = 0
    for (var vi = 0; vi < ecCount; vi++) {
      var vSum = 0;
      var vRoot = GF_EXP[vi];
      for (var vj = 0; vj < n; vj++) vSum = gfMul(vSum, vRoot) ^ out[vj];
      if (vSum !== 0) return null;
    }
    return out.slice(0, n - ecCount);
  }

  // --- ISO/IEC 18004 EC Tables (Versions 1–10) ---
  // Format bits ecCode: 1=L, 0=M, 3=Q, 2=H
  // Entry: [ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data]
  var EC_TABLE = {
    1:  { 1: [7,  1, 19, 0, 0],  0: [10, 1, 16, 0, 0],  3: [13, 1, 13, 0, 0],  2: [17, 1, 9,  0, 0] },
    2:  { 1: [10, 1, 34, 0, 0],  0: [16, 1, 28, 0, 0],  3: [22, 1, 22, 0, 0],  2: [28, 1, 16, 0, 0] },
    3:  { 1: [15, 1, 55, 0, 0],  0: [26, 1, 44, 0, 0],  3: [18, 2, 17, 0, 0],  2: [22, 2, 13, 0, 0] },
    4:  { 1: [20, 1, 80, 0, 0],  0: [18, 2, 32, 0, 0],  3: [26, 2, 24, 0, 0],  2: [16, 4, 9,  0, 0] },
    5:  { 1: [26, 1, 108, 0, 0], 0: [24, 2, 43, 0, 0],  3: [18, 2, 15, 2, 16], 2: [22, 2, 11, 2, 12] },
    6:  { 1: [18, 2, 68, 0, 0],  0: [16, 4, 27, 0, 0],  3: [24, 4, 19, 0, 0],  2: [28, 4, 15, 0, 0] },
    7:  { 1: [20, 2, 78, 0, 0],  0: [18, 4, 31, 0, 0],  3: [18, 2, 14, 4, 15], 2: [26, 4, 13, 1, 14] },
    8:  { 1: [24, 2, 97, 0, 0],  0: [22, 2, 38, 2, 39], 3: [22, 4, 18, 2, 19], 2: [26, 4, 14, 2, 15] },
    9:  { 1: [30, 2, 116, 0, 0], 0: [22, 3, 36, 2, 37], 3: [20, 4, 16, 4, 17], 2: [24, 4, 12, 4, 13] },
    10: { 1: [18, 2, 68, 2, 69], 0: [26, 4, 43, 1, 44], 3: [24, 6, 19, 2, 20], 2: [28, 6, 15, 2, 16] }
  };

  var ALIGN_CENTERS = {
    1: [],
    2: [6, 18],
    3: [6, 22],
    4: [6, 26],
    5: [6, 30],
    6: [6, 34],
    7: [6, 22, 38],
    8: [6, 24, 42],
    9: [6, 26, 46],
    10: [6, 28, 50]
  };

  // Precompute all 32 valid 15-bit format words (BCH(15,5) poly 0x537, mask 0x5412)
  var FORMAT_TABLE = [];
  (function initFormat() {
    for (var data = 0; data < 32; data++) {
      var d = data << 10;
      for (var bit = 14; bit >= 10; bit--) {
        if (d & (1 << bit)) d ^= 0x537 << (bit - 10);
      }
      FORMAT_TABLE.push(((data << 10) | d) ^ 0x5412);
    }
  })();

  function popcount15(x) {
    var c = 0;
    while (x) { x &= x - 1; c++; }
    return c;
  }

  function decodeFormatBits(raw1, raw2) {
    var bestDist = 4, bestData = -1;
    for (var i = 0; i < 32; i++) {
      var d1 = popcount15(raw1 ^ FORMAT_TABLE[i]);
      var d2 = popcount15(raw2 ^ FORMAT_TABLE[i]);
      var d = d1 < d2 ? d1 : d2;
      if (d < bestDist) {
        bestDist = d;
        bestData = i;
      }
    }
    if (bestData < 0) return null;
    return { ecCode: (bestData >> 3) & 3, maskId: bestData & 7 };
  }

  function maskBit(maskId, r, c) {
    switch (maskId) {
      case 0: return ((r + c) & 1) === 0;
      case 1: return (r & 1) === 0;
      case 2: return (c % 3) === 0;
      case 3: return ((r + c) % 3) === 0;
      case 4: return (((r >> 1) + Math.floor(c / 3)) & 1) === 0;
      case 5: return ((r * c) % 2 + (r * c) % 3) === 0;
      case 6: return ((((r * c) % 2) + ((r * c) % 3)) & 1) === 0;
      case 7: return ((((r + c) % 2) + ((r * c) % 3)) & 1) === 0;
      default: return false;
    }
  }

  function buildFunctionMask(version, dim) {
    var fn = new Uint8Array(dim * dim);
    function markRect(r0, c0, h, w) {
      for (var r = r0; r < r0 + h; r++) {
        if (r < 0 || r >= dim) continue;
        for (var c = c0; c < c0 + w; c++) {
          if (c < 0 || c >= dim) continue;
          fn[r * dim + c] = 1;
        }
      }
    }
    // 3 finder patterns + separators + format info areas
    markRect(0, 0, 9, 9);
    markRect(0, dim - 8, 9, 8);
    markRect(dim - 8, 0, 8, 9);
    // Timing patterns
    for (var i = 0; i < dim; i++) {
      fn[6 * dim + i] = 1;
      fn[i * dim + 6] = 1;
    }
    // Alignment patterns
    var centers = ALIGN_CENTERS[version] || [];
    for (var a = 0; a < centers.length; a++) {
      for (var b = 0; b < centers.length; b++) {
        var ar = centers[a], ac = centers[b];
        if ((ar === 6 && ac === 6) || (ar === 6 && ac === dim - 7) || (ar === dim - 7 && ac === 6)) continue;
        markRect(ar - 2, ac - 2, 5, 5);
      }
    }
    // Version information (v >= 7)
    if (version >= 7) {
      markRect(0, dim - 11, 6, 3);
      markRect(dim - 11, 0, 3, 6);
    }
    return fn;
  }

  var ALPHANUM = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

  function decodeUtf8(bytes) {
    if (typeof TextDecoder === 'function') {
      try { return new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(bytes)); } catch (e) { }
    }
    var out = '', i = 0;
    while (i < bytes.length) {
      var c = bytes[i++];
      if (c < 0x80) out += String.fromCharCode(c);
      else if ((c & 0xE0) === 0xC0 && i < bytes.length) {
        out += String.fromCharCode(((c & 0x1F) << 6) | (bytes[i++] & 0x3F));
      } else if ((c & 0xF0) === 0xE0 && i + 1 < bytes.length) {
        out += String.fromCharCode(((c & 0x0F) << 12) | ((bytes[i++] & 0x3F) << 6) | (bytes[i++] & 0x3F));
      } else if ((c & 0xF8) === 0xF0 && i + 2 < bytes.length) {
        var cp = ((c & 0x07) << 18) | ((bytes[i++] & 0x3F) << 12) | ((bytes[i++] & 0x3F) << 6) | (bytes[i++] & 0x3F);
        cp -= 0x10000;
        out += String.fromCharCode(0xD800 + (cp >> 10), 0xDC00 + (cp & 0x3FF));
      }
    }
    return out;
  }

  function decodeBitStream(dataBytes, version) {
    var bitPos = 0;
    var totalBits = dataBytes.length * 8;
    function readBits(count) {
      if (bitPos + count > totalBits) return -1;
      var val = 0;
      for (var i = 0; i < count; i++) {
        var b = (dataBytes[bitPos >> 3] >> (7 - (bitPos & 7))) & 1;
        val = (val << 1) | b;
        bitPos++;
      }
      return val;
    }

    var text = '';
    var rawBytes = [];
    function flushBytes() {
      if (rawBytes.length) {
        text += decodeUtf8(rawBytes);
        rawBytes.length = 0;
      }
    }

    while (bitPos + 4 <= totalBits) {
      var mode = readBits(4);
      if (mode <= 0) break; // Terminator 0000
      if (mode === 7) { // ECI
        var eci1 = readBits(8);
        if (eci1 < 0) return null;
        if ((eci1 & 0xC0) === 0x80) readBits(8);
        else if ((eci1 & 0xE0) === 0xC0) readBits(16);
      } else if (mode === 1) { // Numeric
        flushBytes();
        var nCount = readBits(version <= 9 ? 10 : 12);
        if (nCount < 0) return null;
        while (nCount >= 3) {
          var v3 = readBits(10);
          if (v3 < 0 || v3 >= 1000) return null;
          text += String(v3).padStart(3, '0');
          nCount -= 3;
        }
        if (nCount === 2) {
          var v2 = readBits(7);
          if (v2 < 0 || v2 >= 100) return null;
          text += String(v2).padStart(2, '0');
        } else if (nCount === 1) {
          var v1 = readBits(4);
          if (v1 < 0 || v1 >= 10) return null;
          text += String(v1);
        }
      } else if (mode === 2) { // Alphanumeric
        flushBytes();
        var aCount = readBits(version <= 9 ? 9 : 11);
        if (aCount < 0) return null;
        while (aCount >= 2) {
          var pair = readBits(11);
          if (pair < 0 || pair >= 45 * 45) return null;
          text += ALPHANUM.charAt(Math.floor(pair / 45)) + ALPHANUM.charAt(pair % 45);
          aCount -= 2;
        }
        if (aCount === 1) {
          var one = readBits(6);
          if (one < 0 || one >= 45) return null;
          text += ALPHANUM.charAt(one);
        }
      } else if (mode === 4) { // Byte
        var bCount = readBits(version <= 9 ? 8 : 16);
        if (bCount < 0) return null;
        for (var bi = 0; bi < bCount; bi++) {
          var bv = readBits(8);
          if (bv < 0) return null;
          rawBytes.push(bv);
        }
      } else {
        return null; // Unsupported mode (e.g. Kanji/Structured Append)
      }
    }
    flushBytes();
    return text.length > 0 ? text : null;
  }

  /**
   * Decode a dim x dim binary matrix (1 = dark module, 0 = light module).
   * Tries normal orientation and transpose in case of mirror.
   */
  function decodeMatrixOnce(matrix, dim) {
    var version = (dim - 17) / 4;
    if (version !== Math.floor(version) || version < 1 || version > 10) return null;

    function bit(r, c) { return matrix[r * dim + c] ? 1 : 0; }

    // Format copy 1 (MSB = bit 14 at (8,0) .. bit 0 at (0,8))
    var coords1 = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
    ];
    // Format copy 2 (MSB = bit 14 at (dim-1,8) .. bit 8 at (dim-7,8), bit 7 at (8,dim-8) .. bit 0 at (8,dim-1))
    var coords2 = [
      [dim - 1, 8], [dim - 2, 8], [dim - 3, 8], [dim - 4, 8], [dim - 5, 8], [dim - 6, 8], [dim - 7, 8],
      [8, dim - 8], [8, dim - 7], [8, dim - 6], [8, dim - 5], [8, dim - 4], [8, dim - 3], [8, dim - 2], [8, dim - 1]
    ];
    var f1 = 0, f2 = 0;
    for (var fi = 0; fi < 15; fi++) {
      f1 = (f1 << 1) | bit(coords1[fi][0], coords1[fi][1]);
      f2 = (f2 << 1) | bit(coords2[fi][0], coords2[fi][1]);
    }
    var fmt = decodeFormatBits(f1, f2);
    if (!fmt) return null;

    var spec = EC_TABLE[version] && EC_TABLE[version][fmt.ecCode];
    if (!spec) return null;
    var ecPerBlock = spec[0], g1Cnt = spec[1], g1Data = spec[2], g2Cnt = spec[3], g2Data = spec[4];
    var totalBlocks = g1Cnt + g2Cnt;
    var totalCodewords = g1Cnt * (g1Data + ecPerBlock) + g2Cnt * (g2Data + ecPerBlock);

    var fnMask = buildFunctionMask(version, dim);
    var codewords = new Uint8Array(totalCodewords);
    var cwIdx = 0, curByte = 0, bitCount = 0;
    var dirUp = true;
    for (var col = dim - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (var step = 0; step < dim; step++) {
        var row = dirUp ? (dim - 1 - step) : step;
        for (var dx = 0; dx < 2; dx++) {
          var c = col - dx;
          if (fnMask[row * dim + c]) continue;
          var val = bit(row, c) ^ (maskBit(fmt.maskId, row, c) ? 1 : 0);
          curByte = (curByte << 1) | val;
          bitCount++;
          if (bitCount === 8) {
            if (cwIdx < totalCodewords) codewords[cwIdx++] = curByte;
            curByte = 0;
            bitCount = 0;
          }
        }
      }
      dirUp = !dirUp;
    }
    if (cwIdx < totalCodewords) return null;

    // De-interleave blocks
    var blocks = [];
    for (var b1 = 0; b1 < g1Cnt; b1++) blocks.push({ dataLen: g1Data, buf: new Uint8Array(g1Data + ecPerBlock) });
    for (var b2 = 0; b2 < g2Cnt; b2++) blocks.push({ dataLen: g2Data, buf: new Uint8Array(g2Data + ecPerBlock) });

    var maxData = g2Cnt > 0 ? g2Data : g1Data;
    var ptr = 0;
    for (var di = 0; di < maxData; di++) {
      for (var bi = 0; bi < totalBlocks; bi++) {
        if (di < blocks[bi].dataLen) blocks[bi].buf[di] = codewords[ptr++];
      }
    }
    for (var ei = 0; ei < ecPerBlock; ei++) {
      for (var bj = 0; bj < totalBlocks; bj++) {
        blocks[bj].buf[blocks[bj].dataLen + ei] = codewords[ptr++];
      }
    }

    // RS error correction on each block
    var finalData = [];
    for (var bk = 0; bk < totalBlocks; bk++) {
      var fixed = rsCorrect(blocks[bk].buf, ecPerBlock);
      if (!fixed) return null;
      for (var fk = 0; fk < fixed.length; fk++) finalData.push(fixed[fk]);
    }
    return decodeBitStream(finalData, version);
  }

  function decodeMatrix(matrix, dim) {
    var res = decodeMatrixOnce(matrix, dim);
    if (res) return res;
    // Try transposed matrix (handles mirrored camera streams)
    var t = new Uint8Array(dim * dim);
    for (var r = 0; r < dim; r++) {
      for (var c = 0; c < dim; c++) t[c * dim + r] = matrix[r * dim + c];
    }
    return decodeMatrixOnce(t, dim);
  }

  // --- Image Binarization & Finder Pattern Localization ---
  function toGray(rgba, w, h) {
    var gray = new Uint8Array(w * h);
    for (var i = 0, p = 0; i < gray.length; i++, p += 4) {
      gray[i] = (77 * rgba[p] + 150 * rgba[p + 1] + 29 * rgba[p + 2]) >> 8;
    }
    return gray;
  }

  function binarizeGlobal(gray, w, h) {
    var hist = new Int32Array(256);
    var total = w * h;
    for (var i = 0; i < total; i++) hist[gray[i]]++;
    var sum = 0;
    for (var t = 0; t < 256; t++) sum += t * hist[t];
    var sumB = 0, wB = 0, maxVar = -1, thresh = 128;
    for (var k = 0; k < 256; k++) {
      wB += hist[k];
      if (!wB) continue;
      var wF = total - wB;
      if (!wF) break;
      sumB += k * hist[k];
      var mB = sumB / wB;
      var mF = (sum - sumB) / wF;
      var v = wB * wF * (mB - mF) * (mB - mF);
      if (v > maxVar) { maxVar = v; thresh = k; }
    }
    var bin = new Uint8Array(total);
    for (var j = 0; j < total; j++) bin[j] = gray[j] <= thresh ? 1 : 0;
    return bin;
  }

  function binarizeAdaptive(gray, w, h) {
    var integ = new Float64Array((w + 1) * (h + 1));
    var stride = w + 1;
    for (var y = 0; y < h; y++) {
      var rowSum = 0;
      for (var x = 0; x < w; x++) {
        rowSum += gray[y * w + x];
        integ[(y + 1) * stride + (x + 1)] = integ[y * stride + (x + 1)] + rowSum;
      }
    }
    var half = Math.max(8, Math.min(32, Math.floor(Math.min(w, h) / 14)));
    var bin = new Uint8Array(w * h);
    for (var py = 0; py < h; py++) {
      var y0 = Math.max(0, py - half), y1 = Math.min(h, py + half + 1);
      for (var px = 0; px < w; px++) {
        var x0 = Math.max(0, px - half), x1 = Math.min(w, px + half + 1);
        var area = (x1 - x0) * (y1 - y0);
        var mean = (integ[y1 * stride + x1] - integ[y0 * stride + x1] - integ[y1 * stride + x0] + integ[y0 * stride + x0]) / area;
        bin[py * w + px] = gray[py * w + px] < mean - 6 ? 1 : 0;
      }
    }
    return bin;
  }

  function checkRatio11311(s) {
    var total = s[0] + s[1] + s[2] + s[3] + s[4];
    if (total < 7) return false;
    var u = total / 7;
    var tol = u * 0.55;
    return Math.abs(u - s[0]) < tol &&
           Math.abs(u - s[1]) < tol &&
           Math.abs(3 * u - s[2]) < 3 * tol &&
           Math.abs(u - s[3]) < tol &&
           Math.abs(u - s[4]) < tol;
  }

  function crossCheckVertical(bin, w, h, startY, cx, maxCenter, origTotal) {
    var s = [0, 0, 0, 0, 0];
    var y = startY;
    while (y >= 0 && bin[y * w + cx]) { s[2]++; y--; }
    if (y < 0) return null;
    while (y >= 0 && !bin[y * w + cx] && s[1] <= maxCenter) { s[1]++; y--; }
    if (y < 0 || s[1] > maxCenter) return null;
    while (y >= 0 && bin[y * w + cx] && s[0] <= maxCenter) { s[0]++; y--; }
    if (s[0] > maxCenter) return null;

    y = startY + 1;
    while (y < h && bin[y * w + cx]) { s[2]++; y++; }
    if (y >= h) return null;
    while (y < h && !bin[y * w + cx] && s[3] <= maxCenter) { s[3]++; y++; }
    if (y >= h || s[3] > maxCenter) return null;
    while (y < h && bin[y * w + cx] && s[4] <= maxCenter) { s[4]++; y++; }
    if (s[4] > maxCenter) return null;

    var total = s[0] + s[1] + s[2] + s[3] + s[4];
    if (Math.abs(total - origTotal) * 5 >= origTotal * 2) return null;
    if (!checkRatio11311(s)) return null;
    return { y: (y - s[4] - s[3]) - s[2] / 2, total: total };
  }

  function crossCheckHorizontal(bin, w, h, startX, cy, maxCenter, origTotal) {
    var s = [0, 0, 0, 0, 0];
    var x = startX;
    var row = cy * w;
    while (x >= 0 && bin[row + x]) { s[2]++; x--; }
    if (x < 0) return null;
    while (x >= 0 && !bin[row + x] && s[1] <= maxCenter) { s[1]++; x--; }
    if (x < 0 || s[1] > maxCenter) return null;
    while (x >= 0 && bin[row + x] && s[0] <= maxCenter) { s[0]++; x--; }
    if (s[0] > maxCenter) return null;

    x = startX + 1;
    while (x < w && bin[row + x]) { s[2]++; x++; }
    if (x >= w) return null;
    while (x < w && !bin[row + x] && s[3] <= maxCenter) { s[3]++; x++; }
    if (x >= w || s[3] > maxCenter) return null;
    while (x < w && bin[row + x] && s[4] <= maxCenter) { s[4]++; x++; }
    if (s[4] > maxCenter) return null;

    var total = s[0] + s[1] + s[2] + s[3] + s[4];
    if (Math.abs(total - origTotal) * 5 >= origTotal * 2) return null;
    if (!checkRatio11311(s)) return null;
    return { x: (x - s[4] - s[3]) - s[2] / 2, total: total };
  }

  function findFinderPatterns(bin, w, h) {
    var clusters = [];
    var step = Math.max(1, Math.floor(h / 180));
    for (var y = 0; y < h; y += step) {
      var s = [0, 0, 0, 0, 0];
      var st = 0;
      var row = y * w;
      for (var x = 0; x <= w; x++) {
        var dark = x < w ? bin[row + x] : 0;
        if (dark) {
          if (st & 1) st++;
          s[st]++;
        } else {
          if (st === 0 && s[0] === 0) continue;
          if ((st & 1) === 0) {
            if (st === 4) {
              if (checkRatio11311(s)) {
                var total = s[0] + s[1] + s[2] + s[3] + s[4];
                var cx = Math.floor((x - s[4] - s[3]) - s[2] / 2);
                if (cx >= 0 && cx < w) {
                  var cv = crossCheckVertical(bin, w, h, y, cx, s[2], total);
                  if (cv) {
                    var cy = Math.floor(cv.y);
                    var ch = (cy >= 0 && cy < h) ? crossCheckHorizontal(bin, w, h, cx, cy, s[2], cv.total) : null;
                    if (ch) {
                      var mod = (total + cv.total + ch.total) / 21;
                      var merged = false;
                      for (var ci = 0; ci < clusters.length; ci++) {
                        var cl = clusters[ci];
                        if (Math.abs(cl.x - ch.x) <= mod * 2.5 && Math.abs(cl.y - cv.y) <= mod * 2.5) {
                          var n = cl.count + 1;
                          cl.x = (cl.x * cl.count + ch.x) / n;
                          cl.y = (cl.y * cl.count + cv.y) / n;
                          cl.mod = (cl.mod * cl.count + mod) / n;
                          cl.count = n;
                          merged = true;
                          break;
                        }
                      }
                      if (!merged) clusters.push({ x: ch.x, y: cv.y, mod: mod, count: 1 });
                    }
                  }
                }
              }
              s[0] = s[2]; s[1] = s[3]; s[2] = s[4]; s[3] = 1; s[4] = 0;
              st = 3;
            } else {
              st++;
              s[st]++;
            }
          } else {
            s[st]++;
          }
        }
      }
    }
    clusters.sort(function (a, b) { return b.count - a.count; });
    return clusters.slice(0, 6);
  }

  function dist(a, b) {
    var dx = a.x - b.x, dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function orderThreeFinders(p0, p1, p2) {
    var d01 = dist(p0, p1), d12 = dist(p1, p2), d20 = dist(p2, p0);
    var tl, a, b;
    if (d12 >= d01 && d12 >= d20) { tl = p0; a = p1; b = p2; }
    else if (d20 >= d01 && d20 >= d12) { tl = p1; a = p0; b = p2; }
    else { tl = p2; a = p0; b = p1; }
    // Cross product (a - tl) x (b - tl) > 0 means a is TR and b is BL (Y points down)
    var cross = (a.x - tl.x) * (b.y - tl.y) - (a.y - tl.y) * (b.x - tl.x);
    return cross >= 0 ? { tl: tl, tr: a, bl: b } : { tl: tl, tr: b, bl: a };
  }

  function sampleGridAffine(bin, w, h, tl, tr, bl, dim) {
    var span = dim - 7;
    var ux = (tr.x - tl.x) / span, uy = (tr.y - tl.y) / span;
    var vx = (bl.x - tl.x) / span, vy = (bl.y - tl.y) / span;
    var mat = new Uint8Array(dim * dim);
    for (var r = 0; r < dim; r++) {
      var dr = r - 3;
      for (var c = 0; c < dim; c++) {
        var dc = c - 3;
        var px = Math.round(tl.x + dc * ux + dr * vx);
        var py = Math.round(tl.y + dc * uy + dr * vy);
        if (px >= 0 && px < w && py >= 0 && py < h) {
          mat[r * dim + c] = bin[py * w + px];
        }
      }
    }
    return mat;
  }

  // Solve 8x8 linear system for homography mapping (col,row) -> (px,py)
  function computeHomography(srcPts, dstPts) {
    var A = [];
    var B = [];
    for (var i = 0; i < 4; i++) {
      var x = srcPts[i][0], y = srcPts[i][1];
      var u = dstPts[i][0], v = dstPts[i][1];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v);
    }
    for (var col = 0; col < 8; col++) {
      var pivot = col;
      for (var row = col + 1; row < 8; row++) {
        if (Math.abs(A[row][col]) > Math.abs(A[pivot][col])) pivot = row;
      }
      if (Math.abs(A[pivot][col]) < 1e-9) return null;
      var tmp = A[col]; A[col] = A[pivot]; A[pivot] = tmp;
      var tb = B[col]; B[col] = B[pivot]; B[pivot] = tb;
      var div = A[col][col];
      for (var j = col; j < 8; j++) A[col][j] /= div;
      B[col] /= div;
      for (var r2 = 0; r2 < 8; r2++) {
        if (r2 === col) continue;
        var f = A[r2][col];
        for (var c2 = col; c2 < 8; c2++) A[r2][c2] -= f * A[col][c2];
        B[r2] -= f * B[col];
      }
    }
    return [B[0], B[1], B[2], B[3], B[4], B[5], B[6], B[7], 1];
  }

  function findAlignmentNear(bin, w, h, predX, predY, mod) {
    var rad = Math.max(6, Math.round(mod * 4.5));
    var x0 = Math.max(1, Math.round(predX - rad)), x1 = Math.min(w - 2, Math.round(predX + rad));
    var y0 = Math.max(1, Math.round(predY - rad)), y1 = Math.min(h - 2, Math.round(predY + rad));
    var best = null, bestScore = 1e9;
    for (var y = y0; y <= y1; y++) {
      var row = y * w;
      for (var x = x0; x <= x1; x++) {
        if (!bin[row + x]) continue;
        // Check 1:1:1 horizontal dark-light-dark centered at (x,y)
        var lx = x, rx = x;
        while (lx > x0 && bin[row + lx - 1]) lx--;
        while (rx < x1 && bin[row + rx + 1]) rx++;
        var cw = rx - lx + 1;
        if (cw < mod * 0.45 || cw > mod * 1.9) continue;
        var cx = (lx + rx) / 2;
        var ty = y, by = y;
        while (ty > y0 && bin[(ty - 1) * w + Math.round(cx)]) ty--;
        while (by < y1 && bin[(by + 1) * w + Math.round(cx)]) by++;
        var ch = by - ty + 1;
        if (ch < mod * 0.45 || ch > mod * 1.9) continue;
        var cy = (ty + by) / 2;
        // Check light ring at ±1.5*mod and dark ring at ±2.3*mod
        var off1 = Math.max(1, Math.round(mod * 1.15));
        var off2 = Math.max(2, Math.round(mod * 2.15));
        var cxI = Math.round(cx), cyI = Math.round(cy);
        if (cxI - off2 < 0 || cxI + off2 >= w || cyI - off2 < 0 || cyI + off2 >= h) continue;
        if (!bin[cyI * w + (cxI - off1)] && !bin[cyI * w + (cxI + off1)] &&
            !bin[(cyI - off1) * w + cxI] && !bin[(cyI + off1) * w + cxI] &&
            bin[cyI * w + (cxI - off2)] && bin[cyI * w + (cxI + off2)] &&
            bin[(cyI - off2) * w + cxI] && bin[(cyI + off2) * w + cxI]) {
          var d = Math.hypot(cx - predX, cy - predY);
          if (d < bestScore) { bestScore = d; best = { x: cx, y: cy }; }
        }
      }
    }
    return best;
  }

  function sampleGridHomography(bin, w, h, tl, tr, bl, align, dim) {
    var H = computeHomography(
      [[3, 3], [dim - 4, 3], [3, dim - 4], [dim - 7, dim - 7]],
      [[tl.x, tl.y], [tr.x, tr.y], [bl.x, bl.y], [align.x, align.y]]
    );
    if (!H) return null;
    var mat = new Uint8Array(dim * dim);
    for (var r = 0; r < dim; r++) {
      for (var c = 0; c < dim; c++) {
        var denom = H[6] * c + H[7] * r + 1;
        var px = Math.round((H[0] * c + H[1] * r + H[2]) / denom);
        var py = Math.round((H[3] * c + H[4] * r + H[5]) / denom);
        if (px >= 0 && px < w && py >= 0 && py < h) {
          mat[r * dim + c] = bin[py * w + px];
        }
      }
    }
    return mat;
  }

  function tryDecodeBinary(bin, w, h) {
    var finders = findFinderPatterns(bin, w, h);
    if (finders.length < 3) return null;

    // Try combinations of top finder clusters
    var maxN = Math.min(finders.length, 5);
    for (var i = 0; i < maxN; i++) {
      for (var j = i + 1; j < maxN; j++) {
        for (var k = j + 1; k < maxN; k++) {
          var tri = orderThreeFinders(finders[i], finders[j], finders[k]);
          var mod = (tri.tl.mod + tri.tr.mod + tri.bl.mod) / 3;
          if (mod < 0.8) continue;
          var estSpan = (dist(tri.tl, tri.tr) + dist(tri.tl, tri.bl)) / (2 * mod);
          var estVer = Math.max(1, Math.min(10, Math.round((estSpan - 10) / 4)));
          var candVers = [estVer];
          if (estVer > 1) candVers.push(estVer - 1);
          if (estVer < 10) candVers.push(estVer + 1);

          for (var vi = 0; vi < candVers.length; vi++) {
            var v = candVers[vi];
            var dim = 4 * v + 17;
            // 1) Fast affine sampling
            var matAff = sampleGridAffine(bin, w, h, tri.tl, tri.tr, tri.bl, dim);
            var outAff = decodeMatrix(matAff, dim);
            if (outAff) return outAff;

            // 2) Perspective homography via bottom-right alignment pattern (v >= 2)
            if (v >= 2) {
              var ratio = (dim - 10) / (dim - 7);
              var predX = tri.tl.x + (tri.tr.x - tri.tl.x) * ratio + (tri.bl.x - tri.tl.x) * ratio;
              var predY = tri.tl.y + (tri.tr.y - tri.tl.y) * ratio + (tri.bl.y - tri.tl.y) * ratio;
              var align = findAlignmentNear(bin, w, h, predX, predY, mod);
              if (align) {
                var matHom = sampleGridHomography(bin, w, h, tri.tl, tri.tr, tri.bl, align, dim);
                if (matHom) {
                  var outHom = decodeMatrix(matHom, dim);
                  if (outHom) return outHom;
                }
              }
            }
          }
        }
      }
    }
    return null;
  }

  /**
   * Main entry point: accepts { data: Uint8ClampedArray|Uint8Array, width, height }
   * Returns decoded UTF-8 string or null.
   */
  function decodeImageData(img) {
    if (!img || !img.data || !img.width || !img.height) return null;
    var w = img.width | 0, h = img.height | 0;
    if (w < 21 || h < 21) return null;
    var gray = toGray(img.data, w, h);

    // Pass 1: Global Otsu (fast & razor-sharp on screen/digital QR codes)
    var binGlobal = binarizeGlobal(gray, w, h);
    var res = tryDecodeBinary(binGlobal, w, h);
    if (res) return res;

    // Pass 2: Local adaptive threshold (handles shadows/uneven classroom projector lighting)
    var binAdapt = binarizeAdaptive(gray, w, h);
    return tryDecodeBinary(binAdapt, w, h);
  }

  var api = {
    decodeImageData: decodeImageData,
    decodeMatrix: decodeMatrix,
    rsCorrect: rsCorrect
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root && typeof root === 'object') {
    root.GlassQrDecoder = api;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
