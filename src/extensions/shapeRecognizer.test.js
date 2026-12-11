import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recognizeShape } from './shapeRecognizer.js';

// ---------- helpers: trazos sintéticos con ruido determinista ----------

export function rng(seed) {
    let s = seed >>> 0;
    return () => {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        return s / 0x100000000;
    };
}

export function jitter(points, amp, seed = 1) {
    const r = rng(seed);
    return points.map(p => ({ x: p.x + (r() * 2 - 1) * amp, y: p.y + (r() * 2 - 1) * amp }));
}

/** Recorre el contorno cerrado del polígono (vuelve al primer vértice). */
export function samplePolygon(vertices, n = 120) {
    const closed = [...vertices, vertices[0]];
    const lens = closed.slice(1).map((p, i) => Math.hypot(p.x - closed[i].x, p.y - closed[i].y));
    const total = lens.reduce((a, b) => a + b, 0);
    const out = [];
    for (let k = 0; k <= n; k++) {
        let d = (total * k) / n;
        let i = 0;
        while (i < lens.length - 1 && d > lens[i]) { d -= lens[i]; i++; }
        const t = lens[i] === 0 ? 0 : d / lens[i];
        out.push({
            x: closed[i].x + (closed[i + 1].x - closed[i].x) * t,
            y: closed[i].y + (closed[i + 1].y - closed[i].y) * t,
        });
    }
    return out;
}

export function sampleEllipse(cx, cy, a, b, rot = 0, n = 120) {
    const out = [];
    const c = Math.cos(rot), s = Math.sin(rot);
    for (let k = 0; k <= n; k++) {
        const t = (2 * Math.PI * k) / n;
        const u = a * Math.cos(t), v = b * Math.sin(t);
        out.push({ x: cx + u * c - v * s, y: cy + u * s + v * c });
    }
    return out;
}

export function rotatePoints(points, deg, cx, cy) {
    const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
    return points.map(p => ({
        x: cx + (p.x - cx) * c - (p.y - cy) * s,
        y: cy + (p.x - cx) * s + (p.y - cy) * c,
    }));
}

const hasNaN = pts => pts.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y));
const centroidOf = pts => {
    const body = pts.slice(0, -1);
    return {
        x: body.reduce((a, p) => a + p.x, 0) / body.length,
        y: body.reduce((a, p) => a + p.y, 0) / body.length,
    };
};

// ---------- puertas de entrada ----------

test('null para menos de 5 puntos', () => {
    assert.equal(recognizeShape([{ x: 0, y: 0 }, { x: 50, y: 50 }, { x: 0, y: 60 }]), null);
    assert.equal(recognizeShape([]), null);
    assert.equal(recognizeShape(undefined), null);
});

test('null para trazo pequeño (letra "o" manuscrita)', () => {
    assert.equal(recognizeShape(jitter(sampleEllipse(100, 100, 10, 10), 1, 3)), null);
});

test('null para trazo abierto: L y U', () => {
    const L = samplePolygon([{ x: 0, y: 0 }, { x: 0, y: 100 }, { x: 100, y: 100 }]).slice(0, 81);
    const U = [
        ...samplePolygon([{ x: 0, y: 0 }, { x: 0, y: 100 }, { x: 100, y: 100 }, { x: 100, y: 0 }]).slice(0, 91),
    ];
    assert.equal(recognizeShape(jitter(L, 2, 5)), null);
    assert.equal(recognizeShape(jitter(U, 2, 6)), null);
});

// ---------- círculo / elipse ----------

test('círculo con ruido', () => {
    const r = recognizeShape(jitter(sampleEllipse(200, 150, 80, 80), 3, 1));
    assert.ok(r, 'debería reconocerse');
    assert.equal(r.shape, 'circle');
    assert.equal(r.points.length, 65);
    assert.deepEqual(r.points[0], r.points[64]);
    const c = centroidOf(r.points);
    assert.ok(Math.hypot(c.x - 200, c.y - 150) < 4, `centro ${c.x},${c.y}`);
    const ds = r.points.map(p => Math.hypot(p.x - c.x, p.y - c.y));
    const mean = ds.reduce((a, b) => a + b, 0) / ds.length;
    for (const d of ds) assert.ok(Math.abs(d - mean) <= 0.5, `radio ${d} vs ${mean}`);
});

