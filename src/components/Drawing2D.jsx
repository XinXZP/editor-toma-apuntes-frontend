import React, { useState, useRef } from 'react';
import { Stage, Layer, Rect, Circle, RegularPolygon, Line, Text, Transformer } from 'react-konva';
import { Square, Circle as CircleIcon, Triangle, Hexagon, Minus, Pencil, Move, Type } from 'lucide-react';
import 'katex/dist/katex.min.css';

const SHAPE_TYPES = [
    { id: 'rect', icon: Square, label: 'Rectángulo' },
    { id: 'circle', icon: CircleIcon, label: 'Círculo' },
    { id: 'triangle', icon: Triangle, label: 'Triángulo' },
    { id: 'polygon', icon: Hexagon, label: 'Polígono' },
    { id: 'line', icon: Minus, label: 'Línea' },
    { id: 'formula', icon: Type, label: 'Fórmula' },
];

export default function Drawing2D({ shapes, width, height, backgroundColor, onUpdate }) {
    const [selectedShape, setSelectedShape] = useState(null);
    const [tool, setTool] = useState('select'); // select | rect | circle | triangle | polygon | line | formula
    const [isDrawing, setIsDrawing] = useState(false);
    const [newShape, setNewShape] = useState(null);
    const stageRef = useRef(null);

    const handleMouseDown = (e) => {
        if (tool === 'select') return;

        const pos = e.target.getStage().getPointerPosition();
        setIsDrawing(true);

        const baseShape = {
            id: Date.now(),
            type: tool,
            x: pos.x,
            y: pos.y,
            fill: '#3b82f6',
            stroke: '#1d4ed8',
            strokeWidth: 2,
            draggable: true,
        };

        switch (tool) {
            case 'rect':
                setNewShape({ ...baseShape, width: 0, height: 0 });
                break;
            case 'circle':
                setNewShape({ ...baseShape, radius: 0 });
                break;
            case 'triangle':
                setNewShape({ ...baseShape, sides: 3, radius: 0 });
                break;
            case 'polygon':
                setNewShape({ ...baseShape, sides: 6, radius: 0 });
                break;
            case 'line':
                setNewShape({ ...baseShape, points: [pos.x, pos.y] });
                break;
        }
    };

    const handleMouseMove = (e) => {
        if (!isDrawing || !newShape) return;

        const pos = e.target.getStage().getPointerPosition();
        const dx = pos.x - newShape.x;
        const dy = pos.y - newShape.y;

        switch (newShape.type) {
            case 'rect':
                setNewShape({ ...newShape, width: Math.abs(dx), height: Math.abs(dy) });
                break;
            case 'circle':
                setNewShape({ ...newShape, radius: Math.sqrt(dx * dx + dy * dy) });
                break;
            case 'triangle':
            case 'polygon':
                setNewShape({ ...newShape, radius: Math.sqrt(dx * dx + dy * dy) });
                break;
            case 'line':
                setNewShape({ ...newShape, points: [newShape.x, newShape.y, pos.x, pos.y] });
                break;
        }
    };

    const handleMouseUp = () => {
        if (!isDrawing || !newShape) return;
        setIsDrawing(false);

        if ((newShape.width > 10 || newShape.radius > 10 || (newShape.points && newShape.points.length > 2))) {
            onUpdate([...shapes, newShape]);
        }
        setNewShape(null);
        setTool('select');
    };

    const handleShapeClick = (e, shape) => {
        e.cancelBubble = true;
        setSelectedShape(shape.id);
    };

    const handleDragEnd = (e, shape) => {
        const updated = shapes.map(s =>
            s.id === shape.id ? { ...s, x: e.target.x(), y: e.target.y() } : s
        );
        onUpdate(updated);
    };

    const deleteShape = (id) => {
        onUpdate(shapes.filter(s => s.id !== id));
        setSelectedShape(null);
    };

    const renderShape = (shape) => {
        const commonProps = {
            key: shape.id,
            onClick: (e) => handleShapeClick(e, shape),
            onDragEnd: (e) => handleDragEnd(e, shape),
            draggable: true,
        };

        switch (shape.type) {
            case 'rect':
                return <Rect {...commonProps} {...shape} />;
            case 'circle':
                return <Circle {...commonProps} {...shape} />;
            case 'triangle':
            case 'polygon':
                return <RegularPolygon {...commonProps} {...shape} sides={shape.sides || 3} />;
            case 'line':
                return <Line {...commonProps} points={shape.points} stroke={shape.stroke} strokeWidth={shape.strokeWidth} />;
            case 'formula':
                return (
                    <Text
                        {...commonProps}
                        x={shape.x}
                        y={shape.y}
                        text={shape.formula || 'f(x)'}
                        fontSize={20}
                        fill={shape.fill || '#000'}
                    />
                );
            default:
                return null;
        }
    };

    return (
        <div className="drawing-2d-container">
            {/* Sub-toolbar de figuras */}
            <div className="shapes-toolbar">
                <button
                    className={`shape-btn ${tool === 'select' ? 'active' : ''}`}
                    onClick={() => setTool('select')}
                    title="Seleccionar"
                >
                    <Move size={14} />
                </button>
                {SHAPE_TYPES.map(({ id, icon: Icon, label }) => (
                    <button
                        key={id}
                        className={`shape-btn ${tool === id ? 'active' : ''}`}
                        onClick={() => setTool(id)}
                        title={label}
                    >
                        <Icon size={14} />
                    </button>
                ))}
                <button
                    className="shape-btn danger"
                    onClick={() => selectedShape && deleteShape(selectedShape)}
                    disabled={!selectedShape}
                    title="Eliminar figura"
                >
                    <Minus size={14} />
                </button>
            </div>

            <Stage
                ref={stageRef}
                width={width}
                height={height}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                className="drawing-canvas-2d"
                style={{ backgroundColor }}
            >
                <Layer>
                    {shapes.map(renderShape)}
                    {newShape && renderShape(newShape)}

                    {selectedShape && (
                        <Transformer
                            ref={(tr) => {
                                if (tr) {
                                    const node = shapes.find(s => s.id === selectedShape);
                                    if (node) tr.nodes([node]);
                                }
                            }}
                        />
                    )}
                </Layer>
            </Stage>
        </div>
    );
}