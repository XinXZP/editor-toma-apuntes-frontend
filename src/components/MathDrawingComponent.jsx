import React, { useState, Suspense } from 'react';
import { NodeViewWrapper } from '@tiptap/react';
import {
    Shapes, Box, FunctionSquare,
    Download, X, GripVertical, Undo2, Redo2,
} from 'lucide-react';
import Drawing2D from './Drawing2D';
import Drawing3D from './Drawing3D';
import FormulaInput from './FormulaInput';

import './MathDrawing.css';

const COLORS = ['#000000', '#ef4444', '#22c55e', '#3b82f6', '#a855f7', '#f97316', '#eab308', '#ec4899'];

export default function MathDrawingComponent(props) {
    const { node, updateAttributes, deleteNode, selected } = props;
    const { mode, shapes, objects3D, width, height, backgroundColor } = node.attrs;

    const [activeMode, setActiveMode] = useState(mode);
    const [showFormulaInput, setShowFormulaInput] = useState(false);
    const [history, setHistory] = useState([{ shapes: shapes || [], objects3D: objects3D || [] }]);
    const [historyIndex, setHistoryIndex] = useState(0);

    const switchMode = (newMode) => {
        setActiveMode(newMode);
        updateAttributes({ mode: newMode });
    };

    const handleUndo = () => {
        if (historyIndex <= 0) return;
        const newIndex = historyIndex - 1;
        setHistoryIndex(newIndex);
        updateAttributes({
            shapes: history[newIndex].shapes,
            objects3D: history[newIndex].objects3D,
        });
    };

    const handleRedo = () => {
        if (historyIndex >= history.length - 1) return;
        const newIndex = historyIndex + 1;
        setHistoryIndex(newIndex);
        updateAttributes({
            shapes: history[newIndex].shapes,
            objects3D: history[newIndex].objects3D,
        });
    };

    const addToHistory = (newShapes, newObjects3D) => {
        const newHistory = history.slice(0, historyIndex + 1);
        newHistory.push({ shapes: newShapes, objects3D: newObjects3D });
        setHistory(newHistory);
        setHistoryIndex(newHistory.length - 1);
    };

    return (
        <NodeViewWrapper className={`math-drawing-wrapper ${selected ? 'selected' : ''}`}>
            <div className="math-drawing-container" style={{ maxWidth: width }}>

                {/* Toolbar principal */}
                <div className="math-drawing-toolbar">
                    <div className="toolbar-left">
                        <div className="drag-handle" data-drag-handle>
                            <GripVertical size={16} />
                        </div>

                        {/* Selector 2D/3D */}
                        <div className="mode-selector">
                            <button
                                className={`mode-btn ${activeMode === '2d' ? 'active' : ''}`}
                                onClick={() => switchMode('2d')}
                                title="Dibujo 2D"
                            >
                                <Shapes size={16} />
                                <span>2D</span>
                            </button>
                            <button
                                className={`mode-btn ${activeMode === '3d' ? 'active' : ''}`}
                                onClick={() => switchMode('3d')}
                                title="Dibujo 3D"
                            >
                                <Box size={16} />
                                <span>3D</span>
                            </button>
                        </div>

                        <div className="toolbar-divider" />

                        {/* Fórmulas matemáticas */}
                        <button
                            className="tool-btn"
                            onClick={() => setShowFormulaInput(!showFormulaInput)}
                            title="Insertar fórmula"
                        >
                            <FunctionSquare size={16} />
                        </button>

                        <div className="toolbar-divider" />

                        <button className="tool-btn" onClick={handleUndo} disabled={historyIndex <= 0}>
                            <Undo2 size={16} />
                        </button>
                        <button className="tool-btn" onClick={handleRedo} disabled={historyIndex >= history.length - 1}>
                            <Redo2 size={16} />
                        </button>
                    </div>

                    <div className="toolbar-right">
                        <button className="tool-btn" onClick={() => {
                            const canvas = document.querySelector('.drawing-canvas-2d, .drawing-canvas-3d');
                            if (canvas) {
                                const link = document.createElement('a');
                                link.download = `math-drawing-${Date.now()}.png`;
                                link.href = canvas.toDataURL?.() || '';
                                link.click();
                            }
                        }}>
                            <Download size={16} />
                        </button>
                        <button className="tool-btn danger" onClick={deleteNode}>
                            <X size={16} />
                        </button>
                    </div>
                </div>

                {/* Input de fórmulas */}
                {showFormulaInput && (
                    <FormulaInput
                        mode={activeMode}
                        onInsert={(formula) => {
                            if (activeMode === '2d') {
                                const newShapes = [...shapes, { type: 'formula', formula, x: 100, y: 100 }];
                                addToHistory(newShapes, objects3D);
                                updateAttributes({ shapes: newShapes });
                            }
                            setShowFormulaInput(false);
                        }}
                        onClose={() => setShowFormulaInput(false)}
                    />
                )}

                {/* Canvas 2D o 3D */}
                <div className="math-drawing-canvas-wrapper">
                    {activeMode === '2d' ? (
                        <Drawing2D
                            shapes={shapes}
                            width={width}
                            height={height}
                            backgroundColor={backgroundColor}
                            onUpdate={(newShapes) => {
                                addToHistory(newShapes, objects3D);
                                updateAttributes({ shapes: newShapes });
                            }}
                        />
                    ) : (
                        <Suspense fallback={<div className="loading-3d">Cargando escena 3D...</div>}>
                            <Drawing3D
                                objects={objects3D}
                                width={width}
                                height={height}
                                onUpdate={(newObjects) => {
                                    addToHistory(shapes, newObjects);
                                    updateAttributes({ objects3D: newObjects });
                                }}
                            />
                        </Suspense>
                    )}
                </div>
            </div>
        </NodeViewWrapper>
    );
}