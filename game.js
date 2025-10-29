// Configuración del Canvas
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Variables del juego
let gameRunning = false; // Empieza en false
let gameStarted = false; // Nueva variable para controlar el inicio
let score = 0;
let lives = 3;
let mouseX = canvas.width / 2;
let mouseY = canvas.height / 2;
let keys = {};
let soundEnabled = true;
let level = 1;
let bossActive = false;
let bossDefeated = false;
let bossScoreThreshold = 300;

// Variables para screen shake
let shakeAmount = 0;
let shakeDuration = 0;

// Sistema de Audio
const sounds = {
    music: new Audio('assets/sound/music.mp3'),
    bossMusic: new Audio('assets/sound/boss-music.mp3'),
    playerShoot: new Audio('assets/sound/player-shoot.wav'),
    playerHit: new Audio('assets/sound/player-hit.wav'),
    enemyShoot: new Audio('assets/sound/enemy-shoot.wav'),
    enemyDestroyed: new Audio('assets/sound/enemy-destroyed.wav'),
    bossShoot: new Audio('assets/sound/boss-shoot.mp3'),
    gameOver: new Audio('assets/sound/game-over.mp3')
};

// Configurar música de fondo
sounds.music.loop = true;
sounds.music.volume = 0.15; // Música más baja (15%)

sounds.bossMusic.loop = true;
sounds.bossMusic.volume = 0.2; // Música del boss un poco más alta

// Configurar volumen de efectos de sonido (más alto que la música)
sounds.playerShoot.volume = 0.35;
sounds.playerHit.volume = 0.4;
sounds.enemyShoot.volume = 0.35;
sounds.enemyDestroyed.volume = 0.4;
sounds.bossShoot.volume = 0.45;
sounds.gameOver.volume = 0.3;

// Función para reproducir sonidos
function playSound(soundName) {
    if (!soundEnabled) return;
    
    const sound = sounds[soundName];
    if (sound) {
        sound.currentTime = 0;
        sound.play().catch(e => console.log('Error playing sound:', e));
    }
}

// Toggle de sonido
function toggleSound() {
    soundEnabled = !soundEnabled;
    const icon = document.getElementById('soundIcon');
    
    if (soundEnabled) {
        icon.textContent = '🔊';
        if (bossActive) {
            sounds.bossMusic.play().catch(e => console.log('Error playing boss music:', e));
        } else {
            sounds.music.play().catch(e => console.log('Error playing music:', e));
        }
    } else {
        icon.textContent = '🔇';
        sounds.music.pause();
        sounds.bossMusic.pause();
    }
}

// Cargar imágenes
const images = {
    player: new Image(),
    enemy: new Image(),
    asteroid: new Image(),
    boss01: new Image(),
    boss02: new Image(),
    boss03: new Image(),
    miniboss: new Image()
};

images.player.src = 'assets/player.png';
images.enemy.src = 'assets/enemy.png';
images.asteroid.src = 'assets/asteroid.png';
images.boss01.src = 'assets/boss-01.png';
images.boss02.src = 'assets/boss-02.png';
images.boss03.src = 'assets/boss-03.png';
images.miniboss.src = 'assets/miniboss-01.png';

// Cargar cursor personalizado
const cursorImage = new Image();
cursorImage.src = 'assets/cursor.png';

let imagesLoaded = 0;
const totalImages = 7;

// Contador de imágenes cargadas
Object.values(images).forEach(img => {
    img.onload = () => {
        imagesLoaded++;
        if (imagesLoaded === totalImages) {
            init();
        }
    };
});

// Clase Estrella (fondo)
class Star {
    constructor() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.random() * 2.5 + 0.5;
        this.speed = Math.random() * 3 + 1.5; // Mayor velocidad: 1.5-4.5
        this.opacity = Math.random() * 0.5 + 0.5;
    }
    
    update() {
        this.y += this.speed;
        if (this.y > canvas.height) {
            this.y = 0;
            this.x = Math.random() * canvas.width;
        }
    }
    
    draw() {
        ctx.fillStyle = `rgba(255, 255, 255, ${this.opacity})`;
        ctx.fillRect(this.x, this.y, this.size, this.size);
    }
}

