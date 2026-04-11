import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import CodeExecutorComponent from '../components/CodeExecutorComponent';

export default Node.create({
    name: 'codeExecutor',

    group: 'block',

    atom: true, // No permite contenido interno editable directamente

    addAttributes() {
        return {
            languageId: {
                default: 71, // Python por defecto
            },
            code: {
                default: '',
            },
            stdin: {
                default: '',
            },
            output: {
                default: '',
            },
            error: {
                default: '',
            },
            status: {
                default: '',
            },
            conservarCodigo: {  // ← AÑADIR ESTO
                default: true,
            },
            tiempoLimite: { default: 5 },
            memoriaLimite: { default: 128 },
            tiempoEjecucion: { default: '' },
            memoriaUsada: { default: '' },
        };
    },

    parseHTML() {
        return [
            {
                tag: 'div[data-type="code-executor"]',
            },
        ];
    },

    renderHTML({ HTMLAttributes }) {
        return ['div', mergeAttributes({ 'data-type': 'code-executor' }, HTMLAttributes)];
    },

    addNodeView() {
        return ReactNodeViewRenderer(CodeExecutorComponent);
    },

    addCommands() {
        return {
            setCodeExecutor: (attributes) => ({ commands }) => {
                return commands.insertContent({
                    type: this.name,
                    attrs: attributes,
                });
            },
        };
    },
});