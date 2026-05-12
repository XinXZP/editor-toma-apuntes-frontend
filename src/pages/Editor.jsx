import {useEditor, EditorContent, Extension} from "@tiptap/react";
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
    AlignLeft, AlignCenter, AlignRight, AlignJustify,
    Highlighter,
    FileDown,
    Shapes, Code2,
    Image as ImageIcon,
    Music, Mic, Upload, StopCircle, Trash2,
    PenTool, FunctionSquare
} from 'lucide-react';

import Highlight from '@tiptap/extension-highlight';
import { Decoration, DecorationSet } from 'prosemirror-view';
import { Plugin, PluginKey } from 'prosemirror-state';

import "./Editor.css";
import {
    obtenerDocumento,
    guardarDocumento,
    renombrarDocumento,
    obtenerDocumentoPDF,
    subirImagenDocumento, subirAudioDocumento
} from "../services/documentoService";
//import * as tr from "y-prosemirror";

import MermaidNode from '../extensions/MermaidNode';
import MermaidInsertModal from '../components/MermaidInsertModal';

import CodeExecutorNode from '../extensions/CodeExecutorNode';

import {ResizableImage} from "../extensions/ResizableImage.js";

import { AudioNode } from "../extensions/AudioNode.js";

import DrawingNode from '../extensions/DrawingNode';

import { SpreadsheetNode } from '../extensions/SpreadsheetNode';
import { FileSpreadsheet } from 'lucide-react';