// Clase Partícula (explosiones)
class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.color = color || '#FFA500';
        this.vx = (Math.random() - 0.5) * 6;
        this.vy = (Math.random() - 0.5) * 6;
        this.life = 1.0;
        this.size = Math.random() * 4 + 2;
    }
    
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life -= 0.02;
        this.size *= 0.95;
    }
    
    draw() {
        ctx.save();
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.size, this.size);
        ctx.restore();
    }
    
    isDead() {
        return this.life <= 0;
    }
}

// Clase Jugador
class Player {
    constructor() {
        this.x = canvas.width / 2;
        this.y = canvas.height / 2;
        this.size = 40;
        this.speed = 5;
        this.angle = 0;
        this.vx = 0;
        this.vy = 0;
        this.friction = 0.95;
    }
    
    update() {
        // Calcular ángulo hacia el mouse
        const dx = mouseX - this.x;
        const dy = mouseY - this.y;
        this.angle = Math.atan2(dy, dx) + Math.PI / 2;
        
        // Movimiento con WASD
        let ax = 0;
        let ay = 0;
        
        if (keys['w'] || keys['W']) ay -= 1;
        if (keys['s'] || keys['S']) ay += 1;
        if (keys['a'] || keys['A']) ax -= 1;
        if (keys['d'] || keys['D']) ax += 1;
        
        // Normalizar diagonal
        if (ax !== 0 && ay !== 0) {
            ax *= 0.707;
            ay *= 0.707;
        }
        
        // Aplicar aceleración
        this.vx += ax * 0.5;
        this.vy += ay * 0.5;
        
        // Aplicar fricción
        this.vx *= this.friction;
        this.vy *= this.friction;
        
        // Limitar velocidad máxima
        const maxSpeed = 8;
        const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
        if (speed > maxSpeed) {
            this.vx = (this.vx / speed) * maxSpeed;
            this.vy = (this.vy / speed) * maxSpeed;
        }
        
        // Actualizar posición
        this.x += this.vx;
        this.y += this.vy;
        
        // Mantener dentro del canvas
        if (this.x < this.size / 2) {
            this.x = this.size / 2;
            this.vx = 0;
        }
        if (this.x > canvas.width - this.size / 2) {
            this.x = canvas.width - this.size / 2;
            this.vx = 0;
        }
        if (this.y < this.size / 2) {
            this.y = this.size / 2;
            this.vy = 0;
        }
        if (this.y > canvas.height - this.size / 2) {
            this.y = canvas.height - this.size / 2;
            this.vy = 0;
        }
    }
    
    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        ctx.drawImage(images.player, -this.size / 2, -this.size / 2, this.size, this.size);
        ctx.restore();
    }
    
    shoot() {
        const bulletX = this.x + Math.sin(this.angle) * (this.size / 2);
        const bulletY = this.y - Math.cos(this.angle) * (this.size / 2);
        bullets.push(new Bullet(bulletX, bulletY, this.angle));
    }
}

// Clase Bala
class Bullet {
    constructor(x, y, angle, isEnemy = false) {
        this.x = x;
        this.y = y;
        this.angle = angle;
        this.speed = 12;
        this.size = 4;
        this.vx = Math.sin(angle) * this.speed;
        this.vy = -Math.cos(angle) * this.speed;
        this.isEnemy = isEnemy;
    }
    
    update() {
        this.x += this.vx;
        this.y += this.vy;
    }
    
    draw() {
        if (this.isEnemy) {
            ctx.fillStyle = '#FF0000';
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#FF0000';
        } else {
            ctx.fillStyle = '#00FF00';
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#00FF00';
        }
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
    }
    
    isOffScreen() {
        return this.x < 0 || this.x > canvas.width || this.y < 0 || this.y > canvas.height;
    }
}

