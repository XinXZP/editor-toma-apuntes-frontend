import React, { useRef, useState, useCallback, useEffect } from 'react';
import { NodeViewWrapper } from '@tiptap/react';
import { Excalidraw, exportToBlob } from '@excalidraw/excalidraw';
import {
    Pencil, Eraser, Trash2, Download, Maximize2, Minimize2,
    Palette, Minus, X, GripVertical, Undo2, Redo2, Sigma,
    MousePointer2, PencilLine, Paintbrush, Square, Circle,
    Type, Image as ImageIcon
} from 'lucide-react';
import FormulaInput from './FormulaInput';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import './ExcalidrawComponent.css';
import './DrawingComponent.css'

const COLORS = [
    '#000000', '#ef4444', '#f97316', '#eab308',
    '#22c55e', '#3b82f6', '#a855f7', '#ec4899',
    '#6b7280', '#ffffff'
];

const BRUSH_SIZES = [1, 2, 4, 6, 8, 12];

const DEFAULT_WIDTH = 730;
const DEFAULT_HEIGHT = 400;
const EXPANDED_WIDTH = 1100;
const EXPANDED_HEIGHT = 700;

// Mapeo de herramientas de tu UI a herramientas de Excalidraw
const TOOL_MAP = {
    selection: 'selection',
    rectangle: 'rectangle',
    diamond: 'diamond',
    ellipse: 'ellipse',
    arrow: 'arrow',
    line: 'line',
    freedraw: 'freedraw',
    text: 'text',
    image: 'image',
    eraser: 'eraser',
};

