// Lista en memoria (y respaldada en localStorage)
let listaMedicamentos = JSON.parse(localStorage.getItem("mediAlertaDatos")) || [];
let medicamentoActual = null;
let intervaloTitulo = null;
const tituloOriginal = document.title;

// Referencias al DOM
const form = document.getElementById("formMedicamento");
const tabla = document.getElementById("tablaMedicamentos");
const lblEstado = document.getElementById("lblEstado");
const relojActual = document.getElementById("relojActual");
const modalAlarma = document.getElementById("modalAlarma");
const txtNombreMedicamento = document.getElementById("txtNombreMedicamento");
const btnPermiso = document.getElementById("btnPermiso");
const estadoPermiso = document.getElementById("estadoPermiso");

// --- CONFIGURACIÓN DE NOTIFICACIONES SOBRE CUALQUIER PANTALLA ---
function verificarPermisoNotificaciones() {
    if (!("Notification" in window)) {
        estadoPermiso.textContent = "Este navegador no soporta notificaciones externas.";
        return;
    }

    if (Notification.permission === "granted") {
        estadoPermiso.textContent = "✅ Alertas sobre otras pantallas activadas";
        btnPermiso.classList.add("oculto");
    } else if (Notification.permission === "denied") {
        estadoPermiso.textContent = "⚠️ Notificaciones bloqueadas en el navegador";
        btnPermiso.classList.add("oculto");
    } else {
        estadoPermiso.textContent = "Activa el permiso para ver alertas aunque minimices el navegador";
        btnPermiso.classList.remove("oculto");
    }
}

btnPermiso.addEventListener("click", () => {
    Notification.requestPermission().then(() => {
        verificarPermisoNotificaciones();
    });
});

verificarPermisoNotificaciones();

// 1. Agregar nuevo medicamento y calcular dosis automáticamente
form.addEventListener("submit", (e) => {
    e.preventDefault();

    // Pedir permiso automáticamente al programar si aún no se aceptó
    if ("Notification" in window && Notification.permission === "default") {
        Notification.requestPermission().then(() => verificarPermisoNotificaciones());
    }

    const nombre = document.getElementById("nombreMed").value.trim();
    const selectFrecuencia = document.getElementById("frecuenciaHoras");
    const selectDuracion = document.getElementById("duracionDias");

    const cadaCuantasHoras = parseInt(selectFrecuencia.value);
    const diasTratamiento = parseInt(selectDuracion.value);
    const duracionTexto = selectDuracion.options[selectDuracion.selectedIndex].text;
    const tomasRestantes = Math.round((diasTratamiento * 24) / cadaCuantasHoras);

    // Primera alerta en 10 segundos para demostrar en vivo
    const proximaToma = Date.now() + 10000;

    const nuevoMed = {
        id: Date.now(),
        nombre,
        cadaCuantasHoras,
        duracionTexto,
        tomasRestantes,
        proximaToma,
        alarmaSonando: false
    };

    listaMedicamentos.push(nuevoMed);
    guardarYRenderizar();
    form.reset();
    lblEstado.textContent = `✅ ${nombre} agregado (${tomasRestantes} tomas en total). Primera alerta en 10 segundos.`;
});

// 2. Reloj cada 1 segundo
setInterval(() => {
    const ahora = new Date();
    relojActual.textContent = ahora.toLocaleTimeString("es-AR");

    listaMedicamentos.forEach((med) => {
        if (!med.alarmaSonando && Date.now() >= med.proximaToma) {
            dispararAlarmaAutomatica(med);
        }
    });
}, 1000);

