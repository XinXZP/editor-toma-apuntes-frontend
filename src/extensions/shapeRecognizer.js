// shapeRecognizer.js
// Reconoce rectángulos, triángulos y círculos/elipses dibujados a mano
// y devuelve la figura limpia como una polilínea cerrada.
// Módulo puro: sin React ni dependencias.

const RESAMPLE_POINTS = 64;
const MIN_SIZE = 30;            // px: trazos más pequeños (letra manuscrita) no se tocan
const CLOSE_RATIO = 0.25;       // hueco máximo entre extremos, relativo al lado mayor del bbox
const CLOSE_SEARCH_FROM = 0.6;  // busca el cierre en el último 40% del trazo (overshoot)
const OVERSHOOT_MAX_DIST = 0.1; // lo descartado tras el cierre debe quedar a esta distancia del contorno (relativa al tamaño)
const ELLIPSE_MAX_ERR = 0.03;   // error medio / diagonal del bbox
const CIRCLE_MIN_RATIO = 0.85;  // eje menor / eje mayor para considerarlo círculo
const CURVE_SEGMENTS = 64;

// ============================================================
// Utilidades
// ============================================================

export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

const round2 = v => Math.round(v * 100) / 100;

export function bbox(points) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of points) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
    }
    return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

/** Remuestrea a n puntos equiespaciados por longitud de arco (ignora segmentos de longitud 0). */
export function resample(points, n = RESAMPLE_POINTS) {
    const pts = [points[0]];
    for (let i = 1; i < points.length; i++) {
        if (dist(points[i], pts[pts.length - 1]) > 0) pts.push(points[i]);
    }
    if (pts.length < 2) return pts.map(p => ({ x: p.x, y: p.y }));

    let total = 0;
    for (let i = 1; i < pts.length; i++) total += dist(pts[i - 1], pts[i]);
    const step = total / (n - 1);

    const out = [{ x: pts[0].x, y: pts[0].y }];
    let acc = 0;
    let prev = pts[0];
    let i = 1;
    while (i < pts.length && out.length < n - 1) {
        const curr = pts[i];
        const d = dist(prev, curr);
        if (acc + d >= step) {
            const t = (step - acc) / d;
            const q = { x: prev.x + t * (curr.x - prev.x), y: prev.y + t * (curr.y - prev.y) };
            out.push(q);
            prev = q;
            acc = 0;
        } else {
            acc += d;
            prev = curr;
            i++;
        }
    }
    const last = pts[pts.length - 1];
    out.push({ x: last.x, y: last.y });
    return out;
}

/** Devuelve el trazo cortado en su punto de cierre, o null si es un trazo abierto. */
function closeStroke(points, size) {
    let best = Infinity;
    let idx = points.length - 1;
    for (let i = Math.floor(points.length * CLOSE_SEARCH_FROM); i < points.length; i++) {
        const d = dist(points[0], points[i]);
        if (d < best) {
            best = d;
            idx = i;
        }
    }
    if (best > CLOSE_RATIO * size) return null;

    // Lo que queda tras el punto de cierre solo se descarta si es un repaso de la figura
    // (overshoot). Si se aleja del contorno (cola, línea de conexión…) no se toca el trazo,
    // para no borrar tinta del usuario.
    const kept = points.slice(0, idx + 1);
    if (idx < points.length - 1) {
        const outline = resample(kept, RESAMPLE_POINTS);
        outline.push(outline[0]);
        const maxDist = OVERSHOOT_MAX_DIST * size;
        for (let i = idx + 1; i < points.length; i++) {
            let near = false;
            for (let j = 1; j < outline.length && !near; j++) {
                near = pointSegmentDistance(points[i], outline[j - 1], outline[j]) <= maxDist;
            }
            if (!near) return null;
        }
    }
    return kept;
}

function closedPolyline(points) {
    const out = points.map(p => ({ x: round2(p.x), y: round2(p.y) }));
    out.push({ ...out[0] });
    return out;
}

// ============================================================
// Candidato: círculo / elipse
// ============================================================

