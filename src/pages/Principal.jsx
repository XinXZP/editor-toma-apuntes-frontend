import {useNavigate} from "react-router-dom";
import CompartirModal from "../components/CompartirModal";
import React, {useEffect, useState} from "react";
import "./Principal.css";
import {
    cambiarPathCarpeta,
    crearCarpeta,
    eliminarCarpeta,
    obtenerCarpetas,
    renombrarCarpeta
} from "../services/carpetaService.jsx";
import {
    cambiarPathDocumento,
    crearDocumento,
    eliminarDocumento,
    obtenerDocumentos,
    renombrarDocumento
} from "../services/documentoService.jsx";

const API_URL = "http://localhost:8080/api/tfg-editor/usuario/";

export default function Principal() {

    const usuario_nombre = sessionStorage.getItem("usuario_nombre");
    const navigate = useNavigate();
    const [showLogoutModal, setShowLogoutModal] = useState(false);
    const [carpetas, setCarpetas] = useState([]);
    const [documentos, setDocumentos] = useState([]);
    const usuarioId = sessionStorage.getItem("usuario_id");

    const [showCrearCarpeta, setShowCrearCarpeta] = useState(false);
    const [showCrearDocumento, setShowCrearDocumento] = useState(false);

    const [tituloCarpeta, setTituloCarpeta] = useState("");
    const [tituloDocumento, setTituloDocumento] = useState("");

    const [carpetaActual, setCarpetaActual] = useState(null);
    const [ruta, setRuta] = useState([]);

    //para controlar eliminar una carpeta o doc
    const [menuContextual, setMenuContextual] = useState(null);
    const [showEliminarModal, setShowEliminarModal] = useState(false);
    const [itemAEliminar, setItemAEliminar] = useState(null);

    //para renombrar una carpeta o doc
    const [showRenombrarModal, setShowRenombrarModal] = useState(false);
    const [itemARenombrar, setItemARenombrar] = useState(null);
    const [nuevoTitulo, setNuevoTitulo] = useState("");

    //para cambiar el path de un elemento
    const [dragItem, setDragItem] = useState(null);

    //buscador
    const [searchTerm, setSearchTerm] = useState("");

    //error crear carpeta o documento
    const [errorNombre, setErrorNombre] = useState("");

    //compartir
    const [showCompartirModal, setShowCompartirModal] = useState(false);
    const [itemACompartir, setItemACompartir] = useState(null);

    // ← NUEVO: Permiso sobre la carpeta actual
    const [permisoCarpetaActual, setPermisoCarpetaActual] = useState('PROPIETARIO');


    //se usa para comprobar si después de acceder al sistema y token es invalidado, por tanto se tiene que cerrar sesión
    useEffect(() => {
        const token = sessionStorage.getItem("token");
        if (!token) {
            navigate("/login");
        }
    }, []);

    // ← NUEVO: Obtener permiso cuando cambia la carpeta actual
    useEffect(() => {
        const fetchPermiso = async () => {
            const token = sessionStorage.getItem("token");

            if (!carpetaActual) {
                setPermisoCarpetaActual('PROPIETARIO');
                return;
            }

            try {
                // Si el usuario es el propietario de la carpeta actual
                if (carpetaActual.usuarioId === Number(usuarioId)) {
                    setPermisoCarpetaActual('PROPIETARIO');
                    return;
                }

                // Obtener permiso del backend
                const response = await fetch(
                    `${API_URL}${usuarioId}/carpeta/${carpetaActual.id}/permiso`,
                    {
                        headers: {
                            'Authorization': `Bearer ${token}`,
                            'Content-Type': 'application/json'
                        }
                    }
                );
                const data = await response.json();
                setPermisoCarpetaActual(data.permiso || 'LECTURA');
            } catch (error) {
                console.error("Error obteniendo permiso:", error);
                setPermisoCarpetaActual('LECTURA');
            }
        };

        fetchPermiso();
    }, [carpetaActual, usuarioId]);

    //obtener las carpetas y documentos de usuario
    useEffect(() => {
        const fetchData = async () => {
            try {
                const id = carpetaActual?.id || 0;
                const dataCarpeta = await obtenerCarpetas(usuarioId, `${id}`);
                console.log("carpetas:", dataCarpeta);
                setCarpetas(dataCarpeta);
                const dataDocumento = await obtenerDocumentos(usuarioId, `${id}`);
                console.log("documentos:", dataDocumento);
                setDocumentos(dataDocumento);
            } catch (error) {
                console.error(error);
            }
        };

        fetchData();
    }, [carpetaActual]);

    // ← NUEVO: Helper para verificar permisos
    const puedeEditar = () => {
        return ['PROPIETARIO', 'ADMINISTRACION', 'EDICION'].includes(permisoCarpetaActual);
    };

    const puedeEliminar = () => {
        return ['PROPIETARIO', 'ADMINISTRACION'].includes(permisoCarpetaActual);
    };

    const puedeCompartir = () => {
        return ['PROPIETARIO', 'ADMINISTRACION'].includes(permisoCarpetaActual);
    };

    const puedeArrastrar = () => {
        return puedeEditar();
    };

    //función de crear carpeta
    const handleCrearCarpeta = async () => {
        try {
            setErrorNombre("");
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
            setErrorNombre(error?.mensaje || "Ya existe una carpeta con ese nombre");
        }
    };

    //función crear documento
    const handleCrearDocumento = async () => {
        try {
            setErrorNombre("");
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
            setErrorNombre(error?.mensaje || "Ya existe un documento con ese nombre");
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
        setSearchTerm("");
        navigate(`/usuario/${usuarioId}/carpeta/${carpeta.id}`);
    };

    const irARaiz = () => {
        setRuta([]);
        setCarpetaActual(null);
        setPermisoCarpetaActual('PROPIETARIO');

        navigate(`/usuario/${usuarioId}/carpeta/0`);
    };

    const navegarABreadcrumb = (index) => {
        const nuevaRuta = ruta.slice(0, index + 1);
        setRuta(nuevaRuta);

        const carpeta = nuevaRuta[nuevaRuta.length - 1];
        setCarpetaActual(carpeta);

        navigate(`/usuario/${usuarioId}/carpeta/${carpeta.id}`);
    };

    //eliminar carpeta no doc
    const confirmarEliminar = async () => {
        try {
            const { item, tipo } = itemAEliminar;

            if (tipo === "carpeta") {
                await eliminarCarpeta(usuarioId, item.id);
            } else {
                await eliminarDocumento(usuarioId, item.elementoPadreId, item.id);
            }

            const id = carpetaActual?.id || 0;

            const nuevasCarpetas = await obtenerCarpetas(usuarioId, `${id}`);
            const nuevosDocs = await obtenerDocumentos(usuarioId, `${id}`);

            setCarpetas(nuevasCarpetas);
            setDocumentos(nuevosDocs);

            setShowEliminarModal(false);
            setItemAEliminar(null);

        } catch (error) {
            console.error(error);
        }
    };

    //renombrar
    const handleRenombrar = async () => {
        if (!itemARenombrar || nuevoTitulo.trim() === "") return;
        try {
            const { item, tipo } = itemARenombrar;

            if (tipo === "carpeta") {
                await renombrarCarpeta(usuarioId, item.id, nuevoTitulo);
            } else {
                await renombrarDocumento(usuarioId, item.elementoPadreId, item.id, nuevoTitulo);
            }

            const id = carpetaActual?.id || 0;

            const nuevasCarpetas = await obtenerCarpetas(usuarioId, `${id}`);
            const nuevosDocs = await obtenerDocumentos(usuarioId, `${id}`);

            setCarpetas(nuevasCarpetas);
            setDocumentos(nuevosDocs);

            setShowRenombrarModal(false);
            setItemARenombrar(null);
            setNuevoTitulo("");
        } catch (error) {
            console.error("Error renombrando:", error);
        }
    };

    //Cerrar menú de clic derecho al hacer click fuera
    useEffect(() => {
        const handleClick = () => setMenuContextual(null);
        window.addEventListener("click", handleClick);
        return () => window.removeEventListener("click", handleClick);
    }, []);


    //Arrastrar un elemento
    const handleDrop = async (nuevoPadreId) => {
        if (!dragItem || !puedeArrastrar()) return;

        try {
            if (dragItem.tipo === "carpeta") {
                await cambiarPathCarpeta(usuarioId, dragItem.id, nuevoPadreId);
            }
            else {
                await cambiarPathDocumento(usuarioId, dragItem.elementoPadreId, dragItem.id, nuevoPadreId);
            }

            const id = carpetaActual?.id || 0;

            const nuevasCarpetas = await obtenerCarpetas(usuarioId, `${id}`);
            const nuevosDocs = await obtenerDocumentos(usuarioId, `${id}`);

            setCarpetas(nuevasCarpetas);
            setDocumentos(nuevosDocs);

            setDragItem(null);

        } catch (error) {
            console.error(error);
        }

        setDragItem(null);
    };

    //buscador
    const carpetasFiltradas = searchTerm
        ? carpetas.filter(carpeta =>
            carpeta.titulo.toLowerCase().includes(searchTerm.toLowerCase())
        )
        : carpetas;

    const documentosFiltrados = searchTerm
        ? documentos.filter(doc =>
            doc.titulo.toLowerCase().includes(searchTerm.toLowerCase())
        )
        : documentos;


    return (
        <div className="container-fluid">

            {/* 🔝 BARRA SUPERIOR */}
            <div className="topbar">

                {/* IZQUIERDA */}
                <div className="topbar-left">
                    {/* ← NUEVO: Botones solo si tiene permiso de edición */}
                    {puedeEditar() && (
                        <>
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
                        </>
                    )}
                </div>

                {/* BUSCADOR */}
                <div className="topbar-center">
                    <div className="search-container">
                        <span className="search-icon">🔍</span>
                        <input
                            type="text"
                            className="search-input"
                            placeholder="Buscar carpetas o documentos..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                        {searchTerm && (
                            <button
                                className="search-clear"
                                onClick={() => setSearchTerm("")}
                            >
                                ✕
                            </button>
                        )}
                    </div>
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
                                    sessionStorage.clear();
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
                            className="nombre-input"
                            onChange={(e) => {
                                setTituloCarpeta(e.target.value);
                                setErrorNombre("");
                            }}
                        />
                        {errorNombre && (
                            <p className="error-text">{errorNombre}</p>
                        )}

                        <div className="modal-buttons">
                            <button
                                className="btn-cancel"
                                onClick={() => setShowCrearCarpeta(false)}
                            >
                                Cancelar
                            </button>

                            <button
                                className="btn-confirm-nombreCarDoc"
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
                            className="nombre-input"
                            onChange={(e) => {
                                setTituloDocumento(e.target.value);
                                setErrorNombre("");
                            }}
                        />
                        {errorNombre && (
                            <p className="error-text">{errorNombre}</p>
                        )}

                        <div className="modal-buttons">
                            <button
                                className="btn-cancel"
                                onClick={() => setShowCrearDocumento(false)}
                            >
                                Cancelar
                            </button>

                            <button
                                className="btn-confirm-nombreCarDoc"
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
                                onDragOver={(e) => puedeArrastrar() && e.preventDefault()}
                                onDrop={() => puedeArrastrar() && handleDrop(carpeta.id)}
                            >
                                {carpeta.titulo}
                            </span>
                        </React.Fragment>
                    ))}
                </div>

                {/* RESULTADOS DE BÚSQUEDA */}
                {searchTerm && (
                    <div className="search-results-info">
                        <span>
                            Resultados para "<strong>{searchTerm}</strong>" —
                            {carpetasFiltradas.length} carpetas, {documentosFiltrados.length} documentos
                        </span>
                        <button
                            className="clear-search-btn"
                            onClick={() => setSearchTerm("")}
                        >
                            Limpiar búsqueda
                        </button>
                    </div>
                )}

                {/*si no hay ningún elemento creado*/}
                {!searchTerm && carpetas.length === 0 && documentos.length === 0 && (
                    <p className="text-center text-gray-500 mt-8">
                        No hay ningún elemento creado
                    </p>
                )}

                {/* MENSAJE: NO HAY RESULTADOS */}
                {searchTerm && carpetasFiltradas.length === 0 && documentosFiltrados.length === 0 && (
                    <p className="text-center text-gray-500 mt-8">
                        No se encontraron resultados para "<strong>{searchTerm}</strong>"
                    </p>
                )}

                {/* CARPETAS FILTRADAS */}
                {carpetasFiltradas.map(carpeta => (
                    <div
                        key={carpeta.id}
                        className="item carpeta"
                        draggable={puedeArrastrar()}
                        onDragStart={puedeArrastrar() ? () =>
                                setDragItem({ id: carpeta.id, tipo: "carpeta", elementoPadreId: carpeta.elementoPadreId })
                            : undefined}
                        onDragOver={(e) => puedeArrastrar() && e.preventDefault()}
                        onDrop={() => puedeArrastrar() && handleDrop(carpeta.id)}
                        onClick={() => entrarEnCarpeta(carpeta)}
                        onContextMenu={(e) => {
                            e.preventDefault();
                            setMenuContextual({
                                x: e.pageX,
                                y: e.pageY,
                                item: carpeta,
                                tipo: "carpeta"
                            });
                        }}
                    >
                        <div className="item-info">
                            <span className="item-name">
                                📁 {carpeta.titulo}
                                {carpeta.compartido && (
                                    <span className="badge-compartido" title={`Compartido por ${carpeta.nombrePropietario}`}>
                                        🔗
                                    </span>
                                )}
                            </span>

                            <span className="item-date">creada: {formatDate(carpeta.fechaCreacion)}</span>
                        </div>
                    </div>
                ))}

                {/* DOCUMENTOS FILTRADOS */}
                {documentosFiltrados.map(doc => (
                    <div
                        key={doc.id}
                        className="item documento"
                        draggable={puedeArrastrar()}
                        onDragStart={puedeArrastrar() ? () =>
                                setDragItem({ id: doc.id, tipo: "documento", elementoPadreId: doc.elementoPadreId })
                            : undefined}
                        onClick={() => {
                            setSearchTerm("");
                            const carpetaId = doc.elementoPadreId ?? 0;
                            window.open(`/usuario/${usuarioId}/carpeta/${carpetaId}/documento/${doc.id}`);
                        }}
                        onContextMenu={(e) => {
                            e.preventDefault();
                            setMenuContextual({
                                x: e.pageX,
                                y: e.pageY,
                                item: doc,
                                tipo: "documento"
                            });
                        }}
                    >
                        <div className="item-info">
                            <span className="item-name">
                                📄 {doc.titulo}
                                {doc.compartido && (
                                    <span className="badge-compartido" title={`Compartido por ${doc.nombrePropietario}`}>
                                        🔗
                                    </span>
                                )}
                            </span>
                            <span className="item-date">modificado: {formatDate(doc.fechaModificacion)}</span>
                        </div>
                    </div>
                ))}

                {/*menú de clic derecho*/}
                {menuContextual && (
                    <div
                        className="menu-contextual"
                        style={{
                            top: menuContextual.y,
                            left: menuContextual.x
                        }}
                    >
                        {/* Renombrar: solo EDICION, ADMINISTRACION o PROPIETARIO */}
                        {puedeEditar() && (
                            <div
                                className="menu-item"
                                onClick={() => {
                                    setItemARenombrar(menuContextual);
                                    setShowRenombrarModal(true);
                                    setMenuContextual(null);
                                }}
                            >
                                Renombrar
                            </div>
                        )}

                        {/* Eliminar: solo PROPIETARIO o ADMINISTRACION */}
                        {puedeEliminar() && (!menuContextual.item.compartido || menuContextual.item.nivelPermiso === 'ADMINISTRACION') && (
                            <div
                                className="menu-item"
                                onClick={() => {
                                    setItemAEliminar(menuContextual);
                                    setShowEliminarModal(true);
                                    setMenuContextual(null);
                                }}
                            >
                                Eliminar
                            </div>
                        )}

                        {/* Compartir: solo PROPIETARIO o ADMINISTRACION */}
                        {puedeCompartir() && (!menuContextual.item.compartido || menuContextual.item.nivelPermiso === 'ADMINISTRACION') && (
                            <div
                                className="menu-item"
                                onClick={() => {
                                    setItemACompartir(menuContextual);
                                    setShowCompartirModal(true);
                                    setMenuContextual(null);
                                }}
                            >
                                Compartir
                            </div>
                        )}
                    </div>
                )}

                {/*ventanilla de confimación de eliminar*/}
                {showEliminarModal && (
                    <div className="modal-overlay">
                        <div className="modal">
                            <p>
                                <strong>Eliminar</strong><br />
                                ¿Seguro que quieres eliminar{" "}
                                <b>{itemAEliminar?.item?.titulo}</b>?
                            </p>

                            <div className="modal-buttons">
                                <button
                                    className="btn-cancel"
                                    onClick={() => setShowEliminarModal(false)}
                                >
                                    Cancelar
                                </button>

                                <button
                                    className="btn-confirm"
                                    onClick={confirmarEliminar}
                                >
                                    Eliminar
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/*ventanilla para renombrar*/}
                {showRenombrarModal && itemARenombrar && (
                    <div className="modal-overlay">
                        <div className="modal">
                            <h3>Renombrar {itemARenombrar.tipo}</h3>

                            <input
                                type="text"
                                value={nuevoTitulo}
                                placeholder="Nuevo nombre"
                                className="nombre-input"
                                onChange={(e) => setNuevoTitulo(e.target.value)}
                            />

                            <div className="modal-buttons">
                                <button
                                    className="btn-cancel"
                                    onClick={() => setShowRenombrarModal(false)}
                                >
                                    Cancelar
                                </button>

                                <button
                                    className="btn-confirm-nombreCarDoc"
                                    onClick={handleRenombrar}
                                >
                                    Guardar
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* MODAL COMPARTIR */}
                {showCompartirModal && itemACompartir && (
                    <CompartirModal
                        isOpen={showCompartirModal}
                        onClose={() => {
                            setShowCompartirModal(false);
                            setItemACompartir(null);
                        }}
                        recursoId={itemACompartir.item.id}
                        tipoRecurso={itemACompartir.tipo === "documento" ? "DOCUMENTO" : "CARPETA"}
                        tituloRecurso={itemACompartir.item.titulo}
                        puedeAdministrar={true}
                        usuarioActualId={usuarioId}
                    />
                )}

            </div>
        </div>
    );
}