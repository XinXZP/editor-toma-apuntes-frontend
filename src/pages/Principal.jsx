import {useNavigate, useParams} from "react-router-dom";
import {useEffect, useState} from "react";
import "./Principal.css";
import {crearCarpeta, obtenerCarpetas} from "../services/carpetaService.jsx";
import {crearDocumento, obtenerDocumentos} from "../services/documentoService.jsx";

export default function Principal() {

    const usuario_nombre = localStorage.getItem("nombre");
    const navigate = useNavigate();
    const [showLogoutModal, setShowLogoutModal] = useState(false);
    const [carpetas, setCarpetas] = useState([]);
    const [documentos, setDocumentos] = useState([]);
    const usuarioId = localStorage.getItem("usuario_id");

    const [showCrearCarpeta, setShowCrearCarpeta] = useState(false);
    const [showCrearDocumento, setShowCrearDocumento] = useState(false);

    const [tituloCarpeta, setTituloCarpeta] = useState("");
    const [tituloDocumento, setTituloDocumento] = useState("");

    //se usa para comprobar si después de acceder al sistema y token es invalidado, por tanto se tiene que cerrar sesión
    useEffect(() => {
        const token = localStorage.getItem("token");

        if (!token) {
            navigate("/login");
        }
    }, []);

    //obtener las carpetas y documentos de usuario
    useEffect(() => {
        const fetchData = async () => {
            try {
                const dataCarpeta = await obtenerCarpetas(usuarioId, '0'); //el valor cero es la carpeta raíz
                console.log("carpetas:", dataCarpeta);
                setCarpetas(dataCarpeta);
                const dataDocumento = await obtenerDocumentos(usuarioId, '0');
                console.log("documentos:", dataCarpeta)
                setDocumentos(dataDocumento);
            } catch (error) {
                console.error(error);
            }
        };

        fetchData();
    }, []);

    //función de crear carpeta
    const handleCrearCarpeta = async () => {
        try {
            const carpetaNueva = {
                usuarioId: Number(usuarioId),
                titulo: tituloCarpeta,
                elementoPadreId: 0
            };
            await crearCarpeta(usuarioId, carpetaNueva);

            setTituloCarpeta("");
            setShowCrearCarpeta(false);

            // refrescar
            const data = await obtenerCarpetas(usuarioId, "0");
            setCarpetas(data);

        } catch (error) {
            console.error(error);
        }
    };

    //función crear documento
    const handleCrearDocumento = async () => {
        try {
            const documentoNuevo = {
                usuarioId: Number(usuarioId),
                titulo: tituloDocumento,
                elementoPadreId: 0
            };
            await crearDocumento(usuarioId, "0", documentoNuevo);

            setTituloDocumento("");
            setShowCrearDocumento(false);

            const data = await obtenerDocumentos(usuarioId, "0");
            setDocumentos(data);

        } catch (error) {
            console.error(error);
        }
    };

    return (
        <div className="container">

            {/* 🔝 BARRA SUPERIOR */}
            <div className="topbar">

                {/* IZQUIERDA */}
                <button
                    className="btn-create"
                    onClick={() => setShowCrearCarpeta(true)}
                >
                    + Carpeta
                </button>

                <button
                    className="btn-create"
                    onClick={() => setShowCrearDocumento(true)}
                >
                    + Documento
                </button>

                {/* DERECHA */}
                <div className="topbar-right">
                    <span className="user-name">{usuario_nombre}</span>

                    <button
                        className="btn-logout"
                        onClick={() => setShowLogoutModal(true)}
                    >
                        Cerrar sesión
                    </button>
                </div>
            </div>

            {/* MODAL LOGOUT */}
            {showLogoutModal && (
                <div className="modal-overlay">
                    <div className="modal">
                        <p><strong>Cerrar sesión</strong><br/>¿Seguro que quieres salir?</p>

                        <div className="modal-buttons">
                            <button
                                className="btn-cancel"
                                onClick={() => setShowLogoutModal(false)}
                            >
                                Cancelar
                            </button>

                            <button
                                className="btn-confirm"
                                onClick={() => {
                                    localStorage.clear();
                                    navigate("/login");
                                }}
                            >
                                Cerrar sesión
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/*MODAL CREAR CARPETA*/}
            {showCrearCarpeta && (
                <div className="modal-overlay">
                    <div className="modal">
                        <h3>Nueva carpeta</h3>

                        <input
                            type="text"
                            placeholder="Nombre de la carpeta"
                            value={tituloCarpeta}
                            onChange={(e) => setTituloCarpeta(e.target.value)}
                        />

                        <div className="modal-buttons">
                            <button
                                className="btn-cancel"
                                onClick={() => setShowCrearCarpeta(false)}
                            >
                                Cancelar
                            </button>

                            <button
                                className="btn-confirm"
                                onClick={handleCrearCarpeta}
                            >
                                Crear
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/*MODAL CREAR DOCUMENTO*/}
            {showCrearDocumento && (
                <div className="modal-overlay">
                    <div className="modal">
                        <h3>Nuevo documento</h3>

                        <input
                            type="text"
                            placeholder="Nombre del documento"
                            value={tituloDocumento}
                            onChange={(e) => setTituloDocumento(e.target.value)}
                        />

                        <div className="modal-buttons">
                            <button
                                className="btn-cancel"
                                onClick={() => setShowCrearDocumento(false)}
                            >
                                Cancelar
                            </button>

                            <button
                                className="btn-confirm"
                                onClick={handleCrearDocumento}
                            >
                                Crear
                            </button>
                        </div>
                    </div>
                </div>
            )}


            {/* CONTENIDO */}
            <h2>Mis archivos</h2>

            {/* CARPETAS */}
            <h3>Carpetas</h3>
            {carpetas.map(carpeta => (
                <div
                    key={carpeta.id}
                    className="item carpeta"
                    onClick={() => navigate(`/usuario/${usuarioId}/carpeta/${carpeta.id}`)}
                >
                    📁 {carpeta.titulo}
                </div>
            ))}

            {/* DOCUMENTOS */}
            <h3>Documentos</h3>
            {documentos.map(doc => (
                <div
                    key={doc.id}
                    className="item documento"
                    onClick={() => navigate(`/usuario/${usuarioId}/documento/${doc.id}`)}
                >
                    📄 {doc.titulo}
                </div>
            ))}

        </div>
    );
}