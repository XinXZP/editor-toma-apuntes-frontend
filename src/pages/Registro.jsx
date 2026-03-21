import React, { useState } from "react";
import { registrarUsuario } from "../services/usuarioService.jsx";

export default function Registro() {
    const [nombre, setNombre] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [copassword, setCopassword] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (password == copassword) {
                const usuario = {nombre, email, password};
                const resultado = await registrarUsuario(usuario);
                alert("Usuario registrado correctamente");
                console.log(resultado);
            }
            else {
                alert("La confirmación no coincide con la contraseña.");
            }
        } catch (error) {
            alert("Error al registrar usuario: " + error);
        }
    };

    return (
        <form onSubmit={handleSubmit}>
            <h2>Registro</h2>
            <input placeholder="Nombre" value={nombre} onChange={e => setNombre(e.target.value)} />
            <input placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
            <input placeholder="Contraseña" type="password" value={password} onChange={e => setPassword(e.target.value)} />
            <input placeholder="Confirmación" type="password" value={copassword} onChange={e => setCopassword(e.target.value)} />
            <button type="submit">Registrarse</button>
        </form>
    );
}