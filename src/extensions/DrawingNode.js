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
            //  TAMAÑO NORMAL: se guarda como número, se lee como número
            width: {
                default: 730, // 850 - 60*2 (padding del papel) = 730px útiles
                parseHTML: (element) => {
                    const val = element.getAttribute('data-width');
                    return val ? parseInt(val) : 730;
                },
                renderHTML: (attributes) => ({
                    'data-width': attributes.width,
                }),
            },
            // ALTURA NORMAL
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
            // ✅ TAMAÑO EXPANDIDO (separado del normal para no perderlo)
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
            // ✅ Guardar si está expandido (opcional, se resetea al recargar)
            isExpanded: {
                default: false,
                parseHTML: () => false, // Siempre empieza contraído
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

    renderHTML({ HTMLAttributes, node }) {
        // ✅ Asegurar que TODOS los atributos se guarden en el HTML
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
                                width: 730,        // ← Tamaño por defecto (ajusta al papel)
                                height: 400,       // ← Altura por defecto
                                expandedWidth: 1100,  // ← Tamaño expandido
                                expandedHeight: 700,  // ← Altura expandida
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