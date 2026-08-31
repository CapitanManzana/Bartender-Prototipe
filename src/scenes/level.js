import Glass from '../glass.js';
import Customer from '../customer.js';

export default class Level extends Phaser.Scene {
    constructor() {
        super({ key: 'level' });
    }

    create() {
        // Fondo
        this.add.rectangle(0, 0, 1920, 1080, 0x222222).setOrigin(0, 0);

        // Barra del bar (Mesa)
        this.add.rectangle(0, 600, 1920, 480, 0x5c4033).setOrigin(0, 0);

        // Sacamos el centro
        const { centerX, centerY } = this.cameras.main;

        // Instanciamos el Vaso
        this.vaso = new Glass(this, centerX, 820);

        // Empezamos la cola de clientes
        this.spawnCliente();

        // --- SISTEMA DE SERVIR (DROP) ---
        // Phaser detecta automáticamente si soltamos un objeto arrastrable sobre un dropZone
        this.input.on('drop', (pointer, gameObject, dropZone) => {
            
            // Si el objeto soltado es el vaso y hay un cliente activo
            if (gameObject === this.vaso && this.clienteActual && dropZone === this.clienteActual.cuerpo) {
                const cliente = this.clienteActual;
                this.clienteActual = null;

                // Comprobamos si el cliente está contento
                const exito = cliente.comprobarPedido(this.vaso.gestosRealizados);
                
                // El cliente dice su frase y se va. Le pasamos una función para que llame al siguiente cuando termine.
                cliente.hablarEIrse(exito, () => {
                    this.spawnCliente();
                });

                // Vaciamos el vaso para el siguiente cliente
                this.vaso.vaciar();
            }
        });
    }

    spawnCliente() {
        const { centerX, centerY } = this.cameras.main;

        // Creamos al cliente fuera de la pantalla (derecha)
        this.clienteActual = new Customer(this, 1920 + 200, centerY);
        this.vaso.setPedido(this.clienteActual.pedido);

        // Animación de entrada
        this.tweens.add({
            targets: this.clienteActual,
            x: centerX,
            duration: 1000,
            ease: 'Power2'
        });
    }
}