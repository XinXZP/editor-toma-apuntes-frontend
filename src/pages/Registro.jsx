import React, { useState } from "react";
import "./Registro.css";
import { registrarUsuario } from "../services/usuarioService.jsx";
import GoogleLogo from '../assets/IconoGoogle.jpg';
import {useNavigate} from "react-router-dom";

export default function Registro() {
    const [nombre, setNombre] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [copassword, setCopassword] = useState("");
    //const [showPassword, setShowPassword] = useState(false);

    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();

        /*const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;

        if (!passwordRegex.test(password)) {
            alert("La contraseña debe tener mínimo 8 caracteres, incluir mayúsculas, minúsculas, un número y un símbolo.");
            return;
        }*/

        if (password !== copassword) {
            alert("Las contraseñas no coinciden");
            return;
        }

        try {
            const usuario = {nombre, email, password};
            await registrarUsuario(usuario);
            //alert("Usuario registrado correctamente");
            navigate(`/login`);
        } catch (error) {
            alert("Error al registrar usuario: " + error);
        }
    };

    return (
        <div className="container">
            <div className="card">

                <h2>Crear cuenta nueva</h2>

                <form onSubmit={handleSubmit}>

                    <input
                        type="text"
                        placeholder="Nombre"
                        value={nombre}
                        onChange={(e) => setNombre(e.target.value)}
                        required
                    />

                    {/*el código para poner el botón que controla la visibilidad de la contraseña*/}
                    {/* <div className="input-group">
                        <input
                            type={showPassword ? "text" : "password"}
                            placeholder="Contraseña"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />


                        {password && (
                            <button
                                type="button"
                                className="toggle-password"
                                onClick={() => setShowPassword(!showPassword)}
                            >
                            </button>
                        )}
                    </div> */}

                    <input
                        type={"password"}
                        placeholder="Contraseña"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        pattern="^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$"
                        title="Mínimo 8 caracteres, con mayúsculas, minúsculas, número y símbolo"
                    />

                    <input
                        type="password"
                        placeholder="Confirmar contraseña"
                        value={copassword}
                        onChange={(e) => setCopassword(e.target.value)}
                        required
                    />

                    <button type="submit" className="btn-primary" onClick={() => setEmail("0")}>
                        Registrarse
                    </button>
                </form>

                <p
                    className="text-link"
                    onClick={() => window.location.href = "/login"} // Cambia la ruta si es diferente
                >
                    ¿Quieres iniciar sesión?
                </p>

                <div className="divider">o</div>

                <button className="btn-google" onClick={() => window.location.href = "http://localhost:8080/oauth2/authorization/google"}>
                    <img
                        src={GoogleLogo}
                        alt="Google logo"
                        className="google-logo"
                    />
                    Registrarse con Google
                </button>

            </div>
        </div>
    );
}