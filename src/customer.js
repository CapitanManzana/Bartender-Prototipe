const conversacionesProfundas = [
    [
        "I've been drinking more than I planned lately.",
        "I keep telling myself it is only to relax after work.",
        "But it is starting to affect my mornings.",
        "Tonight I want to go home and call someone I trust."
    ],
    [
        "I have been hiding how much I drink from my family.",
        "They noticed I stopped showing up for dinners.",
        "I do not want alcohol to decide who I spend time with.",
        "I think I am ready to be honest and ask for help."
    ],
    [
        "I missed an important morning because I was drinking late.",
        "I felt ashamed, and I nearly blamed everyone else.",
        "I know I need to make a change before this costs me my job.",
        "Tomorrow I am going to speak with a counselor."
    ]
];

export default class Customer extends Phaser.GameObjects.Container {
    constructor(scene, x, y) {
        super(scene, x, y);
        this.scene.add.existing(this);

        const recetas = [
            { nombre: 'Martini', gestos: ['circle', 'side', 'hold'], color: 0xff9999 },
            { nombre: 'Mojito', gestos: ['side', 'hold', 'circle'], color: 0x99ddbb },
            { nombre: 'Margarita', gestos: ['hold', 'circle', 'side'], color: 0xffcc66 },
            { nombre: 'Sunrise', gestos: ['side', 'circle', 'hold'], color: 0xffaa66 }
        ];
        const receta = recetas[Math.floor(Math.random() * recetas.length)];
        this.nombreBebida = receta.nombre;
        this.pedido = receta.gestos;

        // Visual del cliente (un rectángulo de color)
        this.cuerpo = scene.add.rectangle(0, -100, 220, 280, receta.color);
        this.add(this.cuerpo);

        // Bocadillo de texto (Pedido o Diálogo)
        this.bocadillo = scene.add.rectangle(220, -270, 520, 220, 0xffffff).setStrokeStyle(6, 0x000000);
        this.textoBocadillo = scene.add.text(220, -270, '', { 
            fontFamily: 'Arial', fontSize: '38px', color: '#000000', align: 'center', wordWrap: { width: 440 } 
        }).setOrigin(0.5).setScale(1.2);
        
        this.add(this.bocadillo);
        this.add(this.textoBocadillo);

        // Zona donde el jugador debe soltar el vaso para servir
        // Hacemos el cuerpo interactivo como 'DropZone'
        this.cuerpo.setInteractive();
        this.cuerpo.input.dropZone = true; 

        this.mostrarPedido();
    }

    mostrarPedido() {
        this.textoBocadillo.setText(`I'd like a ${this.nombreBebida}.\n(${this.pedido.join(' -> ')})`);
    }

    hablarEIrse(exito, callbackFin) {
        if (exito) {
            const frasesBuenas = [
                "Glad I had this beer, I was stressed!",
                "Just what I needed after a long day.",
                "Perfect mix! You're the best.",
                "Wow, this hits the spot."
            ];
            const fraseAzar = frasesBuenas[Math.floor(Math.random() * frasesBuenas.length)];
            this.textoBocadillo.setText(fraseAzar);
            this.cuerpo.setFillStyle(0x99ff99); // Se pone verde de alegría

            if (Math.random() < 0.1) {
                this.iniciarConversacionProfunda(callbackFin);
                return;
            }
        } else {
            this.textoBocadillo.setText("This is not what I ordered! Ugh.");
            this.cuerpo.setFillStyle(0xff4444); // Se pone rojo de enfado
        }

        // Se va después de 2 segundos leyendo el diálogo
        this.scene.time.delayedCall(2500, () => this.salir(callbackFin));
    }

    iniciarConversacionProfunda(callbackFin) {
        const conversacion = conversacionesProfundas[Math.floor(Math.random() * conversacionesProfundas.length)];
        this.bocadillo.setSize(560, 260);

        let indice = 0;
        const mostrarSiguiente = () => {
            this.textoBocadillo.setText(conversacion[indice]);
            indice += 1;

            if (indice < conversacion.length) {
                this.scene.time.delayedCall(4000, mostrarSiguiente);
            } else {
                this.scene.time.delayedCall(3000, () => this.salir(callbackFin));
            }
        };

        mostrarSiguiente();
    }

    salir(callbackFin) {
        this.scene.tweens.add({
            targets: this,
            x: -200, // Sale por la izquierda
            duration: 1000,
            onComplete: () => {
                this.destroy(); // Eliminamos a este cliente
                if (callbackFin) callbackFin(); // Llamamos al siguiente
            }
        });
    }

    comprobarPedido(gestosVaso) {
        // Comprueba si los arrays son idénticos (mismos gestos en el mismo orden)
        const pedidoCorrecto = JSON.stringify(this.pedido) === JSON.stringify(gestosVaso);
        return pedidoCorrecto;
    }
}