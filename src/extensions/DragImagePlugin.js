import { Plugin, PluginKey } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';

export const DragImagePlugin = new Plugin({
    key: new PluginKey('dragImage'),

    state: {
        init() { return DecorationSet.empty; },
        apply(tr, set) {
            set = set.map(tr.mapping, tr.doc);
            const action = tr.getMeta('dragImage');

            if (action && action.type === 'drop-cursor') {
                const widget = document.createElement('div');
                widget.className = 'ProseMirror-dropcursor';

                const deco = Decoration.widget(action.pos, widget, {
                    side: action.side || 0,
                });
                set = DecorationSet.create(tr.doc, [deco]);
            }

            return set;
        },
    },

    props: {
        decorations(state) { return this.getState(state); },

        handleDrop(view, event, slice, moved) {
            if (!moved) return false;

            const data = event.dataTransfer.getData('text/plain');
            if (!data) return false;

            const sourcePos = parseInt(data);
            if (isNaN(sourcePos)) return false;

            const dropPos = view.posAtCoords({
                left: event.clientX,
                top: event.clientY,
            });

            if (!dropPos) return false;

            const tr = view.state.tr;
            const node = view.state.doc.nodeAt(sourcePos);

            if (!node || node.type.name !== 'resizableImage') return false;

            // Eliminar de posición original
            tr.delete(sourcePos, sourcePos + node.nodeSize);

            // Insertar en nueva posición (ajustar si es antes o después)
            const insertPos = dropPos.pos > sourcePos
                ? dropPos.pos - node.nodeSize
                : dropPos.pos;

            tr.insert(insertPos, node);

            view.dispatch(tr);
            event.preventDefault();
            return true;
        },
    },
});