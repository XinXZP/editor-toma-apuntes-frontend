import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import MathDrawingComponent from '../components/MathDrawingComponent';

export const MathDrawingNode = Node.create({
    name: 'mathDrawing',

    group: 'block',

    atom: true,

    selectable: true,

    draggable: true,

    addAttributes() {
        return {
            mode: {
                default: '2d', // '2d' | '3d'
            },
            // 2D: figuras geométricas
            shapes: {
                default: [],
                parseHTML: (el) => {
                    try {
                        const data = el.getAttribute('data-shapes');
                        return data ? JSON.parse(decodeURIComponent(data)) : [];
                    } catch { return []; }
                },
                renderHTML: (attrs) => ({
                    'data-shapes': encodeURIComponent(JSON.stringify(attrs.shapes || [])),
                }),
            },
            // 3D: objetos (vectores, planos, etc.)
            objects3D: {
                default: [],
                parseHTML: (el) => {
                    try {
                        const data = el.getAttribute('data-objects-3d');
                        return data ? JSON.parse(decodeURIComponent(data)) : [];
                    } catch { return []; }
                },
                renderHTML: (attrs) => ({
                    'data-objects-3d': encodeURIComponent(JSON.stringify(attrs.objects3D || [])),
                }),
            },
            width: {
                default: 730,
                parseHTML: (el) => parseInt(el.getAttribute('data-width')) || 730,
                renderHTML: (attrs) => ({ 'data-width': attrs.width }),
            },
            height: {
                default: 500,
                parseHTML: (el) => parseInt(el.getAttribute('data-height')) || 500,
                renderHTML: (attrs) => ({ 'data-height': attrs.height }),
            },
            backgroundColor: {
                default: '#ffffff',
                parseHTML: (el) => el.getAttribute('data-bg') || '#ffffff',
                renderHTML: (attrs) => ({ 'data-bg': attrs.backgroundColor }),
            },
        };
    },

    parseHTML() {
        return [{ tag: 'div[data-type="math-drawing"]' }];
    },

    renderHTML({ HTMLAttributes }) {
        return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'math-drawing' })];
    },

    addNodeView() {
        return ReactNodeViewRenderer(MathDrawingComponent, { as: 'div' });
    },

    addCommands() {
        return {
            setMathDrawing: (attrs = {}) => ({ commands }) => {
                return commands.insertContent({
                    type: this.name,
                    attrs: {
                        mode: '2d',
                        shapes: [],
                        objects3D: [],
                        width: 730,
                        height: 500,
                        backgroundColor: '#ffffff',
                        ...attrs,
                    },
                });
            },
        };
    },
});

export default MathDrawingNode;