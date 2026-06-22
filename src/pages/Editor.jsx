import {useEditor, EditorContent} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from '@tiptap/extension-text-align';
import {useCallback, useEffect, useMemo, useRef, useState} from "react";
import { useParams } from "react-router-dom";
import {
    Bold, Italic, Underline,
    Heading1, Heading2,
    List, ListOrdered,
    Undo, Redo,
    ZoomIn, ZoomOut, ChevronDown,
    Type, Check,
    Minus, Plus,
    AlignLeft, AlignCenter, AlignRight, AlignJustify,
    Highlighter,
    FileDown,
    Shapes, Code2,
    Image as ImageIcon,
    Music, Mic, Upload, StopCircle, Trash2,
    PenTool,
    Share2,
    Eye
} from 'lucide-react';

import Highlight from '@tiptap/extension-highlight';

import "./Editor.css";
import {
    obtenerDocumento,
    guardarDocumento,
    renombrarDocumento,
    obtenerDocumentoPDF,
    subirImagenDocumento,
    subirAudioDocumento
} from "../services/documentoService";

import MermaidNode from '../extensions/MermaidNode';
import MermaidInsertModal from '../components/MermaidInsertModal';
import CodeExecutorNode from '../extensions/CodeExecutorNode';
import {ResizableImage} from "../extensions/ResizableImage.js";
import { AudioNode } from "../extensions/AudioNode.js";
import DrawingNode from '../extensions/DrawingNode';
import { SpreadsheetNode } from '../extensions/SpreadsheetNode';
import { FileSpreadsheet } from 'lucide-react';
import CompartirModal from '../components/CompartirModal';
import { Editor as TiptapEditor } from '@tiptap/core';

// ========== PERMISOS ==========
import { useDocumentoPermisos } from '../hooks/useDocumentoPermisos';
// =============================

// ========== YJS & COLLABORATION ==========
import * as Y from 'yjs';
import { HocuspocusProvider } from '@hocuspocus/provider';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCursor from '@tiptap/extension-collaboration-cursor';
import UnderlineExtension from '@tiptap/extension-underline';

