import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from '@tiptap/extension-text-align';
import {useEffect, useRef, useState} from "react";
import { useParams } from "react-router-dom";
import {
    Bold, Italic, Underline,
    Heading1, Heading2,
    List, ListOrdered,
    Undo, Redo,
    ZoomIn, ZoomOut, ChevronDown,
    Type, Check,
    Minus, Plus,
    AlignLeft, AlignCenter, AlignRight, AlignJustify
} from 'lucide-react';

//import { FaBold, FaItalic, FaUnderline, FaHeading, FaListUl, FaListOl, FaUndo, FaRedo } from 'react-icons/fa';
import "./Editor.css";
import {obtenerDocumento, guardarDocumento, renombrarDocumento} from "../services/documentoService";

export default function Editor() {
    const usuarioId = localStorage.getItem("usuario_id");
    const { carpeta_id, documento_id } = useParams();
    const [titulo, setTitulo] = useState("");

    const [contenidoInicial, setContenidoInicial] = useState("");

    // tiempo de espera para guardar automáticamente los cambios
    const saveTimeout = useRef(null);

    //guardar automático con debounce + guardado al salir de la página web
    const [guardando, setGuardando] = useState(false);

    // zoom
    const [zoom, setZoom] = useState(100);
    const [showZoomMenu, setShowZoomMenu] = useState(false);
    const zoomOptions = [50, 75, 90, 100, 125, 150, 200];

    //tipo de letra
    const [fontFamily, setFontFamily] = useState('Inter');
    const [showFontMenu, setShowFontMenu] = useState(false);
    const fontOptions = [
        { name: 'Inter', value: 'Inter, sans-serif', preview: 'Inter' },
        { name: 'Georgia', value: 'Georgia, "Times New Roman", serif', preview: 'Georgia' },
        { name: 'Monospace', value: 'Monaco, Consolas, monospace', preview: 'Monaco' },
        { name: 'Playfair', value: '"Playfair Display", serif', preview: 'Playfair' },
        { name: 'System', value: '-apple-system, BlinkMacSystemFont, sans-serif', preview: 'System' },
        { name: 'Arial', value: 'Arial, Helvetica, sans-serif', preview: 'Arial' },
        { name: 'Helvetica', value: 'Helvetica, Arial, sans-serif', preview: 'Helvetica' },
        { name: 'Times New Roman', value: '"Times New Roman", Times, serif', preview: 'Times' },
        { name: 'Verdana', value: 'Verdana, Geneva, sans-serif', preview: 'Verdana' },
        { name: 'Tahoma', value: 'Tahoma, Geneva, sans-serif', preview: 'Tahoma' },
        { name: 'Trebuchet MS', value: '"Trebuchet MS", Helvetica, sans-serif', preview: 'Trebuchet' },
        { name: 'Impact', value: 'Impact, Haettenschweiler, sans-serif', preview: 'Impact' },
        { name: 'Comic Sans MS', value: '"Comic Sans MS", "Comic Sans", cursive', preview: 'Comic Sans' },
        { name: 'Courier New', value: '"Courier New", Courier, monospace', preview: 'Courier' },
        { name: 'Lucida Console', value: '"Lucida Console", Monaco, monospace', preview: 'Lucida' },
        { name: 'Palatino', value: 'Palatino, "Palatino Linotype", serif', preview: 'Palatino' },
        { name: 'Garamond', value: 'Garamond, Baskerville, serif', preview: 'Garamond' },
        { name: 'Bookman', value: 'Bookman, "URW Bookman", serif', preview: 'Bookman' },
        { name: 'Arial Black', value: '"Arial Black", Gadget, sans-serif', preview: 'Arial Black' }
    ];

    //tamaño de la letra
    const [fontSize, setFontSize] = useState(16);
    const [showSizeMenu, setShowSizeMenu] = useState(false);

    const sizeOptions = [10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 64, 72];


    const editor = useEditor({
        extensions: [
            StarterKit,
            TextAlign.configure({
                types: ['heading', 'paragraph'],
                defaultAlignment: 'left',
            })],
        content: contenidoInicial,
        onUpdate: ({ editor }) => {
            if (saveTimeout.current) {
                clearTimeout(saveTimeout.current);
            }

            saveTimeout.current = setTimeout(async () => {
                try {
                    setGuardando(true);
                    await guardarDocumento(usuarioId, carpeta_id, documento_id, editor.getHTML());
                } catch (error) {
                    console.error("Error guardando automáticamente:", error);
                } finally {
                    setGuardando(false);
                }
            }, 1000); // 1 segundo sin escribir
        }
    });

    // cargar documento
    useEffect(() => {
        const fetchDocumento = async () => {
            try {
                const data = await obtenerDocumento(usuarioId, carpeta_id, documento_id);
                setTitulo(data.titulo);
                setContenidoInicial(data.contenido);
            } catch (error) {
                console.error(error);
            }
        };

        fetchDocumento();
    }, [carpeta_id, documento_id, usuarioId]);

    // actualizar contenido cuando llega del backend
    useEffect(() => {
        if (editor && contenidoInicial) {
            editor.commands.setContent(contenidoInicial);
        }
    }, [contenidoInicial, editor]);

    //Para garantizar que al cerrar el documento, se guarden los cambios
    useEffect(() => {
        const handleBeforeUnload = async (e) => {
            if (editor) {
                try {
                    setGuardando(true);
                    await guardarDocumento(usuarioId, carpeta_id, documento_id, editor.getHTML());
                } catch (error) {
                    console.error("Error guardando antes de salir:", error);
                } finally {
                    setGuardando(false);
                }
            }
        };

        window.addEventListener("beforeunload", handleBeforeUnload);

        return () => window.removeEventListener("beforeunload", handleBeforeUnload);
    }, [editor, usuarioId, carpeta_id, documento_id]);

    //gestionar zoom
    const handleZoomChange = (newZoom) => {
        setZoom(newZoom);
        setShowZoomMenu(false);
        // Aplica el zoom al contenedor del editor
        document.querySelector('.editor-content').style.transform = `scale(${newZoom / 100})`;
        document.querySelector('.editor-content').style.transformOrigin = 'top center';
    };

    //gestionar tipo de letra
    const handleFontChange = (font) => {
        setFontFamily(font.name);
        setShowFontMenu(false);
        // Aplica la fuente al editor
        document.querySelector('.editor-content').style.fontFamily = font.value;
    };

    //gestionar el tamaño de la letra
    const handleSizeChange = (newSize) => {
        setFontSize(newSize);
        setShowSizeMenu(false);
        // Aplica el tamaño al editor
        document.querySelector('.editor-content').style.fontSize = `${newSize}px`;
    };

    const increaseSize = () => {
        const nextSize = sizeOptions.find(s => s > fontSize) || fontSize;
        handleSizeChange(nextSize);
    };

    const decreaseSize = () => {
        const prevSize = [...sizeOptions].reverse().find(s => s < fontSize) || fontSize;
        handleSizeChange(prevSize);
    };






    if (!contenidoInicial) return <p>Cargando documento...</p>;

    return (
        <div className="editor-container">
            {/* Header con título y estado */}
            <header className="editor-header">
                <div className="header-content">
                    <input
                        type="text"
                        value={titulo}
                        onChange={async (e) => {
                            setTitulo(e.target.value);
                            await renombrarDocumento(usuarioId, carpeta_id, documento_id, e.target.value);
                        }}
                        className="titulo-input"
                        placeholder="Sin título"
                    />
                    <div className="estado-guardado">
                        <span className={`estado-dot ${guardando ? 'guardando' : 'guardado'}`}></span>
                        <span className="estado-texto">
                        {guardando ? "Guardando..." : "Guardado"}
                    </span>
                    </div>
                </div>
            </header>

            {/* Toolbar */}
            <div className="toolbar-wrapper">
                <div className="toolbar">
                    {/*Flechas deshacer y rehacer*/}
                    <div className="toolbar-grupo">
                        <button
                            onClick={() => editor.chain().focus().undo().run()}
                            className="toolbar-btn"
                            disabled={!editor?.can().undo()}
                            title="Deshacer"
                        >
                            <Undo size={18} />
                        </button>
                        <button
                            onClick={() => editor.chain().focus().redo().run()}
                            className="toolbar-btn"
                            disabled={!editor?.can().redo()}
                            title="Rehacer"
                        >
                            <Redo size={18} />
                        </button>
                    </div>

                    <div className="toolbar-divider"></div>

                    {/*Zoom*/}
                    <div className="toolbar-grupo zoom-grupo">
                        <button
                            onClick={() => handleZoomChange(Math.max(50, zoom - 10))}
                            className="toolbar-btn zoom-btn"
                            title="Alejar"
                        >
                            <ZoomOut size={18} />
                        </button>

                        <div className="zoom-selector">
                            <button
                                className="zoom-display"
                                onClick={() => setShowZoomMenu(!showZoomMenu)}
                            >
                                <span>{zoom}%</span>
                                <ChevronDown size={14} className={`zoom-chevron ${showZoomMenu ? 'open' : ''}`} />
                            </button>

                            {showZoomMenu && (
                                <div className="zoom-menu">
                                    {zoomOptions.map((option) => (
                                        <button
                                            key={option}
                                            className={`zoom-option ${zoom === option ? 'active' : ''}`}
                                            onClick={() => handleZoomChange(option)}
                                        >
                                            {option}%
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        <button
                            onClick={() => handleZoomChange(Math.min(200, zoom + 10))}
                            className="toolbar-btn zoom-btn"
                            title="Acercar"
                        >
                            <ZoomIn size={18} />
                        </button>
                    </div>

                    <div className="toolbar-divider"></div>

                    {/*Fuente de letra*/}
                    <div className="toolbar-grupo font-grupo">
                        <div className="font-selector">
                            <button
                                className="font-display"
                                onClick={() => setShowFontMenu(!showFontMenu)}
                            >
                                <Type size={16} className="font-icon" />
                                <span className="font-name">{fontFamily}</span>
                                <ChevronDown size={14} className={`font-chevron ${showFontMenu ? 'open' : ''}`} />
                            </button>

                            {showFontMenu && (
                                <div className="font-menu">
                                    {fontOptions.map((font) => (
                                        <button
                                            key={font.name}
                                            className={`font-option ${fontFamily === font.name ? 'active' : ''}`}
                                            onClick={() => handleFontChange(font)}
                                            style={{ fontFamily: font.value }}
                                        >
                                            <span className="font-preview">{font.preview}</span>
                                            <span className="font-label">{font.name}</span>
                                            {fontFamily === font.name && <Check size={14} className="font-check" />}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="toolbar-divider"></div>

                    {/*Tamaño de la letra*/}
                    <div className="toolbar-grupo size-grupo">
                        <button
                            onClick={decreaseSize}
                            className="toolbar-btn size-btn"
                            title="Reducir tamaño"
                        >
                            <Minus size={16} />
                        </button>

                        <div className="size-selector">
                            <button
                                className="size-display"
                                onClick={() => setShowSizeMenu(!showSizeMenu)}
                            >
                                <span className="size-value">{fontSize}</span>
                                <span className="size-unit">px</span>
                                <ChevronDown size={12} className={`size-chevron ${showSizeMenu ? 'open' : ''}`} />
                            </button>

                            {showSizeMenu && (
                                <div className="size-menu">
                                    {sizeOptions.map((size) => (
                                        <button
                                            key={size}
                                            className={`size-option ${fontSize === size ? 'active' : ''}`}
                                            onClick={() => handleSizeChange(size)}
                                        >
                                            <span className="size-number">{size}</span>
                                            <span className="size-preview" style={{ fontSize: `${Math.min(size * 0.4 + 8, 16)}px` }}>
                            Aa
                        </span>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        <button
                            onClick={increaseSize}
                            className="toolbar-btn size-btn"
                            title="Aumentar tamaño"
                        >
                            <Plus size={16} />
                        </button>
                    </div>

                    <div className="toolbar-divider"></div>

                    {/*Negrita, Cursiva, Subrayada*/}
                    <div className="toolbar-grupo">
                        <button
                            onClick={() => editor.chain().focus().toggleBold().run()}
                            className={`toolbar-btn ${editor?.isActive('bold') ? 'active' : ''}`}
                            title="Negrita (Ctrl+B)"
                        >
                            <Bold size={18} />
                        </button>
                        <button
                            onClick={() => editor.chain().focus().toggleItalic().run()}
                            className={`toolbar-btn ${editor?.isActive('italic') ? 'active' : ''}`}
                            title="Cursiva (Ctrl+I)"
                        >
                            <Italic size={18} />
                        </button>
                        <button
                            onClick={() => editor.chain().focus().toggleUnderline().run()}
                            className={`toolbar-btn ${editor?.isActive('underline') ? 'active' : ''}`}
                            title="Subrayado (Ctrl+U)"
                        >
                            <Underline size={18} />
                        </button>
                    </div>

                    <div className="toolbar-divider"></div>

                    {/*Tipo de titulo*/}
                    <div className="toolbar-grupo">
                        <button
                            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
                            className={`toolbar-btn ${editor?.isActive('heading', { level: 1 }) ? 'active' : ''}`}
                            title="Encabezado 1"
                        >
                            <Heading1 size={18} />
                        </button>
                        <button
                            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
                            className={`toolbar-btn ${editor?.isActive('heading', { level: 2 }) ? 'active' : ''}`}
                            title="Encabezado 2"
                        >
                            <Heading2 size={18} />
                        </button>
                    </div>

                    <div className="toolbar-divider"></div>

                    {/*Tipo para listar*/}
                    <div className="toolbar-grupo">
                        <button
                            onClick={() => editor.chain().focus().toggleBulletList().run()}
                            className={`toolbar-btn ${editor?.isActive('bulletList') ? 'active' : ''}`}
                            title="Lista con viñetas"
                        >
                            <List size={18} />
                        </button>
                        <button
                            onClick={() => editor.chain().focus().toggleOrderedList().run()}
                            className={`toolbar-btn ${editor?.isActive('orderedList') ? 'active' : ''}`}
                            title="Lista numerada"
                        >
                            <ListOrdered size={18} />
                        </button>
                    </div>

                    <div className="toolbar-divider"></div>

                    {/*Alineación de texto*/}
                    <div className="toolbar-grupo align-grupo">
                        <button
                            onClick={() => editor.chain().focus().setTextAlign('left').run()}
                            className={`toolbar-btn ${editor?.isActive({ textAlign: 'left' }) ? 'active' : ''}`}
                            title="Alinear a la izquierda"
                        >
                            <AlignLeft size={18} />
                        </button>

                        <button
                            onClick={() => editor.chain().focus().setTextAlign('center').run()}
                            className={`toolbar-btn ${editor?.isActive({ textAlign: 'center' }) ? 'active' : ''}`}
                            title="Centrar"
                        >
                            <AlignCenter size={18} />
                        </button>

                        <button
                            onClick={() => editor.chain().focus().setTextAlign('right').run()}
                            className={`toolbar-btn ${editor?.isActive({ textAlign: 'right' }) ? 'active' : ''}`}
                            title="Alinear a la derecha"
                        >
                            <AlignRight size={18} />
                        </button>

                        <button
                            onClick={() => editor.chain().focus().setTextAlign('justify').run()}
                            className={`toolbar-btn ${editor?.isActive({ textAlign: 'justify' }) ? 'active' : ''}`}
                            title="Justificar"
                        >
                            <AlignJustify size={18} />
                        </button>
                    </div>
                </div>
            </div>

            {/* Área de edición */}
            <div className="editor-content-wrapper">
                <EditorContent editor={editor} className="editor-content"/>
            </div>
        </div>
    );
}