test('círculo con overshoot (el trazo se pasa del inicio)', () => {
    const base = sampleEllipse(200, 150, 80, 80);
    const pts = jitter([...base, ...base.slice(1, 16)], 3, 2);
    const r = recognizeShape(pts);
    assert.ok(r);
    assert.equal(r.shape, 'circle');
});

test('elipse alargada', () => {
    const r = recognizeShape(jitter(sampleEllipse(300, 200, 120, 60), 3, 4));
    assert.ok(r);
    assert.equal(r.shape, 'ellipse');
    const xs = r.points.map(p => p.x), ys = r.points.map(p => p.y);
    const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
    assert.ok(Math.abs(w - 240) <= 10, `ancho ${w}`);
    assert.ok(Math.abs(h - 120) <= 10, `alto ${h}`);
});

test('puntos repetidos (ratón parado) no rompen', () => {
    const base = jitter(sampleEllipse(200, 150, 80, 80), 3, 7);
    const dup = base.flatMap(p => [p, p, p]);
    const r = recognizeShape(dup);
    assert.ok(r);
    assert.equal(r.shape, 'circle');
    assert.equal(hasNaN(r.points), false);
});

test('garabato cerrado (estrella) → null', () => {
    const star = [];
    for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? 100 : 40;
        const t = (Math.PI * i) / 5 - Math.PI / 2;
        star.push({ x: 200 + rad * Math.cos(t), y: 200 + rad * Math.sin(t) });
    }
    assert.equal(recognizeShape(jitter(samplePolygon(star, 200), 2, 8)), null);
});

// ---------- polígonos (Task 2) ----------

const verticesOf = r => r.points.slice(0, -1);
const deg = rad => (rad * 180) / Math.PI;
const edgeAngles = verts => verts.map((p, i) => {
    const q = verts[(i + 1) % verts.length];
    return ((deg(Math.atan2(q.y - p.y, q.x - p.x)) % 180) + 180) % 180;
});
const sides = verts => verts.map((p, i) => Math.hypot(verts[(i + 1) % verts.length].x - p.x, verts[(i + 1) % verts.length].y - p.y));
const angleDiff = (a, b) => { const d = Math.abs(a - b) % 180; return Math.min(d, 180 - d); };
const assertAxisAligned = verts => {
    for (const a of edgeAngles(verts)) {
        assert.ok(Math.min(angleDiff(a, 0), angleDiff(a, 90)) <= 0.5, `arista a ${a}°`);
    }
};
const interiorAngle = (verts, i) => {
    const v = verts[i], a = verts[(i + verts.length - 1) % verts.length], b = verts[(i + 1) % verts.length];
    const d1 = { x: a.x - v.x, y: a.y - v.y }, d2 = { x: b.x - v.x, y: b.y - v.y };
    return deg(Math.acos((d1.x * d2.x + d1.y * d2.y) / (Math.hypot(d1.x, d1.y) * Math.hypot(d2.x, d2.y))));
};
const rect = (x, y, w, h) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];

test('rectángulo alineado', () => {
    const r = recognizeShape(jitter(samplePolygon(rect(100, 100, 200, 100)), 3, 11));
    assert.ok(r);
    assert.equal(r.shape, 'rectangle');
    assert.equal(r.points.length, 5);
    assertAxisAligned(verticesOf(r));
    const s = sides(verticesOf(r)).sort((a, b) => a - b);
    assert.ok(Math.abs(s[0] - 100) <= 8 && Math.abs(s[1] - 100) <= 8, `lados cortos ${s}`);
    assert.ok(Math.abs(s[2] - 200) <= 8 && Math.abs(s[3] - 200) <= 8, `lados largos ${s}`);
});

test('rectángulo casi recto (6°) se endereza', () => {
    const r = recognizeShape(jitter(samplePolygon(rotatePoints(rect(100, 100, 200, 100), 6, 200, 150)), 3, 12));
    assert.ok(r);
    assert.equal(r.shape, 'rectangle');
    assertAxisAligned(verticesOf(r));
});

