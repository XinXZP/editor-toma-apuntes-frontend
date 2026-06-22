// extensions/ResizableImage.js
import Image from '@tiptap/extension-image';
import { mergeAttributes } from '@tiptap/core';

export const ResizableImage = Image.extend({
    name: 'resizableImage',

    addAttributes() {
        return {
            ...this.parent?.(),
            width: {
                default: 'auto',
                parseHTML: element => {
                    const img = element.tagName === 'IMG' ? element : element.querySelector('img');
                    if (img) {
                        return img.getAttribute('width') || img.style.width || 'auto';
                    }
                    return element.getAttribute('width') || element.style.width || 'auto';
                },
                renderHTML: attributes => {
                    if (!attributes.width || attributes.width === 'auto') return {};
                    return { width: attributes.width };
                },
            },
            height: {
                default: 'auto',
                parseHTML: element => {
                    const img = element.tagName === 'IMG' ? element : element.querySelector('img');
                    if (img) {
                        return img.getAttribute('height') || img.style.height || 'auto';
                    }
                    return element.getAttribute('height') || element.style.height || 'auto';
                },
                renderHTML: attributes => {
                    if (!attributes.height || attributes.height === 'auto') return {};
                    return { height: attributes.height };
                },
            },
            align: {
                default: 'left',
                parseHTML: element => {
                    const el = element.closest?.('.resizable-image-outer')
                        || element.closest?.('.resizable-image-wrapper')
                        || element;
                    return el.getAttribute('data-align') || 'left';
                },
            },
            floatText: {
                default: false,
                parseHTML: element => {
                    const el = element.closest?.('.resizable-image-outer')
                        || element.closest?.('.resizable-image-wrapper')
                        || element;
                    return el.getAttribute('data-float-text') === 'true';
                },
            },
        };
    },

    parseHTML() {
        return [
            {
                tag: 'div.resizable-image-outer',
                priority: 1000,
                getAttrs: node => {
                    const img = node.querySelector('img');
                    if (!img) return false;

                    return {
                        src: img.getAttribute('src'),
                        alt: img.getAttribute('alt'),
                        width: img.getAttribute('width') || img.style.width || 'auto',
                        height: img.getAttribute('height') || img.style.height || 'auto',
                        align: node.getAttribute('data-align') || 'left',
                        floatText: node.getAttribute('data-float-text') === 'true',
                    };
                },
            },
            {
                tag: 'img[src]',
                getAttrs: node => ({
                    src: node.getAttribute('src'),
                    alt: node.getAttribute('alt'),
                    width: node.getAttribute('width') || node.style.width || 'auto',
                    height: node.getAttribute('height') || node.style.height || 'auto',
                    align: 'left',
                    floatText: false,
                }),
            },
        ];
    },

    renderHTML({ HTMLAttributes }) {
        const { width, height, align, floatText, src, alt, ...rest } = HTMLAttributes;

        const wrapperStyles = [
            'display: inline-block',
            'position: relative',
            'overflow: hidden'
        ];
        if (width && width !== 'auto') wrapperStyles.push(`width: ${width}`);
        if (height && height !== 'auto') wrapperStyles.push(`height: ${height}`);

        const imgStyles = ['display: block'];
        if (width && width !== 'auto') imgStyles.push(`width: ${width}`);
        if (height && height !== 'auto') imgStyles.push(`height: ${height}`);

        const wrapperAttrs = {
            class: 'resizable-image-wrapper',
            style: wrapperStyles.join('; '),
        };

        const outerAttrs = {
            class: 'resizable-image-outer',
            'data-align': align || 'left',
            'data-float-text': floatText ? 'true' : 'false',
        };

        return [
            'div',
            outerAttrs,
            [
                'div',
                wrapperAttrs,
                [
                    'img',
                    mergeAttributes(rest, {
                        src,
                        alt,
                        class: 'resizable-image',
                        style: imgStyles.join('; '),
                        draggable: 'true',
                    }),
                ],
            ],
        ];
    },

    addNodeView() {
        return ({ node, editor, getPos }) => {
            const outer = document.createElement('div');
            outer.className = 'resizable-image-outer';

            // ===== BARRA DE HERRAMIENTAS =====
            const alignToolbar = document.createElement('div');
            alignToolbar.className = 'image-align-toolbar';
            alignToolbar.style.cssText = `
                position: absolute;
                top: -30px;
                left: 0;
                display: none;
                background: white;
                border: 1px solid #d1d5db;
                border-radius: 4px;
                padding: 2px;
                z-index: 101;
                white-space: nowrap;
            `;

            const alignOptions = [
                { label: '←', align: 'left', title: 'Izquierda' },
                { label: '↔', align: 'center', title: 'Centro' },
                { label: '→', align: 'right', title: 'Derecha' },
            ];

            alignOptions.forEach(opt => {
                const btn = document.createElement('button');
                btn.className = 'image-align-btn';
                btn.textContent = opt.label;
                btn.title = opt.title;
                btn.dataset.align = opt.align;
                btn.addEventListener('mousedown', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    editor.chain().focus().setImageAlign(opt.align).run();
                });
                alignToolbar.appendChild(btn);
            });

            const divider = document.createElement('span');
            divider.textContent = '|';
            divider.style.cssText = 'color: #4b5563; margin: 0 4px;';
            alignToolbar.appendChild(divider);

            const floatBtn = document.createElement('button');
            floatBtn.className = 'image-align-btn';
            floatBtn.textContent = '⇄';
            floatBtn.title = 'Texto alrededor';
            floatBtn.dataset.float = 'true';
            floatBtn.addEventListener('mousedown', (e) => {
                e.preventDefault();
                e.stopPropagation();
                editor.chain().focus().toggleImageFloatText().run();
            });
            alignToolbar.appendChild(floatBtn);

            // Wrapper de la imagen
            const dom = document.createElement('div');
            dom.className = 'resizable-image-wrapper';
            dom.style.cssText = `
                display: inline-block;
                position: relative;
                overflow: hidden;
            `;

            // Aplicar alineación inicial
            applyAlignment(outer, node.attrs.align, node.attrs.floatText);

            dom.style.width = node.attrs.width || 'auto';
            dom.style.height = node.attrs.height || 'auto';

            const img = document.createElement('img');
            img.src = node.attrs.src;
            img.crossOrigin = 'anonymous';
            img.alt = node.attrs.alt || '';
            img.className = 'resizable-image';
            img.style.display = 'block';
            img.style.width = node.attrs.width || 'auto';
            img.style.height = node.attrs.height || 'auto';

            // Handles de redimensión
            let isResizing = false;
            let activeHandle = null;
            let startX, startY, startWidth, startHeight;

            const handles = ['nw', 'ne', 'sw', 'se'].map(pos => {
                const handle = document.createElement('div');
                handle.className = `resize-handle resize-handle-${pos}`;
                handle.dataset.position = pos;
                handle.style.cssText = `
                    position: absolute;
                    width: 10px;
                    height: 10px;
                    background-color: #3b82f6;
                    border: 2px solid white;
                    border-radius: 50%;
                    cursor: ${pos}-resize;
                    z-index: 100;
                    display: none;
                `;
                const positions = {
                    nw: { top: '-5px', left: '-5px' },
                    ne: { top: '-5px', right: '-5px' },
                    sw: { bottom: '-2px', left: '-5px' },
                    se: { bottom: '-2px', right: '-5px' },
                };
                Object.assign(handle.style, positions[pos]);
                handle.addEventListener('mousedown', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    isResizing = true;
                    activeHandle = pos;
                    startX = e.clientX;
                    startY = e.clientY;
                    startWidth = dom.offsetWidth;
                    startHeight = dom.offsetHeight;
                    img.style.pointerEvents = 'none';
                });
                return handle;
            });

            dom.appendChild(img);
            outer.appendChild(alignToolbar);
            outer.appendChild(dom);
            handles.forEach(h => outer.appendChild(h));

            // Actualizar selección visual
            const updateSelection = () => {
                const nodePos = getPos();
                const isSelected = editor.state.selection.node && editor.state.selection.from === nodePos;

                handles.forEach(h => h.style.display = isSelected ? 'block' : 'none');
                alignToolbar.style.display = isSelected ? 'flex' : 'none';

                const currentAlign = node.attrs.align || 'left';
                const currentFloat = node.attrs.floatText || false;

                alignToolbar.querySelectorAll('.image-align-btn').forEach(btn => {
                    if (btn.dataset.align === currentAlign) {
                        btn.classList.add('active');
                    } else if (btn.dataset.align) {
                        btn.classList.remove('active');
                    }
                    if (btn.dataset.float === 'true') {
                        currentFloat ? btn.classList.add('active') : btn.classList.remove('active');
                    }
                });
            };

            outer.addEventListener('click', (e) => {
                e.stopPropagation();
                const pos = getPos();
                editor.chain().focus().setNodeSelection(pos).run();
                setTimeout(() => updateSelection(), 10);
            });

            const onMouseMove = (e) => {
                if (!isResizing) return;
                const dx = e.clientX - startX;
                const dy = e.clientY - startY;
                const aspectRatio = startWidth / startHeight;
                let newWidth = startWidth;
                let newHeight = startHeight;

                if (activeHandle.includes('e')) newWidth = startWidth + dx;
                if (activeHandle.includes('w')) newWidth = startWidth - dx;
                if (activeHandle.includes('s')) newHeight = startHeight + dy;
                if (activeHandle.includes('n')) newHeight = startHeight - dy;

                if (e.shiftKey) {
                    if (Math.abs(dx) > Math.abs(dy)) {
                        newHeight = newWidth / aspectRatio;
                    } else {
                        newWidth = newHeight * aspectRatio;
                    }
                }

                newWidth = Math.max(50, newWidth);
                newHeight = Math.max(50, newHeight);

                dom.style.width = `${newWidth}px`;
                dom.style.height = `${newHeight}px`;
                img.style.width = `${newWidth}px`;
                img.style.height = `${newHeight}px`;
            };

            const onMouseUp = () => {
                if (isResizing) {
                    isResizing = false;
                    activeHandle = null;
                    img.style.pointerEvents = 'auto';
                    editor.commands.updateAttributes('resizableImage', {
                        width: `${dom.offsetWidth}px`,
                        height: `${dom.offsetHeight}px`,
                    });
                }
            };

            const onDocumentMouseDown = (e) => {
                if (isResizing) return;
                if (outer.contains(e.target)) return;
                handles.forEach(h => h.style.display = 'none');
                alignToolbar.style.display = 'none';
            };

            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
            document.addEventListener('mousedown', onDocumentMouseDown);

            const onSelectionUpdate = () => updateSelection();
            editor.on('selectionUpdate', onSelectionUpdate);

            updateSelection();

            return {
                dom: outer,
                update: (updatedNode) => {
                    const oldAlign = node.attrs.align;
                    const oldFloat = node.attrs.floatText;
                    node = updatedNode;

                    // Actualizar data attributes del outer para persistencia
                    outer.setAttribute('data-align', updatedNode.attrs.align || 'left');
                    outer.setAttribute('data-float-text', updatedNode.attrs.floatText ? 'true' : 'false');

                    if (updatedNode.attrs.align !== oldAlign || updatedNode.attrs.floatText !== oldFloat) {
                        applyAlignment(outer, updatedNode.attrs.align, updatedNode.attrs.floatText);
                    }
                    updateSelection();
                    return true;
                },
                destroy: () => {
                    document.removeEventListener('mousemove', onMouseMove);
                    document.removeEventListener('mouseup', onMouseUp);
                    document.removeEventListener('mousedown', onDocumentMouseDown);
                    editor.off('selectionUpdate', onSelectionUpdate);
                },
            };
        };
    },

    addCommands() {
        return {
            setResizableImage: (options) => ({ commands }) => {
                return commands.insertContent({
                    type: this.name,
                    attrs: options,
                });
            },
            setImageAlign: (align) => ({ commands, editor }) => {
                if (!['left', 'center', 'right'].includes(align)) return false;

                const { state } = editor;
                const { selection } = state;

                if (!selection.node || selection.node.type.name !== this.name) {
                    return false;
                }

                const pos = selection.from;
                const node = selection.node;
                const newAttrs = { ...node.attrs, align };
                const newNode = node.type.create(newAttrs, node.content, node.marks);

                const tr = state.tr.replaceWith(pos, pos + node.nodeSize, newNode);
                editor.view.dispatch(tr);

                return true;
            },
            setImageFloatText: (floatText) => ({ commands, editor }) => {
                const { state } = editor;
                const { selection } = state;

                if (!selection.node || selection.node.type.name !== this.name) {
                    return false;
                }

                const pos = selection.from;
                const node = selection.node;
                const newAttrs = { ...node.attrs, floatText };
                const newNode = node.type.create(newAttrs, node.content, node.marks);

                const tr = state.tr.replaceWith(pos, pos + node.nodeSize, newNode);
                editor.view.dispatch(tr);

                return true;
            },
            toggleImageFloatText: () => ({ commands, editor }) => {
                const { state } = editor;
                const { selection } = state;

                if (!selection.node || selection.node.type.name !== this.name) {
                    return false;
                }

                const currentFloat = selection.node.attrs.floatText || false;
                const pos = selection.from;
                const node = selection.node;
                const newAttrs = { ...node.attrs, floatText: !currentFloat };
                const newNode = node.type.create(newAttrs, node.content, node.marks);

                const tr = state.tr.replaceWith(pos, pos + node.nodeSize, newNode);
                editor.view.dispatch(tr);

                return true;
            },
        };
    },
});

