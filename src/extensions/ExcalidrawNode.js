import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import ExcalidrawComponent from '../components/ExcalidrawComponent';

export const ExcalidrawNode = Node.create({
    name: 'excalidrawDrawing',

    group: 'block',

    atom: true,

    selectable: true,

    draggable: true,

    addAttributes() {
        return {
            // Estado de Excalidraw
            elements: {
                default: [],
                parseHTML: (element) => {
                    try {
                        const data = element.getAttribute('data-elements');
                        return data ? JSON.parse(decodeURIComponent(data)) : [];
                    } catch {
                        return [];
                    }
                },
                renderHTML: (attributes) => ({
                    'data-elements': encodeURIComponent(JSON.stringify(attributes.elements || [])),
                }),
            },
            appState: {
                default: {},
                parseHTML: (element) => {
                    try {
                        const data = element.getAttribute('data-app-state');
                        return data ? JSON.parse(decodeURIComponent(data)) : {};
                    } catch {
                        return {};
                    }
                },
                renderHTML: (attributes) => ({
                    'data-app-state': encodeURIComponent(JSON.stringify(attributes.appState || {})),
                }),
            },
            // Fórmulas matemáticas (overlay)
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
                renderHTML: (attributes) => ({
                    'data-formulas': encodeURIComponent(JSON.stringify(attributes.formulas || [])),
                }),
            },
            // Dimensiones
            width: {
                default: 730,
                parseHTML: (element) => parseInt(element.getAttribute('data-width')) || 730,
                renderHTML: (attributes) => ({ 'data-width': attributes.width }),
            },
            height: {
                default: 400,
                parseHTML: (element) => parseInt(element.getAttribute('data-height')) || 400,
                renderHTML: (attributes) => ({ 'data-height': attributes.height }),
            },
            expandedWidth: {
                default: 1100,
                parseHTML: (element) => parseInt(element.getAttribute('data-expanded-width')) || 1100,
                renderHTML: (attributes) => ({ 'data-expanded-width': attributes.expandedWidth }),
            },
            expandedHeight: {
                default: 700,
                parseHTML: (element) => parseInt(element.getAttribute('data-expanded-height')) || 700,
                renderHTML: (attributes) => ({ 'data-expanded-height': attributes.expandedHeight }),
            },
            backgroundColor: {
                default: '#ffffff',
                parseHTML: (element) => element.getAttribute('data-bg') || '#ffffff',
                renderHTML: (attributes) => ({ 'data-bg': attributes.backgroundColor }),
            },
        };
    },

    parseHTML() {
        return [
            { tag: 'div[data-type="excalidraw-drawing"]' },
            // Migración desde dibujos antiguos
            { tag: 'div[data-type="drawing"]' },
        ];
    },

    renderHTML({ HTMLAttributes }) {
        return [
            'div',
            mergeAttributes(HTMLAttributes, {
                'data-type': 'excalidraw-drawing',
            }),
        ];
    },

    addNodeView() {
        return ReactNodeViewRenderer(ExcalidrawComponent, { as: 'div' });
    },

    addCommands() {
        return {
            setExcalidrawDrawing:
                (attrs = {}) =>
                    ({ commands }) => {
                        return commands.insertContent({
                            type: this.name,
                            attrs: {
                                elements: [],
                                appState: {
                                    viewBackgroundColor: '#ffffff',
                                    theme: 'light',
                                },
                                formulas: [],
                                width: 730,
                                height: 400,
                                expandedWidth: 1100,
                                expandedHeight: 700,
                                backgroundColor: '#ffffff',
                                ...attrs,
                            },
                        });
                    },
        };
    },
});

export default ExcalidrawNode;