test('rectángulo girado (30°) conserva el giro', () => {
    const r = recognizeShape(jitter(samplePolygon(rotatePoints(rect(100, 100, 200, 100), 30, 200, 150)), 3, 13));
    assert.ok(r);
    assert.equal(r.shape, 'rectangle');
    for (const a of edgeAngles(verticesOf(r))) {
        assert.ok(Math.min(angleDiff(a, 30), angleDiff(a, 120)) <= 2, `arista a ${a}°`);
    }
});

test('cuadrado (100×106, girado 4°)', () => {
    const r = recognizeShape(jitter(samplePolygon(rotatePoints(rect(100, 100, 100, 106), 4, 150, 153)), 3, 14));
    assert.ok(r);
    assert.equal(r.shape, 'square');
    const s = sides(verticesOf(r));
    for (const x of s) assert.ok(Math.abs(x - s[0]) <= 0.5, `lados ${s}`);
    assertAxisAligned(verticesOf(r));
});

test('cuadrado con overshoot', () => {
    const base = samplePolygon(rect(100, 100, 120, 120));
    const r = recognizeShape(jitter([...base, ...base.slice(1, 16)], 3, 15));
    assert.ok(r);
    assert.equal(r.shape, 'square');
});

test('triángulo escaleno conserva sus vértices', () => {
    const drawn = [{ x: 100, y: 100 }, { x: 280, y: 140 }, { x: 160, y: 240 }];
    const r = recognizeShape(jitter(samplePolygon(drawn), 2, 16));
    assert.ok(r);
    assert.equal(r.shape, 'triangle');
    assert.equal(r.points.length, 4);
    for (const v of verticesOf(r)) {
        const nearest = Math.min(...drawn.map(d => Math.hypot(d.x - v.x, d.y - v.y)));
        assert.ok(nearest < 8, `vértice ${v.x},${v.y} a ${nearest}px`);
    }
});

test('triángulo casi rectángulo (85°) → ángulo recto exacto', () => {
    const V = { x: 100, y: 300 };
    const t = (85 * Math.PI) / 180;
    const drawn = [V, { x: 300, y: 300 }, { x: V.x + 150 * Math.cos(t), y: V.y - 150 * Math.sin(t) }];
    const r = recognizeShape(jitter(samplePolygon(drawn), 2, 17));
    assert.ok(r);
    assert.equal(r.shape, 'triangle');
    const verts = verticesOf(r);
    const angles = verts.map((_, i) => interiorAngle(verts, i));
    assert.ok(angles.some(a => Math.abs(a - 90) <= 0.5), `ángulos ${angles}`);
});

test('triángulo casi equilátero → equilátero', () => {
    const r = recognizeShape(jitter(samplePolygon([{ x: 100, y: 300 }, { x: 300, y: 300 }, { x: 210, y: 125 }]), 2, 18));
    assert.ok(r);
    assert.equal(r.shape, 'triangle');
    const s = sides(verticesOf(r));
    for (const x of s) assert.ok(Math.abs(x - s[0]) <= 0.5, `lados ${s}`);
});

test('base inclinada 5° → base horizontal', () => {
    const base = rotatePoints([{ x: 100, y: 300 }, { x: 300, y: 300 }], 5, 100, 300);
    const r = recognizeShape(jitter(samplePolygon([...base, { x: 150, y: 120 }]), 2, 19));
    assert.ok(r);
    assert.equal(r.shape, 'triangle');
    const angles = edgeAngles(verticesOf(r));
    assert.ok(angles.some(a => angleDiff(a, 0) <= 0.5), `aristas ${angles}`);
});

test('pentágono → null', () => {
    const penta = [];
    for (let i = 0; i < 5; i++) {
        const t = (2 * Math.PI * i) / 5 - Math.PI / 2;
        penta.push({ x: 200 + 100 * Math.cos(t), y: 200 + 100 * Math.sin(t) });
    }
    assert.equal(recognizeShape(jitter(samplePolygon(penta), 2, 20)), null);
});