// Clase Asteroide
class Asteroid {
    constructor(x, y, size) {
        this.x = x || Math.random() * canvas.width;
        this.y = y || -50;
        this.size = size || 80;
        this.health = 3;
        const angle = Math.random() * Math.PI * 2;
        this.vx = Math.cos(angle) * (Math.random() * 2 + 1);
        this.vy = Math.sin(angle) * (Math.random() * 2 + 1);
        this.rotation = 0;
        this.rotationSpeed = (Math.random() - 0.5) * 0.05;
    }
    
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.rotation += this.rotationSpeed;
        
        // Wrap around screen
        if (this.x < -this.size) this.x = canvas.width + this.size;
        if (this.x > canvas.width + this.size) this.x = -this.size;
        if (this.y < -this.size) this.y = canvas.height + this.size;
        if (this.y > canvas.height + this.size) this.y = -this.size;
    }
    
    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);
        ctx.drawImage(images.asteroid, -this.size / 2, -this.size / 2, this.size, this.size);
        ctx.restore();
    }
    
    hit() {
        this.health--;
        this.size *= 0.8;
        return this.health <= 0;
    }
}

// Clase Enemigo
class Enemy {
    constructor() {
        // Aparecer desde los bordes
        const side = Math.floor(Math.random() * 4);
        if (side === 0) { // Top
            this.x = Math.random() * canvas.width;
            this.y = -50;
        } else if (side === 1) { // Right
            this.x = canvas.width + 50;
            this.y = Math.random() * canvas.height;
        } else if (side === 2) { // Bottom
            this.x = Math.random() * canvas.width;
            this.y = canvas.height + 50;
        } else { // Left
            this.x = -50;
            this.y = Math.random() * canvas.height;
        }
        
        this.size = 40;
        this.speed = 2 + (level - 1) * 0.5; // Aumenta con el nivel
        this.angle = 0;
        this.lastShootTime = Date.now();
        this.shootInterval = 1500; // Dispara cada 1.5 segundos
        this.hue = (level - 1) * 60; // Cambia el color por nivel
    }
    
    update(playerX, playerY) {
        // Calcular dirección hacia el jugador
        const dx = playerX - this.x;
        const dy = playerY - this.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        // Actualizar ángulo
        this.angle = Math.atan2(dy, dx) + Math.PI / 2;
        
        // Mover hacia el jugador
        if (distance > 0) {
            this.x += (dx / distance) * this.speed;
            this.y += (dy / distance) * this.speed;
        }
        
        // Disparar al jugador
        const now = Date.now();
        if (now - this.lastShootTime > this.shootInterval && distance < 400) {
            this.shoot();
            this.lastShootTime = now;
        }
    }
    
    shoot() {
        const bulletX = this.x + Math.sin(this.angle) * (this.size / 2);
        const bulletY = this.y - Math.cos(this.angle) * (this.size / 2);
        bullets.push(new Bullet(bulletX, bulletY, this.angle, true));
        playSound('enemyShoot');
    }
    
    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        
        // Aplicar cambio de color por nivel
        if (level > 1) {
            ctx.filter = `hue-rotate(${this.hue}deg) saturate(150%)`;
        }
        
        ctx.drawImage(images.enemy, -this.size / 2, -this.size / 2, this.size, this.size);
        ctx.restore();
    }
}

// Clase Miniboss
class Miniboss {
    constructor(x, y, index) {
        this.x = x;
        this.y = y;
        this.size = 35;
        this.speed = 3.5; // Más rápido que enemigos normales
        this.angle = 0;
        this.rotation = 0;
        this.rotationSpeed = 0.1; // Rotación continua
        
        // Direcciones iniciales alternativas por 2 segundos
        this.initialDirection = index % 5; // 0-4 para 5 direcciones diferentes
        this.initialTimer = 0;
        this.initialDuration = 2000; // 2 segundos de movimiento inicial
        this.isInitialPhase = true;
        
        // Calcular velocidad inicial según el índice
        const angles = [
            -Math.PI / 2,           // Arriba
            -Math.PI / 4,           // Arriba-derecha
            Math.PI / 2,            // Abajo
            Math.PI / 4,            // Abajo-derecha
            -3 * Math.PI / 4        // Arriba-izquierda
        ];
        this.initialAngle = angles[this.initialDirection];
        this.initialVx = Math.cos(this.initialAngle) * 2;
        this.initialVy = Math.sin(this.initialAngle) * 2;
    }
    