function ellipseCandidate(pts, diag) {
    const body = pts.slice(0, -1);
    const n = body.length;
    const cx = body.reduce((s, p) => s + p.x, 0) / n;
    const cy = body.reduce((s, p) => s + p.y, 0) / n;

    let sxx = 0, syy = 0, sxy = 0;
    for (const p of body) {
        const dx = p.x - cx, dy = p.y - cy;
        sxx += dx * dx;
        syy += dy * dy;
        sxy += dx * dy;
    }
    let theta = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    const c = Math.cos(theta), s = Math.sin(theta);

    // Mínimos cuadrados de p·u² + q·v² = 1 en el sistema de ejes de la elipse
    let s40 = 0, s22 = 0, s04 = 0, s20 = 0, s02 = 0;
    const uv = body.map(p => {
        const dx = p.x - cx, dy = p.y - cy;
        const u = dx * c + dy * s;
        const v = -dx * s + dy * c;
        s40 += u ** 4;
        s22 += u * u * v * v;
        s04 += v ** 4;
        s20 += u * u;
        s02 += v * v;
        return { u, v };
    });
    const det = s40 * s04 - s22 * s22;
    if (Math.abs(det) < 1e-12) return null;
    const pCoef = (s20 * s04 - s02 * s22) / det;
    const qCoef = (s40 * s02 - s22 * s20) / det;
    if (!(pCoef > 0) || !(qCoef > 0)) return null;
    let a = 1 / Math.sqrt(pCoef);
    let b = 1 / Math.sqrt(qCoef);

    let err = 0;
    for (const { u, v } of uv) {
        const r = Math.hypot(u, v);
        const rho = Math.sqrt((u * u) / (a * a) + (v * v) / (b * b));
        err += rho > 0 ? r * Math.abs(1 - 1 / rho) : 0;
    }
    err = err / n / diag;
    if (!(err < ELLIPSE_MAX_ERR)) return null;

    if (b > a) {
        [a, b] = [b, a];
        theta += Math.PI / 2;
    }

    return {
        err,
        build: () => {
            const isCircle = b / a > CIRCLE_MIN_RATIO;
            const ra = isCircle ? (a + b) / 2 : a;
            const rb = isCircle ? (a + b) / 2 : b;
            const ct = Math.cos(theta), st = Math.sin(theta);
            const curve = [];
            for (let k = 0; k < CURVE_SEGMENTS; k++) {
                const t = (2 * Math.PI * k) / CURVE_SEGMENTS;
                const u = ra * Math.cos(t), v = rb * Math.sin(t);
                curve.push({ x: cx + u * ct - v * st, y: cy + u * st + v * ct });
            }
            return { shape: isCircle ? 'circle' : 'ellipse', points: closedPolyline(curve) };
        },
    };
}

// ============================================================
// Candidato: polígonos (rectángulo / triángulo)
// ============================================================

const DEG = Math.PI / 180;
const RDP_EPSILON = 0.06;          // relativo a la diagonal del bbox
const MERGE_TURN = 25 * DEG;       // vértices casi colineales se eliminan
const MERGE_DIST = 0.1;            // vértices muy próximos se eliminan (relativo a la diagonal)
const POLYGON_MAX_ERR = 0.04;
// Un polígono siempre ajusta algo mejor que una elipse (tiene más vértices libres), incluso sobre una curva.
// Solo gana si su error es claramente menor: círculos irregulares dan >0.33, polígonos reales <0.29.
const POLYGON_DOMINANCE = 0.3;
// Un cuadrilátero solo es "rectángulo" si lo parece de verdad; trapecios, paralelogramos
// y rombos se dejan como están (corregirlos sería corregir mal un apunte de geometría)
const RECT_ANGLE_TOL = 15 * DEG;   // ángulos interiores a 90° ± esto
const RECT_OPPOSITE_TOL = 0.15;    // lados opuestos casi iguales (descarta trapecios)
const RECT_DIAGONAL_TOL = 0.10;    // diagonales casi iguales (descarta paralelogramos y rombos)
const RECT_AXIS_SNAP = 10 * DEG;
const SQUARE_TOL = 0.10;
const TRI_RIGHT_SNAP = 8 * DEG;
const TRI_EQUI_TOL = 0.08;
const TRI_BASE_SNAP = 8 * DEG;
const TRI_MIN_AREA = 0.05;         // relativo a diagonal²

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const mul = (a, k) => ({ x: a.x * k, y: a.y * k });
const len = a => Math.hypot(a.x, a.y);
const cross = (a, b) => a.x * b.y - a.y * b.x;
const dot = (a, b) => a.x * b.x + a.y * b.y;
const unit = a => mul(a, 1 / len(a));
const perp = a => ({ x: -a.y, y: a.x });

