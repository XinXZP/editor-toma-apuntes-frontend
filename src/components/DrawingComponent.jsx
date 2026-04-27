import React, { useRef, useState, useCallback, useEffect } from 'react';
import { NodeViewWrapper } from '@tiptap/react';
import {
    Pencil, Eraser, Trash2, Download, Maximize2, Minimize2,
    Palette, Minus, X, GripVertical, Undo2, Redo2
} from 'lucide-react';

const COLORS = [
    '#000000', '#ef4444', '#f97316', '#eab308',
    '#22c55e', '#3b82f6', '#a855f7', '#ec4899',
    '#6b7280', '#ffffff'
];

const BRUSH_SIZES = [2, 4, 6, 8, 12, 16, 24];

const DEFAULT_WIDTH = 730;
const DEFAULT_HEIGHT = 400;
const EXPANDED_WIDTH = 1100;
const EXPANDED_HEIGHT = 700;
const MAX_EXPANDED_WIDTH = 1200;
const MAX_EXPANDED_HEIGHT = 800;

function drawStrokeOnCanvas(ctx, stroke) {
    if (!stroke.points || stroke.points.length < 2) return;

    ctx.beginPath();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width;

    if (stroke.tool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
    } else {
        ctx.globalCompositeOperation = 'source-over';
    }

    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
    for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
    }
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
}

