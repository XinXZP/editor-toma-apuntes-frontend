import { NodeViewWrapper} from '@tiptap/react';
import { useEffect, useRef, useState, useCallback } from 'react';
import mermaid from 'mermaid';
import { Edit2, Check, X, Trash2, Maximize2, Minimize2, Copy } from 'lucide-react';
import './MermaidComponent.css';

// Inicializar Mermaid una sola vez
mermaid.initialize({
    startOnLoad: false,
    theme: 'default',
    securityLevel: 'strict',
});

export default function MermaidComponent({ node, updateAttributes, deleteNode, selected, editor }) {
    const { code } = node.attrs;
    const isReadOnly = !editor?.isEditable;
    const containerRef = useRef(null);
    const [svg, setSvg] = useState('');
    const [error, setError] = useState('');
    const [isEditing, setIsEditing] = useState(false);
    const [editCode, setEditCode] = useState(code);
    const [isExpanded, setIsExpanded] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    const cleanupMermaidErrors = useCallback(() => {
        const selectors = [
            'div[id^="mermaid-"][id$="-error"]',
            '.mermaid-error',
            'svg[id^="mermaid-"][style*="display: none"]',
            'div[id^="d3-container"]',
        ];

        selectors.forEach(selector => {
            const elements = document.querySelectorAll(selector);
            elements.forEach(el => {
                if (!el.closest('.mermaid-node')) {
                    el.remove();
                }
            });
        });
    }, []);

    useEffect(() => {
        const renderDiagram = async () => {
            if (!code || isEditing) return;

            setIsLoading(true);
            setError('');

            cleanupMermaidErrors();

            try {
                const uniqueId = `mermaid-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

                const trimmedCode = code.trim();
                if (!trimmedCode) {
                    throw new Error('El código del diagrama está vacío');
                }
                try {
                    await mermaid.parse(trimmedCode);
                } catch (parseError) {
                    throw new Error(parseError.message || 'Error de sintaxis');
                }

                const { svg: renderedSvg, bindFunctions } = await mermaid.render(uniqueId, code);

                setSvg(renderedSvg);

                if (renderedSvg.includes('Syntax error') ||
                    renderedSvg.includes('class="error"') ||
                    renderedSvg.includes('mermaid-error')) {
                    throw new Error('Error de sintaxis en el diagrama');
                }

                if (containerRef.current && bindFunctions) {
                    setTimeout(() => {
                        bindFunctions(containerRef.current);
                    }, 0);
                }
            } catch (err) {
                console.error('Error rendering Mermaid:', err);
                setError(err.message || 'Error al renderizar el diagrama');
                setSvg('');
            } finally {
                setIsLoading(false);
                setTimeout(cleanupMermaidErrors, 0);
            }
        };

        renderDiagram();
        return () => {
            cleanupMermaidErrors();
        };
    }, [code, isEditing, cleanupMermaidErrors]);

    useEffect(() => {
        const interval = setInterval(cleanupMermaidErrors, 500);
        return () => clearInterval(interval);
    }, [cleanupMermaidErrors]);

    const handleSave = useCallback(() => {
        updateAttributes({ code: editCode });
        setIsEditing(false);
    }, [editCode, updateAttributes]);

    const handleCancel = useCallback(() => {
        setEditCode(code);
        setIsEditing(false);
    }, [code]);

    const handleCopy = useCallback(async () => {
        try {
            await navigator.clipboard.writeText(code);
        } catch (err) {
            console.error('Error copying:', err);
        }
    }, [code]);

    useEffect(() => {
        const handleEscape = (e) => {
            if (e.key === 'Escape' && isExpanded) {
                setIsExpanded(false);
            }
        };
        window.addEventListener('keydown', handleEscape);
        return () => window.removeEventListener('keydown', handleEscape);
    }, [isExpanded]);

    return (
        <NodeViewWrapper className={`mermaid-node ${selected ? 'selected' : ''} ${isExpanded ? 'expanded' : ''}`} style={isExpanded ? { zIndex: 999 } : undefined}>
            <div className="mermaid-toolbar">
                <div className="toolbar-left">
                    <span className="mermaid-label">🧜‍♀️ Diagrama Mermaid</span>
                    {error && <span className="error-badge">Error de sintaxis</span>}
                </div>

                <div className="toolbar-actions">
                    {isEditing && !isReadOnly ? (
                        <>
                            <button
                                onClick={handleSave}
                                className="action-btn save"
                                title="Guardar cambios"
                            >
                                <Check size={16} />
                            </button>
                            <button
                                onClick={handleCancel}
                                className="action-btn cancel"
                                title="Cancelar"
                            >
                                <X size={16} />
                            </button>
                        </>
                    ) : (
                        <>
                            {!isReadOnly && (
                                <>
                                    <button
                                        onClick={() => setIsEditing(true)}
                                        className="action-btn edit"
                                        title="Editar código"
                                    >
                                        <Edit2 size={16} />
                                    </button>
                                    <button
                                        onClick={handleCopy}
                                        className="action-btn copy"
                                        title="Copiar código"
                                    >
                                        <Copy size={16} />
                                    </button>
                                </>
                            )}
                            <button
                                onClick={() => setIsExpanded(!isExpanded)}
                                className="action-btn expand"
                                title={isExpanded ? "Contraer" : "Expandir"}
                            >
                                {isExpanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                            </button>
                            {!isReadOnly && (
                                <button
                                    onClick={deleteNode}
                                    className="action-btn delete"
                                    title="Eliminar diagrama"
                                >
                                    <Trash2 size={16} />
                                </button>
                            )}
                        </>
                    )}
                </div>
            </div>

            <div className="mermaid-content">
                {isEditing && !isReadOnly ? (
                    <div className="mermaid-editor">
                        <textarea
                            value={editCode}
                            onChange={(e) => setEditCode(e.target.value)}
                            placeholder="Escribe tu código Mermaid aquí...
Ejemplo:
graph TD;
    A[Inicio] --> B{¿Condición?};
    B -->|Sí| C[Acción 1];
    B -->|No| D[Acción 2];"
                            spellCheck={false}
                        />
                    </div>
                ) : (
                    <div className={`mermaid-preview ${isExpanded ? 'expanded' : ''}`}>
                        {isLoading && (
                            <div className="loading-state">
                                <div className="spinner"></div>
                                <span>Renderizando diagrama...</span>
                            </div>
                        )}

                        {error && (
                            <div className="error-state">
                                <strong>Error en el diagrama:</strong>
                                <pre>{error}</pre>
                                {!isReadOnly && (
                                    <button onClick={() => setIsEditing(true)} className="fix-btn">
                                        Corregir código
                                    </button>
                                )}
                            </div>
                        )}

                        {!error && svg && (
                            <div
                                ref={containerRef}
                                className="mermaid-svg-container"
                                dangerouslySetInnerHTML={{ __html: svg }}
                            />
                        )}

                        {!code && !isLoading && (
                            <div className="empty-state">
                                {!isReadOnly ? (
                                    <p>Haz clic en ✏️ para agregar código Mermaid</p>
                                ) : (
                                    <p>Diagrama Mermaid vacío</p>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </NodeViewWrapper>
    );
}