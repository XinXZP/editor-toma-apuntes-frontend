// shapeRecognizer.js
// Mejora de trazos SIN reconocer la figura específica
// Combina: suavizado + simplificación + snapping + enderezamiento

import { getStroke } from 'perfect-freehand';

// ============================================================
// CONFIGURACIÓN
// ============================================================

const SNAP_ANGLE = 15 * (Math.PI / 180);        // 15 grados para snapping
const CORNER_ANGLE = 30 * (Math.PI / 180);      // Umbral para detectar esquina
const CLOSE_THRESHOLD = 0.15;                   // 15% del perímetro para cerrar
const MIN_POINTS_FOR_SHAPE = 8;

// ============================================================
// MATH UTILS
// ============================================================

const dist = (p1, p2) => Math.hypot(p1.x - p2.x, p1.y - p2.y);
const angle = (p1, p2) => Math.atan2(p2.y - p1.y, p2.x - p1.x);
const mid = (p1, p2) => ({ x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 });

function pathLength(points) {
    return points.slice(1).reduce((d, p, i) => d + dist(p, points[i]), 0);
}

// ============================================================
// 1. SIMPLIFICACIÓN RAMER-DOUGLAS-PEUCKER
// Reduce puntos manteniendo la forma
// ============================================================

function rdpSimplify(points, epsilon) {
    if (points.length <= 2) return points;

    function findFarthest(start, end) {
        let maxDist = 0;
        let index = start;

        for (let i = start + 1; i < end; i++) {
            const d = pointToLineDistance(points[i], points[start], points[end]);
            if (d > maxDist) {
                maxDist = d;
                index = i;
            }
        }
        return { index, maxDist };
    }

    function pointToLineDistance(p, lineStart, lineEnd) {
        const A = lineEnd.y - lineStart.y;
        const B = lineStart.x - lineEnd.x;
        const C = lineEnd.x * lineStart.y - lineStart.x * lineEnd.y;
        return Math.abs(A * p.x + B * p.y + C) / Math.hypot(A, B);
    }

    function simplifyRecursive(start, end, eps, result) {
        if (end <= start + 1) {
            if (!result.includes(points[start])) result.push(points[start]);
            return;
        }

        const { index, maxDist } = findFarthest(start, end);

        if (maxDist > eps) {
            simplifyRecursive(start, index, eps, result);
            simplifyRecursive(index, end, eps, result);
        } else {
            if (!result.includes(points[start])) result.push(points[start]);
        }
    }

    const result = [points[0]];
    simplifyRecursive(0, points.length - 1, epsilon, result);
    result.push(points[points.length - 1]);

    return result;
}

// ============================================================
// 2. SNAPPING A ÁNGULOS COMUNES
// Endereza líneas casi horizontales/verticales/diagonales
// ============================================================

function snapAngles(points) {
    if (points.length < 3) return points;

    const snapped = [points[0]];

    for (let i = 1; i < points.length; i++) {
        const prev = snapped[snapped.length - 1];
        const curr = points[i];
        const a = angle(prev, curr);

        // Ángulos a los que hacer snap: 0°, 45°, 90°, 135°, etc.
        const snapTargets = [0, Math.PI / 4, Math.PI / 2, 3 * Math.PI / 4, Math.PI, -3 * Math.PI / 4, -Math.PI / 2, -Math.PI / 4];

        let bestAngle = a;
        let minDiff = Infinity;

        for (const target of snapTargets) {
            let diff = Math.abs(a - target);
            if (diff > Math.PI) diff = 2 * Math.PI - diff;

            if (diff < SNAP_ANGLE && diff < minDiff) {
                minDiff = diff;
                bestAngle = target;
            }
        }

        // Si hay snapping, recalcular el punto manteniendo la distancia
        if (bestAngle !== a) {
            const d = dist(prev, curr);
            snapped.push({
                x: prev.x + d * Math.cos(bestAngle),
                y: prev.y + d * Math.sin(bestAngle)
            });
        } else {
            snapped.push(curr);
        }
    }

    return snapped;
}

// ============================================================
// 3. DETECCIÓN Y ENDEREZAMIENTO DE ESQUINAS
// Convierte curvas suaves en esquinas nítidas
// ============================================================

function sharpenCorners(points, threshold = CORNER_ANGLE) {
    if (points.length < 3) return points;

    const result = [points[0]];

    for (let i = 1; i < points.length - 1; i++) {
        const prev = points[i - 1];
        const curr = points[i];
        const next = points[i + 1];

        const a1 = angle(prev, curr);
        const a2 = angle(curr, next);

        let diff = Math.abs(a2 - a1);
        if (diff > Math.PI) diff = 2 * Math.PI - diff;

        // Si el cambio de dirección es brusco, es una esquina
        if (diff > threshold) {
            // Mantener el punto como esquina nítida
            result.push(curr);
        } else {
            // Suavizar: usar el punto medio en lugar del punto actual
            // (reduce el "ruido" en curvas suaves)
            const smoothed = mid(prev, next);
            result[result.length - 1] = smoothed;
        }
    }

    result.push(points[points.length - 1]);
    return result;
}

