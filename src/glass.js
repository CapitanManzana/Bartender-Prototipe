export default class Glass extends Phaser.GameObjects.Container {
    constructor(scene, x, y) {
        super(scene, x, y);
        this.scene.add.existing(this);

        this.startX = x;
        this.startY = y;

        // Visual del vaso (centrado dentro del contenedor)
        this.vasoVisual = scene.add.rectangle(0, 0, 150, 200, 0x88ccff, 0.5);
        this.vasoVisual.setStrokeStyle(5, 0xffffff);
        this.add(this.vasoVisual);

        // Texto para mostrar qué gestos llevamos hechos
        this.textoGestos = scene.add.text(0, 120, '', { fontSize: '18px', color: '#ffffff' }).setOrigin(0.5);
        this.add(this.textoGestos);

        this.textoFeedback = scene.add.text(0, -170, '', {
            fontSize: '42px',
            fontStyle: 'bold',
            color: '#ffffff',
            align: 'center'
        }).setOrigin(0.5);
        this.add(this.textoFeedback);

        this.setSize(150, 200);
        this.setInteractive({ draggable: true, useHandCursor: true });
        this.setDepth(10);

        // Variables para detectar gestos
        this.puntosMovimiento = [];
        this.gestosRealizados = [];
        this.pedidoActual = [];
        this.bebidaLista = false;
        this.gestoEnCurso = false;
        this.temporizadorHold = null;
        this.cooldownMs = 450;
        this.cooldownHasta = 0;

        this.setupEventos();
    }

    setupEventos() {
        this.on('pointerdown', (pointer) => {
            this.puntosMovimiento = [{ x: pointer.x, y: pointer.y, time: pointer.time }];
            this.gestoEnCurso = false;
            this.programarHold(pointer);
        });

        this.on('dragstart', (pointer) => {
            if (this.puntosMovimiento.length === 0) {
                this.puntosMovimiento.push({ x: pointer.x, y: pointer.y, time: pointer.time });
            }
            this.scene.tweens.add({ targets: this, scale: 1.2, duration: 100 });
        });

        this.on('drag', (pointer, dragX, dragY) => {
            this.x = dragX;
            this.y = dragY;

            // Guardamos la posición del ratón y el tiempo
            this.puntosMovimiento.push({ x: pointer.x, y: pointer.y, time: pointer.time });

            if (this.scene.time.now < this.cooldownHasta) {
                this.puntosMovimiento = [{ x: pointer.x, y: pointer.y, time: pointer.time }];
                return;
            }

            if (!this.gestoEnCurso) {
                const gesto = this.analizarGesto();
                if (gesto === 'side' || gesto === 'circle') {
                    this.registrarGesto(gesto);
                    this.gestoEnCurso = false;
                    this.puntosMovimiento = [{ x: pointer.x, y: pointer.y, time: pointer.time }];
                    this.programarHold(pointer, this.cooldownMs + 600);
                }
            }
        });

        this.on('dragend', (pointer) => {
            if (this.temporizadorHold) {
                this.temporizadorHold.remove(false);
                this.temporizadorHold = null;
            }
            this.scene.tweens.add({ targets: this, scale: 1, duration: 100 });

            this.puntosMovimiento.push({ x: pointer.x, y: pointer.y, time: pointer.time });
            // Analizar el movimiento que acabamos de hacer
            const enCooldown = this.scene.time.now < this.cooldownHasta;
            const nuevoGesto = enCooldown ? null : this.analizarGesto();
            if (!this.gestoEnCurso && !enCooldown) {
                if (nuevoGesto) {
                    this.registrarGesto(nuevoGesto);
                } else {
                    this.mostrarFeedback('GESTURE NOT RECOGNIZED', 0xffb13d);
                }
            }
            this.gestoEnCurso = false;

            // Devolver el vaso a la mesa si no se soltó sobre el cliente
            this.scene.tweens.add({ targets: this, x: this.startX, y: this.startY, duration: 300, ease: 'Back.out' });
        });
    }

    setPedido(pedido) {
        this.pedidoActual = pedido.slice();
        this.vaciar();
    }

    programarHold(pointer, retraso = 600) {
        if (this.temporizadorHold) {
            this.temporizadorHold.remove(false);
        }

        this.temporizadorHold = this.scene.time.delayedCall(retraso, () => {
            this.temporizadorHold = null;
            const puntoInicial = this.puntosMovimiento[0];
            const distanciaInicial = puntoInicial
                ? Math.hypot(pointer.x - puntoInicial.x, pointer.y - puntoInicial.y)
                : Infinity;
            if (pointer.isDown && !this.gestoEnCurso && this.scene.time.now >= this.cooldownHasta && distanciaInicial < 50) {
                this.registrarGesto('hold');
                this.gestoEnCurso = false;
                this.puntosMovimiento = [{ x: pointer.x, y: pointer.y, time: pointer.time }];
                this.programarHold(pointer, this.cooldownMs + 600);
            }
        });
    }

    registrarGesto(gesto) {
        if (this.bebidaLista) {
            this.mostrarFeedback('DRINK READY', 0x6ed8c0);
            return;
        }

        const siguienteGesto = this.pedidoActual[this.gestosRealizados.length];
        if (siguienteGesto && gesto !== siguienteGesto) {
            this.mostrarFeedback('WRONG ORDER', 0xff4d3d);
            return;
        }

        this.gestosRealizados.push(gesto);
        this.cooldownHasta = this.scene.time.now + this.cooldownMs;
        this.actualizarTexto();
        this.mostrarFeedback(`${gesto.toUpperCase()} COMPLETED`, 0x8bd6a2);
        this.scene.tweens.add({ targets: this.vasoVisual, scale: 1.12, duration: 100, yoyo: true });

        if (this.pedidoActual.length > 0 && this.gestosRealizados.length === this.pedidoActual.length) {
            this.bebidaLista = true;
            this.mostrarFeedback('DRINK READY', 0x6ed8c0);
            this.vasoVisual.setFillStyle(0x8bd6a2, 0.75);
            this.vasoVisual.setStrokeStyle(5, 0x6ed8c0);
            this.scene.tweens.add({ targets: this, angle: 4, duration: 120, yoyo: true });
        }
    }

    mostrarFeedback(mensaje, color) {
        this.textoFeedback.setText(mensaje).setColor(`#${color.toString(16).padStart(6, '0')}`);
        this.scene.tweens.killTweensOf(this.textoFeedback);
        this.textoFeedback.setAlpha(1).setScale(0.8);
        this.scene.tweens.add({ targets: this.textoFeedback, scale: 1, duration: 180 });
    }

    analizarGesto() {
        if (this.puntosMovimiento.length < 2) return null;

        // Calculamos la "Caja" (Bounding Box) del movimiento
        let minX = 9999, maxX = -9999, minY = 9999, maxY = -9999;
        this.puntosMovimiento.forEach(p => {
            if (p.x < minX) minX = p.x;
            if (p.x > maxX) maxX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.y > maxY) maxY = p.y;
        });

        const ancho = maxX - minX;
        const alto = maxY - minY;
        const primerPunto = this.puntosMovimiento[0];
        const ultimoPunto = this.puntosMovimiento[this.puntosMovimiento.length - 1];
        const duracion = ultimoPunto.time - primerPunto.time;
        const desplazamientoX = ultimoPunto.x - primerPunto.x;
        const desplazamientoY = ultimoPunto.y - primerPunto.y;
        const distanciaRecorrida = this.puntosMovimiento.slice(1).reduce((total, punto, indice) => {
            const anterior = this.puntosMovimiento[indice];
            return total + Math.hypot(punto.x - anterior.x, punto.y - anterior.y);
        }, 0);

        // LÓGICA DE DETECCIÓN (Heurística simple para prototipos)
        
        // 1. MANTENER (Hold): Se movió muy poco espacio pero pasó bastante tiempo (ej: 800ms)
        if (ancho < 50 && alto < 50 && duracion >= 600) {
            return 'hold';
        }
        
        // 2. LADO A LADO (Side to Side): Mucho movimiento horizontal, poco vertical
        if (duracion >= 220 && ancho > 140 && alto < 70 && Math.abs(desplazamientoX) > Math.abs(desplazamientoY) * 1.5) {
            return 'side';
        }
        
        // 3. CÍRCULOS (Circle): Mucho movimiento tanto horizontal como vertical
        if (duracion >= 220 && ancho > 110 && alto > 110 && distanciaRecorrida > Math.max(ancho, alto) * 1.8) {
            return 'circle';
        }

        return null; // Movimiento no reconocido
    }

    actualizarTexto() {
        this.textoGestos.setText(this.gestosRealizados.join(' > '));
    }

    vaciar() {
        this.gestosRealizados = [];
        this.bebidaLista = false;
        this.vasoVisual.setFillStyle(0x88ccff, 0.5);
        this.vasoVisual.setStrokeStyle(4, 0xffffff);
        this.textoFeedback.setText('');
        this.actualizarTexto();
    }
}