export default function Editor() {
    const API_URL = 'http://localhost:8080';
    const HOCUSPOCUS_URL = 'ws://localhost:1234';

    const usuarioId = sessionStorage.getItem("usuario_id");
    const usuarioNombre = sessionStorage.getItem("usuario_nombre") || 'Anónimo';
    const { carpeta_id, documento_id } = useParams();

    // ========== PERMISOS ==========
    const {
        permiso,
        cargandoPermiso,
        esPropietario,
        esSoloLectura,
        puedeEditar,
        puedeCompartir
    } = useDocumentoPermisos(usuarioId, carpeta_id, documento_id);
    // =============================

    const [titulo, setTitulo] = useState("");
    const [contenidoInicial, setContenidoInicial] = useState("");
    const [cargando, setCargando] = useState(true);
    const [guardando, setGuardando] = useState(false);

    // zoom
    const [zoom, setZoom] = useState(100);
    const [showZoomMenu, setShowZoomMenu] = useState(false);
    const zoomOptions = [50, 75, 90, 100, 125, 150, 200];

    // ========== YJS - CONFIGURACIÓN ESTABLE ==========
    const ydoc = useMemo(() => new Y.Doc(), [documento_id]);
    const providerRef = useRef(null);
    const [docLoaded, setDocLoaded] = useState(false);

    // ========== ESTILOS GLOBALES SINCRONIZADOS VIA Y.MAP ==========
    const ystyles = useMemo(() => ydoc.getMap('editor-styles'), [ydoc]);

    // tipo de letra
    const [fontFamily, setFontFamily] = useState(() => {
        return ystyles.get('fontFamily') || 'Inter';
    });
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

    // tamaño de la letra
    const [fontSize, setFontSize] = useState(() => {
        return ystyles.get('fontSize') || 16;
    });
    const [showSizeMenu, setShowSizeMenu] = useState(false);
    const sizeOptions = [10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 64, 72];

    // color fondo de letra
    const [showColorMenu, setShowColorMenu] = useState(false);
    const [highlightColor, setHighlightColor] = useState('#fef08a');
    const colorOptions = [
        { name: 'Amarillo', value: '#fef08a', class: 'bg-yellow-200' },
        { name: 'Verde', value: '#bbf7d0', class: 'bg-green-200' },
        { name: 'Azul', value: '#bfdbfe', class: 'bg-blue-200' },
        { name: 'Rosa', value: '#fbcfe8', class: 'bg-pink-200' },
        { name: 'Naranja', value: '#fed7aa', class: 'bg-orange-200' },
        { name: 'Púrpura', value: '#e9d5ff', class: 'bg-purple-200' },
        { name: 'Gris', value: '#e5e7eb', class: 'bg-gray-200' },
        { name: 'Rojo', value: '#fecaca', class: 'bg-red-200' },
    ];

    // bloque de mermaid
    const [showMermaidModal, setShowMermaidModal] = useState(false);

    // menú desplegable de +
    const [openMenuDesplegable, setOpenMenuDesplegable] = useState(false);
    const menuDesplegableRef = useRef(null);

    // bloque de imagen
    const fileInputRef = useRef(null);

    // bloque de audio
    const [showAudioModal, setShowAudioModal] = useState(false);
    const [isRecording, setIsRecording] = useState(false);
    const [audioBlob, setAudioBlob] = useState(null);
    const [audioURL, setAudioURL] = useState(null);
    const [recordingTime, setRecordingTime] = useState(0);
    const mediaRecorderRef = useRef(null);
    const audioChunksRef = useRef([]);
    const recordingTimerRef = useRef(null);
    const audioInputRef = useRef(null);

    // Modal de compartir
    const [showCompartirModal, setShowCompartirModal] = useState(false);

    // ========== CARGAR CONTENIDO INICIAL ==========
    useEffect(() => {
        const fetchDocumento = async () => {
            setCargando(true);
            try {
                const data = await obtenerDocumento(usuarioId, carpeta_id, documento_id);
                setTitulo(data.titulo);
                setContenidoInicial(data.contenido || "");

                if (data.fontFamily) {
                    ystyles.set('fontFamily', data.fontFamily);
                    setFontFamily(data.fontFamily);
                }
                if (data.fontSize) {
                    ystyles.set('fontSize', data.fontSize);
                    setFontSize(data.fontSize);
                }
            } catch (error) {
                console.error(error);
            } finally {
                setCargando(false);
            }
        };
        fetchDocumento();
    }, [carpeta_id, documento_id, usuarioId, ystyles]);

    // ========== INICIALIZAR Y.DOC CON CONTENIDO ==========
    useEffect(() => {
        if (!documento_id || !contenidoInicial || docLoaded) return;

        const yxml = ydoc.getXmlFragment('default');

        if (yxml.length > 0) {
            setDocLoaded(true);
            return;
        }

        if (contenidoInicial.trim() !== '') {
            const tempEditor = new TiptapEditor({
                extensions: [
                    StarterKit.configure({ history: false }),
                    Collaboration.configure({ document: ydoc }),
                ],
                content: contenidoInicial,
            });
            tempEditor.destroy();
        }

        setDocLoaded(true);
    }, [documento_id, contenidoInicial, ydoc, docLoaded]);

    // ========== CREAR PROVIDER - SOLO UNA VEZ ==========
    useEffect(() => {
        if (!documento_id || !docLoaded || providerRef.current) return;

        const token = sessionStorage.getItem('jwt') || sessionStorage.getItem('token');
        if (!token) {
            console.error('No hay token JWT');
            return;
        }

        const roomName = `documento-${documento_id}`;
        const storedColor = sessionStorage.getItem('yjs_color') ||
            '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0');

        if (!sessionStorage.getItem('yjs_color')) {
            sessionStorage.setItem('yjs_color', storedColor);
        }

        const provider = new HocuspocusProvider({
            url: HOCUSPOCUS_URL,
            name: roomName,
            document: ydoc,
            token: token,
            connect: true,
            maxAttempts: 3,
            timeout: 10000,
            onConnect: () => {
                console.log('✅ Hocuspocus conectado');
            },
            onDisconnect: () => {
                console.log('❌ Hocuspocus desconectado');
            },
            onAuthenticationFailed: ({ reason }) => {
                console.error('🔒 Auth failed:', reason);
            },
            onSynced: () => {
                console.log('🔄 Documento sincronizado');
            },
        });

        provider.setAwarenessField('user', {
            name: usuarioNombre,
            color: storedColor,
        });

        providerRef.current = provider;

        return () => {
            provider.destroy();
            providerRef.current = null;
        };
    }, [documento_id, docLoaded, usuarioNombre, ydoc]);

    // ========== SINCRONIZAR ESTILOS DESDE Y.MAP ==========
    useEffect(() => {
        const handleStylesChange = () => {
            const newFont = ystyles.get('fontFamily');
            const newSize = ystyles.get('fontSize');

            if (newFont && newFont !== fontFamily) {
                setFontFamily(newFont);
            }
            if (newSize && newSize !== fontSize) {
                setFontSize(newSize);
            }
        };

        ystyles.observe(handleStylesChange);
        return () => ystyles.unobserve(handleStylesChange);
    }, [ystyles, fontFamily, fontSize]);

    // ========== APLICAR ESTILOS AL DOM ==========
    useEffect(() => {
        const el = document.querySelector('.editor-content');
        if (!el) return;

        const font = fontOptions.find(f => f.name === fontFamily);
        el.style.fontFamily = font?.value || fontFamily;
        el.style.fontSize = `${fontSize}px`;
    }, [fontFamily, fontSize]);

    // ========== handlePaste ==========
    const handlePaste = useCallback(async (view, event) => {
        if (esSoloLectura) return true;

        const items = event.clipboardData?.items;
        if (!items) return false;

        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            if (item.type.startsWith('image/')) {
                event.preventDefault();
                const file = item.getAsFile();
                if (file) await handleImageUpload(file);
                return true;
            }
        }
        return false;
    }, [esSoloLectura]);

    // ========== CREAR EDITOR ==========
    const editor = useEditor({
        extensions: [
            StarterKit.configure({ history: false }),
            TextAlign.configure({
                types: ['heading', 'paragraph'],
                defaultAlignment: 'left',
            }),
            Highlight.configure({ multicolor: true }),
            MermaidNode,
            CodeExecutorNode,
            ResizableImage,
            AudioNode,
            DrawingNode,
            SpreadsheetNode,
            Collaboration.configure({ document: ydoc }),
            UnderlineExtension,
        ],
        editable: !esSoloLectura,
        editorProps: {
            handlePaste,
            attributes: {
                class: `prose prose-sm sm:prose lg:prose-lg xl:prose-2xl mx-auto focus:outline-none ${esSoloLectura ? 'read-only' : ''}`,
            },
        },
    }, [ydoc, esSoloLectura]);

    // ========== COLLABORATION CURSOR ==========
    useEffect(() => {
        if (!editor || !providerRef.current) return;

        const hasCursor = editor.extensionManager.extensions.some(
            ext => ext.name === 'collaborationCursor'
        );
        if (hasCursor) return;

        const cursorExt = CollaborationCursor.configure({
            provider: providerRef.current,
            user: {
                name: usuarioNombre,
                color: sessionStorage.getItem('yjs_color') || '#ff0000',
            },
        });

        try {
            editor.registerPlugin(cursorExt);
        } catch (e) {
            console.warn('No se pudo añadir CollaborationCursor:', e);
        }
    }, [editor, usuarioNombre]);

    // ========== SINCRONIZACIÓN INICIAL ==========
    useEffect(() => {
        if (!editor || !providerRef.current) return;

        const provider = providerRef.current;
        const yxml = ydoc.getXmlFragment('default');

        const handleSync = () => {
            if (yxml.length === 0 && contenidoInicial?.trim()) {
                editor.commands.setContent(contenidoInicial, false);
            }
        };

        if (provider.synced) {
            handleSync();
        } else {
            provider.on('synced', handleSync);
        }

        return () => provider.off('synced', handleSync);
    }, [editor, contenidoInicial, ydoc]);

    // ========== GUARDADO AUTOMÁTICO ==========
    useEffect(() => {
        if (!editor || !documento_id || esSoloLectura) return;

        const interval = setInterval(async () => {
            try {
                setGuardando(true);
                const html = editor.getHTML();

                const styles = {
                    fontFamily: ystyles.get('fontFamily') || fontFamily,
                    fontSize: ystyles.get('fontSize') || fontSize,
                };

                await guardarDocumento(usuarioId, carpeta_id, documento_id, html, styles);
            } catch (error) {
                console.error("Error guardando:", error);
            } finally {
                setGuardando(false);
            }
        }, 5000);

        const handleBeforeUnload = () => {
            if (esSoloLectura) return;

            const html = editor.getHTML();
            const styles = {
                fontFamily: ystyles.get('fontFamily') || fontFamily,
                fontSize: ystyles.get('fontSize') || fontSize,
            };

            if (navigator.sendBeacon) {
                const blob = new Blob([JSON.stringify({
                    usuarioId, carpeta_id, documento_id, contenido: html, styles
                })], { type: 'application/json' });
                navigator.sendBeacon(`${API_URL}/api/documentos/guardar`, blob);
            }
        };

        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => {
            clearInterval(interval);
            window.removeEventListener('beforeunload', handleBeforeUnload);
        };
    }, [editor, documento_id, usuarioId, carpeta_id, ystyles, fontFamily, fontSize, esSoloLectura]);

    // ========== HANDLERS DE TOOLBAR ==========
    const handleZoomChange = (newZoom) => {
        setZoom(newZoom);
        setShowZoomMenu(false);
        const el = document.querySelector('.editor-content');
        if (el) {
            el.style.transform = `scale(${newZoom / 100})`;
            el.style.transformOrigin = 'top center';
        }
    };

    const handleFontChange = (font) => {
        if (esSoloLectura) return;
        setFontFamily(font.name);
        setShowFontMenu(false);
        ystyles.set('fontFamily', font.name);
    };

    const handleSizeChange = (newSize) => {
        if (esSoloLectura) return;
        setFontSize(newSize);
        setShowSizeMenu(false);
        ystyles.set('fontSize', newSize);
    };

    const increaseSize = () => {
        if (esSoloLectura) return;
        const nextSize = sizeOptions.find(s => s > fontSize) || fontSize;
        handleSizeChange(nextSize);
    };

    const decreaseSize = () => {
        if (esSoloLectura) return;
        const prevSize = [...sizeOptions].reverse().find(s => s < fontSize) || fontSize;
        handleSizeChange(prevSize);
    };

    const applyHighlight = (color) => {
        if (esSoloLectura) return;
        setHighlightColor(color);
        editor?.chain().focus().toggleHighlight({ color }).run();
        setShowColorMenu(false);
    };

    const handleExportPDF = async () => {
        try {
            const response = await obtenerDocumentoPDF(usuarioId, carpeta_id, documento_id);
            const url = window.URL.createObjectURL(response.data);
            const link = document.createElement("a");
            link.href = url;
            link.download = titulo + ".pdf";
            link.click();
            window.URL.revokeObjectURL(url);
        } catch (error) {
            console.error(error);
            alert("No se pudo generar el PDF");
        }
    };

    const handleInsertMermaid = (code) => {
        if (esSoloLectura) return;
        editor?.chain().focus().setMermaid(code).run();
    };

    useEffect(() => {
        function handleClickOutside(event) {
            if (menuDesplegableRef.current && !menuDesplegableRef.current.contains(event.target)) {
                setOpenMenuDesplegable(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // ========== HANDLERS DE IMAGEN ==========
    const handleImageUpload = async (file) => {
        if (esSoloLectura) return;
        try {
            const formData = new FormData();
            formData.append('imagen', file);
            const response = await subirImagenDocumento(usuarioId, carpeta_id, documento_id, formData);
            const imageUrl = response.ruta.startsWith('http')
                ? response.ruta
                : `${API_URL}${response.ruta}`;

            editor?.chain().focus().setResizableImage({
                src: imageUrl,
                alt: file.name,
                width: 'auto',
                height: 'auto',
            }).run();
        } catch (error) {
            console.error("Error subiendo imagen:", error);
            alert("Error al subir la imagen");
        }
    };

    const handleFileSelect = async (event) => {
        if (esSoloLectura) return;
        const file = event.target.files[0];
        if (file?.type.startsWith('image/')) await handleImageUpload(file);
        event.target.value = '';
    };

    // ========== HANDLERS DE AUDIO ==========
    const handleAudioUpload = async (file) => {
        if (esSoloLectura) return;
        try {
            const formData = new FormData();
            formData.append('audio', file);
            const response = await subirAudioDocumento(usuarioId, carpeta_id, documento_id, formData);
            const audioUrl = response.ruta.startsWith('http')
                ? response.ruta
                : `${API_URL}${response.ruta}`;

            editor?.chain().focus().setAudio({
                src: audioUrl,
                title: file.name,
            }).run();
        } catch (error) {
            console.error("Error subiendo audio:", error);
            alert("Error al subir el audio");
        }
    };

    const handleAudioFileSelect = async (event) => {
        if (esSoloLectura) return;
        const file = event.target.files[0];
        if (file?.type.startsWith('audio/')) await handleAudioUpload(file);
        event.target.value = '';
    };

    const startRecording = async () => {
        if (esSoloLectura) return;
        try {
            await navigator.mediaDevices.getUserMedia({ audio: true });
            const devices = await navigator.mediaDevices.enumerateDevices();
            const microphones = devices
                .filter(d => d.kind === 'audioinput')
                .map(d => ({ deviceId: d.deviceId, label: d.label || 'Micrófono sin nombre' }));

            const preferredMics = [
                { keyword: 'AudioRelay', label: 'AudioRelay' },
                { keyword: 'DroidCam', label: 'DroidCam' },
                { keyword: 'High Definition', label: 'Hardware' },
                { keyword: 'communications', label: 'Comunicaciones' },
                { keyword: 'default', label: 'Predeterminado' }
            ];

            let selectedMic = null;
            for (const preferred of preferredMics) {
                selectedMic = microphones.find(m => m.label.toLowerCase().includes(preferred.keyword.toLowerCase()));
                if (selectedMic) break;
            }

            const constraints = selectedMic
                ? { audio: { deviceId: { exact: selectedMic.deviceId } } }
                : { audio: true };

            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            const audioContext = new AudioContext();
            const source = audioContext.createMediaStreamSource(stream);

            const gainNode = audioContext.createGain();
            gainNode.gain.value = 4.0;

            const compressor = audioContext.createDynamicsCompressor();
            compressor.threshold.value = -12;
            compressor.knee.value = 30;
            compressor.ratio.value = 12;
            compressor.attack.value = 0.003;
            compressor.release.value = 0.25;

            source.connect(gainNode);
            gainNode.connect(compressor);

            const destination = audioContext.createMediaStreamDestination();
            compressor.connect(destination);

            const amplifiedStream = destination.stream;
            const mediaRecorder = new MediaRecorder(amplifiedStream, {
                mimeType: 'audio/webm;codecs=opus',
                audioBitsPerSecond: 256000
            });

            mediaRecorderRef.current = mediaRecorder;
            audioChunksRef.current = [];

            mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) audioChunksRef.current.push(event.data);
            };

            mediaRecorder.onstop = () => {
                const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
                const url = URL.createObjectURL(blob);
                setAudioBlob(blob);
                setAudioURL(url);
                stream.getTracks().forEach(track => track.stop());
                audioContext.close();
            };

            mediaRecorder.start();
            setIsRecording(true);
            setRecordingTime(0);

            recordingTimerRef.current = setInterval(() => {
                setRecordingTime(prev => prev + 1);
            }, 1000);
        } catch (error) {
            console.error("Error:", error);
            alert("No se pudo acceder al micrófono: " + error.message);
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
            if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
        }
    };

    const uploadRecordedAudio = async () => {
        if (esSoloLectura || !audioBlob) return;
        try {
            const file = new File([audioBlob], `grabacion-${Date.now()}.webm`, { type: 'audio/webm' });
            const formData = new FormData();
            formData.append('audio', file);
            const response = await subirAudioDocumento(usuarioId, carpeta_id, documento_id, formData);
            const audioUrl = response.ruta.startsWith('http')
                ? response.ruta
                : `${API_URL}${response.ruta}`;

            editor?.chain().focus().setAudio({
                src: audioUrl,
                title: 'Audio grabado',
            }).run();

            setAudioBlob(null);
            setAudioURL(null);
            setRecordingTime(0);
            setShowAudioModal(false);
        } catch (error) {
            console.error("Error subiendo audio grabado:", error);
            alert("Error al subir el audio grabado");
        }
    };

    const cancelRecording = () => {
        if (mediaRecorderRef.current && isRecording) mediaRecorderRef.current.stop();
        if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
        setIsRecording(false);
        setAudioBlob(null);
        setAudioURL(null);
        setRecordingTime(0);
        setShowAudioModal(false);
    };

    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    if (cargando || cargandoPermiso) return <p>Cargando documento...</p>;
    if (!editor) return <p>Inicializando editor...</p>;

    return (
        <div className="editor-container">
            <header className="editor-header">
                <div className="header-content">
                    <input
                        type="text"
                        value={titulo}
                        onChange={async (e) => {
                            if (!puedeEditar) return;
                            setTitulo(e.target.value);
                            await renombrarDocumento(usuarioId, carpeta_id, documento_id, e.target.value);
                        }}
                        className="titulo-input"
                        placeholder="Sin título"
                        readOnly={!puedeEditar}
                        style={{
                            cursor: puedeEditar ? 'text' : 'default',
                            backgroundColor: puedeEditar ? 'transparent' : '#f3f4f6'
                        }}
                    />
                    <div className="estado-guardado">
                        <span className={`estado-dot ${guardando ? 'guardando' : 'guardado'}`}></span>
                        <span className="estado-texto">
                            {esSoloLectura
                                ? "🔒 Solo lectura"
                                : guardando
                                    ? "Sincronizando..."
                                    : "Guardado"
                            }
                        </span>
                    </div>
                </div>

                {/* Indicador de permiso para documentos compartidos */}
                {!esPropietario && permiso && (
                    <div className={`permiso-badge permiso-${permiso.toLowerCase()}`}>
                        <Eye size={14} />
                        <span>Permiso: <strong>{permiso}</strong></span>
                    </div>
                )}
            </header>

            <div className="toolbar-wrapper">
                <div className="toolbar">
                    {/* Undo/Redo — Solo edición+ */}
                    {puedeEditar && (
                        <>
                            <div className="toolbar-grupo">
                                <button onClick={() => editor.chain().focus().undo().run()} className="toolbar-btn" disabled={!editor?.can().undo()} title="Deshacer">
                                    <Undo size={18} />
                                </button>
                                <button onClick={() => editor.chain().focus().redo().run()} className="toolbar-btn" disabled={!editor?.can().redo()} title="Rehacer">
                                    <Redo size={18} />
                                </button>
                            </div>
                            <div className="toolbar-divider"></div>
                        </>
                    )}

                    {/* Zoom — Todos */}
                    <div className="toolbar-grupo zoom-grupo">
                        <button onClick={() => handleZoomChange(Math.max(50, zoom - 10))} className="toolbar-btn zoom-btn" title="Alejar">
                            <ZoomOut size={18} />
                        </button>
                        <div className="zoom-selector">
                            <button className="zoom-display" onClick={() => setShowZoomMenu(!showZoomMenu)}>
                                <span>{zoom}%</span>
                                <ChevronDown size={14} className={`zoom-chevron ${showZoomMenu ? 'open' : ''}`} />
                            </button>
                            {showZoomMenu && (
                                <div className="zoom-menu">
                                    {zoomOptions.map((option) => (
                                        <button key={option} className={`zoom-option ${zoom === option ? 'active' : ''}`} onClick={() => handleZoomChange(option)}>
                                            {option}%
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                        <button onClick={() => handleZoomChange(Math.min(200, zoom + 10))} className="toolbar-btn zoom-btn" title="Acercar">
                            <ZoomIn size={18} />
                        </button>
                    </div>

                    <div className="toolbar-divider"></div>

                    {/* Fuente — Solo edición+ */}
                    {puedeEditar && (
                        <>
                            <div className="toolbar-grupo font-grupo">
                                <div className="font-selector">
                                    <button className="font-display" onClick={() => setShowFontMenu(!showFontMenu)}>
                                        <Type size={16} className="font-icon" />
                                        <span className="font-name">{fontFamily}</span>
                                        <ChevronDown size={14} className={`font-chevron ${showFontMenu ? 'open' : ''}`} />
                                    </button>
                                    {showFontMenu && (
                                        <div className="font-menu">
                                            {fontOptions.map((font) => (
                                                <button key={font.name} className={`font-option ${fontFamily === font.name ? 'active' : ''}`} onClick={() => handleFontChange(font)} style={{ fontFamily: font.value }}>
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
                        </>
                    )}

                    {/* Tamaño — Solo edición+ */}
                    {puedeEditar && (
                        <>
                            <div className="toolbar-grupo size-grupo">
                                <button onClick={decreaseSize} className="toolbar-btn size-btn" title="Reducir tamaño">
                                    <Minus size={16} />
                                </button>
                                <div className="size-selector">
                                    <button className="size-display" onClick={() => setShowSizeMenu(!showSizeMenu)}>
                                        <span className="size-value">{fontSize}</span>
                                        <span className="size-unit">px</span>
                                        <ChevronDown size={12} className={`size-chevron ${showSizeMenu ? 'open' : ''}`} />
                                    </button>
                                    {showSizeMenu && (
                                        <div className="size-menu">
                                            {sizeOptions.map((size) => (
                                                <button key={size} className={`size-option ${fontSize === size ? 'active' : ''}`} onClick={() => handleSizeChange(size)}>
                                                    <span className="size-number">{size}</span>
                                                    <span className="size-preview" style={{ fontSize: `${Math.min(size * 0.4 + 8, 16)}px` }}>Aa</span>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <button onClick={increaseSize} className="toolbar-btn size-btn" title="Aumentar tamaño">
                                    <Plus size={16} />
                                </button>
                            </div>
                            <div className="toolbar-divider"></div>
                        </>
                    )}

                    {/* Formato texto — Solo edición+ */}
                    {puedeEditar && (
                        <>
                            <div className="toolbar-grupo">
                                <button onClick={() => editor.chain().focus().toggleBold().run()} className={`toolbar-btn ${editor?.isActive('bold') ? 'active' : ''}`} title="Negrita">
                                    <Bold size={18} />
                                </button>
                                <button onClick={() => editor.chain().focus().toggleItalic().run()} className={`toolbar-btn ${editor?.isActive('italic') ? 'active' : ''}`} title="Cursiva">
                                    <Italic size={18} />
                                </button>
                                <button onClick={() => editor.chain().focus().toggleUnderline().run()} className={`toolbar-btn ${editor?.isActive('underline') ? 'active' : ''}`} title="Subrayado">
                                    <Underline size={18} />
                                </button>
                            </div>
                            <div className="toolbar-divider"></div>
                        </>
                    )}

                    {/* Resaltado — Solo edición+ */}
                    {puedeEditar && (
                        <>
                            <div className="toolbar-grupo highlight-grupo">
                                <button onClick={() => editor.chain().focus().toggleHighlight({ color: highlightColor }).run()} className={`toolbar-btn ${editor?.isActive('highlight') ? 'active' : ''}`} title="Resaltar">
                                    <Highlighter size={18} color={highlightColor} />
                                </button>
                                <button className="toolbar-btn color-dropdown-btn" onClick={() => setShowColorMenu(!showColorMenu)} title="Elegir color">
                                    <ChevronDown size={14} />
                                </button>
                                {showColorMenu && (
                                    <div className="color-menu">
                                        {colorOptions.map((color) => (
                                            <button key={color.value} className={`color-option ${highlightColor === color.value ? 'active' : ''}`} onClick={() => applyHighlight(color.value)} title={color.name}>
                                                <span className="color-swatch" style={{ backgroundColor: color.value }} />
                                            </button>
                                        ))}
                                        <div className="color-divider"></div>
                                        <input type="color" value={highlightColor} onChange={(e) => applyHighlight(e.target.value)} className="color-picker-native" title="Color personalizado" />
                                    </div>
                                )}
                            </div>
                            <div className="toolbar-divider"></div>
                        </>
                    )}

                    {/* Encabezados — Solo edición+ */}
                    {puedeEditar && (
                        <>
                            <div className="toolbar-grupo">
                                <button onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} className={`toolbar-btn ${editor?.isActive('heading', { level: 1 }) ? 'active' : ''}`} title="Encabezado 1">
                                    <Heading1 size={18} />
                                </button>
                                <button onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} className={`toolbar-btn ${editor?.isActive('heading', { level: 2 }) ? 'active' : ''}`} title="Encabezado 2">
                                    <Heading2 size={18} />
                                </button>
                            </div>
                            <div className="toolbar-divider"></div>
                        </>
                    )}

                    {/* Listas — Solo edición+ */}
                    {puedeEditar && (
                        <>
                            <div className="toolbar-grupo">
                                <button onClick={() => editor.chain().focus().toggleBulletList().run()} className={`toolbar-btn ${editor?.isActive('bulletList') ? 'active' : ''}`} title="Lista con viñetas">
                                    <List size={18} />
                                </button>
                                <button onClick={() => editor.chain().focus().toggleOrderedList().run()} className={`toolbar-btn ${editor?.isActive('orderedList') ? 'active' : ''}`} title="Lista numerada">
                                    <ListOrdered size={18} />
                                </button>
                            </div>
                            <div className="toolbar-divider"></div>
                        </>
                    )}

                    {/* Alineación — Solo edición+ */}
                    {puedeEditar && (
                        <>
                            <div className="toolbar-grupo align-grupo">
                                <button onClick={() => editor.chain().focus().setTextAlign('left').run()} className={`toolbar-btn ${editor?.isActive({ textAlign: 'left' }) ? 'active' : ''}`} title="Alinear izquierda">
                                    <AlignLeft size={18} />
                                </button>
                                <button onClick={() => editor.chain().focus().setTextAlign('center').run()} className={`toolbar-btn ${editor?.isActive({ textAlign: 'center' }) ? 'active' : ''}`} title="Centrar">
                                    <AlignCenter size={18} />
                                </button>
                                <button onClick={() => editor.chain().focus().setTextAlign('right').run()} className={`toolbar-btn ${editor?.isActive({ textAlign: 'right' }) ? 'active' : ''}`} title="Alinear derecha">
                                    <AlignRight size={18} />
                                </button>
                                <button onClick={() => editor.chain().focus().setTextAlign('justify').run()} className={`toolbar-btn ${editor?.isActive({ textAlign: 'justify' }) ? 'active' : ''}`} title="Justificar">
                                    <AlignJustify size={18} />
                                </button>
                            </div>
                            <div className="toolbar-divider"></div>
                        </>
                    )}

                    {/* Compartir — Solo ADMIN/PROPIETARIO */}
                    {puedeCompartir && (
                        <>
                            <div className="toolbar-grupo">
                                <button onClick={() => setShowCompartirModal(true)} className="toolbar-btn" title="Compartir">
                                    <Share2 size={18} />
                                </button>
                            </div>
                            <div className="toolbar-divider"></div>
                        </>
                    )}

                    {/* Exportar PDF — Todos */}
                    <div className="toolbar-grupo">
                        <button onClick={handleExportPDF} className="toolbar-btn" title="Exportar PDF">
                            <FileDown size={18} />
                        </button>
                    </div>

                    <div className="toolbar-divider"></div>

                    {/* Menú + (insertar elementos) — Solo edición+ */}
                    {puedeEditar && (
                        <div className="toolbar-grupo" ref={menuDesplegableRef}>
                            <button onClick={() => setOpenMenuDesplegable(!openMenuDesplegable)} className="toolbar-btn plus-btn" title="Añadir">
                                <Plus size={18} />
                            </button>
                            {openMenuDesplegable && (
                                <div className="dropdown-menu">
                                    <button onClick={() => { setShowMermaidModal(true); setOpenMenuDesplegable(false); }} className="dropdown-item">
                                        <Shapes size={16} /><span>Diagrama Mermaid</span>
                                    </button>
                                    <button onClick={() => { editor.chain().focus().setCodeExecutor({ languageId: 71, code: '' }).run(); setOpenMenuDesplegable(false); }} className="dropdown-item">
                                        <Code2 size={16} /><span>Código Ejecutable</span>
                                    </button>
                                    <button onClick={() => fileInputRef.current?.click()} className="dropdown-item" title="Insertar imagen">
                                        <ImageIcon size={18} /><span>Subir Imagen</span>
                                    </button>
                                    <input type="file" ref={fileInputRef} onChange={handleFileSelect} accept="image/*" style={{ display: 'none' }} />
                                    <button onClick={() => audioInputRef.current?.click()} className="dropdown-item">
                                        <Upload size={16} /><span>Subir Audio</span>
                                    </button>
                                    <input type="file" ref={audioInputRef} onChange={handleAudioFileSelect} accept="audio/*" style={{ display: 'none' }} />
                                    <button onClick={() => setShowAudioModal(true)} className="dropdown-item">
                                        <Mic size={16} /><span>Grabar Audio</span>
                                    </button>
                                    <button onClick={() => { editor.chain().focus().setDrawing().run(); setOpenMenuDesplegable(false); }} className="dropdown-item">
                                        <PenTool size={16} /><span>Dibujar</span>
                                    </button>
                                    <button onClick={() => { editor.chain().focus().setSpreadsheet().run(); setOpenMenuDesplegable(false); }} className="dropdown-item">
                                        <FileSpreadsheet size={16} /><span>Hoja de Cálculo</span>
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            <div className="editor-content-wrapper">
                <EditorContent editor={editor} className="editor-content" />
            </div>

            {/* Modales — Solo renderizar si tiene permiso */}
            {puedeEditar && (
                <MermaidInsertModal
                    isOpen={showMermaidModal}
                    onClose={() => setShowMermaidModal(false)}
                    onInsert={handleInsertMermaid}
                />
            )}

            {puedeEditar && showAudioModal && (
                <div className="modal-overlay" onClick={cancelRecording}>
                    <div className="audio-modal" onClick={e => e.stopPropagation()}>
                        <div className="audio-modal-header">
                            <h3><Mic size={20} /> Grabar Audio</h3>
                            <button className="modal-close" onClick={cancelRecording}>×</button>
                        </div>
                        <div className="audio-modal-body">
                            {!audioBlob ? (
                                <div className="recording-section">
                                    <div className={`recording-indicator ${isRecording ? 'recording' : ''}`}>
                                        <div className="recording-pulse"></div>
                                        <Mic size={48} />
                                    </div>
                                    <div className="recording-timer">
                                        {isRecording ? <span className="timer-active">{formatTime(recordingTime)}</span> : <span className="timer-idle">00:00</span>}
                                    </div>
                                    <div className="recording-controls">
                                        {!isRecording ? (
                                            <button className="btn-record-start" onClick={startRecording}><Mic size={20} /> Iniciar Grabación</button>
                                        ) : (
                                            <button className="btn-record-stop" onClick={stopRecording}><StopCircle size={20} /> Detener</button>
                                        )}
                                    </div>
                                    {isRecording && <p className="recording-hint">Grabando... Pulsa detener cuando termines</p>}
                                </div>
                            ) : (
                                <div className="preview-section">
                                    <div className="preview-icon"><Music size={48} /></div>
                                    <audio controls src={audioURL} className="audio-preview" />
                                    <div className="preview-info">
                                        <p>Duración: {formatTime(recordingTime)}</p>
                                        <p>Tamaño: {(audioBlob.size / 1024).toFixed(1)} KB</p>
                                    </div>
                                    <div className="preview-controls">
                                        <button className="btn-discard" onClick={() => { setAudioBlob(null); setAudioURL(null); setRecordingTime(0); }}>
                                            <Trash2 size={16} /> Descartar
                                        </button>
                                        <button className="btn-upload" onClick={uploadRecordedAudio}>
                                            <Upload size={16} /> Insertar en Documento
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {puedeCompartir && (
                <CompartirModal
                    isOpen={showCompartirModal}
                    onClose={() => setShowCompartirModal(false)}
                    recursoId={documento_id}
                    tipoRecurso="DOCUMENTO"
                    tituloRecurso={titulo || "Documento sin título"}
                    usuarioActualId={usuarioId}
                    puedeAdministrar={true}
                />
            )}
        </div>
    );
}