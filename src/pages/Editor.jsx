import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {useEffect, useRef, useState} from "react";
import { useParams } from "react-router-dom";
import {obtenerDocumento, guardarDocumento} from "../services/documentoService";

export default function Editor() {
    const usuarioId = localStorage.getItem("usuario_id");
    const { carpeta_id, documento_id } = useParams();

    const [contenidoInicial, setContenidoInicial] = useState("");

    // tiempo de espera para guardar automáticamente los cambios
    const saveTimeout = useRef(null);

    //guardar automático con debounce + guardado al salir de la página web
    const [guardando, setGuardando] = useState(false);

    const editor = useEditor({
        extensions: [StarterKit],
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

    // guardar
    /*const handleGuardar = async () => {
        try {
            const contenido = editor.getHTML();
            await guardarDocumento(usuarioId, carpeta_id, documento_id, contenido);
            alert("Guardado");
        } catch (error) {
            console.error(error);
        }
    };*/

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









    if (!contenidoInicial) return <p>Cargando documento...</p>;

    return (
        <div className="editor-container">
            <h2>Editor</h2>

            <p className="estado-guardado">
                {guardando ? "Guardando..." : "Todos los cambios guardados"}
            </p>

            <div className="toolbar">
                <button onClick={() => editor.chain().focus().toggleBold().run()}>
                    Bold
                </button>

                <button onClick={() => editor.chain().focus().toggleItalic().run()}>
                    Italic
                </button>

                <button onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}>
                    H1
                </button>

                <button onClick={() => editor.chain().focus().toggleBulletList().run()}>
                    Lista
                </button>
            </div>

            <EditorContent editor={editor} />
        </div>
    );
}