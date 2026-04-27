import { Node } from '@tiptap/core';

export const AudioNode = Node.create({
    name: 'audio',
    group: 'block',
    atom: true,
    draggable: true,
    selectable: true,

    addAttributes() {
        return {
            src: {
                default: null,
            },
            title: {
                default: null,
            },
        };
    },

    parseHTML() {
        return [
            {
                tag: 'div[data-type="audio"]',
                getAttrs: (element) => {
                    const audio = element.querySelector('audio');
                    return {
                        src: audio?.getAttribute('src') || null,
                        title: audio?.getAttribute('title') || null,
                    };
                },
            },
        ];
    },

    renderHTML({ HTMLAttributes }) {
        const { src, title } = HTMLAttributes;
        return [
            'div',
            {
                'data-type': 'audio',
                class: 'audio-node',
            },
            [
                'audio',
                {
                    controls: true,
                    src: src || '',
                    title: title || '',
                    class: 'audio-player',
                    preload: 'metadata',
                },
            ],
        ];
    },

    addNodeView() {
        return ({ node, editor, getPos }) => {
            const dom = document.createElement('div');
            dom.className = 'audio-node';
            dom.setAttribute('data-type', 'audio');

            const audio = document.createElement('audio');
            audio.controls = true;
            audio.src = node.attrs.src || '';
            audio.className = 'audio-player';
            audio.style.width = '100%';
            audio.preload = 'metadata';

            if (node.attrs.title) {
                audio.title = node.attrs.title;
            }

            dom.appendChild(audio);

            dom.addEventListener('click', (e) => {
                e.stopPropagation();
                const pos = getPos();
                if (pos !== undefined) {
                    editor.chain().focus().setNodeSelection(pos).run();
                }
            });

            return {
                dom,
                update: (updatedNode) => {
                    if (updatedNode.type.name !== this.name) return false;
                    if (updatedNode.attrs.src !== node.attrs.src) {
                        audio.src = updatedNode.attrs.src || '';
                    }
                    if (updatedNode.attrs.title !== node.attrs.title) {
                        audio.title = updatedNode.attrs.title || '';
                    }
                    node = updatedNode;
                    return true;
                },
                selectNode: () => {
                    dom.style.outline = '2px solid #3b82f6';
                },
                deselectNode: () => {
                    dom.style.outline = 'none';
                },
            };
        };
    },

    addCommands() {
        return {
            setAudio: (options) => ({ chain }) => {
                return chain()
                    .focus()
                    .insertContent({
                        type: this.name,
                        attrs: options,
                    })
                    .run();
            },
        };
    },
});