function applyAlignment(element, align, floatText) {
    // Limpiar todos los estilos inline primero
    element.style.textAlign = '';
    element.style.display = '';
    element.style.float = '';
    element.style.marginLeft = '';
    element.style.marginRight = '';
    element.style.marginTop = '';
    element.style.marginBottom = '';
    element.style.width = '';

    if (floatText) {
        // Cuando el texto flota alrededor, aplicar float y margen inline
        // para que funcione tanto en runtime como al recargar
        element.style.display = 'block';
        element.style.float = align === 'right' ? 'right' : 'left';
        element.style.width = 'fit-content';

        // ✅ MARGEN LATERAL para separar el texto de la imagen
        if (align === 'right') {
            element.style.marginLeft = '8px';
            element.style.marginRight = '0';
        } else {
            element.style.marginLeft = '0';
            element.style.marginRight = '8px';
        }
        element.style.marginTop = '8px';
        element.style.marginBottom = '8px';
    } else {
        // Sin flotación: usar margin auto para centrar/derecha/izquierda
        element.style.display = 'block';
        element.style.width = 'fit-content';
        if (align === 'center') {
            element.style.marginLeft = 'auto';
            element.style.marginRight = 'auto';
        } else if (align === 'right') {
            element.style.marginLeft = 'auto';
            element.style.marginRight = '0';
        } else {
            element.style.marginLeft = '0';
            element.style.marginRight = 'auto';
        }
    }
}