    update(playerX, playerY) {
        // Fase inicial: moverse en dirección alternativa
        if (this.isInitialPhase) {
            this.initialTimer += 16;
            this.x += this.initialVx;
            this.y += this.initialVy;
            
            if (this.initialTimer >= this.initialDuration) {
                this.isInitialPhase = false;
            }
        } else {
            // Después de 2 segundos: perseguir al jugador
            const dx = playerX - this.x;
            const dy = playerY - this.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            // Actualizar ángulo hacia el jugador (para movimiento)
            this.angle = Math.atan2(dy, dx);
            
            // Mover hacia el jugador
            if (distance > 0) {
                this.x += (dx / distance) * this.speed;
                this.y += (dy / distance) * this.speed;
            }
        }
        
        // Rotar sobre sí mismo continuamente
        this.rotation += this.rotationSpeed;
    }
    
    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);
        ctx.drawImage(images.miniboss, -this.size / 2, -this.size / 2, this.size, this.size);
        ctx.restore();
    }
}

// Clase Boss
class Boss {
    constructor() {
        this.x = canvas.width / 2;
        this.y = -250;
        this.size = 250; // Más grande (antes 200)
        this.targetY = 120; // Posición final en Y
        this.health = 80;
        this.maxHealth = 80;
        this.spriteState = 1; // 1 o 2 para alternar
        this.spriteTimer = 0;
        this.spriteSwitchInterval = 500; // Alternar cada 0.5s
        this.shootTimer = 0;
        this.shootInterval = 3000; // Disparar minibosses cada 3s
        this.isEntering = true;
        this.shootingMiniboss = false;
        this.minibossCount = 0;
        this.currentShootInterval = null; // Guardar referencia al interval activo
    }
    
    update() {
        // Entrada del boss
        if (this.isEntering) {
            if (this.y < this.targetY) {
                this.y += 2;
            } else {
                this.isEntering = false;
            }
        } else {
            // Movimiento lateral suave
            this.x = canvas.width / 2 + Math.sin(Date.now() / 1000) * 100;
        }
        
        // Alternar sprite entre 01 y 02
        this.spriteTimer += 16; // ~60fps
        if (this.spriteTimer >= this.spriteSwitchInterval && !this.shootingMiniboss) {
            this.spriteState = this.spriteState === 1 ? 2 : 1;
            this.spriteTimer = 0;
        }
        
        // Disparar minibosses
        if (!this.isEntering) {
            this.shootTimer += 16;
            if (this.shootTimer >= this.shootInterval) {
                this.shootMinibosses();
                this.shootTimer = 0;
            }
        }
    }
    
    shootMinibosses() {
        this.shootingMiniboss = true;
        this.minibossCount = 0;
        
        this.currentShootInterval = setInterval(() => {
            if (this.minibossCount < 5 && bossActive && boss) {
                // Posición en el centro del boss, por encima del sprite
                const minibossX = this.x;
                const minibossY = this.y; // Centro del boss
                minibosses.push(new Miniboss(minibossX, minibossY, this.minibossCount));
                playSound('bossShoot');
                this.minibossCount++;
            } else {
                clearInterval(this.currentShootInterval);
                this.currentShootInterval = null;
                this.shootingMiniboss = false;
                this.minibossCount = 0;
            }
        }, 300); // Un miniboss cada 0.3s
    }
    
