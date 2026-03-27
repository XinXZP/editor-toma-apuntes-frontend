import {useNavigate} from "react-router-dom";
import React, {useEffect, useState} from "react";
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

    const [carpetaActual, setCarpetaActual] = useState(null);
    const [ruta, setRuta] = useState([]);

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
                const id = carpetaActual?.id || 0;
                const dataCarpeta = await obtenerCarpetas(usuarioId, `${id}`); //el valor cero es la carpeta raíz
                console.log("carpetas:", dataCarpeta);
                setCarpetas(dataCarpeta);
                const dataDocumento = await obtenerDocumentos(usuarioId, `${id}`);
                console.log("documentos:", dataCarpeta)
                setDocumentos(dataDocumento);
            } catch (error) {
                console.error(error);
            }
        };

        fetchData();
    }, [carpetaActual]);

    //función de crear carpeta
    const handleCrearCarpeta = async () => {
        try {
            const carpetaNueva = {
                usuarioId: Number(usuarioId),
                titulo: tituloCarpeta,
                elementoPadreId: carpetaActual?.id || 0
            };
            await crearCarpeta(usuarioId, carpetaNueva);

            setTituloCarpeta("");
            setShowCrearCarpeta(false);

            // refrescar
            const data = await obtenerCarpetas(usuarioId, `${carpetaActual?.id || 0}`);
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
                elementoPadreId: carpetaActual?.id || 0
            };
            await crearDocumento(usuarioId, `${carpetaActual?.id || 0}`, documentoNuevo);

            setTituloDocumento("");
            setShowCrearDocumento(false);

            const data = await obtenerDocumentos(usuarioId, `${carpetaActual?.id || 0}`);
            setDocumentos(data);

        } catch (error) {
            console.error(error);
        }
    };

    const formatDate = (dateString) => {
        if (!dateString) return 'Fecha no disponible';

        const date = new Date(dateString);
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();

        return `${day}/${month}/${year}`;
    };

    const entrarEnCarpeta = (carpeta) => {
        setRuta(prev => [...prev, carpeta]);
        setCarpetaActual(carpeta);

        navigate(`/usuario/${usuarioId}/carpeta/${carpeta.id}`);
    };

    const irARaiz = () => {
        setRuta([]);
        setCarpetaActual(null);

        navigate(`/usuario/${usuarioId}/carpeta/0`);
    };

    const navegarABreadcrumb = (index) => {
        const nuevaRuta = ruta.slice(0, index + 1);
        setRuta(nuevaRuta);

        const carpeta = nuevaRuta[nuevaRuta.length - 1];
        setCarpetaActual(carpeta);

        navigate(`/usuario/${usuarioId}/carpeta/${carpeta.id}`);
    };

    return (
        <div className="container-fluid">

            {/* 🔝 BARRA SUPERIOR */}
            <div className="topbar">

                {/* IZQUIERDA */}
                <div className="topbar-left">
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
                </div>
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

            <div>
            {/* CONTENIDO */}
            <div className="breadcrumb">
                <span
                    className="breadcrumb-item"
                    onClick={irARaiz}
                >
                    Mis apuntes
                </span>

                {ruta.map((carpeta, index) => (
                    <React.Fragment key={carpeta.id}>
                        <span className="breadcrumb-separator"> &gt; </span>
                        <span
                            className="breadcrumb-item"
                            onClick={() => navegarABreadcrumb(index)}
                        >
                            {carpeta.titulo}
                        </span>
                    </React.Fragment>
                ))}
            </div>

            {/* CARPETAS */}
            {carpetas.map(carpeta => (
                <div
                    key={carpeta.id}
                    className="item carpeta"
                    onClick={() => entrarEnCarpeta(carpeta)}
                >
                    <div className="item-info">
                        <span className="item-name">📁 {carpeta.titulo}</span>
                        <span className="item-date">creada: {formatDate(carpeta.fechaCreacion)}</span>
                    </div>
                </div>
            ))}

            {/* DOCUMENTOS */}
            {documentos.map(doc => (
                <div
                    key={doc.id}
                    className="item documento"
                    onClick={() => navigate(`/usuario/${usuarioId}/documento/${doc.id}`)}
                >
                    <div className="item-info">
                        <span className="item-name">📄 {doc.titulo}</span>
                        <span className="item-date">modificado: {formatDate(doc.fechaModificacion)}</span>
                    </div>
                </div>
            ))}

        </div>
        </div>
    );
}