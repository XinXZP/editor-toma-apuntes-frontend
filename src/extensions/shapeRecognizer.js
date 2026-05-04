// shapeRecognizer.js
// Algoritmo de reconocimiento de figuras geométricas basado en análisis de puntos

/**
 * Calcula la distancia entre dos puntos
 */
function distance(p1, p2) {
    return Math.sqrt((p1.x - p2.x) ** 2 + (p1.y - p2.y) ** 2);
}

/**
 * Calcula el ángulo entre tres puntos (p1-p2-p3)
 */
function angle(p1, p2, p3) {
    const a = distance(p1, p2);
    const b = distance(p2, p3);
    const c = distance(p1, p3);
    return Math.acos((a * a + b * b - c * c) / (2 * a * b)) * (180 / Math.PI);
}

/**
 * Detecta si los puntos forman una línea recta
 */
function isLine(points, tolerance = 15) {
    if (points.length < 2) return false;

    const start = points[0];
    const end = points[points.length - 1];
    const totalDist = distance(start, end);

    if (totalDist < 20) return false; // Muy corto

    // Calcular desviación de los puntos respecto a la línea recta
    let maxDeviation = 0;
    for (let i = 1; i < points.length - 1; i++) {
        const p = points[i];
        // Distancia punto-línea
        const area = Math.abs(
            (end.y - start.y) * p.x - (end.x - start.x) * p.y + end.x * start.y - end.y * start.x
        );
        const deviation = area / totalDist;
        maxDeviation = Math.max(maxDeviation, deviation);
    }

    return maxDeviation < tolerance;
}

/**
 * Detecta si es un círculo analizando la distancia al centro
 */
function isCircle(points, tolerance = 0.2) {
    if (points.length < 10) return false;

    // Calcular centro aproximado
    const centerX = points.reduce((s, p) => s + p.x, 0) / points.length;
    const centerY = points.reduce((s, p) => s + p.y, 0) / points.length;
    const center = { x: centerX, y: centerY };

    // Calcular radio promedio
    const radii = points.map(p => distance(p, center));
    const avgRadius = radii.reduce((s, r) => s + r, 0) / radii.length;

    if (avgRadius < 15) return false; // Muy pequeño

    // Verificar que todos los puntos estén a distancia similar del centro
    const variance = radii.reduce((s, r) => s + Math.abs(r - avgRadius), 0) / radii.length;
    const ratio = variance / avgRadius;

    // Verificar que el trazo sea cerrado o casi cerrado
    const startEndDist = distance(points[0], points[points.length - 1]);
    const isClosed = startEndDist < avgRadius * 0.5;

    return ratio < tolerance && (isClosed || points.length > 30);
}

/**
 * Detecta polígonos (triángulo, rectángulo, pentágono, etc.)
 * Usa el algoritmo de Ramer-Douglas-Peucker para simplificar
 */
function detectPolygon(points, angleTolerance = 30) {
    if (points.length < 6) return null;

    // Simplificar con RDP
    const simplified = ramerDouglasPeucker(points, 10);
    if (simplified.length < 3) return null;

    // Calcular ángulos en cada vértice
    const angles = [];
    for (let i = 0; i < simplified.length; i++) {
        const prev = simplified[(i - 1 + simplified.length) % simplified.length];
        const curr = simplified[i];
        const next = simplified[(i + 1) % simplified.length];
        angles.push(angle(prev, curr, next));
    }

    const numVertices = simplified.length;
    const avgAngle = angles.reduce((s, a) => s + a, 0) / angles.length;

    // Detectar tipo basado en número de vértices
    const startEndDist = distance(points[0], points[points.length - 1]);
    const isClosed = startEndDist < distance(points[0], points[Math.floor(points.length / 2)]) * 0.3;

    // Si no está cerrado y tiene 4 puntos, podría ser rectángulo abierto
    if (!isClosed && numVertices >= 4 && numVertices <= 5) {
        // Verificar si es rectángulo (ángulos cercanos a 90°)
        const rightAngles = angles.filter(a => Math.abs(a - 90) < angleTolerance).length;
        if (rightAngles >= 2) return { type: 'rectangle', points: simplified, isClosed: false };
    }

    if (!isClosed) return null;

    // Figuras cerradas
    if (numVertices === 3) return { type: 'triangle', points: simplified };
    if (numVertices === 4) {
        const rightAngles = angles.filter(a => Math.abs(a - 90) < angleTolerance).length;
        if (rightAngles >= 3) return { type: 'rectangle', points: simplified };
        return { type: 'quadrilateral', points: simplified };
    }
    if (numVertices === 5) return { type: 'pentagon', points: simplified };
    if (numVertices === 6) return { type: 'hexagon', points: simplified };

    return { type: 'polygon', sides: numVertices, points: simplified };
}

/**
 * Algoritmo Ramer-Douglas-Peucker para simplificar polilíneas
 */