    destroy() {
        // Limpiar interval al destruir el boss
        if (this.currentShootInterval) {
            clearInterval(this.currentShootInterval);
            this.currentShootInterval = null;
        }
    }
    
    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        
        // Seleccionar sprite
        let sprite;
        if (this.shootingMiniboss) {
            sprite = images.boss03;
        } else {
            sprite = this.spriteState === 1 ? images.boss01 : images.boss02;
        }
        
        ctx.drawImage(sprite, -this.size / 2, -this.size / 2, this.size, this.size);
        ctx.restore();
        
        // Barra de vida
        this.drawHealthBar();
    }
    
    drawHealthBar() {
        const barWidth = 300;
        const barHeight = 20;
        const barX = canvas.width / 2 - barWidth / 2;
        const barY = 30;
        
        // Fondo de la barra
        ctx.fillStyle = 'rgba(255, 0, 0, 0.3)';
        ctx.fillRect(barX, barY, barWidth, barHeight);
        
        // Barra de vida
        const healthPercent = this.health / this.maxHealth;
        ctx.fillStyle = healthPercent > 0.5 ? '#0f0' : healthPercent > 0.25 ? '#ff0' : '#f00';
        ctx.fillRect(barX, barY, barWidth * healthPercent, barHeight);
        
        // Borde
        ctx.strokeStyle = '#0ff';
        ctx.lineWidth = 2;
        ctx.strokeRect(barX, barY, barWidth, barHeight);
        
        // Texto
        ctx.fillStyle = '#fff';
        ctx.font = '12px "Press Start 2P"';
        ctx.textAlign = 'center';
        ctx.fillText('BOSS', canvas.width / 2, barY - 10);
    }
    
    hit() {
        this.health--;
        return this.health <= 0;
    }
}

// Arrays de entidades
let stars = [];
let particles = [];
let bullets = [];
let asteroids = [];
let enemies = [];
let minibosses = [];
let boss = null;
let player;

// Spawn de enemigos y asteroides
let lastSpawnTime = 0;
const baseSpawnInterval = 2000; // ms

function spawnEnemies() {
    // No spawear enemigos durante el boss
    if (bossActive) return;
    
    const now = Date.now();
    const difficulty = Math.floor(score / 100) + 1;
    const spawnInterval = Math.max(1000, baseSpawnInterval - (difficulty * 100));
    
    if (now - lastSpawnTime > spawnInterval) {
        lastSpawnTime = now;
        
        // Spawn asteroid
        if (Math.random() < 0.6) {
            asteroids.push(new Asteroid());
        }
        
        // Spawn enemy (aumenta con dificultad)
        const enemyChance = Math.min(0.5, 0.2 + (difficulty * 0.05));
        if (Math.random() < enemyChance) {
            enemies.push(new Enemy());
        }
        
        // Spawn extra enemies en niveles altos
        if (difficulty > 5 && Math.random() < 0.3) {
            enemies.push(new Enemy());
        }
    }
}

// Spawn del Boss
function checkBossSpawn() {
    if (!bossActive && !bossDefeated && score >= bossScoreThreshold) {
        spawnBoss();
    }
}

function spawnBoss() {
    bossActive = true;
    boss = new Boss();
    
    // Cambiar música
    sounds.music.pause();
    if (soundEnabled) {
        sounds.bossMusic.currentTime = 0;
        sounds.bossMusic.play().catch(e => console.log('Error playing boss music:', e));
    }
    
    // Limpiar enemigos y asteroides
    enemies = [];
}

// Crear partículas de explosión
function createExplosion(x, y, color, count = 15) {
    for (let i = 0; i < count; i++) {
        particles.push(new Particle(x, y, color));
    }
}

// Detección de colisiones
function checkCollision(obj1, obj2) {
    if (!obj1 || !obj2) return false; // Verificar que ambos objetos existan
    const dx = obj1.x - obj2.x;
    const dy = obj1.y - obj2.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    return distance < (obj1.size / 2 + obj2.size / 2);
}