function pointSegmentDistance(p, a, b) {
    const ab = sub(b, a);
    const l2 = dot(ab, ab);
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, dot(sub(p, a), ab) / l2));
    return dist(p, add(a, mul(ab, t)));
}

/** Ramer-Douglas-Peucker; devuelve índices de los puntos conservados. */
function rdpIndices(pts, eps) {
    const keep = new Set([0, pts.length - 1]);
    const stack = [[0, pts.length - 1]];
    while (stack.length) {
        const [s, e] = stack.pop();
        let maxD = 0, idx = -1;
        for (let i = s + 1; i < e; i++) {
            const d = pointSegmentDistance(pts[i], pts[s], pts[e]);
            if (d > maxD) { maxD = d; idx = i; }
        }
        if (idx !== -1 && maxD > eps) {
            keep.add(idx);
            stack.push([s, idx], [idx, e]);
        }
    }
    return [...keep].sort((a, b) => a - b);
}

/** Recta de mejor ajuste (PCA) de un conjunto de puntos: {p, d} con d unitario. */
function fitLine(points) {
    const n = points.length;
    const cx = points.reduce((s, p) => s + p.x, 0) / n;
    const cy = points.reduce((s, p) => s + p.y, 0) / n;
    let sxx = 0, syy = 0, sxy = 0;
    for (const p of points) {
        sxx += (p.x - cx) ** 2;
        syy += (p.y - cy) ** 2;
        sxy += (p.x - cx) * (p.y - cy);
    }
    const t = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    return { p: { x: cx, y: cy }, d: { x: Math.cos(t), y: Math.sin(t) } };
}

function intersectLines(l1, l2) {
    const den = cross(l1.d, l2.d);
    if (Math.abs(den) < 1e-9) return null;
    const t = cross(sub(l2.p, l1.p), l2.d) / den;
    return add(l1.p, mul(l1.d, t));
}

/** Vértices del contorno cerrado `ring` (sin punto repetido), afinados por intersección de rectas. */
function findVertices(ring, diag) {
    const n = ring.length;
    const c = { x: ring.reduce((s, p) => s + p.x, 0) / n, y: ring.reduce((s, p) => s + p.y, 0) / n };
    let start = 0;
    ring.forEach((p, i) => { if (dist(p, c) > dist(ring[start], c)) start = i; });
    const rotated = [...ring.slice(start), ...ring.slice(0, start)];
    const loop = [...rotated, rotated[0]];

    let idx = rdpIndices(loop, RDP_EPSILON * diag).slice(0, -1);

    // Quitar vértices casi colineales o demasiado próximos, hasta que no cambie nada
    let changed = true;
    while (changed && idx.length > 3) {
        changed = false;
        for (let k = 0; k < idx.length; k++) {
            const prev = loop[idx[(k + idx.length - 1) % idx.length]];
            const curr = loop[idx[k]];
            const next = loop[idx[(k + 1) % idx.length]];
            const d1 = sub(curr, prev), d2 = sub(next, curr);
            const turn = Math.acos(Math.max(-1, Math.min(1, dot(d1, d2) / (len(d1) * len(d2) || 1))));
            if (turn < MERGE_TURN || len(d1) < MERGE_DIST * diag) {
                idx.splice(k, 1);
                changed = true;
                break;
            }
        }
    }

    // Afinar cada vértice: intersección de las rectas ajustadas a sus dos aristas
    const k = idx.length;
    const lines = idx.map((from, i) => {
        const to = i + 1 < k ? idx[i + 1] : loop.length - 1;
        const span = to - from;
        const trim = Math.floor(span * 0.15);
        const seg = loop.slice(from + trim, to - trim + 1);
        return seg.length >= 2 ? fitLine(seg) : fitLine([loop[from], loop[to]]);
    });
    return idx.map((i, j) => intersectLines(lines[(j + k - 1) % k], lines[j]) || loop[i]);
}