function ramerDouglasPeucker(points, epsilon) {
    if (points.length <= 2) return points;

    let maxDist = 0;
    let index = 0;
    const end = points.length - 1;

    for (let i = 1; i < end; i++) {
        const dist = perpendicularDistance(points[i], points[0], points[end]);
        if (dist > maxDist) {
            index = i;
            maxDist = dist;
        }
    }

    if (maxDist > epsilon) {
        const left = ramerDouglasPeucker(points.slice(0, index + 1), epsilon);
        const right = ramerDouglasPeucker(points.slice(index), epsilon);
        return [...left.slice(0, -1), ...right];
    }

    return [points[0], points[end]];
}

/**
 * Distancia perpendicular de un punto a una línea
 */
function perpendicularDistance(point, lineStart, lineEnd) {
    const area = Math.abs(
        (lineEnd.y - lineStart.y) * point.x -
        (lineEnd.x - lineStart.x) * point.y +
        lineEnd.x * lineStart.y -
        lineEnd.y * lineStart.x
    );
    const bottom = distance(lineStart, lineEnd);
    return area / bottom;
}

/**
 * Función principal de reconocimiento
 */
export function recognizeShape(stroke) {
    const { points } = stroke;
    if (!points || points.length < 2) return null;

    // 1. Intentar detectar línea
    if (isLine(points)) {
        return {
            type: 'line',
            start: points[0],
            end: points[points.length - 1],
            originalStroke: stroke,
        };
    }

    // 2. Intentar detectar círculo
    if (isCircle(points)) {
        const centerX = points.reduce((s, p) => s + p.x, 0) / points.length;
        const centerY = points.reduce((s, p) => s + p.y, 0) / points.length;
        const radii = points.map(p => distance(p, { x: centerX, y: centerY }));
        const radius = radii.reduce((s, r) => s + r, 0) / radii.length;

        return {
            type: 'circle',
            center: { x: centerX, y: centerY },
            radius,
            originalStroke: stroke,
        };
    }

    // 3. Intentar detectar polígono
    const polygon = detectPolygon(points);
    if (polygon) {
        return {
            ...polygon,
            originalStroke: stroke,
        };
    }

    // No se reconoció ninguna figura
    return null;
}

/**
 * Genera los puntos perfectos de una figura reconocida
 */
export function perfectShape(recognized) {
    const { type } = recognized;

    switch (type) {
        case 'line': {
            const { start, end } = recognized;
            return {
                type: 'line',
                points: [start, end],
                color: recognized.originalStroke.color,
                width: recognized.originalStroke.width,
            };
        }

        case 'circle': {
            const { center, radius } = recognized;
            // Generar puntos del círculo
            const numPoints = 64;
            const points = [];
            for (let i = 0; i <= numPoints; i++) {
                const angle = (i / numPoints) * Math.PI * 2;
                points.push({
                    x: center.x + radius * Math.cos(angle),
                    y: center.y + radius * Math.sin(angle),
                });
            }
            return {
                type: 'circle',
                points,
                center,
                radius,
                color: recognized.originalStroke.color,
                width: recognized.originalStroke.width,
            };
        }

        case 'triangle': {
            const pts = recognized.points;
            // Encontrar el mejor triángulo equilátero o isósceles
            const center = {
                x: pts.reduce((s, p) => s + p.x, 0) / pts.length,
                y: pts.reduce((s, p) => s + p.y, 0) / pts.length,
            };

            // Calcular radio promedio
            const radii = pts.map(p => distance(p, center));
            const avgRadius = radii.reduce((s, r) => s + r, 0) / radii.length;

            // Generar triángulo equilátero
            const points = [];
            for (let i = 0; i < 3; i++) {
                const angle = (i / 3) * Math.PI * 2 - Math.PI / 2;
                points.push({
                    x: center.x + avgRadius * Math.cos(angle),
                    y: center.y + avgRadius * Math.sin(angle),
                });
            }
            // Cerrar el triángulo
            points.push({ ...points[0] });

            return {
                type: 'triangle',
                points,
                color: recognized.originalStroke.color,
                width: recognized.originalStroke.width,
            };
        }

        case 'rectangle': {
            const pts = recognized.points;
            // Calcular bounding box o usar los vértices detectados
            const xs = pts.map(p => p.x);
            const ys = pts.map(p => p.y);
            const minX = Math.min(...xs);
            const maxX = Math.max(...xs);
            const minY = Math.min(...ys);
            const maxY = Math.max(...ys);

            const points = [
                { x: minX, y: minY },
                { x: maxX, y: minY },
                { x: maxX, y: maxY },
                { x: minX, y: maxY },
                { x: minX, y: minY }, // Cerrar
            ];

            return {
                type: 'rectangle',
                points,
                color: recognized.originalStroke.color,
                width: recognized.originalStroke.width,
            };
        }

        default:
            return null;
    }
}