// Inicializar juego
function init() {
    // Crear estrellas del fondo
    for (let i = 0; i < 200; i++) {
        stars.push(new Star());
    }
    
    // Crear jugador
    player = new Player();
    
    // Crear asteroides iniciales
    for (let i = 0; i < 3; i++) {
        asteroids.push(new Asteroid());
    }
    
    // NO iniciar música aquí, se inicia en startGame()
    
    // Iniciar loop del juego (solo renderiza el menú al principio)
    gameLoop();
}

// Función para iniciar el juego
function startGame() {
    if (gameStarted) return; // Evitar múltiples inicios
    
    gameStarted = true;
    gameRunning = true;
    document.getElementById('startMenu').style.display = 'none';
    
    // Iniciar música de fondo
    if (soundEnabled) {
        sounds.music.currentTime = 0;
        sounds.music.play().catch(e => console.log('Error playing music:', e));
    }
}

// Loop principal del juego
function gameLoop() {
    // Aplicar screen shake si está activo
    ctx.save();
    if (shakeDuration > 0) {
        const shakeX = (Math.random() - 0.5) * shakeAmount;
        const shakeY = (Math.random() - 0.5) * shakeAmount;
        ctx.translate(shakeX, shakeY);
        shakeDuration -= 16; // Reducir duración (~60fps)
        if (shakeDuration <= 0) {
            shakeDuration = 0;
            shakeAmount = 0;
        }
    }
    
    // Limpiar canvas
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Actualizar y dibujar estrellas (siempre, incluso en menú)
    stars.forEach(star => {
        star.update();
        star.draw();
    });
    
    // Solo ejecutar la lógica del juego si está corriendo
    if (!gameRunning) {
        ctx.restore(); // Restaurar transformación antes de salir
        requestAnimationFrame(gameLoop);
        return;
    }
    
    // Actualizar y dibujar jugador
    player.update();
    player.draw();
    
    // Actualizar y dibujar balas
    for (let i = bullets.length - 1; i >= 0; i--) {
        bullets[i].update();
        bullets[i].draw();
        
        if (bullets[i].isOffScreen()) {
            bullets.splice(i, 1);
            continue;
        }
        
        // Colisión de balas enemigas con el jugador
        if (bullets[i].isEnemy && checkCollision(bullets[i], player)) {
            createExplosion(bullets[i].x, bullets[i].y, '#FF0000', 15);
            bullets.splice(i, 1);
            playSound('playerHit');
            loseLife();
        }
    }
    
    // Actualizar y dibujar asteroides
    for (let i = asteroids.length - 1; i >= 0; i--) {
        asteroids[i].update();
        asteroids[i].draw();
        
        // Colisión con balas del jugador
        for (let j = bullets.length - 1; j >= 0; j--) {
            if (!bullets[j].isEnemy && checkCollision(asteroids[i], bullets[j])) {
                createExplosion(bullets[j].x, bullets[j].y, '#FFA500', 10);
                bullets.splice(j, 1);
                
                if (asteroids[i].hit()) {
                    createExplosion(asteroids[i].x, asteroids[i].y, '#888', 20);
                    playSound('enemyDestroyed');
                    asteroids.splice(i, 1);
                    score += 10;
                    updateScore();
                }
                break;
            }
        }
        
        // Colisión con jugador
        if (asteroids[i] && checkCollision(asteroids[i], player)) {
            createExplosion(asteroids[i].x, asteroids[i].y, '#888', 20);
            asteroids.splice(i, 1);
            playSound('playerHit');
            loseLife();
        }
    }
    
    // Actualizar y dibujar enemigos
    for (let i = enemies.length - 1; i >= 0; i--) {
        enemies[i].update(player.x, player.y);
        enemies[i].draw();
        
        // Colisión con balas del jugador
        for (let j = bullets.length - 1; j >= 0; j--) {
            if (!bullets[j].isEnemy && checkCollision(enemies[i], bullets[j])) {
                createExplosion(bullets[j].x, bullets[j].y, '#00FF00', 10);
                createExplosion(enemies[i].x, enemies[i].y, '#FF0000', 20);
                bullets.splice(j, 1);
                playSound('enemyDestroyed');
                enemies.splice(i, 1);
                score += 25;
                updateScore();
                break;
            }
        }
        
        // Colisión con jugador
        if (enemies[i] && checkCollision(enemies[i], player)) {
            createExplosion(enemies[i].x, enemies[i].y, '#FF0000', 20);
            enemies.splice(i, 1);
            playSound('playerHit');
            loseLife();
        }
    }
    
    // Actualizar y dibujar partículas
    for (let i = particles.length - 1; i >= 0; i--) {
        particles[i].update();
        particles[i].draw();
        
        if (particles[i].isDead()) {
            particles.splice(i, 1);
        }
    }
    
    // Actualizar y dibujar Boss
    if (bossActive && boss) {
        boss.update();
        boss.draw();
        
        // Colisión del Boss con asteroides (los destruye)
        for (let i = asteroids.length - 1; i >= 0; i--) {
            if (checkCollision(boss, asteroids[i])) {
                createExplosion(asteroids[i].x, asteroids[i].y, '#888', 20);
                asteroids.splice(i, 1);
            }
        }
        
        // Colisión con balas del jugador
        for (let j = bullets.length - 1; j >= 0; j--) {
            if (!bullets[j].isEnemy && checkCollision(boss, bullets[j])) {
                createExplosion(bullets[j].x, bullets[j].y, '#00FF00', 10);
                bullets.splice(j, 1);
                
                if (boss.hit()) {
                    // Boss derrotado
                    createExplosion(boss.x, boss.y, '#FFD700', 50);
                    boss.destroy(); // Limpiar intervalos
                    const tempBoss = boss; // Guardar referencia temporal
                    bossActive = false;
                    bossDefeated = true;
                    boss = null;
                    minibosses = [];
                    score += 500;
                    updateScore();
                    nextLevel();
                }
                break;
            }
        }
        
        // Colisión con jugador (solo si boss aún existe)
        if (boss && checkCollision(boss, player)) {
            playSound('playerHit');
            loseLife();
        }
    }
    
    // Actualizar y dibujar Minibosses
    for (let i = minibosses.length - 1; i >= 0; i--) {
        minibosses[i].update(player.x, player.y);
        minibosses[i].draw();
        
        // Colisión con balas del jugador
        for (let j = bullets.length - 1; j >= 0; j--) {
            if (!bullets[j].isEnemy && checkCollision(minibosses[i], bullets[j])) {
                createExplosion(bullets[j].x, bullets[j].y, '#00FF00', 10);
                createExplosion(minibosses[i].x, minibosses[i].y, '#FF8C00', 15);
                bullets.splice(j, 1);
                playSound('enemyDestroyed');
                minibosses.splice(i, 1);
                score += 50;
                updateScore();
                break;
            }
        }
        
        // Colisión con jugador
        if (minibosses[i] && checkCollision(minibosses[i], player)) {
            createExplosion(minibosses[i].x, minibosses[i].y, '#FF8C00', 15);
            minibosses.splice(i, 1);
            playSound('playerHit');
            loseLife();
        }
    }
    
    // Spawn de nuevos enemigos y asteroides
    spawnEnemies();
    
    // Verificar si debe aparecer el boss
    checkBossSpawn();
    
    // Restaurar transformación antes de dibujar cursor
    ctx.restore();
    
    // Dibujar cursor personalizado (sin shake)
    drawCustomCursor();
    
    requestAnimationFrame(gameLoop);
}

