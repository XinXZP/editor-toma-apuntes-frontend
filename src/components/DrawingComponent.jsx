import React, { useRef, useState, useCallback, useEffect } from 'react';
import { NodeViewWrapper } from '@tiptap/react';
import {
    Pencil, Eraser, Trash2, Download, Maximize2, Minimize2,
    Palette, Minus, X, GripVertical, Undo2, Redo2, Sigma,
    MousePointer2, PencilLine, Paintbrush
} from 'lucide-react';
/*import {
    improveStroke,
    applySmoothing,
    getStrokeCharacteristics
} from '../extensions/shapeRecognizer';*/
import FormulaInput from './FormulaInput';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import './DrawingComponent.css';

import { createPortal } from 'react-dom';
import html2canvas from 'html2canvas';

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
    const { node, updateAttributes, deleteNode, selected, editor } = props;
    const isReadOnly = !editor?.isEditable;

    const canvasRef = useRef(null);
    const containerRef = useRef(null);
    const formulaRefs = useRef(new Map());
    const historyInitialized = useRef(false);
    const [isDrawing, setIsDrawing] = useState(false);
    const [currentStroke, setCurrentStroke] = useState(null);
    const [tool, setTool] = useState('pen');
    const [color, setColor] = useState('#000000');
    const [brushSize, setBrushSize] = useState(4);
    const [isExpanded, setIsExpanded] = useState(false);
    const [showColorPicker, setShowColorPicker] = useState(false);
    const [showSizePicker, setShowSizePicker] = useState(false);
    const [shapeImprovementEnabled, setShapeImprovementEnabled] = useState(true);
    //const [lastStrokeCharacteristics, setLastStrokeCharacteristics] = useState(null);

    const [showFormulaInput, setShowFormulaInput] = useState(false);
    const [formulaPlacementMode, setFormulaPlacementMode] = useState(false);
    const [pendingFormula, setPendingFormula] = useState(null);

    const [selectMode, setSelectMode] = useState(false);
    const [selectedFormulaId, setSelectedFormulaId] = useState(null);
    const [isDraggingFormula, setIsDraggingFormula] = useState(false);
    const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

    const [editingFormula, setEditingFormula] = useState(null);

    const [smoothingEnabled, setSmoothingEnabled] = useState(true);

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
        const actions = [];
        (strokes || []).forEach(s => actions.push({ type: 'stroke', data: s }));
        (formulas || []).forEach(f => actions.push({ type: 'formula', data: f }));
        return [actions];
    });
    const [historyIndex, setHistoryIndex] = useState(0);

    useEffect(() => {
        if (!historyInitialized.current) {
            historyInitialized.current = true;
            return;
        }

        const currentActions = history[historyIndex] || [];
        const currentStrokes = currentActions.filter(a => a.type === 'stroke').map(a => a.data);
        const currentFormulas = currentActions.filter(a => a.type === 'formula').map(a => a.data);

        const strokesMatch = JSON.stringify(currentStrokes) === JSON.stringify(strokes || []);
        const formulasMatch = JSON.stringify(currentFormulas) === JSON.stringify(formulas || []);

        if (!strokesMatch || !formulasMatch) {
            const actions = [];
            (strokes || []).forEach(s => actions.push({ type: 'stroke', data: s }));
            (formulas || []).forEach(f => actions.push({ type: 'formula', data: f }));
            setHistory([actions]);
            setHistoryIndex(0);
        }
    }, [strokes, formulas]);

    const canvasWidth = isExpanded
        ? Math.min(window.innerWidth - 100, MAX_EXPANDED_WIDTH, expandedWidth)
        : Math.min(width, DEFAULT_WIDTH);

    const canvasHeight = isExpanded
        ? Math.min(window.innerHeight - 300, MAX_EXPANDED_HEIGHT, expandedHeight)
        : height;

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        canvas.width = canvasWidth;
        canvas.height = canvasHeight;

        const ctx = canvas.getContext('2d');

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = backgroundColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const currentActions = history[historyIndex] || [];
        currentActions
            .filter(a => a.type === 'stroke')
            .forEach(action => drawStrokeOnCanvas(ctx, action.data));
    }, [history, historyIndex, backgroundColor, canvasWidth, canvasHeight]);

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
            canvasWidth: canvas.width,
            canvasHeight: canvas.height,
        };
    };

    const normalizeToExpanded = (x, y, currentWidth, currentHeight) => {
        const targetWidth = node.attrs.expandedWidth || EXPANDED_WIDTH;
        const targetHeight = node.attrs.expandedHeight || EXPANDED_HEIGHT;

        return {
            x: (x / currentWidth) * targetWidth,
            y: (y / currentHeight) * targetHeight,
        };
    };

    const getFormulaAtPosition = useCallback((clientX, clientY) => {
        const currentActions = history[historyIndex] || [];
        const currentFormulas = currentActions
            .filter(a => a.type === 'formula')
            .map(a => a.data);

        for (let i = currentFormulas.length - 1; i >= 0; i--) {
            const formula = currentFormulas[i];
            const el = formulaRefs.current.get(formula.id);

            if (el) {
                const rect = el.getBoundingClientRect();
                const wrapperRect = el.parentElement.getBoundingClientRect();

                const relX = clientX - wrapperRect.left;
                const relY = clientY - wrapperRect.top;

                const tolerance = 10;

                if (
                    relX >= rect.left - wrapperRect.left - tolerance &&
                    relX <= rect.left - wrapperRect.left + rect.width + tolerance &&
                    relY >= rect.top - wrapperRect.top - tolerance &&
                    relY <= rect.top - wrapperRect.top + rect.height + tolerance
                ) {
                    return formula;
                }
            }
        }
        return null;
    }, [history, historyIndex]);

    const handleWrapperMouseDown = useCallback((e) => {
        if (isReadOnly) return;
        if (formulaPlacementMode) {
            if (e.type !== 'touchstart') {
                e.preventDefault();
            }
            e.stopPropagation();

            const coords = getCoordinates(e);
            const normalized = normalizeToExpanded(
                coords.x,
                coords.y,
                coords.canvasWidth,
                coords.canvasHeight
            );
            const newFormula = {
                id: Date.now(),
                x: normalized.x,
                y: normalized.y,
                formula: pendingFormula,
                color: color,
                fontSize: 24,
            };

            const currentActions = history[historyIndex] || [];
            const newActions = [...currentActions, { type: 'formula', data: newFormula }];

            setHistory(prev => {
                const newHistory = prev.slice(0, historyIndex + 1);
                newHistory.push(newActions);
                return newHistory;
            });
            setHistoryIndex(prev => prev + 1);

            const newStrokes = newActions.filter(a => a.type === 'stroke').map(a => a.data);
            const newFormulas = newActions.filter(a => a.type === 'formula').map(a => a.data);

            updateAttributes({ strokes: newStrokes, formulas: newFormulas });

            setFormulaPlacementMode(false);
            setPendingFormula(null);
            setShowFormulaInput(false);
            return;
        }

        const clickedFormula = getFormulaAtPosition(e.clientX, e.clientY);

        if (clickedFormula) {
            if (e.type !== 'touchstart') {
                e.preventDefault();
            }
            e.stopPropagation();

            if (selectMode) {
                setSelectedFormulaId(clickedFormula.id);
                setIsDraggingFormula(true);
                setDragOffset({
                    x: getCoordinates(e).x - clickedFormula.x,
                    y: getCoordinates(e).y - clickedFormula.y,
                });
            }
            return;
        }

        if (!selectMode) {
            setSelectedFormulaId(null);
            if (e.type !== 'touchstart') {
                e.preventDefault();
            }
            const strokeCoords = getCoordinates(e);
            setIsDrawing(true);
            setCurrentStroke({
                points: [strokeCoords],
                color: tool === 'eraser' ? '#000000' : color,
                width: brushSize,
                tool: tool,
            });
        } else {
            setSelectedFormulaId(null);
        }
    }, [formulaPlacementMode, selectMode, tool, color, brushSize, pendingFormula, history, historyIndex, getFormulaAtPosition, updateAttributes, isReadOnly]);

    const handleWrapperMouseMove = useCallback((e) => {
        if (isReadOnly) return;
        if (isDraggingFormula && selectedFormulaId && selectMode) {
            if (e.type !== 'touchmove') {
                e.preventDefault();
            }
            const coords = getCoordinates(e);
            const newX = coords.x - dragOffset.x;
            const newY = coords.y - dragOffset.y;

            const currentActions = history[historyIndex] || [];
            const newActions = currentActions.map(action => {
                if (action.type === 'formula' && action.data.id === selectedFormulaId) {
                    return {
                        type: 'formula',
                        data: { ...action.data, x: newX, y: newY }
                    };
                }
                return action;
            });

            setHistory(prev => {
                const newHistory = prev.slice(0, historyIndex + 1);
                newHistory.push(newActions);
                return newHistory;
            });
            setHistoryIndex(prev => prev + 1);

            const newStrokes = newActions.filter(a => a.type === 'stroke').map(a => a.data);
            const newFormulas = newActions.filter(a => a.type === 'formula').map(a => a.data);
            updateAttributes({ strokes: newStrokes, formulas: newFormulas });
            return;
        }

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
    }, [isDrawing, currentStroke, isDraggingFormula, selectedFormulaId, selectMode, dragOffset, history, historyIndex, updateAttributes, isReadOnly]);

    const handleWrapperMouseUp = useCallback(() => {
        if (isReadOnly) return;
        if (isDraggingFormula) {
            setIsDraggingFormula(false);
            return;
        }

        if (!isDrawing || !currentStroke) return;
        setIsDrawing(false);

        let finalStroke = currentStroke;

        /*if (smoothingEnabled && tool === 'pen') {
            const smoothed = applySmoothing(currentStroke, {
                size: brushSize * 2.5,
                thinning: 0.5,
                smoothing: 0.5,
                streamline: 0.5,
            });
            finalStroke = smoothed;
        }

        if (shapeImprovementEnabled && tool === 'pen') {
            finalStroke = improveStroke(finalStroke, {
                epsilon: 5,
                snapAngles: true,
                sharpenCorners: true,
                autoClose: true,
                smooth: true
            });

            const characteristics = getStrokeCharacteristics(finalStroke.points);
            setLastStrokeCharacteristics(characteristics);
        }*/

        const currentActions = history[historyIndex] || [];
        const newActions = [...currentActions, { type: 'stroke', data: finalStroke }];

        setHistory(prev => {
            const newHistory = prev.slice(0, historyIndex + 1);
            newHistory.push(newActions);
            return newHistory;
        });
        setHistoryIndex(prev => prev + 1);

        const newStrokes = newActions.filter(a => a.type === 'stroke').map(a => a.data);
        const newFormulas = newActions.filter(a => a.type === 'formula').map(a => a.data);

        updateAttributes({ strokes: newStrokes, formulas: newFormulas });
        setCurrentStroke(null);
    }, [isDrawing, currentStroke, isDraggingFormula, history, historyIndex, shapeImprovementEnabled, tool, brushSize, smoothingEnabled, updateAttributes, isReadOnly]);

    const editSelectedFormula = useCallback(() => {
        if (isReadOnly) return;
        if (!selectedFormulaId) return;

        const currentActions = history[historyIndex] || [];
        const formula = currentActions
            .filter(a => a.type === 'formula')
            .map(a => a.data)
            .find(f => f.id === selectedFormulaId);

        if (formula) {
            setEditingFormula({ id: formula.id, formula: formula.formula });
            setShowFormulaInput(true);
        }
    }, [selectedFormulaId, history, historyIndex, isReadOnly]);

    const handleFormulaUpdate = useCallback((newLatex) => {
        if (isReadOnly) return;
        if (!editingFormula) return;

        const currentActions = history[historyIndex] || [];
        const newActions = currentActions.map(action => {
            if (action.type === 'formula' && action.data.id === editingFormula.id) {
                return {
                    type: 'formula',
                    data: { ...action.data, formula: newLatex }
                };
            }
            return action;
        });

        setHistory(prev => {
            const newHistory = prev.slice(0, historyIndex + 1);
            newHistory.push(newActions);
            return newHistory;
        });
        setHistoryIndex(prev => prev + 1);

        const newStrokes = newActions.filter(a => a.type === 'stroke').map(a => a.data);
        const newFormulas = newActions.filter(a => a.type === 'formula').map(a => a.data);

        updateAttributes({ strokes: newStrokes, formulas: newFormulas });
        setEditingFormula(null);
        setShowFormulaInput(false);
        setSelectedFormulaId(null);
    }, [editingFormula, history, historyIndex, updateAttributes, isReadOnly]);

    const deleteSelectedFormula = useCallback(() => {
        if (isReadOnly) return;
        if (!selectedFormulaId) return;

        const currentActions = history[historyIndex] || [];
        const newActions = currentActions.filter(action =>
            !(action.type === 'formula' && action.data.id === selectedFormulaId)
        );

        setHistory(prev => {
            const newHistory = prev.slice(0, historyIndex + 1);
            newHistory.push(newActions);
            return newHistory;
        });
        setHistoryIndex(prev => prev + 1);

        const newStrokes = newActions.filter(a => a.type === 'stroke').map(a => a.data);
        const newFormulas = newActions.filter(a => a.type === 'formula').map(a => a.data);

        updateAttributes({ strokes: newStrokes, formulas: newFormulas });
        setSelectedFormulaId(null);
    }, [selectedFormulaId, history, historyIndex, updateAttributes, isReadOnly]);

    const handleFormulaInsert = useCallback((latex) => {
        if (isReadOnly) return;
        setPendingFormula(latex);
        setShowFormulaInput(false);
        setFormulaPlacementMode(true);
        setSelectMode(false);
        setSelectedFormulaId(null);
        if (canvasRef.current) {
            canvasRef.current.style.cursor = 'copy';
        }
    }, [isReadOnly]);

    const cancelFormulaPlacement = useCallback(() => {
        setFormulaPlacementMode(false);
        setPendingFormula(null);
        setShowFormulaInput(false);
        if (canvasRef.current) {
            canvasRef.current.style.cursor = 'crosshair';
        }
    }, []);

    const handleUndo = useCallback(() => {
        if (isReadOnly) return;
        if (historyIndex <= 0) return;
        const newIndex = historyIndex - 1;
        const actions = history[newIndex] || [];
        setHistoryIndex(newIndex);
        setSelectedFormulaId(null);

        const newStrokes = actions.filter(a => a.type === 'stroke').map(a => a.data);
        const newFormulas = actions.filter(a => a.type === 'formula').map(a => a.data);

        updateAttributes({ strokes: newStrokes, formulas: newFormulas });
    }, [historyIndex, history, updateAttributes, isReadOnly]);

    const handleRedo = useCallback(() => {
        if (isReadOnly) return;
        if (historyIndex >= history.length - 1) return;
        const newIndex = historyIndex + 1;
        const actions = history[newIndex] || [];
        setHistoryIndex(newIndex);
        setSelectedFormulaId(null);

        const newStrokes = actions.filter(a => a.type === 'stroke').map(a => a.data);
        const newFormulas = actions.filter(a => a.type === 'formula').map(a => a.data);

        updateAttributes({ strokes: newStrokes, formulas: newFormulas });
    }, [historyIndex, history, updateAttributes, isReadOnly]);

    const clearCanvas = useCallback(() => {
        if (isReadOnly) return;
        setHistory(prev => {
            const newHistory = prev.slice(0, historyIndex + 1);
            newHistory.push([]);
            return newHistory;
        });
        setHistoryIndex(prev => prev + 1);
        setSelectedFormulaId(null);
        updateAttributes({ strokes: [], formulas: [] });
    }, [historyIndex, updateAttributes, isReadOnly]);

    const undoLastStroke = useCallback(() => {
        if (isReadOnly) return;
        const currentActions = history[historyIndex] || [];
        if (currentActions.length === 0) return;

        const newActions = currentActions.slice(0, -1);

        setHistory(prev => {
            const newHistory = prev.slice(0, historyIndex + 1);
            newHistory.push(newActions);
            return newHistory;
        });
        setHistoryIndex(prev => prev + 1);
        setSelectedFormulaId(null);

        const newStrokes = newActions.filter(a => a.type === 'stroke').map(a => a.data);
        const newFormulas = newActions.filter(a => a.type === 'formula').map(a => a.data);

        updateAttributes({ strokes: newStrokes, formulas: newFormulas });
    }, [history, historyIndex, updateAttributes, isReadOnly]);

    const downloadImage = async () => {
        const wrapper = containerRef.current?.querySelector('.canvas-wrapper');
        if (!wrapper) return;

        try {
            const canvas = await html2canvas(wrapper, {
                backgroundColor: backgroundColor || '#ffffff',
                scale: 2,
                useCORS: true,
                allowTaint: true,
                logging: false,
            });

            const link = document.createElement('a');
            link.download = `drawing-${Date.now()}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        } catch (error) {
            console.error('Error generando imagen:', error);
            alert('Error al generar la imagen');
        }
    };

    const toggleExpand = () => {
        const newExpanded = !isExpanded;
        setIsExpanded(newExpanded);
        setShowColorPicker(false);
        setShowSizePicker(false);
        setShowFormulaInput(false);
        setSelectedFormulaId(null);
        setSelectMode(false);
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
                    setEditingFormula(null);
                }
                setSelectedFormulaId(null);
                setSelectMode(false);
            }
        };
        document.addEventListener('keydown', handleEscape);
        return () => document.removeEventListener('keydown', handleEscape);
    }, [isExpanded, formulaPlacementMode, showFormulaInput, cancelFormulaPlacement]);

    useEffect(() => {
        const handleKeyDown = (e) => {
            if ((e.key === 'Delete' || e.key === 'Backspace') && selectedFormulaId && !showFormulaInput) {
                if (isReadOnly) return;
                e.preventDefault();
                deleteSelectedFormula();
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [selectedFormulaId, deleteSelectedFormula, showFormulaInput, isReadOnly]);

    const currentActions = history[historyIndex] || [];
    const currentFormulas = currentActions.filter(a => a.type === 'formula').map(a => a.data);

    return (
        <NodeViewWrapper className={`drawing-node-wrapper ${selected ? 'selected' : ''}`}>
            {isExpanded && (
                <div className="drawing-expanded-overlay" onClick={() => setIsExpanded(false)} />
            )}

            {showFormulaInput && !isReadOnly && createPortal(
                <div className="formula-input-overlay">
                    <FormulaInput
                        initialValue={editingFormula?.formula || ''}
                        onInsert={editingFormula ? handleFormulaUpdate : handleFormulaInsert}
                        onClose={() => {
                            setShowFormulaInput(false);
                            setEditingFormula(null);
                        }}
                    />
                </div>,
                document.body
            )}

            {formulaPlacementMode && !isReadOnly && (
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
                {!isReadOnly && (
                    <div className="drawing-toolbar">
                        <div className="toolbar-left">
                            <div className="drag-handle" data-drag-handle title="Arrastrar">
                                <GripVertical size={16} />
                            </div>

                            <button
                                className={`tool-btn ${selectMode ? 'active' : ''}`}
                                onClick={() => {
                                    setSelectMode(!selectMode);
                                    setSelectedFormulaId(null);
                                    setTool('pen');
                                    cancelFormulaPlacement();
                                }}
                                title={selectMode ? 'Modo selección: ON' : 'Modo selección'}
                            >
                                <MousePointer2 size={16} />
                            </button>

                            <button
                                className={`tool-btn ${tool === 'pen' && !selectMode ? 'active' : ''}`}
                                onClick={() => {
                                    setTool('pen');
                                    setSelectMode(false);
                                    setSelectedFormulaId(null);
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
                                    setSelectMode(false);
                                    setSelectedFormulaId(null);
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
                                disabled={currentActions.length === 0}
                                title="Eliminar último elemento"
                            >
                                <Minus size={16} />
                            </button>

                            <button
                                className={`tool-btn ${selectedFormulaId ? 'active' : ''}`}
                                onClick={editSelectedFormula}
                                disabled={!selectedFormulaId}
                                title="Editar fórmula seleccionada"
                            >
                                <PencilLine size={16} />
                            </button>

                            <button
                                className={`tool-btn danger ${selectedFormulaId ? 'active' : ''}`}
                                onClick={deleteSelectedFormula}
                                disabled={!selectedFormulaId}
                                title="Eliminar fórmula seleccionada (Supr)"
                            >
                                <X size={16} />
                            </button>

                            <button
                                className="tool-btn danger"
                                onClick={clearCanvas}
                                disabled={currentActions.length === 0}
                                title="Limpiar todo"
                            >
                                <Paintbrush size={16} />
                            </button>

                            <div className="toolbar-divider"></div>

                            <button
                                className={`tool-btn ${showFormulaInput || formulaPlacementMode ? 'active' : ''}`}
                                onClick={() => {
                                    if (formulaPlacementMode) {
                                        cancelFormulaPlacement();
                                    } else {
                                        setShowFormulaInput(!showFormulaInput);
                                        setSelectMode(false);
                                        setSelectedFormulaId(null);
                                        setShowColorPicker(false);
                                        setShowSizePicker(false);
                                    }
                                }}
                                title="Insertar fórmula matemática"
                            >
                                <Sigma size={16} />
                            </button>

                            {/*<button
                                className={`tool-btn ${shapeImprovementEnabled ? 'active' : ''}`}
                                onClick={() => setShapeImprovementEnabled(!shapeImprovementEnabled)}
                                title={shapeImprovementEnabled ? 'Mejora de figuras: ON' : 'Mejora de figuras: OFF'}
                            >
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <polygon points="12 2 2 7 12 12 22 7 12 2" />
                                    <polyline points="2 17 12 22 22 17" />
                                    <polyline points="2 12 12 17 22 12" />
                                </svg>
                            </button>

                            <button
                                className={`tool-btn ${smoothingEnabled ? 'active' : ''}`}
                                onClick={() => setSmoothingEnabled(!smoothingEnabled)}
                                title={smoothingEnabled ? 'Suavizado: ON' : 'Suavizado: OFF'}
                            >
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M3 12c0-4.97 4.03-9 9-9s9 4.03 9 9-4.03 9-9 9" />
                                    <path d="M12 3c4.97 0 9 4.03 9 9" strokeDasharray="2 2" />
                                </svg>
                            </button>

                            {lastStrokeCharacteristics && (
                                <span className="shape-indicator" style={{
                                    fontSize: '11px',
                                    color: '#666',
                                    marginLeft: '4px',
                                }}>
                                    {lastStrokeCharacteristics.isClosed ? 'Cerrado' : 'Abierto'} ·
                                    Rectilineidad: {Math.round(lastStrokeCharacteristics.straightness * 100)}%
                                </span>
                            )*/}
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
                                <Trash2 size={16} />
                            </button>
                        </div>
                    </div>
                )}

                {isReadOnly && (
                    <div className="drawing-toolbar read-only">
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
                        </div>
                    </div>
                )}

                {selectMode && !isReadOnly && (
                    <div className="mode-indicator">
                        <span>Modo selección</span>
                        {selectedFormulaId ? (
                            <span className="mode-hint">· Click para arrastrar · Doble click para editar · Supr para eliminar</span>
                        ) : (
                            <span className="mode-hint">· Click en una fórmula para seleccionar</span>
                        )}
                    </div>
                )}

                <div
                    className="canvas-wrapper"
                    style={{ position: 'relative', cursor: isReadOnly ? 'default' : (formulaPlacementMode ? 'copy' : (tool === 'eraser' ? 'cell' : 'crosshair')) }}
                    onMouseDown={isReadOnly ? undefined : handleWrapperMouseDown}
                    onMouseMove={isReadOnly ? undefined : handleWrapperMouseMove}
                    onMouseUp={isReadOnly ? undefined : handleWrapperMouseUp}
                    onMouseLeave={isReadOnly ? undefined : handleWrapperMouseUp}
                    onTouchStart={isReadOnly ? undefined : handleWrapperMouseDown}
                    onTouchMove={isReadOnly ? undefined : handleWrapperMouseMove}
                    onTouchEnd={isReadOnly ? undefined : handleWrapperMouseUp}
                >
                    <canvas
                        ref={canvasRef}
                        width={canvasWidth}
                        height={canvasHeight}
                        className="drawing-canvas"
                        style={{
                            width: canvasWidth,
                            height: canvasHeight,
                        }}
                    />

                    {currentFormulas.map((formula) => (
                        <div
                            key={formula.id}
                            ref={el => {
                                if (el) formulaRefs.current.set(formula.id, el);
                            }}
                            className={`canvas-formula ${selectedFormulaId === formula.id ? 'selected' : ''}`}
                            style={{
                                position: 'absolute',
                                left: formula.x,
                                top: formula.y,
                                color: formula.color || '#000000',
                                fontSize: `${formula.fontSize || 24}px`,
                                pointerEvents: 'none',
                                userSelect: 'none',
                                zIndex: 10,
                            }}
                            onDoubleClick={isReadOnly ? undefined : (e) => {
                                if (selectMode) {
                                    e.stopPropagation();
                                    setSelectedFormulaId(formula.id);
                                    editSelectedFormula();
                                }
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
                    <span>
                        {currentActions.filter(a => a.type === 'stroke').length} trazos · {' '}
                        {currentActions.filter(a => a.type === 'formula').length} fórmulas
                    </span>
                    <span>{canvasWidth} × {canvasHeight} px</span>
                </div>
            </div>
        </NodeViewWrapper>
    );
}