export default function Editor() {

    const API_URL = 'http://localhost:8080';

    const usuarioId = sessionStorage.getItem("usuario_id");
    const { carpeta_id, documento_id } = useParams();
    const [titulo, setTitulo] = useState("");

    const [contenidoInicial, setContenidoInicial] = useState("");
    const [cargando, setCargando] = useState(true);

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

    //color fondo de letra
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

    //errores de corrector
    /*const [errores, setErrores] = useState([]);
    const spellTimeout = useRef(null);
    const [contextMenu, setContextMenu] = useState(null);

    const SpellcheckExtension = Extension.create({
        name: 'spellcheck',

        addStorage() {
            return { errors: [] }
        },

        addProseMirrorPlugins() {
            const key = new PluginKey('spellcheck');

            return [
                new Plugin({
                    key,
                    state: {
                        init() {
                            return DecorationSet.empty;
                        },
                        apply(tr) {
                            const errors = tr.getMeta('spellcheck-errors') || [];
                            if (!errors.length) return DecorationSet.empty;

                            return DecorationSet.create(
                                tr.doc,
                                errors.map(err =>
                                    Decoration.inline(err.from, err.to, {
                                        class: 'error-underline',
                                        title: 'Error ortográfico'
                                    })
                                )
                            );
                        }
                    },
                    props: {
                        decorations(state) {
                            return this.getState(state);
                        }
                    }
                })
            ];
        }
    });*/

    /*const spellcheckPlugin = new Plugin({
        key: new PluginKey('spellcheck'),
        props: {
            decorations(state) {
                const errores = window.__errores || [];

                if (!errores.length) return DecorationSet.empty;

                return DecorationSet.create(
                    state.doc,
                    errores.map(err =>
                        Decoration.inline(err.from, err.to, {
                            class: 'spelling-error',
                        })
                    )
                );
            }
        }
    });*/

    //bloque de mermaid
    const [showMermaidModal, setShowMermaidModal] = useState(false);

    //menú desplegable de +
    const [openMenuDesplegable, setOpenMenuDesplegable] = useState(false);
    const menuDesplegableRef = useRef(null);

    //bloque de código
    //const [showCodeExecutor, setShowCodeExecutor] = useState(false);

    //bloque de imagen
    const fileInputRef = useRef(null);
    const contenidoCargado = useRef(false);


    //bloque de audio
    const [showAudioModal, setShowAudioModal] = useState(false);
    const [isRecording, setIsRecording] = useState(false);
    const [audioBlob, setAudioBlob] = useState(null);
    const [audioURL, setAudioURL] = useState(null);
    const [recordingTime, setRecordingTime] = useState(0);
    const mediaRecorderRef = useRef(null);
    const audioChunksRef = useRef([]);
    const recordingTimerRef = useRef(null);
    const audioInputRef = useRef(null);



    //manejar el pegado de imágenes
    const handlePaste = async (view, event) => {
        const items = event.clipboardData?.items;

        if (!items) return false;

        for (let i = 0; i < items.length; i++) {
            const item = items[i];

            // Verificar si es una imagen
            if (item.type.startsWith('image/')) {
                event.preventDefault();

                const file = item.getAsFile();
                if (file) {
                    await handleImageUpload(file);
                }
                return true; // Indica que manejamos el evento
            }
        }

        return false; // Deja que el editor maneje otros tipos de pegado
    };

    const editor = useEditor({
        extensions: [
            StarterKit,
            TextAlign.configure({
                types: ['heading', 'paragraph'],
                defaultAlignment: 'left',
            }),
            Highlight.configure({
                multicolor: true, // Permite múltiples colores
            }),
            /*Image.configure({
                inline: true,
                allowBase64: false,
                HTMLAttributes: {
                    class: 'editor-image',
                },
            }),*/
            //SpellcheckExtension,
            MermaidNode,
            CodeExecutorNode,
            ResizableImage,
            AudioNode,
            DrawingNode,
            SpreadsheetNode,
            //MathDrawingNode,
        ],
        content: "",
        onUpdate: ({ editor }) => {
            /*const text = editor.getText()
                .replace(/\s+/g, ' ')   // quitar espacios raros
                .trim();*/

            /*const html = editor.getHTML();
            console.log('HTML a guardar:', html);
            // Busca si data-align="right" está presente
            console.log('Incluye data-align="right"?', html.includes('data-align="right"'));
            */

            //guardar automático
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
            }, 1000);


            /*if (spellTimeout.current) clearTimeout(spellTimeout.current);

            spellTimeout.current = setTimeout(async () => {
                const matches = await checkSpelling(text);
                const erroresFormateados = matches.map(err => ({
                    from: err.offset,
                    to: err.offset + err.length,
                    suggestions: err.replacements || []
                }));*/
                /*const textPlano = editor.getText();

                erroresFormateados.forEach(err => {
                    const palabra = textPlano.substring(err.from, err.to);
                    console.log("Error:", palabra);
                });
                console.log("errores formateados: ", erroresFormateados);*/
                /*setErrores(erroresFormateados);
                editor.storage.spellcheck.errors = erroresFormateados;
                const tr = editor.state.tr;
                tr.setMeta('spellcheck-errors', erroresFormateados);
                editor.view.dispatch(editor.state.tr);
            }, 3000); */
        },
        editorProps: {
            handlePaste: handlePaste,
            attributes: {
                class: 'prose prose-sm sm:prose lg:prose-lg xl:prose-2xl mx-auto focus:outline-none',
            },
        },
        /*editorProps: {
            attributes: {
                spellcheck: "true",
            },
        },*/
    });

    // cargar documento
    useEffect(() => {
        const fetchDocumento = async () => {
            setCargando(true); // ✅ Empezamos a cargar
            try {
                const data = await obtenerDocumento(usuarioId, carpeta_id, documento_id);
                setTitulo(data.titulo);
                setContenidoInicial(data.contenido || ""); // ✅ Vacío es válido
                //console.log('HTML recibido del backend:', data.contenido);
                //console.log('Incluye data-align="right"?', data.contenido?.includes('data-align="right"'));
            } catch (error) {
                console.error(error);
            } finally {
                setCargando(false); // ✅ Terminamos de cargar SIEMPRE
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

    useEffect(() => {
        if (editor && contenidoInicial && !contenidoCargado.current) {
            //console.log('Cargando contenido inicial:', contenidoInicial);

            // Usar setContent con parseOptions para forzar re-parsing
            editor.commands.setContent(contenidoInicial, false, {
                parseOptions: {
                    preserveWhitespace: 'full',
                }
            });

            contenidoCargado.current = true;
        }
    }, [editor, contenidoInicial]);

    useEffect(() => {
        contenidoCargado.current = false;
    }, [documento_id]);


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

    //color de fondo
    const applyHighlight = (color) => {
        setHighlightColor(color);
        editor.chain().focus().toggleHighlight({ color }).run();
        setShowColorMenu(false);
    };

    //Corrector
    // Llama a LanguageTool
    /*const checkSpelling = async (text) => {
        try {
            const MAX_LENGTH = 5000; // 🔥 importante

            const safeText = text.substring(0, MAX_LENGTH);
            const correctText = safeText.replace(/\u00A0/g, ' ');

            //console.log("saveText: "+safeText);

            const res = await fetch("https://api.languagetool.org/v2/check", {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded",
                },
                body: new URLSearchParams({
                    text: correctText,
                    language: "es",
                }),
            });

            // 🔥 comprobar si la respuesta es válida
            const contentType = res.headers.get("content-type");

            if (!contentType || !contentType.includes("application/json")) {
                const errorText = await res.text();
                console.error("Respuesta NO JSON:", errorText);
                return [];
            }

            const data = await res.json();
            console.log(data.matches);
            return data.matches;

        } catch (error) {
            console.error("Error en LanguageTool:", error);
            return [];
        }
    };

    useEffect(() => {
        if (!editor || !editor.view) return;

        console.log(editor.state.plugins.map(p => p.key.key));
        tr.setMeta('spellcheck-errors', errores);
        // 🔥 FORZAR re-render del editor
        editor.view.dispatch(editor.state.tr);

    }, [errores]);*/

    //subrayar errores
    /*useEffect(() => {
        if (!editor) return;

        const el = document.querySelector('.editor-content');
        if (!el) return;

        const text = editor.getText();

        let newHTML = editor.getHTML();

        errores.forEach(err => {
            const palabra = text.substring(err.from, err.to);

            if (!palabra) return;

            const regex = new RegExp(`\\b${palabra}\\b`);

            newHTML = newHTML.replace(
                regex,
                `<span class="error-underline">${palabra}</span>`
            );
        });

        editor.commands.setContent(newHTML, false);

    }, [errores]);*/
    /*useEffect(() => {
        if (!editor) return;

        const handleContextMenu = (event) => {
            event.preventDefault();

            const pos = editor.view.posAtCoords({
                left: event.clientX,
                top: event.clientY,
            });

            if (!pos) return;

            const clickPos = pos.pos;

            // Buscar si el click está dentro de un error
            const error = errores.find(err =>
                clickPos >= err.from && clickPos <= err.to
            );

            if (error) {
                showContextMenu(event.clientX, event.clientY, error);
            }
        };

        const dom = editor.view.dom;
        dom.addEventListener("contextmenu", handleContextMenu);

        return () => {
            dom.removeEventListener("contextmenu", handleContextMenu);
        };
    }, [editor, errores]);

    const showContextMenu = (x, y, error) => {
        setContextMenu({
            x,
            y,
            error
        });
    };*/



    /*useEffect(() => {
        if (!editor) return;

        const plugin = spellcheckPlugin();
        if (!plugin) return;

        // eliminar anterior
        const existing = editor.state.plugins.find(
            p => p.spec.key?.key === 'spellcheck'
        );

        if (existing) {
            editor.unregisterPlugin(existing);
        }

        editor.registerPlugin(plugin);

    }, [errores, editor, spellcheckPlugin]);*/

    //exportar a PDF
    const handleExportPDF = async () => {
        try {
            const response = await obtenerDocumentoPDF(usuarioId, carpeta_id, documento_id);
            const url = window.URL.createObjectURL(response.data);
            const link = document.createElement("a");
            link.href = url;
            link.download = titulo+".pdf";
            link.click();
            window.URL.revokeObjectURL(url);

        } catch (error) {
            console.error(error);
            alert("No se pudo generar el PDF");
        }
    };

    //insertar bloque mermaid
    const handleInsertMermaid = (code) => {
        if (editor) {
            editor.chain().focus().setMermaid(code).run();
        }
    };

    // Cerrar menú si haces click fuera
    useEffect(() => {
        function handleClickOutside(event) {
            if (menuDesplegableRef.current && !menuDesplegableRef.current.contains(event.target)) {
                setOpenMenuDesplegable(false);
            }
        }

        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);



    //manejar la subida de imagen
    const handleImageUpload = async (file) => {
        try {
            const formData = new FormData();
            formData.append('imagen', file);

            // Llamar al servicio para subir la imagen
            const response = await subirImagenDocumento(usuarioId, carpeta_id, documento_id, formData);

            const imageUrl = response.ruta.startsWith('http')
                ? response.ruta
                : `${API_URL}${response.ruta}`;

            //console.log("imagenUrl: " + imageUrl + "  , response.ruta: " + response.ruta);
            // Insertar la imagen en el editor con la URL devuelta
            editor.chain().focus().setResizableImage({
                src: imageUrl,  // ← Usar URL completa
                alt: file.name,
                width: 'auto',
                height: 'auto',
            }).run();

        } catch (error) {
            console.error("Error subiendo imagen:", error);
            alert("Error al subir la imagen");
        }
    };

    //manejar archivos seleccionados
    const handleFileSelect = async (event) => {
        const file = event.target.files[0];
        if (file && file.type.startsWith('image/')) {
            await handleImageUpload(file);
        }
        // Limpiar el input para permitir seleccionar la misma imagen nuevamente
        event.target.value = '';
    };





    // Subir audio desde archivo
    const handleAudioUpload = async (file) => {
        try {
            const formData = new FormData();
            formData.append('audio', file);

            // Llamar al servicio para subir el audio
            const response = await subirAudioDocumento(usuarioId, carpeta_id, documento_id, formData);

            const audioUrl = response.ruta.startsWith('http')
                ? response.ruta
                : `${API_URL}${response.ruta}`;

            console.log('URL del audio:', audioUrl);

            // Insertar el audio en el editor
            editor.chain().focus().setAudio({
                src: audioUrl,
                title: file.name,
            }).run();

        } catch (error) {
            console.error("Error subiendo audio:", error);
            alert("Error al subir el audio");
        }
    };

    // Seleccionar archivo de audio
    const handleAudioFileSelect = async (event) => {
        const file = event.target.files[0];
        if (file && file.type.startsWith('audio/')) {
            await handleAudioUpload(file);
        }
        event.target.value = '';
    };

    // Iniciar grabación de audio
    const startRecording = async () => {
        try {
            // 1. Obtener lista de micrófonos disponibles
            await navigator.mediaDevices.getUserMedia({ audio: true }); // Pedir permiso primero
            const devices = await navigator.mediaDevices.enumerateDevices();

            const microphones = devices
                .filter(d => d.kind === 'audioinput')
                .map(d => ({
                    deviceId: d.deviceId,
                    label: d.label || 'Micrófono sin nombre'
                }));

            //console.log('Micrófonos disponibles:', microphones);

            // 2. Buscar micrófono preferido por nombre
            const preferredMics = [
                { keyword: 'AudioRelay', label: 'AudioRelay' },
                { keyword: 'DroidCam', label: 'DroidCam' },
                { keyword: 'High Definition', label: 'Hardware' },
                { keyword: 'communications', label: 'Comunicaciones' },
                { keyword: 'default', label: 'Predeterminado' }
            ];

            let selectedMic = null;

            for (const preferred of preferredMics) {
                selectedMic = microphones.find(m =>
                    m.label.toLowerCase().includes(preferred.keyword.toLowerCase())
                );
                if (selectedMic) {
                    //console.log(`✅ Encontrado: ${preferred.label} - ${selectedMic.label}`);
                    break;
                }
            }

            // 3. Construir constraints
            let constraints;
            if (selectedMic) {
                constraints = { audio: { deviceId: { exact: selectedMic.deviceId } } };
            } else {
                constraints = { audio: true }; // Cualquiera
            }

            // 4. Obtener stream con el micrófono elegido
            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            //const track = stream.getAudioTracks()[0];
            //console.log('Usando:', track.label);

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
                if (event.data.size > 0) {
                    audioChunksRef.current.push(event.data);
                }
            };

            mediaRecorder.onstop = () => {
                const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
                const audioUrl = URL.createObjectURL(audioBlob);
                setAudioBlob(audioBlob);
                setAudioURL(audioUrl);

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

    // Detener grabación
    const stopRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);

            if (recordingTimerRef.current) {
                clearInterval(recordingTimerRef.current);
            }
        }
    };

    // Subir audio grabado
    const uploadRecordedAudio = async () => {
        if (!audioBlob) return;

        try {
            const file = new File([audioBlob], `grabacion-${Date.now()}.webm`, { type: 'audio/webm' });
            const formData = new FormData();
            formData.append('audio', file);

            const response = await subirAudioDocumento(usuarioId, carpeta_id, documento_id, formData);

            const audioUrl = response.ruta.startsWith('http')
                ? response.ruta
                : `${API_URL}${response.ruta}`;

            // Insertar el audio en el editor
            editor.chain().focus().setAudio({
                src: audioUrl,
                title: 'Audio grabado',
            }).run();

            // Limpiar estado
            setAudioBlob(null);
            setAudioURL(null);
            setRecordingTime(0);
            setShowAudioModal(false);

        } catch (error) {
            console.error("Error subiendo audio grabado:", error);
            alert("Error al subir el audio grabado");
        }
    };

    // Cancelar grabación
    const cancelRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
        }
        if (recordingTimerRef.current) {
            clearInterval(recordingTimerRef.current);
        }

        // Limpiar estado
        setIsRecording(false);
        setAudioBlob(null);
        setAudioURL(null);
        setRecordingTime(0);
        setShowAudioModal(false);
    };

    // Formatear tiempo de grabación (segundos → MM:SS)
    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };














    if (cargando) {
        return <p>Cargando documento...</p>;
    }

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

                    {/*color fondo de la letra*/}
                    <div className="toolbar-grupo highlight-grupo">
                        <button
                            onClick={() => editor.chain().focus().toggleHighlight({ color: highlightColor }).run()}
                            className={`toolbar-btn ${editor?.isActive('highlight') ? 'active' : ''}`}
                            title="Resaltar texto"
                        >
                            <Highlighter size={18} color={highlightColor} />
                        </button>

                        <button
                            className="toolbar-btn color-dropdown-btn"
                            onClick={() => setShowColorMenu(!showColorMenu)}
                            title="Elegir color de resaltado"
                        >
                            <ChevronDown size={14} />
                        </button>

                        {showColorMenu && (
                            <div className="color-menu">
                                {colorOptions.map((color) => (
                                    <button
                                        key={color.value}
                                        className={`color-option ${highlightColor === color.value ? 'active' : ''}`}
                                        onClick={() => applyHighlight(color.value)}
                                        title={color.name}
                                    >
                                        <span
                                            className="color-swatch"
                                            style={{ backgroundColor: color.value }}
                                        />
                                    </button>
                                ))}
                                <div className="color-divider"></div>
                                <input
                                    type="color"
                                    value={highlightColor}
                                    onChange={(e) => applyHighlight(e.target.value)}
                                    className="color-picker-native"
                                    title="Color personalizado"
                                />
                            </div>
                        )}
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

                    <div className="toolbar-divider"></div>

                    <div className="toolbar-grupo">
                        <button
                            onClick={handleExportPDF}
                            className="toolbar-btn"
                            title="Exportar a PDF"
                        >
                            <FileDown size={18} />
                        </button>
                    </div>

                    <div className="toolbar-divider"></div>


                    <div className="toolbar-grupo" ref={menuDesplegableRef}>
                        {/* Botón + */}
                        <button
                            onClick={() => setOpenMenuDesplegable(!openMenuDesplegable)}
                            className="toolbar-btn plus-btn"
                            title="Añadir"
                        >
                            <Plus size={18} />
                        </button>

                        {/* Menú desplegable */}
                        {openMenuDesplegable && (
                            <div className="dropdown-menu">
                                {/*botón para insertar bloque de mermaid*/}
                                <button
                                    onClick={() => {
                                        setShowMermaidModal(true);
                                        setOpenMenuDesplegable(false);
                                    }}
                                    className="dropdown-item"
                                >
                                    <Shapes size={16} />
                                    <span>Diagrama Mermaid</span>
                                </button>

                                {/*boton para insertar bloque de código*/}
                                <button
                                    onClick={() => {
                                        editor.chain().focus().setCodeExecutor({
                                            languageId: 71,
                                            code: ''
                                        }).run();
                                        setOpenMenuDesplegable(false);
                                    }}
                                    className="dropdown-item"
                                >
                                    <Code2 size={16} />
                                    <span>Código Ejecutable</span>
                                </button>

                                {/*boton para insertar imagen */}
                                     <button
                                    onClick={() => fileInputRef.current?.click()}
                                    className="dropdown-item"
                                    title="Insertar imagen"
                                >
                                    <ImageIcon size={18} />
                                    <span>Subir Imagen</span>
                                </button>
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    onChange={handleFileSelect}
                                    accept="image/*"
                                    style={{ display: 'none' }}
                                />

                                {/* Subir Audio */}
                                <button
                                    onClick={() => {
                                        audioInputRef.current?.click();
                                    }}
                                    className="dropdown-item"
                                >
                                    <Upload size={16} />
                                    <span>Subir Audio</span>
                                </button>
                                <input
                                    type="file"
                                    ref={audioInputRef}
                                    onChange={handleAudioFileSelect}
                                    accept="audio/*"
                                    style={{ display: 'none' }}
                                />

                                {/* grabar audio */}
                                <button
                                    onClick={() => {
                                        setShowAudioModal(true);
                                    }}
                                    className="dropdown-item"
                                >
                                    <Mic size={16} />
                                    <span>Grabar Audio</span>
                                </button>

                                {/* dibujar dibujo */}
                                { <button
                                    onClick={() => {
                                        editor.chain().focus().setDrawing().run();
                                        setOpenMenuDesplegable(false);
                                    }}
                                    className="dropdown-item"
                                >
                                    <PenTool size={16} />
                                    <span>Dibujar</span>
                                </button> }
                                {/*
                                <button
                                    onClick={() => {
                                        editor.chain().focus().setMathDrawing().run();
                                        setOpenMenuDesplegable(false);
                                    }}
                                    className="dropdown-item"
                                >
                                    <FunctionSquare size={16} />
                                    <span>Dibujo Matemático</span>
                                </button> */}

                                {/*Hoja de cálculo*/}
                                <button
                                    onClick={() => {
                                        editor.chain().focus().setSpreadsheet().run();
                                        setOpenMenuDesplegable(false);
                                    }}
                                    className="dropdown-item"
                                >
                                    <FileSpreadsheet size={16} />
                                    <span>Hoja de Cálculo</span>
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Área de edición */}
            <div className="editor-content-wrapper">
                <EditorContent editor={editor} className="editor-content"/>
            </div>

            <MermaidInsertModal
                isOpen={showMermaidModal}
                onClose={() => setShowMermaidModal(false)}
                onInsert={handleInsertMermaid}
            />

            {/* MODAL DE GRABACIÓN DE AUDIO */}
            {showAudioModal && (
                <div className="modal-overlay" onClick={cancelRecording}>
                    <div className="audio-modal" onClick={e => e.stopPropagation()}>
                        <div className="audio-modal-header">
                            <h3>
                                <Mic size={20} />
                                Grabar Audio
                            </h3>
                            <button className="modal-close" onClick={cancelRecording}>
                                ×
                            </button>
                        </div>

                        <div className="audio-modal-body">
                            {!audioBlob ? (
                                /* Estado: Grabando o listo para grabar */
                                <div className="recording-section">
                                    <div className={`recording-indicator ${isRecording ? 'recording' : ''}`}>
                                        <div className="recording-pulse"></div>
                                        <Mic size={48} />
                                    </div>

                                    <div className="recording-timer">
                                        {isRecording ? (
                                            <span className="timer-active">{formatTime(recordingTime)}</span>
                                        ) : (
                                            <span className="timer-idle">00:00</span>
                                        )}
                                    </div>

                                    <div className="recording-controls">
                                        {!isRecording ? (
                                            <button
                                                className="btn-record-start"
                                                onClick={startRecording}
                                            >
                                                <Mic size={20} />
                                                Iniciar Grabación
                                            </button>
                                        ) : (
                                            <button
                                                className="btn-record-stop"
                                                onClick={stopRecording}
                                            >
                                                <StopCircle size={20} />
                                                Detener
                                            </button>
                                        )}
                                    </div>

                                    {isRecording && (
                                        <p className="recording-hint">
                                            Grabando... Pulsa detener cuando termines
                                        </p>
                                    )}
                                </div>
                            ) : (
                                /* Estado: Audio grabado, previsualización */
                                <div className="preview-section">
                                    <div className="preview-icon">
                                        <Music size={48} />
                                    </div>

                                    <audio
                                        controls
                                        src={audioURL}
                                        className="audio-preview"
                                    />

                                    <div className="preview-info">
                                        <p>Duración: {formatTime(recordingTime)}</p>
                                        <p>Tamaño: {(audioBlob.size / 1024).toFixed(1)} KB</p>
                                    </div>

                                    <div className="preview-controls">
                                        <button
                                            className="btn-discard"
                                            onClick={() => {
                                                setAudioBlob(null);
                                                setAudioURL(null);
                                                setRecordingTime(0);
                                            }}
                                        >
                                            <Trash2 size={16} />
                                            Descartar
                                        </button>
                                        <button
                                            className="btn-upload"
                                            onClick={uploadRecordedAudio}
                                        >
                                            <Upload size={16} />
                                            Insertar en Documento
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}