// Actualizar puntuación
function updateScore() {
    document.getElementById('score').textContent = score;
}

// Dibujar cursor personalizado
function drawCustomCursor() {
    if (cursorImage.complete && mouseX >= 0 && mouseY >= 0) {
        const cursorSize = 24; // Tamaño del cursor (más pequeño)
        ctx.save();
        
        // Añadir blur amarillo
        ctx.shadowColor = '#FFD700';
        ctx.shadowBlur = 15;
        
        ctx.drawImage(cursorImage, mouseX - cursorSize / 2, mouseY - cursorSize / 2, cursorSize, cursorSize);
        ctx.restore();
    }
}

// Siguiente nivel
function nextLevel() {
    level++;
    bossDefeated = false;
    bossScoreThreshold = score + 300; // Siguiente boss en +300 puntos
    
    // Actualizar UI
    document.getElementById('level').textContent = level;
    
    // Volver a la música normal
    sounds.bossMusic.pause();
    if (soundEnabled) {
        sounds.music.currentTime = 0;
        sounds.music.play().catch(e => console.log('Error playing music:', e));
    }
    
    // Crear asteroides para el nuevo nivel
    for (let i = 0; i < 3; i++) {
        asteroids.push(new Asteroid());
    }
}

// Perder vida
function loseLife() {
    lives--;
    document.getElementById('lives').textContent = lives;
    
    // Crear partículas en la posición del jugador
    createExplosion(player.x, player.y, '#FF0000', 30);
    
    // Activar screen shake
    shakeAmount = 10;
    shakeDuration = 300; // 300ms de temblor
    
    if (lives <= 0) {
        gameOver();
    } else {
        // NO reposicionar jugador, solo limpiar enemigos cercanos
        // Invulnerabilidad temporal (eliminar enemigos cercanos)
        for (let i = enemies.length - 1; i >= 0; i--) {
            if (checkCollision(enemies[i], player)) {
                enemies.splice(i, 1);
            }
        }
        for (let i = asteroids.length - 1; i >= 0; i--) {
            if (checkCollision(asteroids[i], player)) {
                asteroids.splice(i, 1);
            }
        }
        for (let i = minibosses.length - 1; i >= 0; i--) {
            if (checkCollision(minibosses[i], player)) {
                minibosses.splice(i, 1);
            }
        }
    }
}

