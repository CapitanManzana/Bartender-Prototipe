export default class Boot extends Phaser.Scene {
    constructor() {
        super({ key: 'boot' });
    }

    // Carga de recursos
    preload() {
        this.progressBar();
        this.loadImages();

        this.load.script('webfont', 'https://ajax.googleapis.com/ajax/libs/webfont/1.6.26/webfont.js');
    }

    // Creación de la escena.
    create() {
        WebFont.load({
            google: {
                families: ['Varela Round']
            },
            active: () => {
                // Esto se ejecuta SOLO cuando la fuente se ha cargado con éxito
                this.scene.start('menu');
            },
            inactive: () => {
                // Buena práctica: Si falla el internet o Google Fonts está caído,
                // el juego pasará al menú de todos modos con la fuente por defecto.
                console.warn("Could not load the Google font");
                this.scene.start('menu');
            }
        });
    }

    loadImages() {
        this.load.image('fondo', 'assets/images/fondo.png');
    }

    progressBar() {
        var progressBar = this.add.graphics();
        var progressBox = this.add.graphics();

        //textos de relleno
        let textosRandom = ["LOADING IMAGES...", "LOADING MAP...", "LOADING SOUNDS..."];
        const { centerX, centerY } = this.cameras.main;

        // 3. Textos con estilo de "Terminal de comandos antigua"
        var texto = this.add.text(centerX, centerY - 40, "STARTING SYSTEM...", {
            fontFamily: 'monospace', // Fuente retro del sistema
            fontSize: '24px',
            color: '#00ff00' // Verde neón estilo Matrix/Fallout
        }).setOrigin(0.5, 0.5);

        var porcentaje = this.add.text(centerX, centerY + 30, "0%", {
            fontFamily: 'monospace',
            fontSize: '40px',
            color: '#00ff00'
        }).setOrigin(0.5, 0.5);

        // 4. Caja de progreso estilo retro (Solo el borde, sin fondo)
        progressBox.lineStyle(4, 0x00ff00, 1);
        progressBox.strokeRect(centerX - 250, centerY + 80, 500, 30);

        this.load.on('progress', function (value) {
            texto.setText(textosRandom[value < 0.33 ? 0 : value < 0.66 ? 1 : 2]);
            porcentaje.setText(Phaser.Math.RoundTo(value * 100, 0) + '%');

            progressBar.clear();
            // Relleno de la barra (un poco más pequeño para que no pise el borde)
            progressBar.fillStyle(0x00ff00, 1);
            progressBar.fillRect(centerX - 246, centerY + 84, 492 * value, 22);
        });
    }
}
