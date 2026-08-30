import Boot from "./scenes/boot.js";
import Level from "./scenes/level.js";
import Menu from "./scenes/menu.js";

let config = {
	type: Phaser.AUTO,
	parent: 'juego',
	pixelArt: false,
	scale: {
		autoCenter: Phaser.Scale.CENTER_BOTH,
		mode: Phaser.Scale.FIT,
		width: 1920,
		height: 1080,
		zoom: 1,
		fullscreenTarget: 'app'
	},
	scene: [Boot, Menu, Level],
	title: "Manuscrito Wolmir",
	version: "1.0.0",
	transparent: false
};

const game = new Phaser.Game(config);
const fullscreenButton = document.getElementById('fullscreenBtn');

if (fullscreenButton) {
	const actualizarTextoFullscreen = () => {
		fullscreenButton.textContent = game.scale.isFullscreen ? 'EXIT FULLSCREEN' : 'FULLSCREEN';
	};

	fullscreenButton.addEventListener('click', () => {
		if (game.scale.isFullscreen) {
			game.scale.stopFullscreen();
		} else {
			game.scale.startFullscreen();
		}
	});
	game.scale.on('enterfullscreen', actualizarTextoFullscreen);
	game.scale.on('leavefullscreen', actualizarTextoFullscreen);
}