function polygonError(ring, verts, diag) {
    let err = 0;
    for (const p of ring) {
        let best = Infinity;
        for (let i = 0; i < verts.length; i++) {
            best = Math.min(best, pointSegmentDistance(p, verts[i], verts[(i + 1) % verts.length]));
        }
        err += best;
    }
    return err / ring.length / diag;
}

const rotateAround = (p, c, ang) => {
    const cs = Math.cos(ang), sn = Math.sin(ang);
    const dx = p.x - c.x, dy = p.y - c.y;
    return { x: c.x + dx * cs - dy * sn, y: c.y + dx * sn + dy * cs };
};

/** Desviación (rad) de una dirección respecto de la horizontal, en [0, π/2]. */
const offHorizontal = d => {
    const a = Math.abs(Math.atan2(d.y, d.x)) % Math.PI;
    return Math.min(a, Math.PI - a);
};
const offAxis = d => {
    const a = offHorizontal(d);
    return Math.min(a, Math.PI / 2 - a);
};

function buildRectangle(verts) {
    for (let i = 0; i < 4; i++) {
        const v = verts[i];
        const a = sub(verts[(i + 3) % 4], v), b = sub(verts[(i + 1) % 4], v);
        const ang = Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (len(a) * len(b)))));
        if (Math.abs(ang - Math.PI / 2) > RECT_ANGLE_TOL) return null;
    }
    const sideLen = i => dist(verts[i], verts[(i + 1) % 4]);
    const relDiff = (a, b) => Math.abs(a - b) / Math.max(a, b);
    if (relDiff(sideLen(0), sideLen(2)) > RECT_OPPOSITE_TOL) return null;
    if (relDiff(sideLen(1), sideLen(3)) > RECT_OPPOSITE_TOL) return null;
    if (relDiff(dist(verts[0], verts[2]), dist(verts[1], verts[3])) > RECT_DIAGONAL_TOL) return null;

    let s4 = 0, c4 = 0;
    for (let i = 0; i < 4; i++) {
        const e = sub(verts[(i + 1) % 4], verts[i]);
        const phi = Math.atan2(e.y, e.x);
        s4 += Math.sin(4 * phi);
        c4 += Math.cos(4 * phi);
    }
    let theta = Math.atan2(s4, c4) / 4;
    if (Math.abs(theta) < RECT_AXIS_SNAP) theta = 0;

    const c = { x: verts.reduce((s, p) => s + p.x, 0) / 4, y: verts.reduce((s, p) => s + p.y, 0) / 4 };
    const local = verts.map(p => rotateAround(p, c, -theta));
    const xs = local.map(p => p.x).sort((a, b) => a - b);
    const ys = local.map(p => p.y).sort((a, b) => a - b);
    let left = (xs[0] + xs[1]) / 2, right = (xs[2] + xs[3]) / 2;
    let top = (ys[0] + ys[1]) / 2, bottom = (ys[2] + ys[3]) / 2;
    let w = right - left, h = bottom - top;

    let shape = 'rectangle';
    if (Math.abs(w - h) / Math.max(w, h) < SQUARE_TOL) {
        const s = (w + h) / 2;
        const mx = (left + right) / 2, my = (top + bottom) / 2;
        left = mx - s / 2; right = mx + s / 2; top = my - s / 2; bottom = my + s / 2;
        shape = 'square';
    }

    const corners = [
        { x: left, y: top }, { x: right, y: top }, { x: right, y: bottom }, { x: left, y: bottom },
    ].map(p => rotateAround(p, c, theta));
    return { shape, points: closedPolyline(corners) };
}