export default function ExcalidrawComponent(props) {
    const { node, updateAttributes, deleteNode, selected } = props;

    const excalidrawRef = useRef(null);
    const containerRef = useRef(null);
    const formulaRefs = useRef(new Map());

    const [isExpanded, setIsExpanded] = useState(false);
    const [activeTool, setActiveTool] = useState('freedraw');
    const [color, setColor] = useState('#000000');
    const [brushSize, setBrushSize] = useState(2);
    const [showColorPicker, setShowColorPicker] = useState(false);
    const [showSizePicker, setShowSizePicker] = useState(false);
    const [shapeRecognitionEnabled, setShapeRecognitionEnabled] = useState(true);

    // Fórmulas
    const [showFormulaInput, setShowFormulaInput] = useState(false);
    const [formulaPlacementMode, setFormulaPlacementMode] = useState(false);
    const [pendingFormula, setPendingFormula] = useState(null);
    const [editingFormula, setEditingFormula] = useState(null);
    const [selectMode, setSelectMode] = useState(false);
    const [selectedFormulaId, setSelectedFormulaId] = useState(null);
    const [isDraggingFormula, setIsDraggingFormula] = useState(false);
    const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

    const {
        elements = [],
        appState = {},
        formulas = [],
        width = DEFAULT_WIDTH,
        height = DEFAULT_HEIGHT,
        expandedWidth = EXPANDED_WIDTH,
        expandedHeight = EXPANDED_HEIGHT,
        backgroundColor = '#ffffff',
    } = node.attrs;

    // Dimensiones
    const canvasWidth = isExpanded
        ? Math.min(window.innerWidth - 100, 1400, expandedWidth)
        : Math.min(width, DEFAULT_WIDTH);

    const canvasHeight = isExpanded
        ? Math.min(window.innerHeight - 300, 900, expandedHeight)
        : Math.min(height, DEFAULT_HEIGHT);

    // ========== CONTROL DE HERRAMIENTAS EXCALIDRAW ==========
    const setExcalidrawTool = useCallback((tool) => {
        if (!excalidrawRef.current) return;

        const excalidrawApi = excalidrawRef.current;
        const currentAppState = excalidrawApi.getAppState();

        excalidrawApi.updateScene({
            appState: {
                ...currentAppState,
                activeTool: {
                    type: TOOL_MAP[tool] || tool,
                    customType: null,
                    locked: false,
                    lastActiveToolBeforeEraser: currentAppState.activeTool,
                },
                currentItemStrokeColor: color,
                currentItemStrokeWidth: brushSize,
            },
        });
    }, [color, brushSize]);

    // Sincronizar herramienta cuando cambia
    useEffect(() => {
        setExcalidrawTool(activeTool);
    }, [activeTool, setExcalidrawTool]);

    // Sincronizar color y tamaño cuando cambian
    useEffect(() => {
        if (!excalidrawRef.current) return;

        excalidrawRef.current.updateScene({
            appState: {
                ...excalidrawRef.current.getAppState(),
                currentItemStrokeColor: color,
                currentItemStrokeWidth: brushSize,
            },
        });
    }, [color, brushSize]);

    // ========== CALLBACKS DE EXCALIDRAW ==========
    const onChange = useCallback((newElements, newAppState) => {
        // Debounce para no saturar
        const timeoutId = setTimeout(() => {
            updateAttributes({
                elements: newElements,
                appState: {
                    viewBackgroundColor: newAppState.viewBackgroundColor,
                    theme: newAppState.theme,
                    zoom: newAppState.zoom,
                    scrollX: newAppState.scrollX,
                    scrollY: newAppState.scrollY,
                },
            });
        }, 300);

        return () => clearTimeout(timeoutId);
    }, [updateAttributes]);

    const onPointerUpdate = useCallback((payload) => {
        // Detectar clicks en el canvas para colocar fórmulas
        if (formulaPlacementMode && payload.button === 'down') {
            const { x, y } = payload.pointer;

            const newFormula = {
                id: Date.now(),
                x: x,
                y: y,
                formula: pendingFormula,
                color: color,
                fontSize: 24,
            };

            updateAttributes({
                formulas: [...formulas, newFormula],
            });

            setFormulaPlacementMode(false);
            setPendingFormula(null);
            setShowFormulaInput(false);
        }
    }, [formulaPlacementMode, pendingFormula, color, formulas, updateAttributes]);

    // ========== EXPORTAR IMAGEN ==========
    const downloadImage = useCallback(async () => {
        if (!excalidrawRef.current) return;

        try {
            const blob = await exportToBlob({
                elements: excalidrawRef.current.getSceneElements(),
                appState: {
                    ...excalidrawRef.current.getAppState(),
                    exportWithDarkMode: false,
                    exportBackground: true,
                    viewBackgroundColor: backgroundColor,
                },
                files: excalidrawRef.current.getFiles(),
                mimeType: 'image/png',
            });

            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.download = `drawing-${Date.now()}.png`;
            link.href = url;
            link.click();
            URL.revokeObjectURL(url);
        } catch (error) {
            console.error('Error exportando:', error);
            alert('Error al generar la imagen');
        }
    }, [backgroundColor]);

    // ========== HISTORIAL (UNDO/REDO) ==========
    const handleUndo = useCallback(() => {
        if (!excalidrawRef.current) return;
        excalidrawRef.current.undo();
    }, []);

    const handleRedo = useCallback(() => {
        if (!excalidrawRef.current) return;
        excalidrawRef.current.redo();
    }, []);

    const clearCanvas = useCallback(() => {
        if (!excalidrawRef.current) return;

        if (window.confirm('¿Estás seguro de que quieres borrar todo el dibujo?')) {
            excalidrawRef.current.updateScene({
                elements: [],
            });
            updateAttributes({ formulas: [] });
        }
    }, [updateAttributes]);

    // ========== FÓRMULAS (igual que en DrawingComponent) ==========
    const getFormulaAtPosition = useCallback((clientX, clientY) => {
        const wrapper = containerRef.current?.querySelector('.excalidraw-wrapper-inner');
        if (!wrapper) return null;

        for (let i = formulas.length - 1; i >= 0; i--) {
            const formula = formulas[i];
            const el = formulaRefs.current.get(formula.id);

            if (el) {
                const rect = el.getBoundingClientRect();
                const tolerance = 10;

                if (
                    clientX >= rect.left - tolerance &&
                    clientX <= rect.right + tolerance &&
                    clientY >= rect.top - tolerance &&
                    clientY <= rect.bottom + tolerance
                ) {
                    return formula;
                }
            }
        }
        return null;
    }, [formulas]);

    const handleWrapperMouseDown = useCallback((e) => {
        if (formulaPlacementMode) {
            e.stopPropagation();
            return; // Excalidraw maneja el click via onPointerUpdate
        }

        const clickedFormula = getFormulaAtPosition(e.clientX, e.clientY);

        if (clickedFormula && selectMode) {
            e.preventDefault();
            e.stopPropagation();
            setSelectedFormulaId(clickedFormula.id);
            setIsDraggingFormula(true);
            setDragOffset({
                x: e.clientX,
                y: e.clientY,
            });
            return;
        }

        if (!selectMode) {
            setSelectedFormulaId(null);
        } else {
            setSelectedFormulaId(null);
        }
    }, [formulaPlacementMode, selectMode, getFormulaAtPosition]);

    const handleWrapperMouseMove = useCallback((e) => {
        if (!isDraggingFormula || !selectedFormulaId) return;

        const dx = e.clientX - dragOffset.x;
        const dy = e.clientY - dragOffset.y;

        updateAttributes({
            formulas: formulas.map(f =>
                f.id === selectedFormulaId
                    ? { ...f, x: f.x + dx, y: f.y + dy }
                    : f
            ),
        });

        setDragOffset({ x: e.clientX, y: e.clientY });
    }, [isDraggingFormula, selectedFormulaId, dragOffset, formulas, updateAttributes]);

    const handleWrapperMouseUp = useCallback(() => {
        setIsDraggingFormula(false);
    }, []);

    const handleFormulaInsert = useCallback((latex) => {
        setPendingFormula(latex);
        setShowFormulaInput(false);
        setFormulaPlacementMode(true);
        setSelectMode(false);
        setSelectedFormulaId(null);
    }, []);

    const handleFormulaUpdate = useCallback((latex) => {
        if (!editingFormula) return;

        updateAttributes({
            formulas: formulas.map(f =>
                f.id === editingFormula.id ? { ...f, formula: latex } : f
            ),
        });

        setEditingFormula(null);
        setShowFormulaInput(false);
        setSelectedFormulaId(null);
    }, [editingFormula, formulas, updateAttributes]);

    const editSelectedFormula = useCallback(() => {
        if (!selectedFormulaId) return;
        const formula = formulas.find(f => f.id === selectedFormulaId);
        if (formula) {
            setEditingFormula(formula);
            setShowFormulaInput(true);
        }
    }, [selectedFormulaId, formulas]);

    const deleteSelectedFormula = useCallback(() => {
        if (!selectedFormulaId) return;
        updateAttributes({
            formulas: formulas.filter(f => f.id !== selectedFormulaId),
        });
        setSelectedFormulaId(null);
    }, [selectedFormulaId, formulas, updateAttributes]);

    const cancelFormulaPlacement = useCallback(() => {
        setFormulaPlacementMode(false);
        setPendingFormula(null);
        setShowFormulaInput(false);
    }, []);

    // ========== MIGRACIÓN DESDE DIBUJOS ANTIGUOS ==========
    useEffect(() => {
        if (node.attrs.strokes && node.attrs.strokes.length > 0 && elements.length === 0) {
            // Convertir strokes a elementos Excalidraw
            const convertedElements = node.attrs.strokes.map((stroke, index) => ({
                id: `migrated-${index}`,
                type: 'freedraw',
                x: Math.min(...stroke.points.map(p => p.x)),
                y: Math.min(...stroke.points.map(p => p.y)),
                width: Math.max(...stroke.points.map(p => p.x)) - Math.min(...stroke.points.map(p => p.x)) || 1,
                height: Math.max(...stroke.points.map(p => p.y)) - Math.min(...stroke.points.map(p => p.y)) || 1,
                angle: 0,
                strokeColor: stroke.tool === 'eraser' ? '#ffffff' : stroke.color,
                backgroundColor: 'transparent',
                fillStyle: 'hachure',
                strokeWidth: stroke.width,
                strokeStyle: 'solid',
                roughness: 1,
                opacity: 100,
                groupIds: [],
                frameId: null,
                roundness: null,
                seed: Date.now() + index,
                version: 1,
                versionNonce: Date.now(),
                isDeleted: false,
                boundElements: null,
                updated: Date.now(),
                link: null,
                locked: false,
                points: stroke.points.map((p) => [
                    p.x - Math.min(...stroke.points.map(pt => pt.x)),
                    p.y - Math.min(...stroke.points.map(pt => pt.y))
                ]),
                pressures: stroke.points.map(() => 0.5),
                simulatePressure: true,
            }));

            excalidrawRef.current?.updateScene({
                elements: convertedElements,
            });

            updateAttributes({
                strokes: [],
            });
        }
    }, [node.attrs.strokes, elements, updateAttributes]);

    // ========== EVENTOS GLOBALES ==========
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
                if (isExpanded) setIsExpanded(false);
                if (formulaPlacementMode) cancelFormulaPlacement();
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
                e.preventDefault();
                deleteSelectedFormula();
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [selectedFormulaId, deleteSelectedFormula, showFormulaInput]);

    // ========== RENDER ==========
    return (
        <NodeViewWrapper className={`drawing-node-wrapper ${selected ? 'selected' : ''}`}>
            {isExpanded && (
                <div className="drawing-expanded-overlay" onClick={() => setIsExpanded(false)} />
            )}

            {/* Modal de fórmulas */}
            {showFormulaInput && (
                <div className="formula-input-overlay">
                    <FormulaInput
                        initialValue={editingFormula?.formula || ''}
                        onInsert={editingFormula ? handleFormulaUpdate : handleFormulaInsert}
                        onClose={() => {
                            setShowFormulaInput(false);
                            setEditingFormula(null);
                        }}
                    />
                </div>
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
                {/* Toolbar personalizada (igual que DrawingComponent) */}
                <div className="drawing-toolbar">
                    <div className="toolbar-left">
                        <div className="drag-handle" data-drag-handle title="Arrastrar">
                            <GripVertical size={16} />
                        </div>

                        {/* Modo selección */}
                        <button
                            className={`tool-btn ${selectMode ? 'active' : ''}`}
                            onClick={() => {
                                setSelectMode(!selectMode);
                                setActiveTool('selection');
                                setSelectedFormulaId(null);
                                cancelFormulaPlacement();
                            }}
                            title="Modo selección"
                        >
                            <MousePointer2 size={16} />
                        </button>

                        {/* Lápiz / Freedraw */}
                        <button
                            className={`tool-btn ${activeTool === 'freedraw' && !selectMode ? 'active' : ''}`}
                            onClick={() => {
                                setActiveTool('freedraw');
                                setSelectMode(false);
                                setSelectedFormulaId(null);
                                cancelFormulaPlacement();
                            }}
                            title="Lápiz"
                        >
                            <Pencil size={16} />
                        </button>

                        {/* Borrador */}
                        <button
                            className={`tool-btn ${activeTool === 'eraser' ? 'active' : ''}`}
                            onClick={() => {
                                setActiveTool('eraser');
                                setSelectMode(false);
                                setSelectedFormulaId(null);
                                cancelFormulaPlacement();
                            }}
                            title="Borrador"
                        >
                            <Eraser size={16} />
                        </button>

                        {/* Rectángulo */}
                        <button
                            className={`tool-btn ${activeTool === 'rectangle' ? 'active' : ''}`}
                            onClick={() => {
                                setActiveTool('rectangle');
                                setSelectMode(false);
                                setSelectedFormulaId(null);
                                cancelFormulaPlacement();
                            }}
                            title="Rectángulo"
                        >
                            <Square size={16} />
                        </button>

                        {/* Círculo */}
                        <button
                            className={`tool-btn ${activeTool === 'ellipse' ? 'active' : ''}`}
                            onClick={() => {
                                setActiveTool('ellipse');
                                setSelectMode(false);
                                setSelectedFormulaId(null);
                                cancelFormulaPlacement();
                            }}
                            title="Círculo"
                        >
                            <Circle size={16} />
                        </button>

                        {/* Línea */}
                        <button
                            className={`tool-btn ${activeTool === 'line' ? 'active' : ''}`}
                            onClick={() => {
                                setActiveTool('line');
                                setSelectMode(false);
                                setSelectedFormulaId(null);
                                cancelFormulaPlacement();
                            }}
                            title="Línea"
                        >
                            <Minus size={16} />
                        </button>

                        <div className="toolbar-divider"></div>

                        {/* Color Picker */}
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
                                                setActiveTool(activeTool === 'eraser' ? 'freedraw' : activeTool);
                                                setShowColorPicker(false);
                                            }}
                                        />
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Size Picker */}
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
                                        width: Math.min(brushSize * 3, 20),
                                        height: Math.min(brushSize * 3, 20),
                                        borderRadius: '50%',
                                        backgroundColor: activeTool === 'eraser' ? '#ccc' : color,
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
                                                    width: size * 3,
                                                    height: size * 3,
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

                        {/* Undo/Redo */}
                        <button className="tool-btn" onClick={handleUndo} title="Deshacer">
                            <Undo2 size={16} />
                        </button>
                        <button className="tool-btn" onClick={handleRedo} title="Rehacer">
                            <Redo2 size={16} />
                        </button>

                        <div className="toolbar-divider"></div>

                        {/* Fórmulas */}
                        <button
                            className={`tool-btn ${showFormulaInput || formulaPlacementMode ? 'active' : ''}`}
                            onClick={() => {
                                if (formulaPlacementMode) {
                                    cancelFormulaPlacement();
                                } else {
                                    setShowFormulaInput(true);
                                    setSelectMode(false);
                                    setSelectedFormulaId(null);
                                }
                            }}
                            title="Insertar fórmula"
                        >
                            <Sigma size={16} />
                        </button>

                        {/* Editar fórmula seleccionada */}
                        <button
                            className={`tool-btn ${selectedFormulaId ? 'active' : ''}`}
                            onClick={editSelectedFormula}
                            disabled={!selectedFormulaId}
                            title="Editar fórmula"
                        >
                            <PencilLine size={16} />
                        </button>

                        {/* Eliminar fórmula */}
                        <button
                            className={`tool-btn danger ${selectedFormulaId ? 'active' : ''}`}
                            onClick={deleteSelectedFormula}
                            disabled={!selectedFormulaId}
                            title="Eliminar fórmula"
                        >
                            <X size={16} />
                        </button>

                        {/* Limpiar todo */}
                        <button
                            className="tool-btn danger"
                            onClick={clearCanvas}
                            title="Limpiar todo"
                        >
                            <Paintbrush size={16} />
                        </button>

                        <div className="toolbar-divider"></div>

                        {/* Reconocimiento de formas */}
                        <button
                            className={`tool-btn ${shapeRecognitionEnabled ? 'active' : ''}`}
                            onClick={() => setShapeRecognitionEnabled(!shapeRecognitionEnabled)}
                            title="Reconocimiento de formas"
                        >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <polygon points="12 2 2 7 12 12 22 7 12 2" />
                                <polyline points="2 17 12 22 22 17" />
                                <polyline points="2 12 12 17 22 12" />
                            </svg>
                        </button>
                    </div>

                    <div className="toolbar-right">
                        <button
                            className="tool-btn"
                            onClick={() => setIsExpanded(!isExpanded)}
                            title={isExpanded ? 'Contraer' : 'Expandir'}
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

                {/* Indicador de modo */}
                {selectMode && (
                    <div className="mode-indicator">
                        <span>Modo selección</span>
                        {selectedFormulaId ? (
                            <span className="mode-hint">· Arrastrar para mover · Doble click para editar · Supr para eliminar</span>
                        ) : (
                            <span className="mode-hint">· Click en una fórmula para seleccionar</span>
                        )}
                    </div>
                )}

                {/* Canvas de Excalidraw con overlays de fórmulas */}
                <div
                    className="canvas-wrapper"
                    style={{ position: 'relative', cursor: formulaPlacementMode ? 'copy' : 'default' }}
                    onMouseDown={handleWrapperMouseDown}
                    onMouseMove={handleWrapperMouseMove}
                    onMouseUp={handleWrapperMouseUp}
                >
                    <div
                        className="excalidraw-wrapper-inner"
                        style={{ width: canvasWidth, height: canvasHeight }}
                    >
                        <Excalidraw
                            ref={excalidrawRef}
                            initialData={{
                                elements: elements,
                                appState: {
                                    ...appState,
                                    viewBackgroundColor: backgroundColor,
                                    theme: 'light',
                                    activeTool: { type: 'freedraw', customType: null, locked: false },
                                    currentItemStrokeColor: color,
                                    currentItemStrokeWidth: brushSize,
                                    width: canvasWidth,
                                    height: canvasHeight,
                                },
                            }}
                            onChange={onChange}
                            onPointerUpdate={onPointerUpdate}
                            theme="light"
                            width={canvasWidth}
                            height={canvasHeight}
                            UIOptions={{
                                canvasActions: {
                                    changeViewBackgroundColor: false,
                                    clearCanvas: false,
                                    export: false,
                                    loadScene: false,
                                    saveToActiveFile: false,
                                    saveAsImage: false,
                                    toggleTheme: false,
                                },
                                tools: { image: false },
                            }}
                            detectScroll={false}
                            handleKeyboardGlobally={false}
                        />
                    </div>

                    {/* Overlays de fórmulas matemáticas */}
                    {formulas.map((formula) => (
                        <div
                            key={formula.id}
                            ref={el => { if (el) formulaRefs.current.set(formula.id, el); }}
                            className={`canvas-formula ${selectedFormulaId === formula.id ? 'selected' : ''}`}
                            style={{
                                position: 'absolute',
                                left: formula.x,
                                top: formula.y,
                                color: formula.color || '#000000',
                                fontSize: `${formula.fontSize || 24}px`,
                                pointerEvents: selectMode ? 'auto' : 'none',
                                userSelect: 'none',
                                zIndex: 100,
                                cursor: selectMode ? 'move' : 'default',
                            }}
                            onDoubleClick={(e) => {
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

                {/* Footer */}
                <div className="drawing-footer">
                    <span>{elements.length} elementos · {formulas.length} fórmulas</span>
                    <span>{canvasWidth} × {canvasHeight} px</span>
                </div>
            </div>
        </NodeViewWrapper>
    );
}