test('rombo (60°/120°) → null', () => {
    const h = 100 * Math.sin(Math.PI / 3), w = 100 * Math.cos(Math.PI / 3);
    const rombo = [{ x: 100, y: 200 }, { x: 100 + w, y: 200 - h }, { x: 100 + 2 * w, y: 200 }, { x: 100 + w, y: 200 + h }];
    assert.equal(recognizeShape(jitter(samplePolygon(rombo), 2, 21)), null);
});

test('círculo irregular a mano (radio ±6%) sigue siendo círculo', () => {
    const pts = [];
    for (let k = 0; k <= 150; k++) {
        const t = (2 * Math.PI * k) / 150;
        const rad = 90 * (1 + 0.06 * Math.sin(3 * t + 0.7) + 0.03 * Math.sin(5 * t));
        pts.push({ x: 250 + rad * Math.cos(t), y: 250 + rad * Math.sin(t) });
    }
    const r = recognizeShape(jitter(pts, 2, 22));
    assert.ok(r, 'debería reconocerse');
    assert.equal(r.shape, 'circle');
});

test('hexágono → null (no se convierte en círculo)', () => {
    for (let seed = 1; seed <= 20; seed++) {
        const hexa = Array.from({ length: 6 }, (_, i) => ({
            x: 200 + 100 * Math.cos((2 * Math.PI * i) / 6),
            y: 200 + 100 * Math.sin((2 * Math.PI * i) / 6),
        }));
        assert.equal(recognizeShape(jitter(samplePolygon(hexa), 2, seed)), null, `semilla ${seed}`);
    }
});

// ---------- revisión final: no perder tinta, no "corregir mal" cuadriláteros ----------

test('círculo con cola → null (no se borra la cola)', () => {
    const tail = Array.from({ length: 20 }, (_, i) => ({ x: 260, y: 200 + (i + 1) * 10 }));
    assert.equal(recognizeShape(jitter([...sampleEllipse(200, 200, 60, 60, 0, 120), ...tail], 2, 30)), null);
});

test('rectángulo que sigue en una línea de conexión → null', () => {
    const box = samplePolygon(rect(100, 100, 200, 100));
    const connector = Array.from({ length: 12 }, (_, i) => ({ x: 100 - (i + 1) * 10, y: 100 }));
    assert.equal(recognizeShape(jitter([...box, ...connector], 2, 31)), null);
});

const trapezoid = (baseDeg, rightAngled = false) => {
    const off = 100 / Math.tan((baseDeg * Math.PI) / 180);
    return rightAngled
        ? [{ x: 100, y: 300 }, { x: 300, y: 300 }, { x: 300 - off, y: 200 }, { x: 100, y: 200 }]
        : [{ x: 100, y: 300 }, { x: 300, y: 300 }, { x: 300 - off, y: 200 }, { x: 100 + off, y: 200 }];
};
const parallelogram = deg => {
    const off = 100 / Math.tan((deg * Math.PI) / 180);
    return [{ x: 100, y: 300 }, { x: 300, y: 300 }, { x: 300 + off, y: 200 }, { x: 100 + off, y: 200 }];
};

for (const [name, verts] of [
    ['trapecio isósceles 70°', trapezoid(70)],
    ['trapecio isósceles 78°', trapezoid(78)],
    ['trapecio rectángulo 70°', trapezoid(70, true)],
    ['paralelogramo 70°', parallelogram(70)],
    ['paralelogramo 80°', parallelogram(80)],
]) {
    test(`${name} → null (no se convierte en rectángulo)`, () => {
        assert.equal(recognizeShape(jitter(samplePolygon(verts), 2, 40)), null);
    });
}

test('rombo 80°/100° → null (no se convierte en cuadrado)', () => {
    const s = 120, a = (80 * Math.PI) / 180;
    const rombo = [{ x: 100, y: 300 }, { x: 100 + s, y: 300 }, { x: 100 + s + s * Math.cos(a), y: 300 - s * Math.sin(a) }, { x: 100 + s * Math.cos(a), y: 300 - s * Math.sin(a) }];
    assert.equal(recognizeShape(jitter(samplePolygon(rombo), 2, 41)), null);
});