export default function DrawingComponent(props) {
    const { node, updateAttributes, deleteNode, selected } = props;

    const canvasRef = useRef(null);
    const containerRef = useRef(null);
    const historyInitialized = useRef(false); // ✅ Ref para controlar inicialización única
    const [isDrawing, setIsDrawing] = useState(false);
    const [currentStroke, setCurrentStroke] = useState(null);
    const [tool, setTool] = useState('pen');
    const [color, setColor] = useState('#000000');
    const [brushSize, setBrushSize] = useState(4);
    const [isExpanded, setIsExpanded] = useState(false);
    const [showColorPicker, setShowColorPicker] = useState(false);
    const [showSizePicker, setShowSizePicker] = useState(false);

    const {
        strokes,
        width = DEFAULT_WIDTH,
        height = DEFAULT_HEIGHT,
        expandedWidth = EXPANDED_WIDTH,
        expandedHeight = EXPANDED_HEIGHT,
        backgroundColor = '#ffffff',
    } = node.attrs;

    // ✅ HISTORIAL: inicializado con ref para evitar setState en render
    const [history, setHistory] = useState(() => {
        // Inicializar lazy: si hay strokes del servidor, el historial empieza con ellos
        return strokes.length > 0 ? [strokes] : [[]];
    });
    const [historyIndex, setHistoryIndex] = useState(() => {
        return strokes.length > 0 ? 0 : 0;
    });

    // ✅ Solo sincronizar historial si strokes cambia desde FUERA (ej: carga inicial)
    // y NO fue por una acción nuestra (usamos la ref para controlarlo)
    useEffect(() => {
        if (!historyInitialized.current) {
            // Primera carga: ya inicializado arriba, marcar como listo
            historyInitialized.current = true;
            return;
        }

        // Si strokes cambió pero el historial no tiene ese estado (vino del servidor/otro sitio)
        const currentInHistory = history[historyIndex];
        const strokesChanged = JSON.stringify(currentInHistory) !== JSON.stringify(strokes);

        if (strokesChanged) {
            // Resetear historial con el nuevo estado
            setHistory([strokes]);
            setHistoryIndex(0);
        }
    }, [strokes]); // eslint-disable-line react-hooks/exhaustive-deps

    const canvasWidth = isExpanded
        ? Math.min(window.innerWidth - 100, MAX_EXPANDED_WIDTH, expandedWidth)
        : Math.min(width, DEFAULT_WIDTH);

    const canvasHeight = isExpanded
        ? Math.min(window.innerHeight - 300, MAX_EXPANDED_HEIGHT, expandedHeight)
        : height;

    // Dibujar trazos existentes
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        canvas.width = canvasWidth;
        canvas.height = canvasHeight;

        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = backgroundColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        strokes.forEach(stroke => {
            drawStrokeOnCanvas(ctx, stroke);
        });
    }, [strokes, backgroundColor, canvasWidth, canvasHeight]);

    const getCoordinates = (e) => {
        const canvas = canvasRef.current;
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;

        let clientX, clientY;
        if (e.touches && e.touches.length > 0) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        } else {
            clientX = e.clientX;
            clientY = e.clientY;
        }

        return {
            x: (clientX - rect.left) * scaleX,
            y: (clientY - rect.top) * scaleY,
        };
    };

    const startDrawing = useCallback((e) => {
        e.preventDefault();
        const coords = getCoordinates(e);
        setIsDrawing(true);
        setCurrentStroke({
            points: [coords],
            color: tool === 'eraser' ? '#000000' : color,
            width: brushSize,
            tool: tool,
        });
    }, [tool, color, brushSize]);

    const draw = useCallback((e) => {
        if (!isDrawing || !currentStroke) return;
        e.preventDefault();

        const coords = getCoordinates(e);
        const newStroke = {
            ...currentStroke,
            points: [...currentStroke.points, coords],
        };
        setCurrentStroke(newStroke);

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        const points = newStroke.points;
        const lastPoint = points[points.length - 2];
        const currentPoint = points[points.length - 1];

        ctx.beginPath();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = newStroke.color;
        ctx.lineWidth = newStroke.width;

        if (newStroke.tool === 'eraser') {
            ctx.globalCompositeOperation = 'destination-out';
        }

        ctx.moveTo(lastPoint.x, lastPoint.y);
        ctx.lineTo(currentPoint.x, currentPoint.y);
        ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';
    }, [isDrawing, currentStroke]);

    const stopDrawing = useCallback(() => {
        if (!isDrawing || !currentStroke) return;

        setIsDrawing(false);
        const newStrokes = [...strokes, currentStroke];

        // ✅ Actualizar historial truncando el futuro
        setHistory(prev => {
            const newHistory = prev.slice(0, historyIndex + 1);
            newHistory.push(newStrokes);
            return newHistory;
        });
        setHistoryIndex(prev => prev + 1);

        updateAttributes({ strokes: newStrokes });
        setCurrentStroke(null);
    }, [isDrawing, currentStroke, strokes, updateAttributes, historyIndex]);

    // ✅ DESHACER
    const handleUndo = useCallback(() => {
        if (historyIndex <= 0) return;
        const newIndex = historyIndex - 1;
        setHistoryIndex(newIndex);
        updateAttributes({ strokes: history[newIndex] });
    }, [historyIndex, history, updateAttributes]);

    // ✅ REHACER
    const handleRedo = useCallback(() => {
        if (historyIndex >= history.length - 1) return;
        const newIndex = historyIndex + 1;
        setHistoryIndex(newIndex);
        updateAttributes({ strokes: history[newIndex] });
    }, [historyIndex, history, updateAttributes]);

    const clearCanvas = useCallback(() => {
        setHistory(prev => {
            const newHistory = prev.slice(0, historyIndex + 1);
            newHistory.push([]);
            return newHistory;
        });
        setHistoryIndex(prev => prev + 1);
        updateAttributes({ strokes: [] });
    }, [historyIndex, updateAttributes]);

    const undoLastStroke = useCallback(() => {
        if (strokes.length === 0) return;
        const newStrokes = strokes.slice(0, -1);

        setHistory(prev => {
            const newHistory = prev.slice(0, historyIndex + 1);
            newHistory.push(newStrokes);
            return newHistory;
        });
        setHistoryIndex(prev => prev + 1);

        updateAttributes({ strokes: newStrokes });
    }, [strokes, historyIndex, updateAttributes]);

    const downloadImage = () => {
        const canvas = canvasRef.current;
        const link = document.createElement('a');
        link.download = `drawing-${Date.now()}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
    };

    const toggleExpand = () => {
        const newExpanded = !isExpanded;
        setIsExpanded(newExpanded);
        setShowColorPicker(false);
        setShowSizePicker(false);
    };

    // Cerrar pickers al hacer click fuera
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (containerRef.current && !containerRef.current.contains(e.target)) {
                setShowColorPicker(false);
                setShowSizePicker(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Cerrar con Escape cuando está expandido
    useEffect(() => {
        const handleEscape = (e) => {
            if (e.key === 'Escape' && isExpanded) {
                setIsExpanded(false);
            }
        };
        document.addEventListener('keydown', handleEscape);
        return () => document.removeEventListener('keydown', handleEscape);
    }, [isExpanded]);

    return (
        <NodeViewWrapper className={`drawing-node-wrapper ${selected ? 'selected' : ''}`}>
            {isExpanded && (
                <div className="drawing-expanded-overlay" onClick={() => setIsExpanded(false)} />
            )}

            <div
                ref={containerRef}
                className={`drawing-container ${isExpanded ? 'expanded' : ''}`}
                style={{
                    width: isExpanded ? canvasWidth : '100%',
                    maxWidth: isExpanded ? 'none' : `${DEFAULT_WIDTH}px`,
                }}
            >
                <div className="drawing-toolbar">
                    <div className="toolbar-left">
                        <div className="drag-handle" data-drag-handle title="Arrastrar">
                            <GripVertical size={16} />
                        </div>

                        <button
                            className={`tool-btn ${tool === 'pen' ? 'active' : ''}`}
                            onClick={() => setTool('pen')}
                            title="Lápiz"
                        >
                            <Pencil size={16} />
                        </button>
                        <button
                            className={`tool-btn ${tool === 'eraser' ? 'active' : ''}`}
                            onClick={() => setTool('eraser')}
                            title="Borrador"
                        >
                            <Eraser size={16} />
                        </button>

                        <div className="toolbar-divider"></div>

                        <div className="color-picker-wrapper">
                            <button
                                className="tool-btn color-btn"
                                onClick={() => {
                                    setShowColorPicker(!showColorPicker);
                                    setShowSizePicker(false);
                                }}
                                title="Color"
                                style={{ borderBottom: `3px solid ${color}` }}
                            >
                                <Palette size={16} />
                            </button>

                            {showColorPicker && (
                                <div className="color-dropdown">
                                    {COLORS.map((c) => (
                                        <button
                                            key={c}
                                            className={`color-swatch ${color === c ? 'active' : ''}`}
                                            style={{ backgroundColor: c }}
                                            onClick={() => {
                                                setColor(c);
                                                setTool('pen');
                                                setShowColorPicker(false);
                                            }}
                                        />
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="size-picker-wrapper">
                            <button
                                className="tool-btn size-btn"
                                onClick={() => {
                                    setShowSizePicker(!showSizePicker);
                                    setShowColorPicker(false);
                                }}
                                title={`Grosor: ${brushSize}px`}
                            >
                                <div
                                    className="brush-preview"
                                    style={{
                                        width: Math.min(brushSize, 20),
                                        height: Math.min(brushSize, 20),
                                        borderRadius: '50%',
                                        backgroundColor: tool === 'eraser' ? '#ccc' : color,
                                    }}
                                />
                            </button>

                            {showSizePicker && (
                                <div className="size-dropdown">
                                    {BRUSH_SIZES.map((size) => (
                                        <button
                                            key={size}
                                            className={`size-option ${brushSize === size ? 'active' : ''}`}
                                            onClick={() => {
                                                setBrushSize(size);
                                                setShowSizePicker(false);
                                            }}
                                        >
                                            <div
                                                className="size-circle"
                                                style={{
                                                    width: size,
                                                    height: size,
                                                    borderRadius: '50%',
                                                    backgroundColor: color,
                                                }}
                                            />
                                            <span>{size}px</span>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="toolbar-divider"></div>

                        {/* ✅ BOTONES DESHACER/REHACER */}
                        <button
                            className="tool-btn"
                            onClick={handleUndo}
                            disabled={historyIndex <= 0}
                            title="Deshacer"
                        >
                            <Undo2 size={16} />
                        </button>
                        <button
                            className="tool-btn"
                            onClick={handleRedo}
                            disabled={historyIndex >= history.length - 1}
                            title="Rehacer"
                        >
                            <Redo2 size={16} />
                        </button>

                        <div className="toolbar-divider"></div>

                        <button
                            className="tool-btn"
                            onClick={undoLastStroke}
                            disabled={strokes.length === 0}
                            title="Eliminar último trazo"
                        >
                            <Minus size={16} />
                        </button>
                        <button
                            className="tool-btn danger"
                            onClick={clearCanvas}
                            disabled={strokes.length === 0}
                            title="Limpiar todo"
                        >
                            <Trash2 size={16} />
                        </button>
                    </div>

                    <div className="toolbar-right">
                        <button
                            className="tool-btn"
                            onClick={toggleExpand}
                            title={isExpanded ? 'Contraer (Esc)' : 'Expandir'}
                        >
                            {isExpanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                        </button>
                        <button
                            className="tool-btn"
                            onClick={downloadImage}
                            title="Descargar imagen"
                        >
                            <Download size={16} />
                        </button>
                        <button
                            className="tool-btn danger"
                            onClick={deleteNode}
                            title="Eliminar bloque"
                        >
                            <X size={16} />
                        </button>
                    </div>
                </div>

                <div className="canvas-wrapper">
                    <canvas
                        ref={canvasRef}
                        width={canvasWidth}
                        height={canvasHeight}
                        onMouseDown={startDrawing}
                        onMouseMove={draw}
                        onMouseUp={stopDrawing}
                        onMouseLeave={stopDrawing}
                        onTouchStart={startDrawing}
                        onTouchMove={draw}
                        onTouchEnd={stopDrawing}
                        className="drawing-canvas"
                        style={{
                            width: canvasWidth,
                            height: canvasHeight,
                            cursor: tool === 'eraser' ? 'cell' : 'crosshair',
                        }}
                    />
                </div>

                <div className="drawing-footer">
                    <span>{strokes.length} trazos</span>
                    <span>{canvasWidth} × {canvasHeight} px</span>
                </div>
            </div>
        </NodeViewWrapper>
    );
}