function buildTriangle(verts, diag) {
    let [A, B, C] = verts;
    if (Math.abs(cross(sub(B, A), sub(C, A))) / 2 < TRI_MIN_AREA * diag * diag) return null;

    const edges = [[0, 1], [1, 2], [2, 0]];
    const pts = [A, B, C];
    const lengths = edges.map(([i, j]) => dist(pts[i], pts[j]));
    const baseIdx = edges
        .map(([i, j], e) => ({ e, off: offHorizontal(sub(pts[j], pts[i])) }))
        .sort((x, y) => x.off - y.off)[0];
    const [bi, bj] = edges[baseIdx.e];
    const apex = 3 - bi - bj;

    // Equilátero
    if ((Math.max(...lengths) - Math.min(...lengths)) / Math.max(...lengths) < TRI_EQUI_TOL) {
        const s = lengths.reduce((a, b) => a + b, 0) / 3;
        const P = pts[bi], Q = pts[bj];
        const M = mul(add(P, Q), 0.5);
        let d = unit(sub(Q, P));
        if (baseIdx.off < TRI_BASE_SNAP) d = { x: Math.sign(d.x) || 1, y: 0 };
        let n = perp(d);
        if (dot(n, sub(pts[apex], M)) < 0) n = mul(n, -1);
        const out = [];
        out[bi] = add(M, mul(d, -s / 2));
        out[bj] = add(M, mul(d, s / 2));
        out[apex] = add(M, mul(n, (s * Math.sqrt(3)) / 2));
        return { shape: 'triangle', points: closedPolyline(out) };
    }

    // Base casi horizontal → horizontal
    if (baseIdx.off < TRI_BASE_SNAP) {
        const y = (pts[bi].y + pts[bj].y) / 2;
        pts[bi] = { x: pts[bi].x, y };
        pts[bj] = { x: pts[bj].x, y };
    }

    // Ángulo casi recto → recto exacto
    for (let v = 0; v < 3; v++) {
        const a = (v + 1) % 3, b = (v + 2) % 3;
        const va = sub(pts[a], pts[v]), vb = sub(pts[b], pts[v]);
        const ang = Math.acos(Math.max(-1, Math.min(1, dot(va, vb) / (len(va) * len(vb)))));
        if (Math.abs(ang - Math.PI / 2) < TRI_RIGHT_SNAP) {
            // se conserva el cateto más cercano a un eje; el otro se hace perpendicular
            const [keep, move] = offAxis(va) <= offAxis(vb) ? [a, b] : [b, a];
            const kv = sub(pts[keep], pts[v]), mv = sub(pts[move], pts[v]);
            let n = unit(perp(kv));
            if (dot(n, mv) < 0) n = mul(n, -1);
            pts[move] = add(pts[v], mul(n, len(mv)));
            break;
        }
    }
    return { shape: 'triangle', points: closedPolyline(pts) };
}

/**
 * Candidato polígono. Compite siempre con la elipse: si el contorno es claramente poligonal
 * pero no es un rectángulo ni un triángulo válido (pentágono, rombo…), gana y devuelve null,
 * para no convertirlo en un círculo.
 */
function polygonCandidate(pts, box) {
    const diag = Math.hypot(box.w, box.h);
    const ring = pts.slice(0, -1);
    const verts = findVertices(ring, diag);
    if (verts.length < 3) return null;
    const err = polygonError(ring, verts, diag);
    if (!(err < POLYGON_MAX_ERR)) return null;
    return {
        err,
        build: () => {
            if (verts.length === 4) return buildRectangle(verts);
            if (verts.length === 3) return buildTriangle(verts, diag);
            return null;
        },
    };
}

// ============================================================
// API
// ============================================================

/**
 * Reconoce un rectángulo, triángulo o círculo/elipse dibujado a mano.
 * @param {{x:number,y:number}[]} points puntos del trazo
 * @returns {{shape:string, points:{x:number,y:number}[]} | null} la figura limpia (polilínea cerrada) o null
 */
export function recognizeShape(points) {
    if (!Array.isArray(points) || points.length < 5) return null;

    const box = bbox(points);
    const size = Math.max(box.w, box.h);
    if (!(size >= MIN_SIZE)) return null;

    const closed = closeStroke(points, size);
    if (!closed) return null;

    const pts = resample(closed, RESAMPLE_POINTS);
    if (pts.length < RESAMPLE_POINTS) return null;

    const rbox = bbox(pts);
    const diag = Math.hypot(rbox.w, rbox.h);

    const ellipse = ellipseCandidate(pts, diag);
    const polygon = polygonCandidate(pts, rbox);
    if (polygon && (!ellipse || polygon.err < POLYGON_DOMINANCE * ellipse.err)) return polygon.build();
    return ellipse ? ellipse.build() : null;
}
