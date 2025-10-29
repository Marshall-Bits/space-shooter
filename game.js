// Configuración del Canvas
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Variables del juego
let gameRunning = true;
let score = 0;
let lives = 3;
let mouseX = canvas.width / 2;
let mouseY = canvas.height / 2;
let keys = {};
let soundEnabled = true;

// Sistema de Audio
const sounds = {
    music: new Audio('assets/sound/music.mp3'),
    playerShoot: new Audio('assets/sound/player-shoot.wav'),
    playerHit: new Audio('assets/sound/player-hit.wav'),
    enemyShoot: new Audio('assets/sound/enemy-shoot.wav'),
    enemyDestroyed: new Audio('assets/sound/enemy-destroyed.wav'),
    gameOver: new Audio('assets/sound/game-over.mp3')
};

// Configurar música de fondo
sounds.music.loop = true;
sounds.music.volume = 0.15; // Música más baja (15%)

// Configurar volumen de efectos de sonido (más alto que la música)
sounds.playerShoot.volume = 0.35;
sounds.playerHit.volume = 0.4;
sounds.enemyShoot.volume = 0.35;
sounds.enemyDestroyed.volume = 0.4;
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
        sounds.music.play().catch(e => console.log('Error playing music:', e));
    } else {
        icon.textContent = '🔇';
        sounds.music.pause();
    }
}

// Cargar imágenes
const images = {
    player: new Image(),
    enemy: new Image(),
    asteroid: new Image()
};

images.player.src = 'assets/player.png';
images.enemy.src = 'assets/enemy.png';
images.asteroid.src = 'assets/asteroid.png';

let imagesLoaded = 0;
const totalImages = 3;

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
        
        // Wrap around - aparecer por el otro lado
        if (this.x < -this.size / 2) {
            this.x = canvas.width + this.size / 2;
        }
        if (this.x > canvas.width + this.size / 2) {
            this.x = -this.size / 2;
        }
        if (this.y < -this.size / 2) {
            this.y = canvas.height + this.size / 2;
        }
        if (this.y > canvas.height + this.size / 2) {
            this.y = -this.size / 2;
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
        this.speed = 2;
        this.angle = 0;
        this.lastShootTime = Date.now();
        this.shootInterval = 1500; // Dispara cada 1.5 segundos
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
        ctx.drawImage(images.enemy, -this.size / 2, -this.size / 2, this.size, this.size);
        ctx.restore();
    }
}

// Arrays de entidades
let stars = [];
let particles = [];
let bullets = [];
let asteroids = [];
let enemies = [];
let player;

// Spawn de enemigos y asteroides
let lastSpawnTime = 0;
const baseSpawnInterval = 2000; // ms

function spawnEnemies() {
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

// Crear partículas de explosión
function createExplosion(x, y, color, count = 15) {
    for (let i = 0; i < count; i++) {
        particles.push(new Particle(x, y, color));
    }
}

// Detección de colisiones
function checkCollision(obj1, obj2) {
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
    
    // Iniciar música de fondo
    if (soundEnabled) {
        sounds.music.play().catch(e => console.log('Error playing music:', e));
    }
    
    // Iniciar loop del juego
    gameLoop();
}

// Loop principal del juego
function gameLoop() {
    if (!gameRunning) return;
    
    // Limpiar canvas
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Actualizar y dibujar estrellas
    stars.forEach(star => {
        star.update();
        star.draw();
    });
    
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
            createExplosion(player.x, player.y, '#FF0000', 25);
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
            createExplosion(player.x, player.y, '#FF0000', 30);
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
            createExplosion(player.x, player.y, '#FF0000', 30);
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
    
    // Spawn de nuevos enemigos y asteroides
    spawnEnemies();
    
    requestAnimationFrame(gameLoop);
}

// Actualizar puntuación
function updateScore() {
    document.getElementById('score').textContent = score;
}

// Perder vida
function loseLife() {
    lives--;
    document.getElementById('lives').textContent = lives;
    
    if (lives <= 0) {
        gameOver();
    } else {
        // Reposicionar jugador al centro
        player.x = canvas.width / 2;
        player.y = canvas.height / 2;
        player.vx = 0;
        player.vy = 0;
        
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
    }
}

// Game Over
function gameOver() {
    gameRunning = false;
    sounds.music.pause();
    playSound('gameOver');
    document.getElementById('finalScore').textContent = score;
    document.getElementById('gameOver').style.display = 'block';
}

// Reiniciar juego
function restartGame() {
    gameRunning = true;
    score = 0;
    lives = 3;
    bullets = [];
    asteroids = [];
    enemies = [];
    particles = [];
    lastSpawnTime = 0;
    
    updateScore();
    document.getElementById('lives').textContent = lives;
    document.getElementById('gameOver').style.display = 'none';
    
    player.x = canvas.width / 2;
    player.y = canvas.height / 2;
    player.vx = 0;
    player.vy = 0;
    
    // Reiniciar música
    if (soundEnabled) {
        sounds.music.currentTime = 0;
        sounds.music.play().catch(e => console.log('Error playing music:', e));
    }
    
    // Crear asteroides iniciales
    for (let i = 0; i < 3; i++) {
        asteroids.push(new Asteroid());
    }
    
    gameLoop();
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