// 3. Disparar alerta visual, notificación sobre otras pantallas, sonido y voz
function dispararAlarmaAutomatica(med) {
    med.alarmaSonando = true;
    medicamentoActual = med;

    // A) Pitido de alerta
    tocarPitido();

    // B) Síntesis de voz en español
    window.speechSynthesis.cancel();
    const mensaje = new SpeechSynthesisUtterance(`Atención. Es hora de tomar tu ${med.nombre}.`);
    mensaje.lang = "es-ES";
    window.speechSynthesis.speak(mensaje);

    // C) Modal rojo en primer plano dentro de la página
    txtNombreMedicamento.textContent = med.nombre;
    modalAlarma.classList.remove("oculto");
    window.focus();

    // D) Parpadeo en el título de la pestaña
    clearInterval(intervaloTitulo);
    let alternar = false;
    intervaloTitulo = setInterval(() => {
        document.title = alternar ? `🚨 ¡TOMAR ${med.nombre.toUpperCase()}!` : "⏰ ¡HORA DE TU MEDICACIÓN!";
        alternar = !alternar;
    }, 600);

   // E) Notificación flotante de Windows sobre cualquier programa abierto
    if ("Notification" in window && Notification.permission === "granted") {
        const noti = new Notification("⏰ ¡HORA DE TU MEDICACIÓN!", {
            body: `Debes tomar: ${med.nombre} (Quedan ${med.tomasRestantes} tomas). Haz clic aquí para confirmar.`,
            silent: false
        });

        noti.onclick = () => {
            window.focus();
            noti.close();
        };
    }
}

// 4. Botón "YA LA TOMÉ"
document.getElementById("btnConfirmar").addEventListener("click", () => {
    if (!medicamentoActual) return;

    medicamentoActual.tomasRestantes--;

    if (medicamentoActual.tomasRestantes <= 0) {
        listaMedicamentos = listaMedicamentos.filter(m => m.id !== medicamentoActual.id);
        lblEstado.textContent = `🎉 ¡Tratamiento completado con ${medicamentoActual.nombre}!`;
    } else {
        medicamentoActual.proximaToma = Date.now() + (medicamentoActual.cadaCuantasHoras * 3600000);
        medicamentoActual.alarmaSonando = false;
        const horaTexto = new Date(medicamentoActual.proximaToma).toLocaleTimeString("es-AR");
        lblEstado.textContent = `✅ Toma registrada. Próxima dosis de ${medicamentoActual.nombre} a las ${horaTexto}.`;
    }

    cerrarModal();
    guardarYRenderizar();
});

// 5. Botón "POSPONER 5 MIN"
document.getElementById("btnPosponer").addEventListener("click", () => {
    if (!medicamentoActual) return;

    medicamentoActual.proximaToma = Date.now() + (5 * 60000);
    medicamentoActual.alarmaSonando = false;
    lblEstado.textContent = `⏳ ${medicamentoActual.nombre} pospuesto 5 minutos.`;

    cerrarModal();
    guardarYRenderizar();
});

function cerrarModal() {
    modalAlarma.classList.add("oculto");
    medicamentoActual = null;
    clearInterval(intervaloTitulo);
    document.title = tituloOriginal;
}

function eliminarMedicamento(id) {
    listaMedicamentos = listaMedicamentos.filter(m => m.id !== id);
    guardarYRenderizar();
}

function guardarYRenderizar() {
    localStorage.setItem("mediAlertaDatos", JSON.stringify(listaMedicamentos));
    tabla.innerHTML = "";

    listaMedicamentos.forEach((med) => {
        const horaTexto = new Date(med.proximaToma).toLocaleTimeString("es-AR");
        const fila = document.createElement("tr");
        fila.innerHTML = `
            <td><strong>${med.nombre}</strong></td>
            <td>Cada ${med.cadaCuantasHoras} hs</td>
            <td>${med.duracionTexto}</td>
            <td>${med.tomasRestantes}</td>
            <td>${horaTexto}</td>
            <td><button class="btn-eliminar" onclick="eliminarMedicamento(${med.id})">Eliminar</button></td>
        `;
        tabla.appendChild(fila);
    });
}

function tocarPitido() {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const oscilador = audioCtx.createOscillator();
    oscilador.type = "sine";
    oscilador.frequency.setValueAtTime(880, audioCtx.currentTime);
    oscilador.connect(audioCtx.destination);
    oscilador.start();
    oscilador.stop(audioCtx.currentTime + 0.35);
}

guardarYRenderizar();