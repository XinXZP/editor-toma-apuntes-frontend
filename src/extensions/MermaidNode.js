import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import MermaidComponent from '../components/MermaidComponent';

export default Node.create({
    name: 'mermaid',

    group: 'block',

    atom: true,

    draggable: true,

    addAttributes() {
        return {
            code: {
                default: 'graph TD;\n    A[Inicio] --> B[Fin];',
            },
        };
    },

    parseHTML() {
        return [
            {
                tag: 'div[data-type="mermaid"]',
            },
        ];
    },

    renderHTML({ HTMLAttributes }) {
        return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'mermaid' })];
    },

    addNodeView() {
        return ReactNodeViewRenderer(MermaidComponent);
    },

    addCommands() {
        return {
            setMermaid: (code) => ({ commands }) => {
                return commands.insertContent({
                    type: 'mermaid',
                    attrs: { code },
                });
            },
        };
    },
});