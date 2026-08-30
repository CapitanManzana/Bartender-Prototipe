export default class Menu extends Phaser.Scene {
    constructor() {
        super({ key: 'menu' });
    }

    create() {
        this.add.image(0, 0, 'fondo').setOrigin(0, 0).setDisplaySize(1920, 1080);

        const { centerX, centerY } = this.cameras.main;

        this.add.text(centerX, centerY - 150, "BARTENDERS PROTOTYPE", {
            fontFamily: '"Varela Round"',
            fontSize: '96px',
            color: '#c40d0d',
            stroke: '#c40d0d',
            strokeThickness: 5,
            shadow: { offsetX: 4, offsetY: 8, color: '#4e0505', blur: 0, fill: true }
        }).setOrigin(0.5);

        this.crearBoton(centerX, centerY + 150, "PLAY", () => {
            this.scene.start('level');
        });
    }

    crearBoton(x, y, texto, onClick) {
        const txt = this.add.text(0, 0, texto, {
            fontFamily: '"Varela Round"',
            fontSize: '52px',
            color: '#ffffff',
            stroke: '#ffffff',
            strokeThickness: 2,
            shadow: { offsetX: 2, offsetY: 4, color: '#4e0505', blur: 0, fill: true }
        }).setOrigin(0.5);

        const paddingX = 80;
        const paddingY = 40;
        const ancho = txt.width + paddingX;
        const alto = txt.height + paddingY;
        const radioEsquinas = 20; // <--- ¡AQUÍ ESTÁ LA MAGIA DE LAS ESQUINAS!

        const fondo = this.add.graphics();
        
        const dibujarFondo = (color) => {
            fondo.clear();
            fondo.fillStyle(color, 1);
            fondo.fillRoundedRect(-ancho / 2, -alto / 2, ancho, alto, radioEsquinas);
        };

        dibujarFondo(0xc40d0d); // En Graphics se usa '0x' en lugar de '#' para los colores

        const boton = this.add.container(x, y, [fondo, txt]);

        boton.setSize(ancho, alto);
        boton.setInteractive({ useHandCursor: true });

        boton.on('pointerover', () => {
            boton.setScale(1.1);
            dibujarFondo(0xe61515); // Cambia a rojo claro
        });

        boton.on('pointerout', () => {
            boton.setScale(1);
            dibujarFondo(0xc40d0d); // Vuelve al rojo oscuro
        });

        boton.on('pointerdown', onClick); // Ejecuta la función que le pasemos
    }
}