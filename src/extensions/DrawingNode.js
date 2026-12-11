import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import DrawingComponent from '../components/DrawingComponent';

export const DrawingNode = Node.create({
    name: 'drawing',

    group: 'block',

    atom: true,

    selectable: true,

    draggable: true,

    addAttributes() {
        return {
            strokes: {
                default: [],
                parseHTML: (element) => {
                    try {
                        const data = element.getAttribute('data-strokes');
                        return data ? JSON.parse(decodeURIComponent(data)) : [];
                    } catch {
                        return [];
                    }
                },
                renderHTML: (attributes) => {
                    return {
                        'data-strokes': encodeURIComponent(JSON.stringify(attributes.strokes || [])),
                    };
                },
            },
            // ✅ NUEVO: Atributo para fórmulas matemáticas
            formulas: {
                default: [],
                parseHTML: (element) => {
                    try {
                        const data = element.getAttribute('data-formulas');
                        return data ? JSON.parse(decodeURIComponent(data)) : [];
                    } catch {
                        return [];
                    }
                },
                renderHTML: (attributes) => {
                    return {
                        'data-formulas': encodeURIComponent(JSON.stringify(attributes.formulas || [])),
                    };
                },
            },
            width: {
                default: 730,
                parseHTML: (element) => {
                    const val = element.getAttribute('data-width');
                    return val ? parseInt(val) : 730;
                },
                renderHTML: (attributes) => ({
                    'data-width': attributes.width,
                }),
            },
            height: {
                default: 400,
                parseHTML: (element) => {
                    const val = element.getAttribute('data-height');
                    return val ? parseInt(val) : 400;
                },
                renderHTML: (attributes) => ({
                    'data-height': attributes.height,
                }),
            },
            expandedWidth: {
                default: 1100,
                parseHTML: (element) => {
                    const val = element.getAttribute('data-expanded-width');
                    return val ? parseInt(val) : 1100;
                },
                renderHTML: (attributes) => ({
                    'data-expanded-width': attributes.expandedWidth,
                }),
            },
            expandedHeight: {
                default: 700,
                parseHTML: (element) => {
                    const val = element.getAttribute('data-expanded-height');
                    return val ? parseInt(val) : 700;
                },
                renderHTML: (attributes) => ({
                    'data-expanded-height': attributes.expandedHeight,
                }),
            },
            backgroundColor: {
                default: '#ffffff',
                parseHTML: (element) => element.getAttribute('data-bg') || '#ffffff',
                renderHTML: (attributes) => ({
                    'data-bg': attributes.backgroundColor,
                }),
            },
            // Botón "Figuras": reconocer rectángulos, triángulos y círculos dibujados a mano
            shapeRecognition: {
                default: false,
                parseHTML: (element) => element.getAttribute('data-shape-recognition') === 'true',
                renderHTML: (attributes) => ({
                    'data-shape-recognition': String(!!attributes.shapeRecognition),
                }),
            },
            isExpanded: {
                default: false,
                parseHTML: () => false,
                renderHTML: () => ({}),
            },
        };
    },

    parseHTML() {
        return [
            {
                tag: 'div[data-type="drawing"]',
            },
        ];
    },

    renderHTML({ HTMLAttributes }) {
        return [
            'div',
            mergeAttributes(HTMLAttributes, {
                'data-type': 'drawing',
            }),
        ];
    },

    addNodeView() {
        return ReactNodeViewRenderer(DrawingComponent, {
            as: 'div',
        });
    },

    addCommands() {
        return {
            setDrawing:
                (attrs = {}) =>
                    ({ commands }) => {
                        return commands.insertContent({
                            type: this.name,
                            attrs: {
                                strokes: [],
                                formulas: [], // ✅ NUEVO
                                width: 730,
                                height: 400,
                                expandedWidth: 1100,
                                expandedHeight: 700,
                                backgroundColor: '#ffffff',
                                isExpanded: false,
                                ...attrs,
                            },
                        });
                    },
        };
    },
});

export default DrawingNode;