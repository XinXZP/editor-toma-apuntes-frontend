import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import SpreadsheetComponent from '../components/SpreadsheetComponent';

export const SpreadsheetNode = Node.create({
    name: 'spreadsheet',
    group: 'block',
    atom: true,
    draggable: true,

    addAttributes() {
        return {
            data: {
                default: null,
                parseHTML: element => {
                    const raw = element.getAttribute('data-spreadsheet');
                    if (!raw) return null;
                    try {
                        return JSON.parse(decodeURIComponent(raw));
                    } catch (e) {
                        return null;
                    }
                },
                renderHTML: attributes => {
                    if (!attributes.data) return {};
                    return {
                        'data-spreadsheet': encodeURIComponent(JSON.stringify(attributes.data)),
                    };
                },
            },
            height: {
                default: '500px',
                parseHTML: element => element.getAttribute('data-height') || '500px',
                renderHTML: attributes => ({
                    'data-height': attributes.height,
                }),
            },
        };
    },

    parseHTML() {
        return [{ tag: 'div[data-type="spreadsheet"]' }];
    },

    renderHTML({ HTMLAttributes }) {
        return ['div', mergeAttributes(HTMLAttributes, {
            'data-type': 'spreadsheet',
            class: 'spreadsheet-node-view',
        })];
    },

    addNodeView() {
        return ReactNodeViewRenderer(SpreadsheetComponent);
    },

    addCommands() {
        return {
            setSpreadsheet: (options = {}) => ({ chain }) => {
                return chain()
                    .insertContent({
                        type: this.name,
                        attrs: {
                            data: options.data || null,
                            height: options.height || '500px',
                        },
                    })
                    .run();
            },
        };
    },
});