// Game Over
function gameOver() {
    gameRunning = false;
    sounds.music.pause();
    sounds.bossMusic.pause();
    playSound('gameOver');
    document.getElementById('finalScore').textContent = score;
    document.getElementById('gameOver').style.display = 'block';
}

// Reiniciar juego
function restartGame() {
    gameRunning = true;
    gameStarted = true; // Asegurar que el juego está iniciado
    score = 0;
    lives = 3;
    level = 1;
    bossActive = false;
    bossDefeated = false;
    bossScoreThreshold = 300;
    bullets = [];
    asteroids = [];
    enemies = [];
    minibosses = [];
    particles = [];
    lastSpawnTime = 0;
    boss = null;
    
    updateScore();
    document.getElementById('lives').textContent = lives;
    document.getElementById('level').textContent = level;
    document.getElementById('gameOver').style.display = 'none';
    
    player.x = canvas.width / 2;
    player.y = canvas.height / 2;
    player.vx = 0;
    player.vy = 0;
    
    // Reiniciar música
    sounds.bossMusic.pause();
    if (soundEnabled) {
        sounds.music.currentTime = 0;
        sounds.music.play().catch(e => console.log('Error playing music:', e));
    }
    
    // Crear asteroides iniciales
    for (let i = 0; i < 3; i++) {
        asteroids.push(new Asteroid());
    }
}

// Event Listeners
canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = e.clientX - rect.left;
    mouseY = e.clientY - rect.top;
});

canvas.addEventListener('click', () => {
    if (gameRunning) {
        player.shoot();
        playSound('playerShoot');
    }
});

window.addEventListener('keydown', (e) => {
    keys[e.key] = true;
});

window.addEventListener('keyup', (e) => {
    keys[e.key] = false;
});

// Prevenir scroll con WASD
window.addEventListener('keydown', (e) => {
    if(['w', 'a', 's', 'd', 'W', 'A', 'S', 'D'].includes(e.key)) {
        e.preventDefault();
    }
});
