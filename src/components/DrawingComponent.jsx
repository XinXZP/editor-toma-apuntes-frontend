import React, { useRef, useState, useCallback, useEffect } from 'react';
import { NodeViewWrapper } from '@tiptap/react';
import {
    Pencil, Eraser, Trash2, Download, Maximize2, Minimize2,
    Palette, Minus, X, GripVertical, Undo2, Redo2, Sigma
} from 'lucide-react';
import { recognizeShape, perfectShape } from '../extensions/shapeRecognizer';
import FormulaInput from './FormulaInput';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import './DrawingComponent.css';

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
    const historyInitialized = useRef(false);
    const [isDrawing, setIsDrawing] = useState(false);
    const [currentStroke, setCurrentStroke] = useState(null);
    const [tool, setTool] = useState('pen');
    const [color, setColor] = useState('#000000');
    const [brushSize, setBrushSize] = useState(4);
    const [isExpanded, setIsExpanded] = useState(false);
    const [showColorPicker, setShowColorPicker] = useState(false);
    const [showSizePicker, setShowSizePicker] = useState(false);
    const [shapeRecognitionEnabled, setShapeRecognitionEnabled] = useState(true);
    const [lastRecognizedShape, setLastRecognizedShape] = useState(null);

    const [showFormulaInput, setShowFormulaInput] = useState(false);
    const [formulaPlacementMode, setFormulaPlacementMode] = useState(false);
    const [pendingFormula, setPendingFormula] = useState(null);

    const {
        strokes = [],
        formulas = [],
        width = DEFAULT_WIDTH,
        height = DEFAULT_HEIGHT,
        expandedWidth = EXPANDED_WIDTH,
        expandedHeight = EXPANDED_HEIGHT,
        backgroundColor = '#ffffff',
    } = node.attrs;

    const [history, setHistory] = useState(() => {
        const initialState = { strokes: strokes || [], formulas: formulas || [] };
        return [initialState];
    });
    const [historyIndex, setHistoryIndex] = useState(0);

    useEffect(() => {
        if (!historyInitialized.current) {
            historyInitialized.current = true;
            return;
        }

        const currentState = history[historyIndex];
        const strokesMatch = JSON.stringify(currentState.strokes) === JSON.stringify(strokes || []);
        const formulasMatch = JSON.stringify(currentState.formulas) === JSON.stringify(formulas || []);

        if (!strokesMatch || !formulasMatch) {
            const newState = { strokes: strokes || [], formulas: formulas || [] };
            setHistory([newState]);
            setHistoryIndex(0);
        }
    }, [strokes, formulas]); // eslint-disable-line react-hooks/exhaustive-deps

    const canvasWidth = isExpanded
        ? Math.min(window.innerWidth - 100, MAX_EXPANDED_WIDTH, expandedWidth)
        : Math.min(width, DEFAULT_WIDTH);

    const canvasHeight = isExpanded
        ? Math.min(window.innerHeight - 300, MAX_EXPANDED_HEIGHT, expandedHeight)
        : height;

    // Dibujar solo trazos en el canvas (las fórmulas son HTML superpuestas)
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        canvas.width = canvasWidth;
        canvas.height = canvasHeight;

        const ctx = canvas.getContext('2d');

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = backgroundColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        (strokes || []).forEach(stroke => {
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
        if (formulaPlacementMode) return;
        // No usar preventDefault en eventos táctiles pasivos
        if (e.type !== 'touchstart') {
            e.preventDefault();
        }
        const coords = getCoordinates(e);
        setIsDrawing(true);
        setCurrentStroke({
            points: [coords],
            color: tool === 'eraser' ? '#000000' : color,
            width: brushSize,
            tool: tool,
        });
    }, [tool, color, brushSize, formulaPlacementMode]);

    const draw = useCallback((e) => {
        if (!isDrawing || !currentStroke) return;
        if (e.type !== 'touchmove') {
            e.preventDefault();
        }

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

        let finalStroke = currentStroke;

        if (shapeRecognitionEnabled && tool === 'pen') {
            const recognized = recognizeShape(currentStroke);
            if (recognized) {
                const perfect = perfectShape(recognized);
                if (perfect) {
                    finalStroke = perfect;
                    setLastRecognizedShape(recognized.type);
                }
            }
        }

        const newStrokes = [...(strokes || []), finalStroke];
        const currentFormulas = formulas || [];

        setHistory(prev => {
            const newHistory = prev.slice(0, historyIndex + 1);
            newHistory.push({ strokes: newStrokes, formulas: currentFormulas });
            return newHistory;
        });
        setHistoryIndex(prev => prev + 1);

        updateAttributes({ strokes: newStrokes });
        setCurrentStroke(null);
    }, [isDrawing, currentStroke, strokes, formulas, updateAttributes, historyIndex, shapeRecognitionEnabled, tool]);

    const handleCanvasClick = useCallback((e) => {
        if (!formulaPlacementMode || !pendingFormula) return;
        if (e.type !== 'touchstart') {
            e.preventDefault();
        }
        e.stopPropagation();

        const coords = getCoordinates(e);
        const newFormula = {
            id: Date.now(),
            x: coords.x,
            y: coords.y,
            formula: pendingFormula,
            color: color,
            fontSize: 24,
        };

        const currentStrokes = strokes || [];
        const newFormulas = [...(formulas || []), newFormula];

        setHistory(prev => {
            const newHistory = prev.slice(0, historyIndex + 1);
            newHistory.push({ strokes: currentStrokes, formulas: newFormulas });
            return newHistory;
        });
        setHistoryIndex(prev => prev + 1);

        updateAttributes({ formulas: newFormulas });

        setFormulaPlacementMode(false);
        setPendingFormula(null);
        setShowFormulaInput(false);

        if (canvasRef.current) {
            canvasRef.current.style.cursor = tool === 'eraser' ? 'cell' : 'crosshair';
        }
    }, [formulaPlacementMode, pendingFormula, strokes, formulas, color, updateAttributes, historyIndex, tool]);

    const handleFormulaInsert = useCallback((latex) => {
        setPendingFormula(latex);
        setShowFormulaInput(false);
        setFormulaPlacementMode(true);
        if (canvasRef.current) {
            canvasRef.current.style.cursor = 'copy';
        }
    }, []);

    const cancelFormulaPlacement = useCallback(() => {
        setFormulaPlacementMode(false);
        setPendingFormula(null);
        setShowFormulaInput(false);
        if (canvasRef.current) {
            canvasRef.current.style.cursor = tool === 'eraser' ? 'cell' : 'crosshair';
        }
    }, [tool]);

    const handleUndo = useCallback(() => {
        if (historyIndex <= 0) return;
        const newIndex = historyIndex - 1;
        const state = history[newIndex];
        setHistoryIndex(newIndex);
        updateAttributes({
            strokes: state.strokes,
            formulas: state.formulas,
        });
    }, [historyIndex, history, updateAttributes]);

    const handleRedo = useCallback(() => {
        if (historyIndex >= history.length - 1) return;
        const newIndex = historyIndex + 1;
        const state = history[newIndex];
        setHistoryIndex(newIndex);
        updateAttributes({
            strokes: state.strokes,
            formulas: state.formulas,
        });
    }, [historyIndex, history, updateAttributes]);

    const clearCanvas = useCallback(() => {
        setHistory(prev => {
            const newHistory = prev.slice(0, historyIndex + 1);
            newHistory.push({ strokes: [], formulas: [] });
            return newHistory;
        });
        setHistoryIndex(prev => prev + 1);
        updateAttributes({ strokes: [], formulas: [] });
    }, [historyIndex, updateAttributes]);

    const undoLastStroke = useCallback(() => {
        const currentStrokes = strokes || [];
        const currentFormulas = formulas || [];

        if (currentStrokes.length === 0 && currentFormulas.length === 0) return;

        let newStrokes = currentStrokes;
        let newFormulas = currentFormulas;

        if (currentFormulas.length > 0) {
            newFormulas = currentFormulas.slice(0, -1);
        } else if (currentStrokes.length > 0) {
            newStrokes = currentStrokes.slice(0, -1);
        }

        setHistory(prev => {
            const newHistory = prev.slice(0, historyIndex + 1);
            newHistory.push({ strokes: newStrokes, formulas: newFormulas });
            return newHistory;
        });
        setHistoryIndex(prev => prev + 1);

        updateAttributes({ strokes: newStrokes, formulas: newFormulas });
    }, [strokes, formulas, historyIndex, updateAttributes]);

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
        setShowFormulaInput(false);
        cancelFormulaPlacement();
    };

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

    useEffect(() => {
        const handleEscape = (e) => {
            if (e.key === 'Escape') {
                if (isExpanded) {
                    setIsExpanded(false);
                }
                if (formulaPlacementMode) {
                    cancelFormulaPlacement();
                }
                if (showFormulaInput) {
                    setShowFormulaInput(false);
                }
            }
        };
        document.addEventListener('keydown', handleEscape);
        return () => document.removeEventListener('keydown', handleEscape);
    }, [isExpanded, formulaPlacementMode, showFormulaInput, cancelFormulaPlacement]);

    return (
        <NodeViewWrapper className={`drawing-node-wrapper ${selected ? 'selected' : ''}`}>
            {isExpanded && (
                <div className="drawing-expanded-overlay" onClick={() => setIsExpanded(false)} />
            )}

            {showFormulaInput && (
                <FormulaInput
                    onInsert={handleFormulaInsert}
                    onClose={() => setShowFormulaInput(false)}
                />
            )}

            {formulaPlacementMode && (
                <div className="formula-placement-toast">
                    <span>Haz clic en el canvas para colocar la fórmula</span>
                    <button onClick={cancelFormulaPlacement}>Cancelar</button>
                </div>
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
                            onClick={() => {
                                setTool('pen');
                                cancelFormulaPlacement();
                            }}
                            title="Lápiz"
                        >
                            <Pencil size={16} />
                        </button>
                        <button
                            className={`tool-btn ${tool === 'eraser' ? 'active' : ''}`}
                            onClick={() => {
                                setTool('eraser');
                                cancelFormulaPlacement();
                            }}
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
                            disabled={(strokes || []).length === 0 && (formulas || []).length === 0}
                            title="Eliminar último"
                        >
                            <Minus size={16} />
                        </button>
                        <button
                            className="tool-btn danger"
                            onClick={clearCanvas}
                            disabled={(strokes || []).length === 0 && (formulas || []).length === 0}
                            title="Limpiar todo"
                        >
                            <Trash2 size={16} />
                        </button>

                        <div className="toolbar-divider"></div>

                        <button
                            className={`tool-btn ${showFormulaInput || formulaPlacementMode ? 'active' : ''}`}
                            onClick={() => {
                                if (formulaPlacementMode) {
                                    cancelFormulaPlacement();
                                } else {
                                    setShowFormulaInput(!showFormulaInput);
                                    setShowColorPicker(false);
                                    setShowSizePicker(false);
                                }
                            }}
                            title="Insertar fórmula matemática"
                        >
                            <Sigma size={16} />
                        </button>

                        <button
                            className={`tool-btn ${shapeRecognitionEnabled ? 'active' : ''}`}
                            onClick={() => setShapeRecognitionEnabled(!shapeRecognitionEnabled)}
                            title={shapeRecognitionEnabled ? 'Reconocimiento: ON' : 'Reconocimiento: OFF'}
                        >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <polygon points="12 2 2 7 12 12 22 7 12 2" />
                                <polyline points="2 17 12 22 22 17" />
                                <polyline points="2 12 12 17 22 12" />
                            </svg>
                        </button>

                        {lastRecognizedShape && (
                            <span className="shape-indicator" style={{
                                fontSize: '11px',
                                color: '#666',
                                marginLeft: '4px',
                                textTransform: 'capitalize'
                            }}>
                                {lastRecognizedShape}
                            </span>
                        )}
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

                {/* ✅ Canvas + Fórmulas HTML superpuestas */}
                <div className="canvas-wrapper" style={{ position: 'relative' }}>
                    <canvas
                        ref={canvasRef}
                        width={canvasWidth}
                        height={canvasHeight}
                        onMouseDown={formulaPlacementMode ? handleCanvasClick : startDrawing}
                        onMouseMove={draw}
                        onMouseUp={stopDrawing}
                        onMouseLeave={stopDrawing}
                        onTouchStart={formulaPlacementMode ? handleCanvasClick : startDrawing}
                        onTouchMove={draw}
                        onTouchEnd={stopDrawing}
                        className="drawing-canvas"
                        style={{
                            width: canvasWidth,
                            height: canvasHeight,
                            cursor: formulaPlacementMode
                                ? 'copy'
                                : (tool === 'eraser' ? 'cell' : 'crosshair'),
                        }}
                    />

                    {/* ✅ Fórmulas como HTML posicionado absolutamente sobre el canvas */}
                    {(formulas || []).map((formula) => (
                        <div
                            key={formula.id}
                            className="canvas-formula"
                            style={{
                                position: 'absolute',
                                left: formula.x,
                                top: formula.y,
                                color: formula.color || '#000000',
                                fontSize: `${formula.fontSize || 24}px`,
                                pointerEvents: 'none', // No interceptar clicks
                                userSelect: 'none',
                                zIndex: 10,
                            }}
                            dangerouslySetInnerHTML={{
                                __html: katex.renderToString(formula.formula, {
                                    throwOnError: false,
                                    displayMode: true,
                                })
                            }}
                        />
                    ))}
                </div>

                <div className="drawing-footer">
                    <span>{(strokes || []).length} trazos · {(formulas || []).length} fórmulas</span>
                    <span>{canvasWidth} × {canvasHeight} px</span>
                </div>
            </div>
        </NodeViewWrapper>
    );
}