// ============================================================
// 4. CIERRE AUTOMÁTICO
// Une inicio y fin si están suficientemente cerca
// ============================================================

function autoClose(points, threshold = CLOSE_THRESHOLD) {
    if (points.length < MIN_POINTS_FOR_SHAPE) return points;

    const perimeter = pathLength(points);
    const startEndDist = dist(points[0], points[points.length - 1]);

    if (startEndDist < perimeter * threshold) {
        // Cerrar la figura: reemplazar último punto por el primero
        const closed = [...points];
        closed[closed.length - 1] = { ...points[0] };
        return closed;
    }

    return points;
}

// ============================================================
// 5. PERFECT FREEHAND SUAVIZADO
// ============================================================

export function smoothStroke(points, options = {}) {
    if (!points || points.length < 2) return points;

    const stroke = getStroke(
        points.map(p => [p.x, p.y]),
        {
            size: options.size || 4,
            thinning: options.thinning || 0.5,
            smoothing: options.smoothing || 0.5,
            streamline: options.streamline || 0.5,
            easing: t => t,
            start: { cap: true, taper: 0, easing: t => t },
            end: { cap: true, taper: 0, easing: t => t },
            simulatePressure: true,
        }
    );

    return stroke.map(p => ({ x: p[0], y: p[1] }));
}

// ============================================================
// PIPELINE PRINCIPAL: MEJORAR TRAZO SIN RECONOCER FIGURA
// ============================================================

/**
 * Mejora un trazo dibujado a mano sin intentar reconocer qué figura es.
 * Aplica: simplificación → snapping de ángulos → enderezamiento de esquinas → cierre automático → suavizado
 */
export function improveStroke(stroke, options = {}) {
    const { points } = stroke;
    if (!points || points.length < 2) return stroke;

    // 1. Simplificar (eliminar puntos redundantes)
    const epsilon = options.epsilon || 5;
    let improved = rdpSimplify(points, epsilon);

    // 2. Snap a ángulos (enderezar líneas casi rectas)
    if (options.snapAngles !== false) {
        improved = snapAngles(improved);
    }

    // 3. Enderezar esquinas (convertir curvas suaves en esquinas nítidas)
    if (options.sharpenCorners !== false) {
        improved = sharpenCorners(improved);
    }

    // 4. Cerrar figura si aplica
    if (options.autoClose !== false) {
        improved = autoClose(improved);
    }

    // 5. Suavizado final con perfect-freehand
    if (options.smooth !== false) {
        improved = smoothStroke(improved, {
            size: stroke.width * 2 || 8,
            ...options
        });
    }

    return {
        ...stroke,
        points: improved,
        isImproved: true
    };
}

// ============================================================
// RECONOCIMIENTO "SUAVE" (opcional, para UI)
// Solo indica si parece abierto o cerrado, no la figura específica
// ============================================================

export function getStrokeCharacteristics(points) {
    if (!points || points.length < 2) return null;

    const len = pathLength(points);
    const startEndDist = dist(points[0], points[points.length - 1]);
    const isClosed = startEndDist < len * CLOSE_THRESHOLD;

    // Calcular "rectilineidad" (qué tan recto es el trazo)
    const directDist = dist(points[0], points[points.length - 1]);
    const straightness = len > 0 ? directDist / len : 0;

    // Calcular área aproximada (shoelace formula)
    let area = 0;
    for (let i = 0; i < points.length - 1; i++) {
        area += points[i].x * points[i + 1].y - points[i + 1].x * points[i].y;
    }
    area = Math.abs(area) / 2;

    return {
        isClosed,
        straightness: Math.round(straightness * 100) / 100, // 1.0 = línea perfecta
        approximateArea: Math.round(area),
        pointCount: points.length,
        pathLength: Math.round(len)
    };
}

// ============================================================
// API COMPATIBLE CON TU CÓDIGO ANTERIOR
// ============================================================

export function applySmoothing(stroke, options = {}) {
    return improveStroke(stroke, { ...options, snapAngles: false, sharpenCorners: false, autoClose: false });
}

export function isClosedStroke(points, threshold = CLOSE_THRESHOLD) {
    if (points.length < 10) return false;
    const len = pathLength(points);
    return dist(points[0], points[points.length - 1]) < len * threshold;
}

// ============================================================
// PERFECT SHAPE (versión simplificada sin reconocimiento)
// ============================================================

export function perfectShape(recognized) {
    // Si no reconocemos figuras, simplemente devolvemos el trazo mejorado
    return recognized?.originalStroke || recognized;
}